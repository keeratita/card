import { CardForm } from './form';
import { CardFormOptions } from '../core/domain/card';
import { isThenable } from '../core/form/is-thenable';
import { resolveCardFormText, type CardFormText } from '../lang/text';

/** Singleton registry for managing stacked modals (overflow + focus restoration). */
const modalRegistry: Map<CardModal, string> = new Map();

/** Grace added to the computed fade duration before the close-teardown
 *  timer fires. The transitionend listener normally wins (tearing the
 *  overlay down the moment the fade ends); the timer is the safety net
 *  for fades that never report an end — reduced motion, a hidden tab. */
const MODAL_CLOSE_TEARDOWN_GRACE_MS = 100;

/** @internal Close and remove all tracked modals. Used by tests to reset state. */
export function closeAllModals(): void {
  for (const modal of modalRegistry.keys()) {
    modal.close();
  }
}

export class CardModal {
  private overlayEl!: HTMLDivElement;
  private formInstance!: CardForm;
  private readonly options: CardFormOptions;
  /** The modal's own chrome copy (aria-labels) — resolved from the same
   *  text overrides the inner form renders with. */
  private readonly text: CardFormText;
  private previousFocus: HTMLElement | null = null;
  private escapeListener!: (e: KeyboardEvent) => void;
  private focusTrapListener!: (e: KeyboardEvent) => void;
  /** Pending close-teardown timer (cancelled by a reopen or destroy). */
  private closeTeardownTimer: number | null = null;

  /** The overlay's opacity fade finishing: tear it down immediately. */
  private readonly handleOverlayTransitionEnd = (
    e: TransitionEvent,
  ): void => {
    if (e.propertyName !== 'opacity' || e.target !== this.overlayEl) return;
    this.finishCloseTeardown();
  };

  constructor(options: CardFormOptions) {
    this.options = options;
    this.text = resolveCardFormText(options.text);
    this.init();
  }

  private init(): void {
    this.overlayEl = document.createElement('div');
    this.overlayEl.className = 'modal-overlay';

    const contentEl = document.createElement('div');
    contentEl.className = 'modal-content';
    contentEl.setAttribute('role', 'dialog');
    contentEl.setAttribute('aria-modal', 'true');
    contentEl.setAttribute('aria-label', this.text.modalCheckoutLabel);

    const closeBtn = document.createElement('button');
    closeBtn.className = 'modal-close-btn';
    closeBtn.textContent = '\u00D7';
    closeBtn.setAttribute('aria-label', this.text.modalCloseLabel);

    const formPlaceholder = document.createElement('div');

    contentEl.appendChild(closeBtn);
    contentEl.appendChild(formPlaceholder);
    this.overlayEl.appendChild(contentEl);
    document.body.appendChild(this.overlayEl);

    const originalOnSubmit = this.options.onSubmit;
    const interceptedOptions: CardFormOptions = {
      ...this.options,
      onSubmit: async (data) => {
        if (originalOnSubmit) {
          const result = originalOnSubmit(data);
          // Await thenables (incl. cross-realm promises) so the double-loading
          // lifecycle waits for the host backend
          if (isThenable(result)) {
            await result;
          }
        }
        // No auto-close: the old 1.5s timer flashed the success panel by
        // unread and AT never received it. The shopper dismisses the modal
        // once they have seen the outcome.
      },
    };

    this.formInstance = new CardForm(formPlaceholder, interceptedOptions);

    this.overlayEl.addEventListener('click', (e) => {
      if (e.target === this.overlayEl) {
        this.closeIfIdle();
      }
    });

    const closeBtnEl = this.overlayEl.querySelector('.modal-close-btn');
    /* istanbul ignore else -- the close button is part of the overlay template built above */
    if (closeBtnEl) {
      closeBtnEl.addEventListener('click', () => this.closeIfIdle());
    }

    this.escapeListener = this.handleEscape.bind(this);
    this.focusTrapListener = this.handleFocusTrap.bind(this);
  }

  public open(): void {
    if (this.overlayEl.classList.contains('active')) return;

    // A reopen cancels any pending teardown and re-attaches the overlay —
    // close() detached it once the fade finished.
    this.cancelCloseTeardown();
    if (!this.overlayEl.isConnected) {
      document.body.appendChild(this.overlayEl);
    }

    this.previousFocus = document.activeElement as HTMLElement;

    // Share overflow state with registry for stacking support: the first
    // open modal hides the body overflow; subsequent modals share it.
    modalRegistry.set(this, document.body.style.overflow);
    if (modalRegistry.size === 1) {
      document.body.style.overflow = 'hidden';
    }

    this.overlayEl.classList.add('active');
    document.addEventListener('keydown', this.escapeListener);
    document.addEventListener('keydown', this.focusTrapListener);

    requestAnimationFrame(() => {
      // The close button precedes the form in the DOM — the old
      // 'input, button' query landed focus there, so the first Enter press
      // dismissed the checkout. Focus the first form input instead.
      const firstInput = this.overlayEl.querySelector('input');
      if (firstInput) {
        firstInput.focus();
      }
    });
  }

