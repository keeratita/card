# Vanilla JS API guide

`@keeratita/card/vanilla` is the framework-agnostic DOM binding of the card form library: `CardForm` (inline), `CardModal` (popover checkout), and the two searchable-dropdown widgets behind the country field. It has no peer dependencies and no runtime dependencies of its own — the entry ships as plain ESM and CJS, so it works in any bundler (Vite, webpack, esbuild, Rollup) or directly from a `<script type="module">` that imports the published build. Everything framework-specific is absent: one shared `src/core` pipeline (validation, formatting, submit lifecycle, combobox state machine) with this entry as a thin DOM layer over it.

## Installation

See the root [README](../README.md) for install and peer-dependency notes. From your app:

```ts
import { CardForm } from '@keeratita/card/vanilla';
import { StripeAdapter } from '@keeratita/card'; // adapters + core helpers live on the root entry
import '@keeratita/card/vanilla/styles.css'; // or styles.min.css
```

Both stylesheets are supported `exports` subpaths (`./vanilla/styles.css`, `./vanilla/styles.min.css`). The `node_modules/@keeratita/card/dist/vanilla/styles.min.css` deep path also works when you serve the package directory directly (the demos do that), but it is not an exports subpath.

## Quick start

### Inline `CardForm`

```ts
import { StripeAdapter } from '@keeratita/card';
import { CardForm } from '@keeratita/card/vanilla';

const form = new CardForm('#inline-payment-form', {
  adapter: new StripeAdapter({ publicKey: 'pk_test_your_stripe_key' }),
  preset: 'billing', // addressLine1, city, state, postalCode, country
  cardLabel: 'Visa Platinum',
  submitButtonText: 'Pay Now',
  onSubmit: async ({ token }) => {
    // token.id is the vault token — send it to your backend.
    // Verify/charge there; throw to roll the form back to its previous state.
    const res = await fetch('/api/charge', {
      method: 'POST',
      body: JSON.stringify({ tokenId: token.id }),
    });
    if (!res.ok) throw new Error('Transaction declined.');
  },
  onError: (error) => console.error(error.message),
});
```

The constructor renders into the container immediately. The container may be an `HTMLElement` or a CSS selector string; a selector that matches nothing throws `Container element not found: <selector>` at construction time.

### Checkout `CardModal`

```ts
import { OmiseAdapter } from '@keeratita/card';
import { CardModal } from '@keeratita/card/vanilla';

const checkout = new CardModal({
  adapter: new OmiseAdapter({ publicKey: 'pkey_test_your_omise_key' }),
  preset: 'us', // postalCode + country
  onSubmit: async ({ token }) => processPayment(token),
});

button.addEventListener('click', () => checkout.open());
```

The constructor mounts a hidden `.modal-overlay` on `document.body` (it contains a full `CardForm`); `open()` activates it, `close()` fades it out, `destroy()` removes it for good. The modal never auto-closes after a successful submit — the shopper dismisses it once they have seen the success panel.

## API reference

### `CardForm`

```ts
new CardForm(container: HTMLElement | string, options: CardFormOptions)
```

