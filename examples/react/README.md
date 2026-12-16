# React Integration Examples

This directory contains React integration examples for the `@keeratita/card` package.

## Prerequisites

This example is an **npm workspace** of the root package — install dependencies
once from the repo root (there is no per-example lockfile, and you should not
run `npm install` inside this directory):

```bash
npm install
```

Before running the example, build the library so `dist/` is up to date:

```bash
npm run build
```

## Running the Examples

### Using Vite (Recommended)

From the repo root, start the development server for this workspace:

```bash
npm run dev -w @keeratita/card-react-examples
```

(Or use the convenience script that builds the library first: `npm run demo:react`.)

Open your browser to `http://localhost:3001` (the port configured in
`vite.config.js`).

## Demo Keys & Environment

The recommended way is the **⚙️ API Keys** menu at the bottom of the sidebar:
enter your Stripe publishable key (`pk_test_…`) and/or Omise public key
(`pkey_test_…`), hit **Save & reload**, and real tokenization runs against
the vault. Keys persist in `localStorage` (shared with the Vanilla and
Angular examples on the same origin); empty fields fall back to built-in
mock keys, and **Clear** restores them.

For headless/CI use, the Vite dev server also honors env vars (the menu
wins over these):

- `VITE_STRIPE_PUBLIC_KEY` — your Stripe **publishable** key (`pk_test_…` / `pk_live_…`)
- `VITE_OMISE_PUBLIC_KEY` — your Omise **public** key (`pkey_test_…` / `pkey_live_…`)

⚠️ **Only public keys may ever go into `.env`.** Secret keys
(`sk_…` Stripe, `skey_…` Omise) must never be placed in env vars or any frontend
config — everything bundled for the browser is visible to users. The adapters
reject secret-looking keys at construction, and tokenization happens
client-side only, so secret keys are never needed anywhere in this app.

## Examples

All example components live under `src/` (Vite single-page app — see `main.jsx`):

### 1. Basic Card Form (`src/basic/basic-card-form.tsx`)

A simple implementation showing the pre-built `CardForm` component with default settings.

### 2. Custom Form with Presets (`src/forms/custom-form-with-presets.tsx`)

Demonstrates how to use different form presets (US, billing, contact) and customize the form fields.

### 3. Modal Checkout (`src/checkout/`)

`modal-checkout.tsx` shows a modal-based checkout flow; `multi-step-checkout.tsx` is a complete
multi-step flow with billing address and order summary.

### 4. Form with Custom Validation (`src/forms/form-with-custom-validation.tsx`)

Example of integrating custom validation logic and error handling.

### 5. Omise Adapter (`src/adapters/with-omise-adapter.tsx`)

The same form running against the Omise vault: a `pkey_test_…` public key
selects `OmiseAdapter`, and tokens are single-use — the demo consumes them
immediately.

### 6. Component showcase (`src/features/`)

Individual feature demos: card preview, flip card, directives, and country dropdown.

### 7. Themes (`src/themes/`)

Four ways to theme the form:

- **Refined Glass (`refined-glass.tsx`)** — the library's own `CardForm`,
  restyled through the token set: a `.kg-theme-light` wrapper overrides the
  `--kg-*` custom properties for its subtree (no custom component CSS).
  This is the faithful answer to "make it match my design system" — the
  token declarations in `src/vanilla/styles.scss` are the full reference;
  the root README's Stylesheet section covers the override pattern.
- **Dark / Corporate / Minimal** — hand-built looks over
  `useCardForm` with inline-styled inputs. They bypass the library
  stylesheet by design, showing how far you can go without it.

## Library Reference

Every example imports from the built package entry points — unless you rewire them, do
**not** copy the relative `../../dist/...` paths from older versions of this README; use the
exported subpaths:

```typescript
import { CardForm, CreditCardPreview, useCardForm } from '@keeratita/card/react';
import { StripeAdapter } from '@keeratita/card';
```