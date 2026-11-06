/**
 * Shared demo API-key store for the card examples.
 *
 * Contract shared by the vanilla, React, and Angular demos: keys live in
 * localStorage under `@keeratita/card-demo-keys` as `{ stripe, omise }`,
 * so a key entered through the ⚙️ API Keys menu applies to every example
 * served from the same origin. Adapters resolve: saved key -> VITE_* ->
 * built-in mock. Public keys only — the prefix checks here (and the
 * adapters' own secret-key guard) keep `sk_…`/`skey_…` out of storage.
 */

const KEYS_STORAGE = '@keeratita/card-demo-keys';

export interface DemoKeys {
  stripe?: string;
  omise?: string;
}

export function loadDemoKeys(): DemoKeys {
  try {
    return (JSON.parse(localStorage.getItem(KEYS_STORAGE) ?? '{}') || {}) as DemoKeys;
  } catch {
    return {};
  }
}

export function readDemoKey(value: string | undefined | null): string {
  return (value ?? '').trim();
}

/** Returns an error message when either key is set but not a public key. */
export function validateDemoKeys(
  stripe: string,
  omise: string,
): string | null {
  const s = readDemoKey(stripe);
  if (s && !s.startsWith('pk_')) {
    return 'Stripe key must be a publishable key starting with pk_ (never paste a secret sk_ key).';
  }
  const o = readDemoKey(omise);
  if (o && !o.startsWith('pkey_')) {
    return 'Omise key must be a public key starting with pkey_ (never paste a secret skey_ key).';
  }
  return null;
}

export function saveDemoKeys(stripe: string, omise: string): void {
  localStorage.setItem(
    KEYS_STORAGE,
    JSON.stringify({ stripe: readDemoKey(stripe), omise: readDemoKey(omise) }),
  );
}

export function clearDemoKeys(): void {
  localStorage.removeItem(KEYS_STORAGE);
}

export function hasCustomDemoKeys(): boolean {
  const keys = loadDemoKeys();
  return Boolean(readDemoKey(keys.stripe) || readDemoKey(keys.omise));
}
