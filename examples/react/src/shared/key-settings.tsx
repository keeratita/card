/**
 * ⚙️ API Keys menu for the React examples.
 *
 * Mounted as its own root below the static sidebar in index.html, so the
 * menu is available on every route without threading state through each
 * demo. The dialog itself is portaled to document.body: the sidebar applies
 * `backdrop-filter`, which makes it the containing block for fixed-position
 * descendants, so an overlay rendered inside it would be trapped in the
 * 220px sidebar column instead of covering the viewport.
 * Saving writes the shared localStorage contract (see demo-keys.ts)
 * and reloads, which lets the module-level adapters in shared/adapters.ts
 * pick up the new keys.
 */

import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  clearDemoKeys,
  hasCustomDemoKeys,
  loadDemoKeys,
  readDemoKey,
  saveDemoKeys,
  validateDemoKeys,
} from './demo-keys';

export function KeySettingsMenu() {
  const [open, setOpen] = useState(false);
  const [stripeKey, setStripeKey] = useState('');
  const [omiseKey, setOmiseKey] = useState('');
  const [error, setError] = useState('');
  const stripeRef = useRef<HTMLInputElement>(null);
  const openerRef = useRef<Element | null>(null);

  useEffect(() => {
    if (!open) return;
    stripeRef.current?.focus();
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') close();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function openMenu() {
    openerRef.current = document.activeElement;
    const keys = loadDemoKeys();
    setStripeKey(keys.stripe ?? '');
    setOmiseKey(keys.omise ?? '');
    setError('');
    setOpen(true);
  }

  function close() {
    setOpen(false);
    (openerRef.current as HTMLElement | null)?.focus();
    openerRef.current = null;
  }

  function save() {
    const message = validateDemoKeys(stripeKey, omiseKey);
    if (message) {
      setError(message);
      return;
    }
    try {
      saveDemoKeys(stripeKey, omiseKey);
    } catch {
      setError('Could not save: storage is unavailable in this browser context.');
      return;
    }
    window.location.reload();
  }

  function clear() {
    clearDemoKeys();
    window.location.reload();
  }

  return (
    <>
      <button
        className={`shell-nav-button shell-settings-button${hasCustomDemoKeys() ? ' has-keys' : ''}`}
        onClick={openMenu}
        aria-haspopup="dialog"
      >
        <span aria-hidden="true">⚙️</span> API Keys
        <span className="settings-dot" aria-hidden="true" />
      </button>

      {open &&
        createPortal(
          <div
            className="settings-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settingsTitle"
            onClick={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
          <div className="settings-card">
            <h4 id="settingsTitle">Demo API keys</h4>
            <p className="settings-note">
              Public keys only — the adapters reject secret keys (<code>sk_…</code> /{' '}
              <code>skey_…</code>). Saved in this browser (localStorage) and shared by
              the Vanilla, React, and Angular examples. Leave a field empty to use the
              built-in mock key.
            </p>
            <div className="settings-field">
              <label htmlFor="stripeKeyInput">Stripe publishable key</label>
              <input
                ref={stripeRef}
                id="stripeKeyInput"
                className="settings-input"
                placeholder="pk_test_…"
                spellCheck={false}
                autoComplete="off"
                maxLength={255}
                value={stripeKey}
                onChange={(event) => setStripeKey(event.target.value)}
              />
              <div className="settings-hint">
                <a
                  href="https://dashboard.stripe.com/test/apikeys"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  dashboard.stripe.com/test/apikeys
                </a>
              </div>
            </div>
            <div className="settings-field">
              <label htmlFor="omiseKeyInput">Omise public key</label>
              <input
                id="omiseKeyInput"
                className="settings-input"
                placeholder="pkey_test_…"
                spellCheck={false}
                autoComplete="off"
                maxLength={255}
                value={omiseKey}
                onChange={(event) => setOmiseKey(event.target.value)}
              />
              <div className="settings-hint">
                <a
                  href="https://dashboard.omise.co/test/apikeys"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  dashboard.omise.co/test/apikeys
                </a>
              </div>
            </div>
            <p className="settings-error" role="alert">
              {error}
            </p>
            <div className="settings-actions">
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={clear}
              >
                Clear
              </button>
              <button
                type="button"
                className="settings-btn settings-btn--primary"
                onClick={save}
              >
                Save &amp; reload
              </button>
              <button
                type="button"
                className="settings-btn settings-btn--secondary"
                onClick={close}
              >
                Cancel
              </button>
            </div>
          </div>
          </div>,
          document.body,
        )}
    </>
  );
}
