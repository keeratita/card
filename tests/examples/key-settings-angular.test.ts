/**
 * ⚙️ API Keys menu for the Angular examples (examples/angular/src/
 * components/key-settings.component.ts). The trigger (sidebar) and the
 * overlay (root) are separate components joined through the root-provided
 * KeySettingsState signal — they must stay separate because the sidebar's
 * backdrop-filter would trap a fixed-position overlay. These JIT tests
 * pin the shared-state contract, the close paths, and the
 * validate-before-save/reload behaviour.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ComponentHarness } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed, getTestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import {
  KeySettingsComponent,
  KeySettingsOverlayComponent,
  KeySettingsState,
} from '../../examples/angular/src/components/key-settings.component';
import {
  loadDemoKeys,
  saveDemoKeys,
} from '../../examples/angular/src/shared/demo-keys';

getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(),
);

const STORAGE = '@keeratita/card-demo-keys';

describe('Angular Examples - KeySettings', () => {
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    reload = vi.fn();
    // Location members are unforgeable in jsdom — replace the global
    // (window.location is [Replaceable]) instead of spying on reload.
    vi.stubGlobal('location', { reload });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Render trigger + overlay against one TestBed so both share the
   *  root-provided KeySettingsState, exactly like AppComponent does. */
  function setup() {
    TestBed.configureTestingModule({
      imports: [KeySettingsComponent, KeySettingsOverlayComponent],
    });
    const triggerFixture = TestBed.createComponent(KeySettingsComponent);
    triggerFixture.detectChanges();
    const overlayFixture = TestBed.createComponent(KeySettingsOverlayComponent);
    overlayFixture.detectChanges();
    // Focus restoration needs real attachment in the document; TestBed in
    // this JIT environment does not consistently attach every multi-created
    // fixture, and jsdom silently ignores focus() on detached subtrees.
    if (!triggerFixture.nativeElement.isConnected) {
      document.body.appendChild(triggerFixture.nativeElement);
    }
    if (!overlayFixture.nativeElement.isConnected) {
      document.body.appendChild(overlayFixture.nativeElement);
    }
    return { triggerFixture, overlayFixture };
  }

  function openThroughTrigger(
    triggerFixture: ReturnType<typeof TestBed.createComponent>,
    overlayFixture: ReturnType<typeof TestBed.createComponent>,
  ) {
    const trigger = triggerFixture.nativeElement.querySelector(
      '.shell-settings-button',
    ) as HTMLElement;
    trigger.focus();
    trigger.click();
    triggerFixture.detectChanges();
    overlayFixture.detectChanges();
    return trigger;
  }

  function overlayEl(overlayFixture: { nativeElement: HTMLElement }) {
    return overlayFixture.nativeElement.querySelector(
      '.settings-overlay',
    ) as HTMLElement | null;
  }

  function typeKey(
    overlayFixture: { nativeElement: HTMLElement },
    id: string,
    value: string,
  ) {
    const input = overlayFixture.nativeElement.querySelector(
      `#${id}`,
    ) as HTMLInputElement;
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    overlayFixture.detectChanges();
  }

  function clickButton(
    overlayFixture: { nativeElement: HTMLElement },
    modifier: string,
  ) {
    const button = overlayFixture.nativeElement.querySelector(
      `.settings-btn--${modifier}`,
    ) as HTMLButtonElement;
    button.click();
    overlayFixture.detectChanges();
  }

  describe('trigger', () => {
    it('renders an accessible dialog trigger', () => {
      const { triggerFixture } = setup();
      const trigger = triggerFixture.nativeElement.querySelector(
        '.shell-settings-button',
      ) as HTMLElement;
      expect(trigger.textContent).toContain('API Keys');
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    });

    it('shows the has-keys dot only when custom keys are stored', () => {
      const first = setup();
      expect(
        first.triggerFixture.nativeElement.querySelector('.shell-settings-button')
          .className,
      ).not.toContain('has-keys');
      TestBed.resetTestingModule();

      saveDemoKeys('pk_test_stored', '');
      const second = setup();
      expect(
        second.triggerFixture.nativeElement.querySelector('.shell-settings-button')
          .className,
      ).toContain('has-keys');
    });
  });

  describe('open/close through the shared state', () => {
    it('opening the trigger opens the overlay via KeySettingsState', () => {
      const { triggerFixture, overlayFixture } = setup();
      expect(overlayEl(overlayFixture)).toBeNull();

      openThroughTrigger(triggerFixture, overlayFixture);

      expect(TestBed.inject(KeySettingsState).open()).toBe(true);
      const dialog = overlayEl(overlayFixture);
      expect(dialog).not.toBeNull();
      expect(dialog.getAttribute('role')).toBe('dialog');
      expect(dialog.getAttribute('aria-modal')).toBe('true');
    });

    it('prefills the fields from the shared storage contract', () => {
      saveDemoKeys('pk_stored_angular', 'pkey_stored_angular');
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);

      const stripe = overlayFixture.nativeElement.querySelector('#stripeKeyInput');
      const omise = overlayFixture.nativeElement.querySelector('#omiseKeyInput');
      expect(stripe.value).toBe('pk_stored_angular');
      expect(omise.value).toBe('pkey_stored_angular');
    });

    it('focuses the Stripe field after the deferred focus task', async () => {
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);
      // The component defers focus one task (setTimeout 0) because the
      // @if block is created in the same CD pass that schedules the effect.
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(document.activeElement?.id).toBe('stripeKeyInput');
    });

    it('closes on Escape and restores focus to the trigger', () => {
      const { triggerFixture, overlayFixture } = setup();
      const trigger = openThroughTrigger(triggerFixture, overlayFixture);

      overlayEl(overlayFixture)!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      triggerFixture.detectChanges();
      overlayFixture.detectChanges();

      expect(TestBed.inject(KeySettingsState).open()).toBe(false);
      expect(overlayEl(overlayFixture)).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });

    it('closes on backdrop click but not on clicks inside the card', () => {
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);

      overlayFixture.nativeElement
        .querySelector<HTMLElement>('.settings-card')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true }));
      overlayFixture.detectChanges();
      expect(overlayEl(overlayFixture)).not.toBeNull();

      overlayEl(overlayFixture)!.dispatchEvent(
        new MouseEvent('click', { bubbles: false }),
      );
      overlayFixture.detectChanges();
      expect(overlayEl(overlayFixture)).toBeNull();
    });

    it('closes via Cancel without saving', () => {
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);
      typeKey(overlayFixture, 'stripeKeyInput', 'pk_test_unsaved');

      // Click by text: the first .settings-btn--secondary in the DOM is
      // Clear (which reloads), so a class-based lookup would mis-click.
      const cancel = [
        ...overlayFixture.nativeElement.querySelectorAll('button'),
      ].find((b: Element) => b.textContent?.trim() === 'Cancel') as HTMLButtonElement;
      cancel.click();
      overlayFixture.detectChanges();

      expect(overlayEl(overlayFixture)).toBeNull();
      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe('save and clear', () => {
    it('rejects a secret Stripe key without storing or reloading', () => {
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);
      typeKey(overlayFixture, 'stripeKeyInput', 'sk_live_1234567890');

      clickButton(overlayFixture, 'primary');

      expect(
        overlayFixture.nativeElement.querySelector('.settings-error')?.textContent,
      ).toMatch(/publishable key starting with pk_/);
      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).not.toHaveBeenCalled();
      expect(overlayEl(overlayFixture)).not.toBeNull();
    });

    it('rejects a secret Omise key before storing', () => {
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);
      typeKey(overlayFixture, 'omiseKeyInput', 'skey_1234567890');

      clickButton(overlayFixture, 'primary');

      expect(
        overlayFixture.nativeElement.querySelector('.settings-error')?.textContent,
      ).toMatch(/public key starting with pkey_/);
      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).not.toHaveBeenCalled();
    });

    it('saves trimmed public keys and reloads', () => {
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);
      typeKey(overlayFixture, 'stripeKeyInput', '  pk_test_typed  ');
      typeKey(overlayFixture, 'omiseKeyInput', 'pkey_test_typed');

      clickButton(overlayFixture, 'primary');

      expect(loadDemoKeys()).toEqual({
        stripe: 'pk_test_typed',
        omise: 'pkey_test_typed',
      });
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('clears the stored keys and reloads', () => {
      saveDemoKeys('pk_test_existing', 'pkey_test_existing');
      const { triggerFixture, overlayFixture } = setup();
      openThroughTrigger(triggerFixture, overlayFixture);

      const clear = [
        ...overlayFixture.nativeElement.querySelectorAll('button'),
      ].find((b: Element) => b.textContent?.trim() === 'Clear') as HTMLButtonElement;
      clear.click();
      overlayFixture.detectChanges();

      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).toHaveBeenCalledTimes(1);
    });
  });
});

