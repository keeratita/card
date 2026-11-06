/**
 * ⚙️ API Keys menu for the React examples (examples/react/src/shared/
 * key-settings.tsx). The behaviour that matters:
 *
 * - The dialog is portaled to document.body — the sidebar applies
 *   backdrop-filter, which traps position:fixed descendants, so rendering
 *   inside the menu's own root would strand the overlay in the sidebar.
 * - Escape/backdrop/Cancel close it and focus returns to the trigger.
 * - Save validates public-key prefixes BEFORE touching localStorage and
 *   then reloads, so the module-level adapters pick the keys up.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { KeySettingsMenu } from '../../examples/react/src/shared/key-settings';
import {
  loadDemoKeys,
  saveDemoKeys,
} from '../../examples/react/src/shared/demo-keys';

const STORAGE = '@keeratita/card-demo-keys';

describe('React Examples - KeySettingsMenu', () => {
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    localStorage.clear();
    reload = vi.fn();
    // window.location is [Replaceable] in jsdom — assign over it rather
    // than spy (Location's own members are unforgeable/non-configurable).
    vi.stubGlobal('location', { reload });
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  function openMenu() {
    const trigger = screen.getByRole('button', { name: /API Keys/ });
    trigger.focus();
    fireEvent.click(trigger);
    return trigger;
  }

  function overlay(): HTMLElement | null {
    return document.querySelector<HTMLElement>('.settings-overlay');
  }

  function typeKey(id: string, value: string) {
    const input = document.getElementById(id) as HTMLInputElement;
    fireEvent.change(input, { target: { value } });
    return input;
  }

  describe('trigger', () => {
    it('renders an accessible dialog trigger', () => {
      render(<KeySettingsMenu />);
      const trigger = screen.getByRole('button', { name: /API Keys/ });
      expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    });

    it('marks the trigger with has-keys only when custom keys are stored', () => {
      const { unmount } = render(<KeySettingsMenu />);
      expect(
        screen.getByRole('button', { name: /API Keys/ }).className,
      ).not.toContain('has-keys');
      unmount();

      saveDemoKeys('pk_test_stored', '');
      render(<KeySettingsMenu />);
      expect(screen.getByRole('button', { name: /API Keys/ }).className).toContain(
        'has-keys',
      );
    });
  });

  describe('portal and containment', () => {
    it('portals the dialog to document.body, not the render container', () => {
      const { container } = render(<KeySettingsMenu />);
      openMenu();
      const dialog = overlay();
      expect(dialog).not.toBeNull();
      // The containment fix: the overlay must hang off <body> directly —
      // a .settings-overlay inside the render container would sit behind
      // the sidebar's backdrop-filter containing block.
      expect(dialog?.parentElement).toBe(document.body);
      expect(container.querySelector('.settings-overlay')).toBeNull();
    });

    it('exposes dialog semantics', () => {
      render(<KeySettingsMenu />);
      openMenu();
      const dialog = overlay();
      expect(dialog?.getAttribute('role')).toBe('dialog');
      expect(dialog?.getAttribute('aria-modal')).toBe('true');
      expect(dialog?.getAttribute('aria-labelledby')).toBe('settingsTitle');
    });

    it('starts nothing open and focuses the Stripe field on open', () => {
      render(<KeySettingsMenu />);
      openMenu();
      expect(document.activeElement?.id).toBe('stripeKeyInput');
    });
  });

  describe('close paths', () => {
    it('closes on Escape and restores focus to the trigger', () => {
      render(<KeySettingsMenu />);
      const trigger = openMenu();
      expect(overlay()).not.toBeNull();

      fireEvent.keyDown(document, { key: 'Escape' });
      expect(overlay()).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });

    it('closes on backdrop click but not on clicks inside the card', () => {
      render(<KeySettingsMenu />);
      openMenu();

      fireEvent.click(document.querySelector('.settings-card') as HTMLElement);
      expect(overlay()).not.toBeNull(); // inside-card click must not close

      fireEvent.click(overlay() as HTMLElement); // the backdrop itself
      expect(overlay()).toBeNull();
    });

    it('closes via Cancel without saving', () => {
      render(<KeySettingsMenu />);
      openMenu();
      typeKey('stripeKeyInput', 'pk_test_unsaved');

      fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
      expect(overlay()).toBeNull();
      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).not.toHaveBeenCalled();
    });
  });

  describe('prefill and save', () => {
    it('prefills the fields from storage when opened', () => {
      saveDemoKeys('pk_stored_one', 'pkey_stored_two');
      render(<KeySettingsMenu />);
      openMenu();
      expect((document.getElementById('stripeKeyInput') as HTMLInputElement).value).toBe(
        'pk_stored_one',
      );
      expect((document.getElementById('omiseKeyInput') as HTMLInputElement).value).toBe(
        'pkey_stored_two',
      );
    });

    it('rejects a secret Stripe key without storing or reloading', () => {
      render(<KeySettingsMenu />);
      openMenu();
      typeKey('stripeKeyInput', 'sk_live_1234567890');

      fireEvent.click(screen.getByRole('button', { name: /Save/ }));

      expect(document.querySelector('.settings-error')?.textContent).toMatch(
        /publishable key starting with pk_/,
      );
      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).not.toHaveBeenCalled();
      expect(overlay()).not.toBeNull(); // dialog stays open for correction
    });

    it('rejects a secret Omise key before storing', () => {
      render(<KeySettingsMenu />);
      openMenu();
      typeKey('omiseKeyInput', 'skey_1234567890');

      fireEvent.click(screen.getByRole('button', { name: /Save/ }));

      expect(document.querySelector('.settings-error')?.textContent).toMatch(
        /public key starting with pkey_/,
      );
      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).not.toHaveBeenCalled();
    });

    it('saves trimmed public keys and reloads', () => {
      render(<KeySettingsMenu />);
      openMenu();
      typeKey('stripeKeyInput', '  pk_test_typed  ');
      typeKey('omiseKeyInput', 'pkey_test_typed');

      fireEvent.click(screen.getByRole('button', { name: /Save/ }));

      expect(loadDemoKeys()).toEqual({
        stripe: 'pk_test_typed',
        omise: 'pkey_test_typed',
      });
      expect(reload).toHaveBeenCalledTimes(1);
    });

    it('clears the stored keys and reloads', () => {
      saveDemoKeys('pk_test_existing', 'pkey_test_existing');
      render(<KeySettingsMenu />);
      openMenu();

      fireEvent.click(screen.getByRole('button', { name: 'Clear' }));

      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(reload).toHaveBeenCalledTimes(1);
    });
  });
});
