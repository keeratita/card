import { CardForm } from './form';
import { CardFormOptions } from '../core/domain/card';
import { isThenable } from '../core/form/is-thenable';
import { resolveCardFormText, type CardFormText } from '../lang/text';

/** Singleton registry for managing stacked modals (overflow + focus restoration). */
const modalRegistry: Map<CardModal, string> = new Map();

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
  private handleEscape!: (e: KeyboardEvent) => void;
  private handleFocusTrap!: (e: KeyboardEvent) => void;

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

    this.handleEscape = this._handleEscape.bind(this);
    this.handleFocusTrap = this._handleFocusTrap.bind(this);
  }

  public open(): void {
    if (this.overlayEl.classList.contains('active')) return;

    this.previousFocus = document.activeElement as HTMLElement;

    // Share overflow state with registry for stacking support: the first
    // open modal hides the body overflow; subsequent modals share it.
    modalRegistry.set(this, document.body.style.overflow);
    if (modalRegistry.size === 1) {
      document.body.style.overflow = 'hidden';
    }

    this.overlayEl.classList.add('active');
    document.addEventListener('keydown', this.handleEscape);
    document.addEventListener('keydown', this.handleFocusTrap);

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
    document.removeEventListener('keydown', this.handleEscape);
    document.removeEventListener('keydown', this.handleFocusTrap);

    // Restore overflow when last modal closes
    if (modalRegistry.size === 0) {
      document.body.style.overflow = '';
    }

    if (this.previousFocus && (this.previousFocus as HTMLElement).focus) {
      (this.previousFocus as HTMLElement).focus();
      this.previousFocus = null;
    }
  }

  public destroy(): void {
    document.removeEventListener('keydown', this.handleEscape);
    document.removeEventListener('keydown', this.handleFocusTrap);

    this.close();
    this.overlayEl.remove();
    this.formInstance.destroy();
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
    document.removeEventListener('keydown', this.handleEscape);
    document.removeEventListener('keydown', this.handleFocusTrap);
    return true;
  }

  private _handleEscape(e: KeyboardEvent): void {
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

  private _handleFocusTrap(e: KeyboardEvent): void {
    // NOTE: no orphan guard here — open() attaches _handleEscape first, so
    // on any keydown the escape handler runs first and its guard already
    // neutralized this listener pair when the overlay left the document.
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