/**
 * Component-harness coverage for the same dialog, driven through
 * @angular/cdk harnesses — the supported public surface for dialog specs.
 */
class KeySettingsOverlayHarness extends ComponentHarness {
  static hostSelector = 'app-key-settings-overlay';

  private overlay = this.locatorForOptional('.settings-overlay');
  private stripeInput = this.locatorForOptional('#stripeKeyInput');
  private omiseInput = this.locatorForOptional('#omiseKeyInput');
  private errorEl = this.locatorForOptional('.settings-error');

  private allButtons = this.locatorForAll('.settings-btn');

  async isOpen(): Promise<boolean> {
    return (await this.overlay()) !== null;
  }

  async typeStripe(value: string): Promise<void> {
    const input = await this.stripeInput();
    if (input) {
      await input.clear();
      await input.sendKeys(value);
    }
  }

  async typeOmise(value: string): Promise<void> {
    const input = await this.omiseInput();
    if (input) {
      await input.clear();
      await input.sendKeys(value);
    }
  }

  async clickButton(name: 'Clear' | 'Save & reload' | 'Cancel'): Promise<void> {
    const buttons = await this.allButtons();
    for (const b of buttons) {
      if ((await b.text()).trim() === name) {
        await b.click();
        return;
      }
    }
    throw new Error(`no button named ${name}`);
  }