  public close(): void {
    if (!this.overlayEl.classList.contains('active')) return;

    this.overlayEl.classList.remove('active');
    modalRegistry.delete(this);

    // Always remove both listeners when this modal closes
    document.removeEventListener('keydown', this.escapeListener);
    document.removeEventListener('keydown', this.focusTrapListener);

    // Restore overflow when last modal closes
    if (modalRegistry.size === 0) {
      document.body.style.overflow = '';
    }

    if (this.previousFocus && (this.previousFocus as HTMLElement).focus) {
      (this.previousFocus as HTMLElement).focus();
      this.previousFocus = null;
    }

    // The overlay leaves the DOM once the fade has had its chance — a
    // closed modal leaves no hidden node behind; open() re-attaches it.
    this.scheduleCloseTeardown();
  }

  public destroy(): void {
    document.removeEventListener('keydown', this.escapeListener);
    document.removeEventListener('keydown', this.focusTrapListener);

    this.close();
    // destroy is terminal: cancel the teardown close() just scheduled so
    // nothing fires on a dead instance.
    this.cancelCloseTeardown();
    this.overlayEl.remove();
    this.formInstance.destroy();
  }

  /** Cancels a pending teardown and strips its listeners (reopen, destroy). */
  private cancelCloseTeardown(): void {
    if (this.closeTeardownTimer !== null) {
      window.clearTimeout(this.closeTeardownTimer);
      this.closeTeardownTimer = null;
    }
    this.overlayEl.removeEventListener(
      'transitionend',
      this.handleOverlayTransitionEnd,
    );
  }

  private scheduleCloseTeardown(): void {
    this.overlayEl.addEventListener(
      'transitionend',
      this.handleOverlayTransitionEnd,
    );
    // The timer only has to outlast the fade: read the computed duration
    // (a host may re-time the token) and add the grace. Zero — reduced
    // motion, or an environment without computed transitions — still gets
    // the grace, so the teardown never depends on a transition firing.
    const fadeMs =
      (parseFloat(
        window.getComputedStyle(this.overlayEl).transitionDuration,
      ) ||
        0) *
      1000;
    this.closeTeardownTimer = window.setTimeout(() => {
      this.finishCloseTeardown();
    }, fadeMs + MODAL_CLOSE_TEARDOWN_GRACE_MS);
  }

  private finishCloseTeardown(): void {
    // A reopen cancels the teardown outright (cancelCloseTeardown), so by
    // the time this runs the overlay is closed — safe to remove.
    this.cancelCloseTeardown();
    this.overlayEl.remove();
  }

  /**
   * A modal whose overlay left the document (host-page teardown,
   * `body.innerHTML = ''`) is no longer an active modal. Any stale
   * document-level listener must neutralize itself on the next keydown
   * instead of acting on a detached dialog — or, worse, intercepting
   * keys meant for the live page.
   */
  private detachStaleListenersIfOrphaned(): boolean {
    if (this.overlayEl.isConnected) return false;
    document.removeEventListener('keydown', this.escapeListener);
    document.removeEventListener('keydown', this.focusTrapListener);
    return true;
  }

  private handleEscape(e: KeyboardEvent): void {
    if (this.detachStaleListenersIfOrphaned()) return;
    if (e.key === 'Escape') {
      this.closeIfIdle();
    }
  }

  /**
   * User-initiated dismissal path. Ignored while a tokenize request is in
   * flight: the request would keep running invisibly, the shopper would
   * assume failure, and a retry could duplicate the token. Programmatic
   * close()/destroy() stay unconditional.
   */
  private closeIfIdle(): void {
    if (this.formInstance.isSubmitting) return;
    this.close();
  }

  private handleFocusTrap(e: KeyboardEvent): void {
    // NOTE: no orphan guard here — open() attaches the escape listener
    // first, so on any keydown the escape handler runs first and its guard
    // already neutralized this listener pair when the overlay left the
    // document.
    if (e.key !== 'Tab') return;

    // Only enabled elements are real tab stops: the submit button is
    // disabled during tokenization and every input is disabled after
    // success. Including them meant focus fell to <body> (Tab escaped the
    // dialog) or wrapped onto a no-op disabled element.
    const focusable = Array.from(
      this.overlayEl.querySelectorAll<HTMLElement>(
        'input, button, [tabindex]:not([tabindex="-1"])',
      ),
    ).filter((el) => !el.hasAttribute('disabled'));
    if (focusable.length === 0) return;

    const firstFocusable = focusable[0];
    const lastFocusable = focusable[focusable.length - 1];

    // Focus escaped the dialog entirely (e.g. dropped to <body> when the
    // focused submit button was disabled mid-tokenization): pull it back.
    if (!this.overlayEl.contains(document.activeElement)) {
      e.preventDefault();
      (e.shiftKey ? lastFocusable : firstFocusable).focus();
      return;
    }

    if (e.shiftKey) {
      if (document.activeElement === firstFocusable) {
        e.preventDefault();
        lastFocusable.focus();
      }
    } else {
      if (document.activeElement === lastFocusable) {
        e.preventDefault();
        firstFocusable.focus();
      }
    }
  }

  public getFormInstance(): CardForm {
    return this.formInstance;
  }
}
