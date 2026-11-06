import {
  Component,
  ElementRef,
  Injectable,
  ViewChild,
  effect,
  inject,
  signal,
} from '@angular/core';
import {
  clearDemoKeys,
  hasCustomDemoKeys,
  loadDemoKeys,
  saveDemoKeys,
  validateDemoKeys,
} from '../shared/demo-keys';

/**
 * Shared open/close state between the sidebar trigger (KeySettingsComponent)
 * and the root-level overlay (KeySettingsOverlayComponent). They must be
 * separate components: the sidebar applies `backdrop-filter`, which makes it
 * the containing block for `position: fixed` descendants — an overlay
 * rendered inside it would be trapped in the 220px sidebar column instead of
 * covering the viewport.
 */
@Injectable({ providedIn: 'root' })
export class KeySettingsState {
  readonly open = signal(false);

  private opener: Element | null = null;

  openMenu(opener: Element | null): void {
    this.opener = opener;
    this.open.set(true);
  }

  close(): void {
    this.open.set(false);
    (this.opener as HTMLElement | null)?.focus();
    this.opener = null;
  }
}

/**
 * ⚙️ API Keys trigger button, slotted below the sidebar nav in AppComponent.
 * Backed by the shared localStorage contract (see shared/demo-keys.ts) so
 * keys entered here also apply to the vanilla and React examples on the same
 * origin. Saving reloads the page, which lets the module-level adapters in
 * shared/adapters.ts pick up the keys.
 */
@Component({
  selector: 'app-key-settings',
  standalone: true,
  template: `
    <button
      class="shell-nav-button shell-settings-button"
      [class.has-keys]="hasKeys()"
      (click)="state.openMenu($any($event.currentTarget))"
      aria-haspopup="dialog"
    >
      <span aria-hidden="true">⚙️</span> API Keys
      <span class="settings-dot" aria-hidden="true"></span>
    </button>
  `,
})
export class KeySettingsComponent {
  readonly hasKeys = signal(hasCustomDemoKeys());
  // inject() rather than constructor params: the Vitest JIT toolchain has
  // no emitDecoratorMetadata, so constructor DI throws NG0202 there.
  readonly state = inject(KeySettingsState);
}

/**
 * The dialog itself. Rendered at the root of AppComponent — outside
 * `.shell-container` and its sidebar — so the fixed-position backdrop
 * covers the viewport (see KeySettingsState for why).
 */
@Component({
  selector: 'app-key-settings-overlay',
  standalone: true,
  template: `
    @if (state.open()) {
      <div
        class="settings-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settingsTitle"
        (click)="onOverlayClick($event)"
        (keydown.escape)="state.close()"
      >
        <div class="settings-card">
          <h4 id="settingsTitle">Demo API keys</h4>
          <p class="settings-note">
            Public keys only — the adapters reject secret keys
            (<code>sk_…</code> / <code>skey_…</code>). Saved in this browser
            (localStorage) and shared by the Vanilla, React, and Angular
            examples. Leave a field empty to use the built-in mock key.
          </p>
          <div class="settings-field">
            <label for="stripeKeyInput">Stripe publishable key</label>
            <input
              #stripeInput
              id="stripeKeyInput"
              class="settings-input"
              placeholder="pk_test_…"
              spellcheck="false"
              autocomplete="off"
              maxlength="255"
              [value]="stripeKey()"
              (input)="stripeKey.set(inputValue($event))"
            />
            <div class="settings-hint">
              <a
                href="https://dashboard.stripe.com/test/apikeys"
                target="_blank"
                rel="noopener"
                >dashboard.stripe.com/test/apikeys</a
              >
            </div>
          </div>
          <div class="settings-field">
            <label for="omiseKeyInput">Omise public key</label>
            <input
              id="omiseKeyInput"
              class="settings-input"
              placeholder="pkey_test_…"
              spellcheck="false"
              autocomplete="off"
              maxlength="255"
              [value]="omiseKey()"
              (input)="omiseKey.set(inputValue($event))"
            />
            <div class="settings-hint">
              <a
                href="https://dashboard.omise.co/test/apikeys"
                target="_blank"
                rel="noopener"
                >dashboard.omise.co/test/apikeys</a
              >
            </div>
          </div>
          <p class="settings-error" role="alert">{{ error() }}</p>
          <div class="settings-actions">
            <button
              type="button"
              class="settings-btn settings-btn--secondary"
              (click)="clear()"
            >
              Clear
            </button>
            <button
              type="button"
              class="settings-btn settings-btn--primary"
              (click)="save()"
            >
              Save &amp; reload
            </button>
            <button
              type="button"
              class="settings-btn settings-btn--secondary"
              (click)="state.close()"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class KeySettingsOverlayComponent {
  readonly stripeKey = signal('');
  readonly omiseKey = signal('');
  readonly error = signal('');
  readonly state = inject(KeySettingsState);

  @ViewChild('stripeInput') stripeInput?: ElementRef<HTMLInputElement>;

  // Load the stored keys and focus the first field each time the dialog
  // opens. The focus is deferred one task: on the first open the @if
  // block (and the #stripeInput query) is created during the same
  // change-detection pass that schedules this effect, so the ViewChild
  // is not resolved yet when the effect body itself runs.
  private readonly loadKeysEffect = effect(() => {
    if (!this.state.open()) return;
    const keys = loadDemoKeys();
    this.stripeKey.set(keys.stripe ?? '');
    this.omiseKey.set(keys.omise ?? '');
    this.error.set('');
    setTimeout(() => this.stripeInput?.nativeElement.focus(), 0);
  });

  inputValue(event: Event): string {
    return (event.target as HTMLInputElement).value;
  }

  onOverlayClick(event: MouseEvent): void {
    // Backdrop click closes; clicks inside the card never target it.
    if (event.target === event.currentTarget) this.state.close();
  }

  save(): void {
    const message = validateDemoKeys(this.stripeKey(), this.omiseKey());
    if (message) {
      this.error.set(message);
      return;
    }
    try {
      saveDemoKeys(this.stripeKey(), this.omiseKey());
    } catch {
      this.error.set(
        'Could not save: storage is unavailable in this browser context.',
      );
      return;
    }
    window.location.reload();
  }

  clear(): void {
    clearDemoKeys();
    window.location.reload();
  }
}
