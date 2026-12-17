# Angular

Reactive-forms integration for [@keeratita/card](../README.md) — secure credit-card input with direct browser-to-vault tokenization (Stripe / Omise REST), built on Angular's modern signal APIs.

- **Peer dependencies:** `@angular/core` and `@angular/forms` `>=21.0.0` (both declared optional). The entry uses signal `input()`/`output()`, `computed()`, `inject()`, standalone components, and `@if`/`@for` control flow.
- **Compilation model:** the `/angular` entry ships **compiled Angular metadata** — the library is built with `ngtsc` partial compilation (APF), and your app's toolchain (Angular CLI / `ngc`) completes the compilation against it. Do not consume `@keeratita/card/angular` through a plain TS/esbuild pipeline.
- **Headless core:** formatting, validation, and the submit pipeline live in the framework-agnostic core; the Angular surface is a thin set of directives, one component, form-group factories, and an injectable submit service.

```ts
import { createCardFormGroup, CardNumberDirective } from '@keeratita/card/angular';
import { StripeAdapter } from '@keeratita/card'; // adapters live on the root entry
```

## Installation

```bash
npm install @keeratita/card
```

`@angular/core` and `@angular/forms` are optional peer dependencies — install them with your app (the versions above are the supported range).

### Stylesheet

The compiled stylesheet ships at two `exports` subpaths. In a bundled Angular app, import it from TypeScript:

```ts
// main.ts (or any entry component)
import '@keeratita/card/vanilla/styles.css';      // or styles.min.css
```

Or register the file path in `angular.json`:

```json
{
  "projects": {
    "your-app": {
      "architect": {
        "build": {
          "options": {
            "styles": ["node_modules/@keeratita/card/dist/vanilla/styles.min.css"]
          }
        }
      }
    }
  }
}
```