`CardFormOptions` (from the root entry's type surface):

| Option | Type | Required | Description |
| --- | --- | --- | --- |
| `adapter` | `PaymentGateway` | Yes | `StripeAdapter` or `OmiseAdapter` (public keys only) |
| `preset` | `CardFormPreset` | No | `'none' \| 'us' \| 'billing' \| 'contact'` (default `'none'`) |
| `fields` | `OptionalCardField[]` | No | Extra optional fields, merged with the preset's |
| `cardLabel` | `string` | No | Overrides the gateway text in the preview's top-right |
| `submitButtonText` | `string` | No | Submit label (default `'Pay Now'`) |
| `text` | `CardFormTextOverrides` | No | Additive copy overrides — see [Text overrides](#text-overrides--i18n) |
| `submitTimeoutMs` | `number` | No | Bound on the host `onSubmit` (default `60000`) — see [Submit lifecycle](#submit-lifecycle) |
| `onSubmit` | `(data: { token: Token }) => Promise<void> \| void` | No | Runs after tokenization; returned promises are awaited |
| `onError` | `(error: Error) => void` | No | Fires on validation failure, gateway failure, or host-callback failure |

Public members:

- `isSubmitting: boolean` (getter) — `true` while a tokenize request is in flight. Re-entrant submits (Enter key, double-click) are ignored meanwhile; `CardModal` uses this to block dismissals mid-payment.
- `destroy(): void` — removes every event listener, destroys the country autocomplete if present, and empties the container. Call it when the form is no longer needed (SPA route changes, re-mounts).

Behavior worth knowing:

- Live formatting (card number groups, `MM / YY` expiry, digits-only CVC), brand detection with the brand logo, and a brand-aware CVC length (3 digits; 4 for Amex) updated from the first keystroke.
- The 3D preview mirrors the fields and flips to the signature strip while CVC is focused.
- Every field validates on blur; typing clears the row's error state.
- On success the form locks: all inputs and the submit button are disabled, the number field is masked to its last four digits and made `readonly`, the CVC field is cleared, and the token status panel is filled and focused. There is no reset method — destroy and re-create to accept another payment.

### `CardModal`

```ts
new CardModal(options: CardFormOptions)
```

Takes the same `CardFormOptions` as `CardForm` (including `text` — its `modalCheckoutLabel` / `modalCloseLabel` entries name the dialog and its close button for screen readers). The inner form receives the options verbatim except `onSubmit`, which the modal wraps to await your callback.

Public members:

- `open(): void` — idempotent; re-opening after a teardown re-attaches the overlay. Records `document.activeElement` for focus restoration, hides body overflow (first open only, registry-tracked), attaches the Escape and focus-trap keydown listeners, and focuses the first form input (never the close button, so the first Enter press cannot dismiss the checkout).
- `close(): void` — programmatic close; unconditional, even mid-submit. Removes the overlay's active state, restores body overflow when it is the last open modal, restores focus to the opener, and tears the overlay out of the DOM once the fade ends (with a timer safety net).
- `destroy(): void` — terminal: removes the document-level listeners, closes, cancels any pending teardown, removes the overlay, and destroys the inner `CardForm`. The instance is not reusable afterwards.
- `getFormInstance(): CardForm` — the live form rendered inside the overlay (one payment form per overlay, verified by tests).

Dismissal paths: Escape, backdrop click, and the close button all route through an idle guard — they are ignored while `getFormInstance().isSubmitting` is true, because the vault request would keep running invisibly and the token may vault anyway (duplicate risk on retry). `close()`/`destroy()` stay unconditional.

Stacking: instances share a module-level registry. `body.style.overflow` is set on the first open and restored only after the last modal closes; each instance tracks its own overlay, focus restore, and listeners independently.

> `closeAllModals()` exists in the source as a test helper marked `@internal`; it is **not** re-exported from `@keeratita/card/vanilla` and is not part of the public API.

### `AutocompleteDropdown`

The iOS-styled searchable combobox behind the country field — reusable for any list. Exported with the types `AutocompleteOption` and `AutocompleteDropdownConfig`.

```ts
import { AutocompleteDropdown, type AutocompleteOption } from '@keeratita/card/vanilla';

const dropdown = new AutocompleteDropdown({
  container: '#my-dropdown',
  options: [
    { value: 'apple', label: 'Apple', icon: '🍎' },
    { value: 'banana', label: 'Banana', icon: '🍌' },
  ],
  placeholder: 'Select a fruit...',
  searchPlaceholder: 'Search fruits...',
  noResultsText: 'No results found',
  onSelect: (value, option) => console.log(value, option),
});
```

`AutocompleteOption`: `{ value: string; label: string; icon?: string; customRender?: (option) => string }`.

`AutocompleteDropdownConfig`:

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `container` | `HTMLElement \| string` | — | Container element or selector (required; throws if a selector matches nothing) |
| `options` | `AutocompleteOption[]` | — | Dropdown options (required) |
| `onSelect` | `(value: string, option: AutocompleteOption) => void` | — | Selection callback (required) |
| `placeholder` | `string` | `'Select...'` | Trigger placeholder |
| `searchPlaceholder` | `string` | `'Search...'` | Search input placeholder |
| `noResultsText` | `string` | `'No results found'` | Empty-state text |
| `maxHeight` | `number` | `300` | Maximum results height in px |
| `showIcons` | `boolean` | `true` | Render option icons/emojis |
| `includeValuePrefixMatch` | `boolean` | `true` | Also match `value`s on prefix/contains. Set `false` for short codes so a partial query never surfaces unrelated items (the country binding sets it `false`) |
| `text` | `CardFormTextOverrides` | — | Additive copy overrides for the widget's own strings |
| `searchAriaLabel` | `string` | `'Search options'` | The search input's accessible name |

Public methods:

| Method | Behavior |
| --- | --- |
| `setValue(value)` | Selects the option whose `value` matches; writes its `label` to the trigger. Unknown values are a no-op |
| `getValue()` | The trigger's current text (the selected option's label, or `''`) |
| `getSelectedOption()` | The selected `AutocompleteOption`, or `undefined` |
| `updateOptions(options)` | Replaces the full option list and re-renders |
| `refreshOptions()` | Re-renders from the current list |
| `destroy()` | Detaches all listeners and removes both the trigger wrapper and the body-level dropdown panel |

**`onSelect` contract:** fires exactly once per selection (Enter on a highlighted row, or a click) with the option's `value` and the option object. The widget then writes the label to the trigger, closes, and returns focus to the trigger — so a following Tab lands on the next field, not `<body>`. Selection is keyed by label on read-back (`getSelectedOption` matches `input.value` against option labels), so `setValue` takes a `value`, not a label.

Mechanics: the results panel is appended to `document.body` with `position: fixed` (z-index 9999) so no parent `overflow: hidden` can clip it; it repositions (rAF-coalesced) on window resize/scroll and flips above/below the trigger based on remaining viewport space. Outside-click (capture phase), resize, and scroll listeners exist only while the dropdown is open. Filtering is case-insensitive: label prefix matches first, then label contains; values match exactly unless `includeValuePrefixMatch` is on.

**Keyboard** (shared `comboboxKeyCommand` core — consumed keys get `preventDefault` + `stopPropagation`):

- Closed trigger: `ArrowDown` / `ArrowUp` / `Enter` / `Space` open the list; any bare printable key opens it with that character pre-applied as the filter.
- Open: `ArrowDown` / `ArrowUp` move the highlight (wraps at the ends), `Enter` selects the highlighted row, `Escape` closes (focus returns to the trigger when closing from the search box). `Enter` on the trigger with nothing highlighted closes the list; from the search box with nothing highlighted it is ignored.

`customRender(option)` output is inserted as trusted HTML — escape anything user- or API-controlled yourself (`sanitizeInput`/`escapeHtml` from the root entry).

### `CountryAutocomplete`

The country binding: wraps `AutocompleteDropdown` with the 244-country dataset (flag emoji icon, country-name label, ISO alpha-2 value, sorted alphabetically). Exported with the type `CountryAutocompleteConfig`.

```ts
import { CountryAutocomplete, type CountryAutocompleteConfig } from '@keeratita/card/vanilla';

const country = new CountryAutocomplete({
  container: '#country-field',
  onSelect: (countryCode, country) => {
    // countryCode: 'TH' — country: { code, name, emoji, dialCode? }
  },
});
```

Config: `container`, `onSelect: (countryCode: string, country: Country) => void` (required), plus optional `placeholder` (default `'Select a country...'`), `searchPlaceholder` (default `'Search countries...'`), `noResultsText` (default `'No countries found'`), `maxHeight`, and `text` overrides. Icons are always on and value matching is always exact-code (`includeValuePrefixMatch: false`) — typing `"t"` never surfaces Chad (`"TD"`).

Public methods: `setValue(countryCode)`, `getValue()` (the country name), `getSelectedCountry(): Country | undefined`, `refreshOptions()`, `destroy()`. `onSelect` fires only for codes that resolve in the dataset. There is no `updateOptions` — the country list is fixed.

`CardForm` renders this widget itself for the `country` optional field (with a hidden value input holding the ISO code); use `CountryAutocomplete` directly only when you build your own field markup.

## Submit lifecycle

The submit pipeline is shared across all three bindings (`src/core/form/submit.ts`): **validate → build → tokenize → await host callback → scrub → report**. The vanilla binding renders each phase:

| Phase | Trigger | What the form does |
| --- | --- | --- |
| `invalid` | Client-side validation fails on submit | Restores the button, shows the validation summary (`role="alert"` region), moves focus to the first invalid field |
| `tokenizing` | Pipeline started, vault call in flight | Hides prior errors, sets `aria-busy="true"` on the form, disables the button, shows the spinner, button reads *"Tokenizing card..."* |
| `processing` | Token vaulted; host `onSubmit` running | Button reads *"Processing Payment..."* while the busy state stays up |
| `failed` | Tokenize rejected, or `onSubmit` rejected/timed out | Restores the button, shows the error message, shakes the field list (skipped under reduced motion) |
| `success` | Host callback resolved | Hides the spinner, swaps the button to a success check, disables every input and button, fills the token status panel (gateway, brand, token ID, masked summary of the optional fields), moves focus to it |

**The double-loading contract.** `onSubmit` receives `{ token }` (`{ id, gateway, raw }`) and its returned promise — including cross-realm thenables — is awaited while the form stays locked. Your backend can verify or charge before the form unlocks; a synchronous `onSubmit` simply skips the wait.

**Throwing in `onSubmit` rolls back.** A rejection (or a throw) produces the `failed` phase: `onError` fires, the error message renders, and the button is re-enabled. The scrub is deliberately skipped on failure — the PAN is not masked and the CVC is not cleared — so the shopper can correct and retry with the same card data.

**`submitTimeoutMs`.** Bounds only the host-callback wait (default `60000` ms). A hung backend surfaces as a `failed` phase with the timeout copy on `onError` instead of parking the form in `processing` forever. The token already exists at that point, so make your backend idempotent (or treat the timeout as "verify before retrying"). The vault call itself has its own bound: a single 30 s fetch timeout inside the adapters.

**Re-entrancy.** While a tokenize request is in flight (`isSubmitting === true`), further submit events are dropped — no duplicate charges from Enter/double-click.

### Error taxonomy (`onError`)

`onError` receives an `Error`; branch programmatically on `error.code` instead of matching message strings:

| Code | Class | Meaning |
| --- | --- | --- |
| `https_required` | `PaymentGatewayError` | Tokenize ran on an insecure (`http://`) origin — `localhost`/`127.0.0.1` are exempt |
| `request_timeout` | `NetworkError` | The vault fetch aborted on its timeout (the request may have reached the vault — retry semantics differ) |
| `network_error` | `NetworkError` | Other fetch/connection failure |
| `validation_error` | `ApiValidationError` | Client-side validation gate failure (message: the `validationError` copy) |
| *(gateway's own code)* | `ApiValidationError` | A failed vault response — carries the gateway's error code (or `tokenization_failed`), with `status` and `raw` attached |

Non-`Error` rejection values are wrapped in a generic `Error` (the `paymentFailed` copy) with the original value on `cause`. Adapters also throw at construction for anything but publishable keys: Stripe requires `pk_test_…`/`pk_live_…`, Omise `pkey_test_…`/`pkey_live_…` — secret (`sk_…`, `skey_…`) and restricted (`rk_…`) keys never reach the browser.

## Presets & optional fields

`PRESET_FIELDS` (the source of truth):

| Preset | Adds |
| --- | --- |
| `'none'` (default) | Nothing beyond card number, expiry, CVC, cardholder name |
| `'us'` | `postalCode` (labeled "ZIP Code"), `country` |
| `'billing'` | `addressLine1`, `city`, `state`, `postalCode`, `country` |
| `'contact'` | `email`, `phone` |

The `fields` option adds explicit optional fields on top of the preset's set (deduplicated; preset fields first; unrecognized names are ignored). Valid field names: `addressLine1`, `addressLine2`, `city`, `state`, `postalCode`, `country`, `phone`, `email`.

Rules:

- **Every rendered field is required except `addressLine2`** — it is in the always-optional set: no `required` attribute, `aria-required="false"`, and it never fails validation when empty. It is opt-in everywhere (`fields: ['addressLine2']`); no preset includes it.
- The `country` field renders the `CountryAutocomplete` widget plus a hidden value input carrying the ISO code — not a plain text input.
- Optional-field rows are inserted above the cardholder row, in resolution order.
- On success, every active optional field appears in the status panel summary, masked.

## Validation

- **Per-field, on blur.** Every field validates under its core name when it loses focus (country validates its hidden value input and mirrors `aria-invalid` onto the visible widget input). Failure adds `.invalid` to the row, sets `aria-invalid="true"` on the input, and fills the row's error span (`#card-<field>-error`) with the field's message via `getFieldErrorMessage`.
- **Error icon + tooltip.** Each row carries a purely decorative warning icon (`aria-hidden`); the error span doubles as a glass tooltip that appears on icon hover (mouse) or row focus-within (keyboard). The screen-reader contract is the input's `aria-invalid` + `aria-describedby` to the span — the icon is never a focusable affordance.
- **Clearing.** Typing in a field removes its row's invalid state immediately.
- **Submit gate.** Submitting validates every field (including optional ones); any failure produces the `invalid` phase described above — summary copy plus focus on the first invalid field — and `onError` receives an `ApiValidationError` with code `validation_error`.
- **Programmatic validation.** `validateField(field, value, { cardNumber })` → `{ isValid, errorCode }` and `getFieldErrorMessage(field)` are exported from the root entry (`@keeratita/card`). Error codes: `invalidCardNumber`, `invalidExpiry`, `invalidCvc`, `invalidName`, `invalidEmail`, `invalidPhone`, `invalidPostalCode`, `invalidCountry`, `invalidField`. Unknown field names pass when non-empty; always-optional fields always pass. CVC length is brand-aware (the form's own input `maxLength` tracks the detected brand).
- The form element is `novalidate` — native bubbles never fire; the library owns all error reporting.

## Text overrides / i18n

The `text` option is **additive**: any subset of the shipped English copy (`CARD_FORM_TEXT_EN`, exported from the root entry) merged over the defaults once, at construction. Anything you do not override keeps the shipped string. Function entries (`optionsFound`, `countriesFound`, `noCountriesFound`) keep their signatures.

```ts
import { CARD_FORM_TEXT_EN, StripeAdapter } from '@keeratita/card';
import { CardForm } from '@keeratita/card/vanilla';

const form = new CardForm('#checkout', {
  adapter: new StripeAdapter({ publicKey: 'pk_test_your_stripe_key' }),
  preset: 'billing',
  text: {
    paymentMethod: 'Zahlungsart',
    cardNumber: 'Kartennummer',
    submitDefault: 'Jetzt zahlen',
    tokenizing: 'Karte wird tokenisiert...',
    processing: 'Zahlung wird verarbeitet...',
    paymentSuccess: 'Zahlung erfolgreich!',
    validationError: 'Bitte Eingaben prüfen.',
    modalCheckoutLabel: 'Karten-Checkout', // used by CardModal's dialog
  },
  onSubmit: async ({ token }) => charge(token.id),
});
```

The same overrides flow through:

- `CardForm` — section header, core-field labels/placeholders, preview placeholders, button copy, the validation summary, and the success panel's labels.
- `CardModal` — the dialog's `aria-label` (`modalCheckoutLabel`) and close-button label (`modalCloseLabel`), plus everything the inner form renders.
- `AutocompleteDropdown` / `CountryAutocomplete` — their own placeholders, empty-state text, aria-labels, and result-count announcements (`optionsFound`).

Two surfaces render the shipped copy regardless of `text` overrides:

- **Optional-field labels and placeholders** come from the field metadata table (`OPTIONAL_FIELD_TEXT_EN`, plus the ZIP-code label for the `us` preset).
- **Per-field validation messages** — `getFieldErrorMessage` (also a root export) reads the shipped message table directly, so `invalidCardNumber` and friends stay in English.

If you need full localization of those rows, override them in your own DOM/CSS layer after construction (the error spans are plain `#card-<field>-error` nodes).

## Styling & theming

Import the compiled stylesheet once per app:

```ts
import '@keeratita/card/vanilla/styles.css'; // or styles.min.css
```

Every class is plain CSS you may override. The intended theming path is the `--kg-*` token set: override tokens on a scope class instead of chasing individual rules. The sheet ships `.kg-theme-light` / `.kg-theme-dark` scopes; add your own:

```css
.my-brand {
  --kg-accent: #7c3aed;
  --kg-cta-bg: #7c3aed;
  --kg-danger: #dc2626;
  --kg-radius-card: 12px;
  --kg-duration-modal: 0.2s; /* the modal teardown timer reads the computed fade */
}
```

Token groups (see `src/vanilla/styles.scss`): colors and contrast pairs (`--kg-accent`, `--kg-cta-bg/-fg`, `--kg-danger`, `--kg-success`, `--kg-text*`), surfaces and glass (`--kg-surface`, `--kg-panel`, `--kg-modal-bg`, `--kg-scrim`, `--kg-blur-*`), geometry (`--kg-radius-card/-panel/-modal/-container/-pill`), type (`--kg-font`, `--kg-font-mono`), motion (`--kg-duration-fast/-modal/-flip`, `--kg-ease-*`), and `--kg-z-modal`. The stylesheet honors `prefers-reduced-motion` for its own transitions/animations; script-driven motion (the failure shake, smooth scrolls) is gated in code.

The components remain functional and accessible without the stylesheet — screen-reader-only text (the dropdown's result-count live region) is hidden with inline styles, not only the class.

## Accessibility

**Form.** Labels are associated with every input (`for`/`id`); inputs carry `aria-required`, `aria-invalid`, and `aria-describedby` pointing at their error span. The form has an accessible name; the error summary is `role="alert"` + `aria-live="assertive"`; the form gets `aria-busy="true"` during tokenization (the disabled button alone would drop focus silently); the success status panel is `role="status"` + `tabindex="-1"` and receives focus on success, so completion is announced and focus never falls to `<body>`. Failed submits move focus to the first invalid field.

**Dropdown / combobox.** The trigger is a disclosure control (`role="button"`, `aria-haspopup="listbox"`, `aria-expanded`; `aria-controls` is advertised only while the list exists, so the IDREF never points at a hidden subtree). While open, the focused search input is the single `role="combobox"` and owns `aria-activedescendant`, pointing at the highlighted row's stable id. Rows are `role="option"` with `aria-selected`, `aria-setsize`, `aria-posinset`, and `aria-label`. A polite `role="status"` live region announces the result count (or the no-results copy). Opening scrolls the highlighted row into view; highlight moves touch only the two affected rows.

**Modal.** `role="dialog"` + `aria-modal="true"` + an accessible name; focus trap wraps Tab/Shift+Tab across enabled focusables only (the submit button is excluded while disabled mid-tokenization), pulls focus back in if it escaped to `<body>`, and neutralizes itself if the overlay is detached from the document. Escape closes when idle; the opener's focus is restored on close; the first form input is focused on open.

**Reduced motion.** The stylesheet's `@media (prefers-reduced-motion: reduce)` covers declarative animation; the WAAPI shake and `scrollIntoView({ behavior: 'smooth' })` calls check `matchMedia` in code and degrade to instant.

## Pitfalls

- **`destroy()` is mandatory on teardown.** `CardForm.destroy()` removes every listener, destroys the country autocomplete, and empties the container. For standalone `AutocompleteDropdown` / `CountryAutocomplete`, remember the results panel lives on `document.body` — without `destroy()` it leaks a body-level node even when closed. `CardModal.destroy()` is terminal (overlay removed, inner form destroyed); a merely `close()`d modal stays reusable — the instance re-attaches its overlay on the next `open()`.
- **Don't construct a modal per click.** Build one `CardModal`, then `open()`/`close()` it. Construction mounts the overlay immediately (hidden until `.active`).
- **Dismissals are blocked mid-submit — by design.** Escape, backdrop click, and the close button are ignored while `isSubmitting` is true; the vault request would otherwise keep running invisibly and the token may vault anyway (duplicate risk on retry). Programmatic `close()`/`destroy()` are unconditional.
- **Orphan guards.** A modal whose overlay leaves the document by host-page teardown (`body.innerHTML = ''`) neutralizes its stale document-level keydown listeners on the next keydown instead of intercepting keys meant for the live page.
- **Container selectors must exist before construction.** `new CardForm('#missing', …)` throws `Container element not found: #missing` immediately; mounting into a missing container fails loudly by design.
- **Stacked modals share the overflow registry.** `body.style.overflow` is restored only after the last open modal closes — if you manipulate body overflow yourself alongside modals, expect the library to override it while a modal is open.
- **`submitTimeoutMs` bounds only your callback.** The vault call has its own 30 s fetch timeout; the option governs how long your `onSubmit` may run before the form declares failure and re-enables.
- **After success the inline form is locked** (inputs disabled, number masked, CVC cleared) and there is no reset method — destroy and re-create it for the next payment.
- **`customRender` output is trusted HTML.** Escape user- or API-controlled data before returning it from a row renderer.
- **Public keys only.** Adapter constructors enforce the `pk_`/`pkey_` allowlist and throw for secret/restricted keys; tokenization also refuses insecure origins (`https_required`).

---

[README](../README.md) · [React](react.md) · [Angular](angular.md)