  async getErrorText(): Promise<string> {
    const el = await this.errorEl();
    return el ? (await el.text()).trim() : '';
  }
}

describe('Angular Examples - KeySettings overlay (harness)', () => {
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    reload = vi.fn();
    vi.stubGlobal('location', { reload });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  async function openOverlay() {
    TestBed.configureTestingModule({
      imports: [KeySettingsComponent, KeySettingsOverlayComponent],
    });
    const triggerFixture = TestBed.createComponent(KeySettingsComponent);
    triggerFixture.detectChanges();
    const overlayFixture = TestBed.createComponent(KeySettingsOverlayComponent);
    overlayFixture.detectChanges();
    if (!overlayFixture.nativeElement.isConnected) {
      document.body.appendChild(overlayFixture.nativeElement);
    }

    const harness = await TestbedHarnessEnvironment.harnessForFixture(
      overlayFixture,
      KeySettingsOverlayHarness,
    );

    const trigger = triggerFixture.nativeElement.querySelector(
      '.shell-settings-button',
    ) as HTMLElement;
    trigger.click();
    triggerFixture.detectChanges();
    overlayFixture.detectChanges();
    return { harness, overlayFixture };
  }

  it('saves a valid key pair and reloads — via harness interactions', async () => {
    const { harness, overlayFixture } = await openOverlay();
    expect(await harness.isOpen()).toBe(true);

    await harness.typeStripe('pk_test_harness_key');
    overlayFixture.detectChanges();
    await harness.clickButton('Save & reload');
    overlayFixture.detectChanges();

    expect(loadDemoKeys().stripe).toBe('pk_test_harness_key');
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('surfaces the validation error without storing — via harness reads', async () => {
    const { harness, overlayFixture } = await openOverlay();

    await harness.typeStripe('sk_live_harness');
    overlayFixture.detectChanges();
    await harness.clickButton('Save & reload');
    overlayFixture.detectChanges();

    expect(await harness.getErrorText()).toMatch(/publishable key starting with pk_/);
    expect(localStorage.getItem(STORAGE)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
    expect(await harness.isOpen()).toBe(true);
  });

  it('Clear wipes storage and reloads', async () => {
    saveDemoKeys('pk_test_existing', 'pkey_test_existing');
    const { harness, overlayFixture } = await openOverlay();

    await harness.clickButton('Clear');
    overlayFixture.detectChanges();

    expect(localStorage.getItem(STORAGE)).toBeNull();
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('surfaces the Omise public-key rule without storing a secret', async () => {
    const { harness, overlayFixture } = await openOverlay();

    await harness.typeOmise('skey_test_leaked_secret');
    overlayFixture.detectChanges();
    await harness.clickButton('Save & reload');
    overlayFixture.detectChanges();

    expect(await harness.getErrorText()).toMatch(/pkey_/);
    expect(localStorage.getItem(STORAGE)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
    expect(await harness.isOpen()).toBe(true);
  });

  it('treats an empty pair as clearing the saved keys', async () => {
    // No pre-saved keys: saving blanks passes validation (both fields are
    // optional) and persists the cleared pair, then reloads.
    const { harness, overlayFixture } = await openOverlay();

    await harness.clickButton('Save & reload');
    overlayFixture.detectChanges();

    expect(reload).toHaveBeenCalledTimes(1);
    expect(loadDemoKeys()).toEqual({ stripe: '', omise: '' });
  });

  it('Cancel closes the dialog without saving or reloading', async () => {
    const { harness, overlayFixture } = await openOverlay();
    const state = TestBed.inject(KeySettingsState);
    expect(state.open()).toBe(true);

    await harness.typeStripe('pk_test_never_saved');
    overlayFixture.detectChanges();
    await harness.clickButton('Cancel');
    overlayFixture.detectChanges();

    expect(state.open()).toBe(false);
    expect(localStorage.getItem(STORAGE)).toBeNull();
    expect(reload).not.toHaveBeenCalled();
  });
});