The library works without the stylesheet — `CountrySelectComponent` carries its own inline styles, and screen-reader-only text is hidden with inline styles, not a class. See [Styling & theming](#styling--theming).

## Quick start

A standalone component with reactive forms, the formatting directives, and a preset-driven form group:

```ts
import { Component, signal } from '@angular/core';
import { ReactiveFormsModule, FormGroup } from '@angular/forms';
import {
  createCardFormGroup,
  updateCardFormGroup,
  CardNumberDirective,
  CardExpiryDirective,
  CardCvcDirective,
} from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  standalone: true,
  imports: [ReactiveFormsModule, CardNumberDirective, CardExpiryDirective, CardCvcDirective],
  template: `
    <form [formGroup]="form">
      <input type="text" kgCardNumber formControlName="number"
             placeholder="•••• •••• •••• ••••" />
      <input type="text" kgCardExpiry formControlName="expiry"
             placeholder="MM / YY" />
      <input type="password" kgCardCvc [cardNumber]="number" formControlName="cvc"
             placeholder="•••" />
      <input type="text" formControlName="name" placeholder="Full Name" />

      @if (showBilling()) {
        <input type="text" formControlName="postalCode" placeholder="12345" />
        <!-- kg-country-select goes here — see API reference -->
      }
    </form>
  `,
})
export class CheckoutComponent {
  readonly form: FormGroup = createCardFormGroup({ preset: 'us' });
  readonly showBilling = signal(true);

  // Bind the brand source for the CVC directive (Amex = 4 digits, else 3).
  get number(): string {
    return this.form.get('number')?.value ?? '';
  }

  // Switch presets in place — never replace the FormGroup reference (see Pitfalls).
  toggleBilling(): void {
    this.showBilling.update((v) => !v);
    updateCardFormGroup(this.form, {
      preset: this.showBilling() ? 'us' : 'none',
      resetValues: true,
    });
  }
}
```

Key facts:

- `createCardFormGroup` **always creates every control** (the four core fields plus all eight optional ones). The preset only decides which optional controls carry `Validators.required` — so `@if`-hiding a field never triggers "Cannot find control".
- The directives format the DOM input in place on every `input` event (brand grouping, caret restoration, `MM / YY` layout, brand-bound CVC length). The formatted value is what the bound `formControlName` control receives.
- Submission is a separate concern — see [Submit lifecycle](#submit-lifecycle--error-taxonomy) for the `CardSubmit` service that owns validate → build → tokenize → await-host → report.

## API reference

Everything below is exported from `@keeratita/card/angular`. The entry also re-exports `COUNTRIES`, the `Country` type, `formatCardNumber`, and `formatExpiry` from the root/core surface.

### Form groups — `createCardFormGroup`, `updateCardFormGroup`, `disposeCardFormGroup`

```ts
function createCardFormGroup(config?: CardFormGroupConfig): FormGroup<CardFormControls>;
function updateCardFormGroup(group: FormGroup<CardFormControls>, config?: UpdateCardFormGroupConfig): void;
function disposeCardFormGroup(group: FormGroup<CardFormControls>): void;

interface CardFormGroupConfig {
  preset?: CardFormPreset;            // 'none' | 'us' | 'billing' | 'contact' (default 'none')
  fields?: OptionalCardField[];       // explicit opt-in fields, merged with the preset
}

interface UpdateCardFormGroupConfig extends CardFormGroupConfig {
  resetValues?: boolean;              // also clear the optional controls' values
}
```

- **`createCardFormGroup`** builds a `FormGroup` with twelve controls: `number`, `expiry`, `cvc`, `name` (each `required` + its structural validator) and `addressLine1`, `addressLine2`, `city`, `state`, `postalCode`, `country`, `email`, `phone` (all present; `required` only when active — see [Presets](#presets--optional-fields)). It also subscribes to `number.valueChanges` and re-runs the CVC validator, so the CVC length constraint follows the brand as you type; the re-validation propagates with `emitEvent: false`, so the group's status follows the CVC control's validity without event-ordering races.
- **`updateCardFormGroup`** re-applies required/format validators in place when the preset or field list changes. Prefer it over recreating the group: replacing the `FormGroup` reference makes `FormGroupDirective` tear down and rebuild every `formControlName` binding in the same change-detection pass as signal-driven `@if` blocks, which produces "Cannot find control" errors during the transition.
- **`disposeCardFormGroup`** releases the CVC cross-validation subscription (tracked per group in a `WeakMap`). Call it when you destroy the component that owns the group.

Supporting types: `CardFormGroupValue` (the value shape — all twelve keys; optional fields are `string | null`) and `CardFormControls` (the `FormControl<string | null>` map type).

### Validators

All eight are factory functions returning an Angular `ValidatorFn`. They share one contract:

- **Empty values pass** — presence is owned by `Validators.required`, which `createCardFormGroup` binds for you.
- Structural checks delegate to the core `validateField` table, so a value gets the same verdict in every binding.
- Failures produce a **static descriptor** — `{ [legacyKey]: true, [coreErrorCode]: true }`. The raw value (PAN, CVC) is never echoed into `control.errors`, because consumers commonly serialize errors into logging/analytics. Branch on the stable core code (`invalidCardNumber`, `invalidExpiry`, `invalidCvc`, `invalidName`, `invalidEmail`, `invalidPhone`, `invalidPostalCode`, `invalidCountry`).

```ts
creditCardValidator(): ValidatorFn        // Luhn over the cleaned digits — legacy key `creditCard`
expiryValidator(): ValidatorFn            // real, non-expired date; accepts MMYY / MM/YYYY shapes — `expiryInvalid`
cvcValidator(cardNumberControlPath?: string): ValidatorFn  // 3 or 4 digits per brand — `cvcInvalid`
cardholderNameValidator(): ValidatorFn    // non-empty name — `cardholderNameInvalid`
emailValidator(): ValidatorFn             // email format — `emailInvalid`
phoneValidator(): ValidatorFn             // phone format — `phoneInvalid`
postalCodeValidator(): ValidatorFn        // postal/ZIP format — `postalCodeInvalid`
countryValidator(): ValidatorFn           // ISO country code format — `countryInvalid`
```

`cvcValidator` takes the path of the card-number control, resolved from the **form root** (`control.root.get(path)`), for brand-aware length checks: `cvcValidator('number')` (the default wiring inside `createCardFormGroup`). An unreachable path degrades gracefully to "no cross-validation".

For hand-built form groups, compose these with `Validators.required` yourself; `createCardFormGroup` does it for you.

### Directives

| Directive | Selector | Inputs | Behavior |
| --- | --- | --- | --- |
| `CardNumberDirective` | `[kgCardNumber]` | — | Brand grouping (4-6-5 Amex, 4-4-4-4 standard), caret restoration, `maxLength` tightened to the brand's bound |
| `CardExpiryDirective` | `[kgCardExpiry]` | — | `MM / YY` display layout, four-digit-year reduction (autofill/paste), display bound |
| `CardCvcDirective` | `[kgCardCvc]` | `cardNumber` (signal `input()`, bound as `[cardNumber]`) | Bounds the input to the brand's expected CVC length (Amex 4, everyone else 3) |

All three are standalone (explicit `standalone: true` for consumer AOT builds), listen on the host `input` event via a `host` binding object, and run the shared mutation path — the value is rewritten only when it changed, so a programmatic re-entry cannot loop. The directives do the formatting; bind `formControlName` as usual and the control receives the formatted value.

### Directive helpers

`handleCardNumberInput(inputEl)`, `handleExpiryInput(inputEl)`, `handleCvcInput(inputEl, cardNumber)` — the thin delegates the directives call, exported for custom bindings that mutate inputs outside Angular directives.

### `CountrySelectComponent`

Selector: `kg-country-select`. A searchable country dropdown with flag emojis over the shared 244-country dataset. Signal-based `input()`/`output()`; standalone by Angular's default since v19 (no NgModule import list needed beyond the component itself).

| Input | Type | Default | Purpose |
| --- | --- | --- | --- |
| `controlName` | `string` | `'country'` | Name reported by the deprecated `countryChange` twin |
| `value` | `string` | `''` | Currently selected ISO code (one-way — the component never writes it) |
| `preset` | `CardFormPreset` | `'none'` | Participates in label/placeholder resolution (parity with the other bindings) |
| `invalid` | `boolean` | `false` | Invalid styling + `aria-invalid` |
| `required` | `boolean` | `true` | Required star + `aria-required` |
| `text` | `CardFormTextOverrides \| undefined` | `undefined` | Additive copy overrides for the component's own strings — see [Text overrides](#text-overrides--i18n) |

| Output | Type | Purpose |
| --- | --- | --- |
| `countrySelected` | `Output<string>` | **Preferred.** Emits the selected ISO code (e.g. `'TH'`) |
| `countryChange` | `Output<{ name: string; value: string }>` | **Deprecated** — kept for backward compatibility. Note `name` is the *control name* (`controlName` input), not the country name. Prefer `countrySelected` |

**Not a `ControlValueAccessor`.** The component does not implement Angular's control-value contract — wire it to your form manually:

```html
<kg-country-select
  [value]="form.get('country')?.value || ''"
  [invalid]="!!form.get('country')?.invalid && !!form.get('country')?.touched"
  (countrySelected)="onCountrySelected($event)"
/>
```

```ts
onCountrySelected(countryCode: string): void {
  this.form.get('country')?.setValue(countryCode);
  this.form.get('country')?.markAsTouched();
}
```

The dropdown is fixed-positioned (escapes overflow-clipping ancestors), repositioned on open and on scroll/resize while open, and clamped to the viewport. Selection closes the list and returns focus to the trigger. It is fully self-contained visually — its inline styles consume the same `--kg-*` token layer as the stylesheet (with fallbacks), so it renders correctly even without the stylesheet import; one token override retimes it along with the rest of your form.

### `CardSubmit` + `CARD_SUBMIT_CONFIG`

The submit service. You provide the gateway and host callbacks through the `CARD_SUBMIT_CONFIG` injection token; the service owns the sequence (validate → build → tokenize → await host → report) and exposes it as signals, so any component can drive tokenization without hand-rolling the flow. It composes with any reactive form — `submit()` reads the values you hand it and never owns or mutates them.

```ts
interface CardSubmitConfig {
  adapter: PaymentGateway;             // required — StripeAdapter / OmiseAdapter (public keys only)
  preset?: CardFormPreset;              // activates optional fields (required semantics)
  fields?: OptionalCardField[];         // explicit opt-ins, merged with the preset
  text?: CardFormTextOverrides;         // additive copy for the pipeline's own strings
  submitTimeoutMs?: number;             // bound on the host onSubmit await (default 60000)
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
}

const CARD_SUBMIT_CONFIG = new InjectionToken<CardSubmitConfig>('CARD_SUBMIT_CONFIG');
```

Provide it at any injector level, register the service, inject it:

```ts
providers: [
  {
    provide: CARD_SUBMIT_CONFIG,
    useValue: {
      adapter: new StripeAdapter({ publicKey: 'pk_test_your_stripe_key' }),
      onSubmit: async ({ token }) => {
        await myBackend.charge(token.id);   // throw to roll back to a failed state
      },
    },
  },
  CardSubmit,
]
```

**State machine** — `state: Signal<CardSubmitState>`:

| State | Meaning |
| --- | --- |
| `'idle'` | Initial state; nothing submitted yet |
| `'validating'` | The synchronous validation gate is running |
| `'tokenizing'` | `adapter.tokenize(card)` is in flight |
| `'processing'` | The host `onSubmit` callback is running (bounded by `submitTimeoutMs`) |
| `'success'` | Terminal — the `token` signal holds the vault token |
| `'error'` | Terminal — the `error` signal holds the failure (validation gate, gateway, or host) |

Computed helpers: `isSubmitting` (true during `tokenizing`/`processing`), `isSuccess`. Other signals: `error: Signal<Error | null>`, `token: Signal<Token | null>`.

`submit(values: CardSubmitValues): Promise<SubmitOutcome>` runs the pipeline and resolves with the terminal outcome; concurrent submits share the in-flight run instead of tokenizing twice (the guard releases after a failed run, so a retry proceeds).

```ts
type SubmitOutcome =
  | { name: 'invalid'; error: Error }    // client-side validation gate rejected the values
  | { name: 'failed'; error: Error }     // gateway or host callback failed
  | { name: 'success'; token: Token };

type SubmitPhase =
  | { name: 'tokenizing' }
  | { name: 'processing' }
  | SubmitOutcome;
```

`CardSubmitValues` is a `Partial` of the form shape — every control's value is `string | null | undefined`-tolerant. The validation gate: core fields (`number`, `expiry`, `cvc`, `name`) are required and format-checked; fields activated by `preset`/`fields` are required; inactive optional fields are structurally checked only when they hold a value. Null optional controls never leak into the tokenized payload.

**Caller-owns-values contract:** the service's scrub hook is a deliberate no-op — it reads your form's snapshot and never mutates it. **After a successful vault, clearing the PAN/CVC is your job** (`form.reset()` in the success branch). On failure the card data is deliberately retained so a retry still has it — do not clear the form on the failure path.

### `renderOptionalFieldHtml` (deprecated)

```ts
/** @deprecated */
function renderOptionalFieldHtml(
  field: OptionalCardField,
  preset: CardFormPreset,
  controlName: string,
  value?: string,
  invalid?: boolean,
): string;
```

Renders an optional field as an escaped HTML string (label + input; the `country` field renders as a native `<select>` over the full country list), using the shared field metadata and `escapeHtml`. **Deprecated:** raw HTML injection bypasses reactive forms and Angular's rendering lifecycle — prefer the directive/component surface, which participates in reactive forms (`formControlName`, or `[value]`/`(countrySelected)` wiring for the country select) and escapes values for you. It remains exported (and re-exported from the components module) for existing deep imports.

## Standalone setup & module wiring

All library components and directives are **standalone** — the directives ship an explicit `standalone: true` flag so consumer AOT builds can resolve them, and `CountrySelectComponent` is standalone by Angular's default (v19+). Import them directly into your component's `imports` — no NgModule wiring required:

```ts
import { Component } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  CardNumberDirective,
  CardExpiryDirective,
  CardCvcDirective,
  CountrySelectComponent,
} from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  imports: [
    ReactiveFormsModule,
    CardNumberDirective,
    CardExpiryDirective,
    CardCvcDirective,
    CountrySelectComponent,
  ],
  template: `<!-- … -->`,
})
export class CheckoutComponent {}
```

> **Note:** do **not** list standalone directives in an NgModule `declarations` array — that fails compilation with **NG9110**. If your app still uses NgModules, import the standalone artifacts into an `NgModule`'s `imports` array (or into component `imports`) instead.

Because the entry ships compiled Angular metadata (APF), your app must build it with the Angular compiler toolchain (Angular CLI / `ngc`). The `dist/angular` files are flagged as side-effectful in the package manifest so bundlers keep the decorator metadata.

## Submit lifecycle & error taxonomy

The pipeline (`runSubmit` in core, wrapped by `CardSubmit`):

1. **Validation gate** — the service re-validates the values it was handed (binding-rendered per-field errors stay yours to render). Failure → `{ name: 'invalid' }` with an `ApiValidationError` (code `validation_error`).
2. **Build** — valid values become a `Card` (expiry parsed into `expMonth`/`expYear`; empty optional fields skipped).
3. **Tokenize** — `adapter.tokenize(card)` posts straight to the vault. Gateway failure → `{ name: 'failed' }`.
4. **Process** — the host `onSubmit` runs; thenables are awaited (double-loading). The await is bounded by `submitTimeoutMs` (default **60 s**): a hung host callback surfaces as a `failed` phase with a timeout message — the token already exists at that point, so make your backend idempotent (or treat the timeout as "verify before retrying").
5. **Scrub** — a no-op here (caller-owns-values); see the contract above.
6. **Report** — `{ name: 'success', token }`; the `token`/`state` signals update.

`onError` fires on every failure path before the phase signal; `onPhase` exposes the raw lifecycle if you need it.

Every failure surfaces as an `Error` — an `Error` passes through untouched, anything else wraps with the generic payment-failed copy while staying reachable on `cause`. The typed taxonomy (`PaymentGatewayError` and subclasses, exported from the root entry) carries a `code` and, for gateway responses, a `status` and `raw` body:

| Failure | Error | `code` |
| --- | --- | --- |
| Client-side validation gate | `ApiValidationError` | `validation_error` |
| Insecure origin (non-HTTPS, non-localhost) | `PaymentGatewayError` | `https_required` |
| Vault request timed out | `NetworkError` | `request_timeout` |
| Network/connection failure | `NetworkError` | `network_error` |
| Gateway rejected the card (non-2xx) | `ApiValidationError` | the gateway's own error code, or `tokenization_failed` |
| Host `onSubmit` rejected | whatever it threw (wrapped if not an `Error`) | — |
| Host `onSubmit` outlived `submitTimeoutMs` | plain `Error` (timeout copy) | — |

Worked example — branch on `error.code`:

```ts
import { PaymentGatewayError } from '@keeratita/card';

async pay(): Promise<void> {
  if (this.form.invalid) {
    this.form.markAllAsTouched();   // render per-field errors yourself
    return;
  }

  const outcome = await this.submit.submit(this.form.value);

  if (outcome.name === 'success') {
    // Caller-owns-values: clear the PAN/CVC after a successful vault.
    this.form.reset();
    return;
  }

  const error = outcome.error;
  if (error instanceof PaymentGatewayError) {
    switch (error.code) {
      case 'validation_error':
        // Client-side gate — highlight the offending fields from form errors.
        break;
      case 'https_required':
        // Site is not served over HTTPS — tokenization is blocked by design.
        break;
      case 'request_timeout':
      case 'network_error':
        // Transport problem — the request may never have reached the vault;
        // a retry is safe.
        break;
      default:
        // Gateway declined (e.g. an `incorrect_number`-style code from the
        // vault body). `error.status` carries the HTTP status, `error.raw`
        // the response body.
        break;
    }
  } else {
    // Host callback failure or submit timeout — `error.message` holds the
    // copy (override it via `text` in CARD_SUBMIT_CONFIG).
  }
}
```

## Presets & optional fields

`CardFormPreset` is `'none' | 'us' | 'billing' | 'contact'`. `preset` and `fields` are merged (deduplicated, unknown names ignored) to produce the active set — the same `resolveActiveFields` table every binding uses:

| Preset | Adds (all required) |
| --- | --- |
| `'none'` | — (card number, expiry, CVC, cardholder name only) |
| `'us'` | `postalCode`, `country` |
| `'billing'` | `addressLine1`, `city`, `state`, `postalCode`, `country` |
| `'contact'` | `email`, `phone` |

- **`billing` does NOT include `addressLine2`.** Add it explicitly: `fields: ['addressLine2']`.
- **`addressLine2` is always optional** — it is in the core `ALWAYS_OPTIONAL_FIELDS` set, so it never receives `Validators.required`, even when listed in `fields` (in all three bindings). Every other field a preset or `fields` entry activates is required.
- The `'us'` preset swaps the postal-code label/placeholder to the ZIP copy ("ZIP Code" / "12345").
- All optional controls exist in the group regardless of preset (see `createCardFormGroup`) — rendering is a template decision (`@if`), required-ness is config.

## Text overrides / i18n

Copy overrides are **additive**: any subset of the shipped English table (`CARD_FORM_TEXT_EN`, exported from the root `@keeratita/card` entry — not from `/angular`), merged over the defaults at resolve time. The override type is `CardFormTextOverrides` (also from the root entry); function entries (`noCountriesFound`, `countriesFound`) keep their signatures.

Two surfaces on the Angular side take a `text` option:

1. **`CardSubmitConfig.text`** — the pipeline's own strings: `validationError` (gate failure), `paymentFailed` (fallback when a host throws a non-`Error`), `processingTimeout` (host callback outlived `submitTimeoutMs`).
2. **`CountrySelectComponent`'s `text` input** — the component's own strings: `searchCountries` (search placeholder), `searchCountriesAria` (search input's accessible name — the dedicated aria copy, not the placeholder), `noCountriesFound(query)` (empty state + live region), `countriesFound(count)` (live region).

Worked example — a German locale across both surfaces:

```ts
import type { CardFormTextOverrides } from '@keeratita/card';

const de: CardFormTextOverrides = {
  // Submit pipeline copy
  validationError: 'Bitte korrigieren Sie die markierten Felder.',
  paymentFailed: 'Zahlungsverarbeitung fehlgeschlagen. Bitte versuchen Sie es erneut.',
  processingTimeout: 'Zeitüberschreitung. Bitte versuchen Sie es erneut.',
  // CountrySelectComponent copy
  searchCountries: 'Länder suchen...',
  searchCountriesAria: 'Länder durchsuchen',
  noCountriesFound: (query: string) => `Kein Land gefunden für "${query}"`,
  countriesFound: (count: number) => `${count} Länder gefunden`,
};

@Component({
  /* … */
  providers: [
    { provide: CARD_SUBMIT_CONFIG, useValue: { adapter, text: de } },
    CardSubmit,
  ],
  template: `
    <kg-country-select
      [value]="form.get('country')?.value || ''"
      [text]="de"
      (countrySelected)="onCountrySelected($event)"
    />
  `,
})
export class CheckoutComponent {}
```

Overrides are per-surface: `CardSubmitConfig.text` does not retime `CountrySelectComponent`, and the component's `text` input does not retime the pipeline. Build overrides against `CARD_FORM_TEXT_EN` instead of restating the whole table.

## Styling & theming

- The compiled stylesheet (`@keeratita/card/vanilla/styles.css` / `styles.min.css`) is the full UI layer — every class is plain CSS you can override.
- The sheet is driven by a **`--kg-*` token layer**: override tokens on `:root` or a scope class (`.kg-theme-light` / `.kg-theme-dark`, or your own) instead of chasing individual rules. Custom properties pierce Angular's view encapsulation, so one token block retimes the library chrome and the component's inline styles at once.
- **`CountrySelectComponent` is self-contained:** its structure and chrome ship as inline component styles that consume the same `--kg-*` tokens with sensible fallbacks — it renders correctly (and stays accessible) without the shared stylesheet import.
- The result-count live region is hidden with an inline SR-only style recipe, not the stylesheet's class — apps that skip the stylesheet never render the hidden text.

## Accessibility

`kg-country-select` implements the same combobox contract as the other bindings:

- **Trigger:** always a disclosure element (`role="button"`, `tabindex="0"`) with `aria-haspopup="listbox"`, `aria-expanded`, `aria-labelledby` (the label), `aria-required`, and `aria-invalid` when the `invalid` input is set. `aria-controls` points at the listbox only while the list exists.
- **Search input:** while open, the focused search input is the single `role="combobox"`, owning `aria-autocomplete="list"`, `aria-controls`, and `aria-activedescendant` (the highlighted option's id). Its accessible name is the dedicated `searchCountriesAria` copy, not the visible placeholder.
- **Listbox:** `role="listbox"` labelled by the trigger; rows are `role="option"` with `aria-selected`, `aria-setsize`, `aria-posinset`.
- **Live region:** a `role="status"` `aria-live="polite"` region announces the filtered result count ("N countries found") or the no-results message.
- **Keyboard:** ↑/↓ move the highlight with wrap-around · Enter selects · Escape closes and returns focus to the trigger · any printable key while the trigger is focused opens the list with that character as the filter. The highlighted row scrolls into view.
- **Focus:** opening focuses the search input (after the open state renders); selecting an option and Escape return focus to the trigger so keyboard users stay in the tab order. An outside click closes the list and returns focus to the trigger when focus was inside the list (otherwise it would drop to `<body>` with the unmounted list). A pointer leaving the list returns the highlight to the current selection.

## Pitfalls

- **Control naming:** `formControlName` must match the group's control names (`number`, `expiry`, `cvc`, `name`, plus the optional keys). The group always contains all twelve controls, so `@if`-hiding fields is safe — but a typo'd name fails at runtime.
- **CVC length binding:** bind `[cardNumber]` on `kgCardCvc` (Amex expects 4 digits). `cvcValidator(path)` resolves its sibling from the **form root** — in a nested group, pass a root-relative path (e.g. `'billing.number'`), not a control-relative one.
- **Preset changes:** use `updateCardFormGroup`, never a fresh `createCardFormGroup` + new reference — replacing the group races `FormGroupDirective`'s binding rebuild against signal-driven `@if` blocks ("Cannot find control").
- **Dispose on destroy:** call `disposeCardFormGroup(group)` when the owning component is destroyed; the CVC cross-validation subscription lives in a module-level `WeakMap` until released.
- **Never log card data:** log `token.id`, never PAN/CVC or the raw vault body (it carries cardholder PII). The library's validators never echo raw values into `control.errors` — keep your own error rendering static the same way.
- **Public keys only:** `StripeAdapter` accepts `pk_test_…`/`pk_live_…` and `OmiseAdapter` accepts `pkey_test_…`/`pkey_live_…`; anything else (including `sk_…`, `skey_…`, `rk_…`) throws at construction. Secret keys must never reach the browser — tokenization is direct-to-vault from the client.
- **APF compilation:** `@keeratita/card/angular` ships compiled Angular metadata. Consume it with the Angular CLI/`ngc` toolchain; a plain esbuild/TS pipeline cannot resolve the partial declarations.
- **NG9110:** standalone artifacts must never appear in an NgModule `declarations` array.
- **Country select wiring:** `CountrySelectComponent` is not a `ControlValueAccessor` — `controlName` only labels the deprecated `countryChange` payload. Bind `[value]` + `(countrySelected)` to your `country` control manually.
- **Clear the form yourself:** after `success`, reset the form (caller-owns-values); on failure, keep the values so a retry can proceed.
- **HTTPS:** tokenization throws on insecure origins (`localhost`/`127.0.0.1` exempt) — a `https_required` error means fix the deployment, not the form.

---

[README](../README.md) · [Vanilla](vanilla.md) · [React](react.md)
