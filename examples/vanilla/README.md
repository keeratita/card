# Vanilla JavaScript Integration Examples

This directory contains the vanilla JavaScript example for the `@keeratita/card`
package — a self-contained playground for the `CardForm` (inline) and
`CardModal` (checkout dialog) components, driven by a developer control panel
(gateway, preset, labels, and per-field toggles).

## Prerequisites

The page loads the **compiled library** directly from `dist/` via ES modules,
so build the package first from the repo root:

```bash
npm install
npm run build
```

## Running the Example

The example is a static page — no bundler required. From the repo root:

```bash
npm run demo
```

This serves the repository with `http-server` and opens
`http://localhost:3000/examples/vanilla/index.html`.

> Re-run `npm run build` after changing library source; the page consumes
> `dist/`, not `src/`.

## Views

The example shares the same shell as the React and Angular examples
(sidebar + categorized home grid), styled by `examples/shared/example-shell.css`.

### Intro

Landing page with a card grid linking to the two demos.

### Inline Card Form

Mounts `CardForm` from `@keeratita/card/vanilla` directly into the page,
inside a translucent content card.

### Modal Checkout

Creates a `CardModal` and opens it from a checkout button.

In every demo view, the **Developer Control Panel** above the form switches
between the Stripe and Omise adapters, applies presets (US / billing /
contact), overrides the card label and submit-button text, and toggles
individual optional fields.

## Demo Keys & Environment

The recommended way is the **⚙️ API Keys** menu at the bottom of the sidebar:
enter your Stripe publishable key (`pk_test_…`) and/or Omise public key
(`pkey_test_…`), hit **Save & reload**, and real tokenization runs against
the vault. Keys persist in `localStorage` (shared with the React and Angular
examples on the same origin); empty fields fall back to built-in mock keys,
and **Clear** restores them.

For headless/CI use the static demo also honors `VITE_STRIPE_PUBLIC_KEY` /
`VITE_OMISE_PUBLIC_KEY` — but note the static page (`npm run demo`) has no
bundler, so `import.meta.env` does not exist and `.env` files are never
read; the env-var path applies only when you serve the page through a
bundler (e.g. copied into a Vite app). The API Keys menu works either way.

⚠️ **Only public keys may ever go into `.env`.** Secret keys
(`sk_…` Stripe, `skey_…` Omise) must never be placed in env vars or any frontend
config — everything bundled for the browser is visible to users. The adapters
reject secret-looking keys at construction, and tokenization happens
client-side only, so secret keys are never needed anywhere in this app.

## Library Reference

The example imports the built bundle paths directly (`../../dist/...`) because
it is served statically without a package resolver. In your own app, install
the published package and use the exported subpaths:

```bash
npm install @keeratita/card
```

```javascript
import { StripeAdapter } from '@keeratita/card';
import { CardForm, CardModal } from '@keeratita/card/vanilla';
import '@keeratita/card/vanilla/styles.css';
```
