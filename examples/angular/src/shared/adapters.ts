// Shared adapter instances for examples
// NOTE: Always use your public key (pk_...) — never expose secret keys (sk_...)

import { StripeAdapter, OmiseAdapter } from '@keeratita/card';
import { loadDemoKeys, readDemoKey } from './demo-keys';

/**
 * Key resolution order: the ⚙️ API Keys menu (localStorage, shared with
 * the vanilla and React examples) -> `import.meta.env` -> the built-in
 * mock keys. `import.meta.env` itself is a Vite feature this example
 * normally lacks: `ng serve` happens to provide it (its dev server is
 * Vite-based), while `ng build` leaves it undefined — which is why the
 * access is guarded and the menu exists at all. Saving through the menu
 * reloads the page, so these module-level instances always hold the
 * active keys. The Angular CLI never reads `.env` files; under
 * `ng serve`/`ng build` the menu is the way to set real keys.
 */
const savedKeys = loadDemoKeys();
const env: Partial<{
  VITE_STRIPE_PUBLIC_KEY: string;
  VITE_OMISE_PUBLIC_KEY: string;
}> = (import.meta as unknown as { env?: Record<string, string> }).env ?? {};

/**
 * Stripe adapter instance
 * @see https://dashboard.stripe.com/test/apikeys
 */
export const stripeAdapter = new StripeAdapter({
  publicKey:
    readDemoKey(savedKeys.stripe) ||
    env.VITE_STRIPE_PUBLIC_KEY ||
    'pk_test_stripe_integrated_demo_key',
});

/**
 * Omise adapter instance
 * @see https://dashboard.omise.co/test/apikeys
 */
export const omiseAdapter = new OmiseAdapter({
  publicKey:
    readDemoKey(savedKeys.omise) ||
    env.VITE_OMISE_PUBLIC_KEY ||
    'pkey_test_omise_integrated_demo_key',
});
