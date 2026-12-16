// NOTE: Always use your public key (pk_...) — never expose secret keys (sk_...)
//
// Key resolution: the ⚙️ API Keys menu (localStorage, shared with the
// vanilla and Angular examples) wins over VITE_* env vars, which win over
// the built-in mock keys. Saving through the menu reloads the page, so
// these module-level instances always hold the active keys.

import { StripeAdapter, OmiseAdapter } from '@keeratita/card';
import { loadDemoKeys, readDemoKey } from './demo-keys';

const savedKeys = loadDemoKeys();

/** @see https://dashboard.stripe.com/test/apikeys */
export const stripeAdapter = new StripeAdapter({
  publicKey:
    readDemoKey(savedKeys.stripe) ||
    import.meta.env.VITE_STRIPE_PUBLIC_KEY ||
    'pk_test_stripe_integrated_demo_key',
});

/** @see https://dashboard.omise.co/test/apikeys */
export const omiseAdapter = new OmiseAdapter({
  publicKey:
    readDemoKey(savedKeys.omise) ||
    import.meta.env.VITE_OMISE_PUBLIC_KEY ||
    'pkey_test_omise_integrated_demo_key',
});
