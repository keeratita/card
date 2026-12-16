# Angular Integration Examples

This directory contains Angular integration examples for the `@keeratita/card` package.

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

### Using Angular CLI

From the repo root, start the development server for this workspace:

```bash
npm run start -w @keeratita/card-angular-examples
```

(Or use the convenience script that builds the library first: `npm run demo:angular`.)

Open your browser to `http://localhost:4201` (the dev-server port configured
in `angular.json`).

## Demo Keys & Environment

The recommended way is the **⚙️ API Keys** menu at the bottom of the sidebar:
enter your Stripe publishable key (`pk_test_…`) and/or Omise public key
(`pkey_test_…`), hit **Save & reload**, and real tokenization runs against
the vault. Keys persist in `localStorage` (shared with the Vanilla and React
examples on the same origin); empty fields fall back to built-in mock keys,
and **Clear** restores them.

**The Angular CLI reads no `.env` files** — `VITE_*` variables only apply
if you bundle this example through Vite (e.g. copied into a Vite app,
where `import.meta.env` is defined). As a last resort for scripted setups,
edit the fallback constants in `src/shared/adapters.ts`.

⚠️ **Only public keys may ever go into `.env`.** Secret keys
(`sk_…` Stripe, `skey_…` Omise) must never be placed in env vars or any frontend
config — everything bundled for the browser is visible to users. The adapters
reject secret-looking keys at construction, and tokenization happens
client-side only, so secret keys are never needed anywhere in this app.

## Examples

### 1. Basic Card Form (`basic-card-form.component.ts`)

A simple implementation showing the basic card form integration with Angular reactive forms.

### 2. Form with Presets (`form-with-presets.component.ts`)

Demonstrates how to use different form presets (US, billing, contact) and customize validators.

### 3. Standalone Directives (`directives-demo.component.ts`)

Shows how to use the input masking directives (CardNumberDirective, CardExpiryDirective, CardCvcDirective) for real-time formatting.

### 4. Custom Validators (`custom-validators.component.ts`)

Example of implementing custom validation logic alongside the built-in validators.

### 5. Multi-Step Checkout (`multi-step-checkout.component.ts`)

A complete multi-step checkout flow with card details, billing address, and order summary.

### 6. Custom Styling & Theming (`with-custom-styling.component.ts`)

`CountrySelectComponent` consumes the same `--kg-*` token layer as the stylesheet, so one wrapper class (`.kg-theme-light` / `.kg-theme-dark`) or a `:root` token override retimes the whole Angular form at once. The component stays self-contained — it renders correctly without the shared stylesheet import. Full token reference: the token declarations in `src/vanilla/styles.scss`; the root README's Stylesheet section covers the override pattern. This file backs the app's three hand-built looks — Dark Theme, Corporate, and Minimal.

### 7. CardSubmit Service (`card-submit-demo.component.ts`)

The injection-token based submit service: provide the gateway and host callbacks through `CARD_SUBMIT_CONFIG`, inject `CardSubmit`, and drive any reactive form from its signals (`state`, `isSubmitting`, `isSuccess`, `token`, `error`). The service owns the submit sequence — validate → build → tokenize → await host → report — so components stop hand-rolling it; `createCardFormGroup` stays exactly as it was. The demo also shows the caller-owns-values contract: after a successful vault, the component clears its own form.

### 8. Omise Adapter (`with-omise-adapter.component.ts`)

Integration with the Omise payment gateway: the same reactive form running against `vault.omise.co` with an `OmiseAdapter` and a `pkey_test_…` public key. Vault tokens are single-use and expire within minutes, so the demo consumes them immediately.

### 9. Live Card Preview (`with-card-preview.component.ts`)

Real-time card preview as users enter details.

### 10. Flip Card Demo (`flip-card-demo.component.ts`)

Interactive 3D flip card animation with brand detection.

### 11. Country Dropdown (`country-dropdown-demo.component.ts`)

Searchable country selection with flags and dial codes — the `kg-country-select` component over the shared 244-country dataset.

## Library Reference

All examples import from the package's public subpaths — nothing in this
example reaches into the `dist` folder with relative paths:

```typescript
import { createCardFormGroup, creditCardValidator, expiryValidator } from '@keeratita/card/angular';
import { StripeAdapter } from '@keeratita/card';
```

In this workspace the package resolves to the repo itself (`"@keeratita/card":
"file:../.."`), so the examples consume whatever `npm run build` last produced.
In your own app, install the published package:

```bash
npm install @keeratita/card
```

## Module Setup

All library components and directives are **standalone** — shipped with an
explicit `standalone: true` flag so consumer AOT builds can resolve them — so
import them directly into your component's `imports` — no NgModule wiring
required:

```typescript
import { Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { CardNumberDirective, CardExpiryDirective, CardCvcDirective } from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, CardNumberDirective, CardExpiryDirective, CardCvcDirective],
  template: `
    <input type="text" kgCardNumber placeholder="•••• •••• •••• ••••" />
    <input type="text" kgCardExpiry placeholder="MM/YY" />
    <input type="password" kgCardCvc placeholder="•••" />
  `,
})
export class YourComponent {}
```

> Note: do **not** list standalone directives in an NgModule `declarations`
> array (that fails compilation with NG9110).
