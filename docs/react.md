# React API guide

`@keeratita/card/react` is the React binding of [@keeratita/card](../README.md) — a zero-runtime-dependency library for secure credit card forms with direct browser-to-vault tokenization (Stripe and Omise REST APIs; no SDK scripts). This entry provides:

- **`useCardForm`** — a headless hook that owns field state, live formatting, brand detection, validation, the CVC card-flip state, and the full submit lifecycle (validate → build → tokenize → await your backend callback → scrub sensitive state → report).
- **Pre-built components** — `CardForm` (the complete form), `CreditCardPreview` (3D card with CVC flip), `CardNumberInput`, `ExpiryInput`, `CvcInput`, `FormFieldsGroup`, `SubmitButton`, `CountryAutocomplete`, and `FormField` for hand-built trees.
- **A text surface** — `CardFormTextContext` / `useCardFormText` so any component tree renders the same (optionally overridden) copy.

All card data goes straight to the gateway vault. Raw PAN/CVC are dereferenced (masked/cleared) as soon as tokenization completes, never logged, and never echoed into error objects. Adapters accept **publishable keys only** (`pk_…` / `pkey_…`); constructing one with a secret-looking key (`sk_…`, `skey_…`, `rk_…`) or a mistyped key throws immediately.

## Installation

```bash
npm install @keeratita/card
```

**React 18 or 19 is required** (`react` / `react-dom` are optional peer dependencies, `^18.0.0 || ^19.0.0`). The entry uses `useId`, and the country autocomplete uses the browser Popover API. The last release supporting React 16.8/17 is `v3.0.1`; `v3.0.2` raised the minimum.

The React entry ships no CSS of its own — import the shared stylesheet once per app:

```ts
import '@keeratita/card/vanilla/styles.css';
// or the minified build:
// import '@keeratita/card/vanilla/styles.min.css';
```

Every class is plain CSS you can override. The components remain functional and accessible without the stylesheet (screen-reader live regions are hidden with inline styles, not only classes) — but without it the form renders unstyled.

## Quick start

### Headless — `useCardForm`

The hook returns everything you need to render your own markup:

```tsx
import { StripeAdapter } from '@keeratita/card';
import { useCardForm } from '@keeratita/card/react';

export default function CheckoutForm() {
  const {
    values,
    brand,
    errors,
    isTokenizing,
    isProcessing,
    isSuccess,
    successSummary,
    paymentError,
    isFlipped,
    handleChange,
    handleBlur,
    handleCvcFocus,
    handleCvcBlur,
    handleSubmit,
  } = useCardForm({
    adapter: new StripeAdapter({ publicKey: 'pk_test_your_stripe_key' }),
    onSubmit: async ({ token }) => {
      // Verify on your backend; throw to roll the form back.
      const res = await fetch('/api/charge', {
        method: 'POST',
        body: JSON.stringify({ tokenId: token.id }),
      });
      if (!res.ok) throw new Error('Transaction declined.');
    },
    onError: (error) => {
      // Only the token id / messages — never card data.
      console.error('Payment error:', error.message);
    },
  });

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className={`card-inner ${isFlipped ? 'flipped' : ''}`}>
        <div className='card-number-display'>
          {values.number || '•••• •••• •••• ••••'}
        </div>
        <div className='card-type-label'>{brand.toUpperCase()}</div>
      </div>

      <input
        name='number'
        value={values.number}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder='•••• •••• •••• ••••'
        autoComplete='cc-number'
        inputMode='numeric'
      />
      {errors.number && <span role='alert'>{errors.number}</span>}

      <input
        name='expiry'
        value={values.expiry}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder='MM / YY'
        autoComplete='cc-exp'
        inputMode='numeric'
      />
      {errors.expiry && <span role='alert'>{errors.expiry}</span>}

      <input
        name='cvc'
        type='password'
        value={values.cvc}
        onChange={handleChange}
        onFocus={handleCvcFocus}
        onBlur={(e) => {
          handleCvcBlur();
          handleBlur(e);
        }}
        placeholder='•••'
        autoComplete='cc-csc'
        inputMode='numeric'
      />
      {errors.cvc && <span role='alert'>{errors.cvc}</span>}

      <input
        name='name'
        value={values.name}
        onChange={handleChange}
        onBlur={handleBlur}
        placeholder='Full Name'
        autoComplete='cc-name'
      />
      {errors.name && <span role='alert'>{errors.name}</span>}

      <button type='submit' disabled={isTokenizing || isProcessing || isSuccess}>
        {isTokenizing
          ? 'Tokenizing card...'
          : isProcessing
            ? 'Processing Payment...'
            : isSuccess
              ? 'Payment Success!'
              : 'Pay Now'}
      </button>

      {paymentError && (
        <div role='alert' aria-live='assertive'>
          {paymentError}
        </div>
      )}

      {isSuccess && successSummary && (
        <div role='status'>
          <p>
            Token ID: <code>{successSummary.tokenId}</code> ({successSummary.brand})
          </p>
          {successSummary.items.map((item) => (
            <p key={item.label}>
              {item.label}: {item.value}
            </p>
          ))}
        </div>
      )}
    </form>
  );
}
```

Notes on the wiring:

- Every input needs a `name` matching its field key (`number`, `expiry`, `cvc`, `name`, or an optional-field key) — `handleChange`/`handleBlur` read `e.target.name`.
- The card-number and expiry inputs format as you type (grouping, `MM / YY`); the CVC length adapts to the detected brand (4 for Amex).
- On CVC blur, call `handleCvcBlur()` (flips the preview back) **and** `handleBlur(e)` (validates). The pre-built `CvcInput` does this for you.

### Pre-built — `CardForm`

```tsx
import { StripeAdapter } from '@keeratita/card';
import { CardForm } from '@keeratita/card/react';

export default function Checkout() {
  return (
    <CardForm
      adapter={new StripeAdapter({ publicKey: 'pk_test_your_stripe_key' })}
      preset='billing'
      onSubmit={async ({ token }) => {
        await fetch('/api/charge', {
          method: 'POST',
          body: JSON.stringify({ tokenId: token.id }),
        });
      }}
      onError={(error) => console.error(error.message)}
    />
  );
}
```

`CardForm` renders the full experience: `CreditCardPreview` + `FormFieldsGroup` + an assertive error banner + `SubmitButton`, plus a success panel (token id, brand, masked optional-field summary) that takes focus when the payment succeeds. It wraps the subtree in `CardFormTextContext.Provider` with the resolved copy.

## `useCardForm` API

### Parameters (`UseCardFormParams`)

| Param | Type | Required | Description |
| --- | --- | --- | --- |
| `adapter` | `PaymentGateway` | Yes | `StripeAdapter` or `OmiseAdapter` (or your own implementation) |
| `preset` | `CardFormPreset` | No | `'none' \| 'us' \| 'billing' \| 'contact'` (default `'none'`) — activates the preset's optional fields |
| `fields` | `OptionalCardField[]` | No | Extra optional fields to activate, merged with the preset |
| `initialValues` | `Partial<CardFormValues>` | No | Seed values (merged over empty strings) |
| `text` | `CardFormTextOverrides` | No | Additive copy overrides — any subset of the shipped text surface |
| `submitTimeoutMs` | `number` | No | How long the host `onSubmit` may run before the pipeline treats it as failed and re-enables (default `60_000`) |
| `onSubmit` | `(data: { token: Token }) => Promise<void> \| void` | No | Runs after tokenization; async (and thenable) results are awaited |
| `onError` | `(error: Error) => void` | No | Fires on validation failures and gateway/host failures |

`Token` is `{ id: string; gateway: 'stripe' | 'omise'; raw: unknown }`. `raw` is the gateway's raw vault response — it can carry cardholder PII; log only `token.id`.

### Returned object

Every field of the returned object:

| Field | Type | Description |
| --- | --- | --- |
| `values` | `CardFormValues` | Field state: `number`, `expiry`, `cvc`, `name` (always present) plus optional `addressLine1`, `addressLine2`, `city`, `state`, `postalCode`, `country`, `phone`, `email` |
| `brand` | `CardBrand` | Detected brand from the current number: `'visa' \| 'mastercard' \| 'amex' \| 'jcb' \| 'discover' \| 'diners' \| 'unknown'` (lowercase) |
| `errors` | `Record<string, string \| null>` | Per-field validation messages, keyed by field name; `null` when the field is valid or untouched |
| `isTokenizing` | `boolean` | `true` while the vault tokenize request is in flight |
| `isProcessing` | `boolean` | `true` while the host `onSubmit` callback runs (double-loading) |
| `isSuccess` | `boolean` | `true` after a fully successful submit; reset to `false` as soon as any field is edited |
| `successSummary` | `CardFormSuccessSummary \| null` | `{ tokenId, brand, items }` — see below |
| `paymentError` | `string \| null` | The message of the last validation/gateway/host failure (the `onError` error's message, or the shipped payment-failed copy if empty) |
| `text` | `CardFormText` | The **resolved** text surface (shipped defaults merged with your `text` overrides) — render from it in custom trees |
| `isFlipped` | `boolean` | `true` while the CVC field is focused — drives the 3D card flip |
| `handleChange` | `(e: ChangeEvent<HTMLInputElement \| HTMLSelectElement>) => void` | Wire to `onChange`; formats `number`/`expiry`/`cvc`, clears that field's error, resets `isSuccess` |
| `setFieldValue` | `(name: keyof CardFormValues, value: string) => void` | Programmatic setter — same formatting/error-clearing/success-reset as `handleChange` |
| `handleBlur` | `(e: FocusEvent<HTMLInputElement \| HTMLSelectElement>) => void` | Wire to `onBlur`; validates the field and stores/clears its error |
| `handleCvcFocus` | `() => void` | Wire to the CVC input's `onFocus`; flips the preview |
| `handleCvcBlur` | `() => void` | Wire to the CVC input's blur (in addition to `handleBlur`); flips the preview back |
| `handleSubmit` | `(e?: FormEvent) => Promise<void>` | Wire to `onSubmit` (or call programmatically); runs the full submit pipeline. Calls `preventDefault()` when given an event. **Never rejects** — failures surface via `onError`/`paymentError` |

### Success summary

`CardFormSuccessSummary` carries what a binding renders after success:

```ts
interface CardFormSuccessSummary {
  tokenId: string;                          // the vault token id
  brand: string;                            // detected brand, uppercased (e.g. 'VISA')
  items: SuccessSummaryItem[];              // masked summary of the ACTIVE optional fields
}

interface SuccessSummaryItem {
  label: string;   // display label ('ZIP Code' for postalCode under the 'us' preset)
  value: string;   // masked via maskSensitiveValue (e.g. email 'j***@***.com')
  masked: boolean; // always true for the optional fields today
}
```

`items` covers the resolved active-field set (preset + `fields`) — not optional fields that hold a value but were never activated.

### Post-success behavior (masked PAN and re-entry)

On success the pipeline scrubs sensitive state exactly once, after your `onSubmit` settles:

- `values.number` becomes the masked display `•••• •••• •••• <last4>` and `values.cvc` is cleared.
- `isSuccess` stays `true` until you edit any field (every `handleChange`/`setFieldValue` resets it) — so you can keep showing the success panel while the user reads it.
- **Re-typing into the masked number:** if the raw value still contains the mask characters, the old last-4 prefix is stripped and only the newly typed digits are kept; if the user replaced the whole field (no mask in the raw value), the new digits are kept in full — even when they happen to start with the old last-4.
- **Blurring the masked number** never produces a validation error (the hook skips validation for values containing `•`).
- **On failure the scrub is skipped** — the card data stays in state so a retry works; the form re-enables.
- Re-entrant submits (Enter key / double-click) are ignored while a tokenize request is in flight, preventing duplicate charges.

## Components

Everything exported from `@keeratita/card/react`:

| Export | Kind | Purpose |
| --- | --- | --- |
| `useCardForm` | hook | Headless form state + submit pipeline (above) |
| `CardForm` | component | The complete pre-built form |
| `CreditCardPreview` | component | 3D card preview with CVC flip |
| `CardNumberInput` | component | Card-number field row |
| `ExpiryInput` | component | Expiry field row |
| `CvcInput` | component | CVC field row (password input, flip wiring) |
| `SubmitButton` | component | Submit button with tokenizing/processing/success states |
| `FormFieldsGroup` | component | All card fields + active optional fields, wired to the hook |
| `CountryAutocomplete` | component | Searchable country dropdown (Popover API, combobox ARIA) |
| `FormField` | component | Generic single-field row for any `CardFormValues` key |
| `CardFormTextContext` | context | Carries the resolved text surface down a subtree |
| `useCardFormText` | hook | Reads the text surface in effect |

Types exported alongside: `CardFormValues`, `UseCardFormParams`, `CardFormSuccessSummary`, `CardFormProps`, `CreditCardPreviewProps`, `CardNumberInputProps`, `ExpiryInputProps`, `CvcInputProps`, `SubmitButtonProps`, `FormFieldsGroupProps`, `CountryAutocompleteProps`, `FormFieldProps`.

> The internal error-display helpers (`FieldErrorText` / `FieldErrorIcon` in `src/react/components/field-error.tsx`) are **not** exported from the entry — they are wired into the library field components and the stylesheet's icon+tooltip pattern.

### `CardForm`

```tsx
interface CardFormProps {
  adapter: PaymentGateway;            // required
  preset?: CardFormPreset;             // default 'none'
  fields?: OptionalCardField[];       // default []
  cardLabel?: string;                  // default: adapter.name.toUpperCase()
  submitButtonText?: string;           // default: resolved text.submitDefault ('Pay Now')
  text?: CardFormTextOverrides;
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
  initialValues?: Partial<CardFormValues>;
}
```

`CardForm` does **not** expose `submitTimeoutMs` — if you need to bound the host callback (or any other hook-only surface), build on `useCardForm` directly.

What it renders and wires:

- `CreditCardPreview` fed from the hook state (flips on CVC focus).
- A `noValidate` form with `aria-busy` during tokenize/processing, containing `FormFieldsGroup`, an assertive error banner (`role='alert'`, `aria-live='assertive'`; shows `paymentError` or the validation-summary copy), and `SubmitButton`.
- On failure, focus moves to the first `[aria-invalid="true"]` field.
- On success, a `status-panel token-status` panel (`role='status'`, `tabIndex={-1}`) renders the token id, gateway, brand, and masked summary items; it takes focus and scrolls into view (smooth scroll respects `prefers-reduced-motion`).

### `CreditCardPreview`

```tsx
interface CreditCardPreviewProps {
  number: string;
  expiry: string;
  cvc: string;
  name: string;
  brand: CardBrand;
  isFlipped: boolean;
  cardLabel?: string;   // gateway label in the preview's top-right
}
```

Memoized; the whole card is `aria-hidden` (decorative duplication of the inputs). The CVC is shown as bullets on the card back; the brand logo is an allowlisted SVG.

### `CardNumberInput` / `ExpiryInput` / `CvcInput`

Field rows sharing one shape:

```tsx
interface CardNumberInputProps {          // ExpiryInputProps is identical
  value: string;
  error: string | null;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: FocusEvent<HTMLInputElement>) => void;
  placeholder?: string;                    // default: resolved text copy
  label?: string;                           // default: resolved text copy
  id?: string;                              // default 'card-number' / 'card-expiry'
  className?: string;                       // default ''
  showErrorBorder?: boolean;               // default true
}

interface CvcInputProps {
  value: string;
  error: string | null;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: FocusEvent<HTMLInputElement>) => void;
  onFocus: () => void;                     // wire to handleCvcFocus
  handleCvcBlur?: () => void;             // called before onBlur on blur
  maxLength?: number;                     // default CVC_LENGTH_DEFAULT (3)
  label?: string;
  id?: string;                             // default 'card-cvc'
  className?: string;
  showErrorBorder?: boolean;               // default true
}
```

Details: the card-number input's `maxLength` adapts to the current number (`getCardNumberMaxLength`); expiry is capped at `MM / YY` (7 display chars); CVC is a `type='password'` input with `autoComplete='cc-csc'`. On blur, `CvcInput` calls `handleCvcBlur()` first, then `onBlur(e)` — preserving the library's flip-then-validate ordering. All three render the label, `aria-invalid`, and `aria-describedby` pointing at the row's error tooltip.

### `SubmitButton`

```tsx
interface SubmitButtonProps {
  isSubmitting?: boolean;   // shows the spinner + processing copy; disables
  isSuccess?: boolean;     // shows the success copy + check icon; disables
  tokenizing?: boolean;    // shows the tokenizing copy
  disabled?: boolean;      // extra disable switch
  text?: string;            // overrides the resting/tokenizing/processing label
  className?: string;
  style?: React.CSSProperties;
}
```

Content precedence: success copy → tokenizing → processing → resting label. The `text` prop overrides everything except the success copy. Disabled while `isSubmitting || isSuccess || disabled`.

### `FormFieldsGroup`

```tsx
interface FormFieldsGroupProps {
  values: CardFormValues;
  errors: Record<string, string | null>;
  brand: CardBrand;
  preset: CardFormPreset;
  optionalFields: OptionalCardField[];
  handleChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  setFieldValue: (name: keyof CardFormValues, value: string) => void;
  handleBlur: (e: FocusEvent<HTMLInputElement | HTMLSelectElement>) => void;
  handleCvcFocus: () => void;
  handleCvcBlur?: () => void;
  className?: string;
  headerLabel?: string;    // rendered as an h3 section header when present
}
```

Renders `CardNumberInput`, then `ExpiryInput` + `CvcInput` side by side, then every field of the resolved active set (`resolveActiveFields(preset, optionalFields)` — `country` renders as `CountryAutocomplete`, the rest as inputs with `autoComplete` from the core field metadata), then the cardholder-name row. This is the composition `CardForm` itself uses:

```tsx
const form = useCardForm({ adapter, preset: 'us' });

return (
  <CardFormTextContext.Provider value={form.text}>
    <div className='kg-card-container'>
      <CreditCardPreview
        number={form.values.number}
        expiry={form.values.expiry}
        cvc={form.values.cvc}
        name={form.values.name}
        brand={form.brand}
        isFlipped={form.isFlipped}
      />
      <form onSubmit={form.handleSubmit} noValidate aria-busy={form.isTokenizing || form.isProcessing}>
        <FormFieldsGroup
          values={form.values}
          errors={form.errors}
          brand={form.brand}
          preset='us'
          optionalFields={[]}
          handleChange={form.handleChange}
          setFieldValue={form.setFieldValue}
          handleBlur={form.handleBlur}
          handleCvcFocus={form.handleCvcFocus}
          handleCvcBlur={form.handleCvcBlur}
          headerLabel={form.text.paymentMethod}
        />
        <SubmitButton
          isSubmitting={form.isTokenizing || form.isProcessing}
          tokenizing={form.isTokenizing}
          isSuccess={form.isSuccess}
        />
      </form>
      {/* CardForm adds the error banner + success panel; render your own
          (role="alert" banner, role="status" panel) in a custom tree. */}
    </div>
  </CardFormTextContext.Provider>
);
```

### `CountryAutocomplete`

```tsx
interface CountryAutocompleteProps {
  value: string;                          // ISO 3166-1 alpha-2 code (e.g. 'TH')
  onChange: (countryCode: string) => void; // fires with the code, then closes
  placeholder?: string;                    // trigger placeholder
  searchPlaceholder?: string;              // search-input placeholder
  className?: string;
  id?: string;
  invalid?: boolean;                       // default false — pair with describedBy
  describedBy?: string;                    // id of the error element
}
```

The trigger is a read-only input showing `emoji + name` (or the placeholder); the dropdown panel renders a search input and the filtered country list only while open.

- **Popover API:** the panel carries `popover="auto"` (set via a ref callback) and is synced with `showPopover()`/`hidePopover()` behind feature detection; only known `InvalidStateError`/`NotSupportedError` DOMExceptions are swallowed. Native `toggle` events sync state back (click-outside / Escape dismissals). Fallback document-level click-outside and Escape listeners cover environments without the API.
- **Keyboard** (shared combobox core): closed — `↓`/`↑`/`Enter`/`Space` open; a bare printable key opens the list with that character as the filter. Open — `↓`/`↑` move the highlight (wrapping), `Enter` selects the highlighted row, `Escape` closes and returns focus to the trigger. Consumed keys are `preventDefault`+`stopPropagation`'d so they don't bubble to host modals.
- **ARIA:** the trigger is a disclosure (`role='button'`, `aria-haspopup='listbox'`, `aria-expanded`, `aria-controls` only while the listbox exists in the DOM); while open, the search input is the single `role='combobox'` and owns `aria-activedescendant`; rows carry `role='option'`, `aria-selected`, `aria-setsize`/`aria-posinset`; a visually-hidden `role='status'` live region announces the result count (including the no-results state).
- **Placement:** fixed-position dropdown computed from the trigger's rect (anchored to the `.ios-input-row` when present), repositioned on scroll/resize with rAF coalescing; the highlighted row scrolls into view.
- **Ids:** per-instance namespace from `useId()` — two country selects on one page never collide, and the ids are SSR-stable.

### `FormField`

Generic row for any `CardFormValues` key, with per-field input config (type, `inputMode`, `autoComplete`, label, placeholder) baked in:

```tsx
interface FormFieldProps {
  name: keyof CardFormValues;
  values: CardFormValues;
  errors: Record<string, string | null>;
  handleChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  handleBlur: (e: FocusEvent<HTMLInputElement | HTMLSelectElement>) => void;
  handleCvcFocus?: () => void;   // only fired for name === 'cvc'
  handleCvcBlur?: () => void;    // called before handleBlur for name === 'cvc'
  type?: string;
  placeholder?: string;
  label?: string;
  maxLength?: number;            // default MAX_CVC_LENGTH (4) for cvc, else none
  inputMode?: 'numeric' | 'text' | 'tel' | 'email' | 'search';
  autoComplete?: string;
  required?: boolean;            // default true
  className?: string;
  errorMessage?: string;          // overrides the hook's message
  showErrorMessage?: boolean;     // default true
  showErrorBorder?: boolean;     // default true
}
```

The error span here **is** `role='alert'` (unlike the library field rows, which pair tooltips with an assertive summary region). `country` stores the ISO 2-letter code, so its `autoComplete` is `country` (not `country-name`).

### `CardFormTextContext` / `useCardFormText`

`CardFormTextContext` carries the resolved `CardFormText` surface; `useCardFormText()` returns the text in effect for a component. `CardForm` provides the resolved copy to its whole subtree; standalone library components outside any provider read the shipped defaults from the context's default value. Custom compositions that mix library components provide their own resolved text at any level (see [Text overrides](#text-overrides--i18n)).

## Submit lifecycle & error taxonomy

`handleSubmit` runs the shared submit pipeline — the same sequence every binding uses:

1. **Validate** — core fields (`number`, `expiry`, `cvc`, `name`), every active preset/`fields` field (even untouched — a required ZIP/country blocks submit), plus any optional field that holds a value. Per-field errors land in `errors`; a failure fires `onError` with an `ApiValidationError` and the `invalid` phase.
2. **Build** — the validated values become a `Card`.
3. **Tokenize** — `isTokenizing` turns on; the adapter POSTs to the vault under a 30-second fetch timeout.
4. **Process** — `isProcessing` turns on while your `onSubmit({ token })` runs. Thenable results are awaited, bounded by `submitTimeoutMs` (default 60s): a hung host callback surfaces as a `failed` phase (the form re-enables) with the processing-timeout copy — the token already exists at that point, so make your backend idempotent (or treat the timeout as "verify before retrying").
5. **Scrub** — mask the number, clear the CVC (skipped on failure, so a retry keeps the data).
6. **Report** — `isSuccess` + `successSummary`.

Phases map to state as: `tokenizing` → `isTokenizing`; `processing` → `isProcessing`; `invalid`/`failed` → both flags off + `paymentError`; `success` → `isSuccess` + `successSummary`.

### Error taxonomy

Everything `onError` receives (and the message behind `paymentError`) is a typed `PaymentGatewayError` subclass or a plain `Error`:

| Failure | Class | `code` | Notes |
| --- | --- | --- | --- |
| Client-side validation gate | `ApiValidationError` | `'validation_error'` | Per-field messages already in `errors` |
| Insecure origin (non-`http://localhost`) | `PaymentGatewayError` | `'https_required'` | Thrown before any network call |
| Gateway vault rejection (non-2xx) | `ApiValidationError` | gateway error code, or `'tokenization_failed'` | `status` = HTTP status; `raw` = response body |
| Network failure (never left the browser) | `NetworkError` | `'network_error'` | |
| Vault request timeout (30s fetch bound) | `NetworkError` | `'request_timeout'` | Retry semantics differ from a connection failure |
| Your `onSubmit` throws | *your* `Error`, untouched | — | Non-`Error` rejections are wrapped with the payment-failed copy; the original stays on `cause` |
| Your `onSubmit` outlives `submitTimeoutMs` | `Error` | — | Processing-timeout copy; the token exists — verify before retrying |

All three classes (`PaymentGatewayError`, `NetworkError`, `ApiValidationError`) are exported from the package root.

### Worked example — `try/catch` + branching on `error.code`

```tsx
import {
  StripeAdapter,
  ApiValidationError,
  NetworkError,
  PaymentGatewayError,
} from '@keeratita/card';
import { useCardForm } from '@keeratita/card/react';

export function CheckoutForm() {
  const { handleSubmit, paymentError } = useCardForm({
    adapter: new StripeAdapter({ publicKey: 'pk_test_your_stripe_key' }),
    submitTimeoutMs: 20_000,
    onSubmit: async ({ token }) => {
      try {
        const res = await fetch('/api/charge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tokenId: token.id }),
        });
        if (!res.ok) throw new Error('Transaction declined.');
      } catch (err) {
        // Re-throwing rolls the form back: the failed phase re-enables the
        // UI and the scrub is skipped, so a retry still has the card data.
        throw err;
      }
    },
    onError: (error) => {
      if (error instanceof ApiValidationError) {
        if (error.code === 'validation_error') {
          // Per-field errors are rendered; nothing else to do.
          return;
        }
        // Vault rejection: error.status / error.raw carry the gateway detail.
        reportToAnalytics('vault_declined', error.code, error.status);
        return;
      }
      if (error instanceof NetworkError) {
        if (error.code === 'request_timeout') {
          // The 30s fetch bound fired — the request may have reached the
          // vault, so retry cautiously.
          showBanner('The gateway timed out. Please try again.');
        } else {
          showBanner('Network error. Please try again.');
        }
        return;
      }
      if (error instanceof PaymentGatewayError && error.code === 'https_required') {
        // Insecure origin — tokenization is blocked until HTTPS.
        showBanner('A secure connection is required to pay.');
        return;
      }
      // Host-callback failures (including the submit timeout) land here.
      showBanner(error.message);
    },
  });

  return (
    <form onSubmit={handleSubmit} noValidate>
      {/* fields … */}
      {paymentError && <div role='alert'>{paymentError}</div>}
    </form>
  );
}
```

`handleSubmit()` itself never rejects — branch on `onError`/`paymentError`, never on a `try/catch` around the hook call.

## Presets & optional fields

The optional-field vocabulary (`OptionalCardField`): `addressLine1`, `addressLine2`, `city`, `state`, `postalCode`, `country`, `phone`, `email`.

`PRESET_FIELDS` — what each preset activates:

| Preset | Activates |
| --- | --- |
| `'none'` (default) | — |
| `'us'` | `postalCode`, `country` |
| `'billing'` | `addressLine1`, `city`, `state`, `postalCode`, `country` |
| `'contact'` | `email`, `phone` |

`fields` adds to (never replaces) the preset; `resolveActiveFields` merges, de-duplicates, and drops unknown keys — the same resolver the hook, `FormFieldsGroup`, vanilla, and Angular all use, so the hook validates and builds exactly the fields the UI renders. An untouched required preset field (ZIP, country) blocks submit, just like in the other bindings.

**`addressLine2` is always optional** (`ALWAYS_OPTIONAL_FIELDS`): it never fails validation when empty, even when active — the only member today, and opt-in everywhere (not part of any preset). Note the asymmetry with the hook's submit-time validation: optional fields that hold a *value* are validated even when inactive (React's value-driven contract), while active-but-untouched fields are validated too.

The `country` field stores an ISO 3166-1 alpha-2 code (`'TH'`, `'US'`) and renders as `CountryAutocomplete` inside `FormFieldsGroup`.

## Text overrides / i18n

Copy overrides are **additive**: pass any subset of the shipped text surface and it merges over the defaults (`{ ...CARD_FORM_TEXT_EN, ...overrides }`). The shipped copy is exported as `CARD_FORM_TEXT_EN` from the package root so overrides can be built against it.

### On the hook and `CardForm`

```tsx
import { CARD_FORM_TEXT_EN } from '@keeratita/card';
import { CardForm, useCardForm } from '@keeratita/card/react';

const thaiText = {
  ...CARD_FORM_TEXT_EN,
  submitDefault: 'ชำระเงิน',
  cardNumber: 'หมายเลขบัตร',
  cardNumberPlaceholder: '•••• •••• •••• ••••',
  tokenizing: 'กำลังสร้างโทเคน...',
  paymentSuccess: 'ชำระสำเร็จ!',
};

// Pre-built component — the overrides ride down through
// CardFormTextContext to every library component in the subtree,
// and to the submit pipeline's own copy.
<CardForm adapter={adapter} text={thaiText} onSubmit={onSubmit} />

// Headless — the hook resolves the text for you; render from `text`:
const { text } = useCardForm({ adapter, text: thaiText });
// text.submitDefault, text.paymentMethod, text.cardNumber, …
```

### Custom component trees — `CardFormTextContext` / `useCardFormText`

Library components read the text surface from context; `CardForm` provides it, and standalone components outside any provider fall back to the shipped defaults. To theme copy into a hand-built tree, provide the resolved surface yourself — the easiest source is the hook's own `text` return value:

```tsx
import {
  CardFormTextContext,
  useCardForm,
  FormFieldsGroup,
  SubmitButton,
} from '@keeratita/card/react';

function ThaiCheckout({ adapter }) {
  const form = useCardForm({
    adapter,
    text: { submitDefault: 'ชำระเงิน', paymentMethod: 'วิธีชำระเงิน' },
  });

  return (
    <CardFormTextContext.Provider value={form.text}>
      <form onSubmit={form.handleSubmit} noValidate>
        <FormFieldsGroup
          values={form.values}
          errors={form.errors}
          brand={form.brand}
          preset='none'
          optionalFields={[]}
          handleChange={form.handleChange}
          setFieldValue={form.setFieldValue}
          handleBlur={form.handleBlur}
          handleCvcFocus={form.handleCvcFocus}
          handleCvcBlur={form.handleCvcBlur}
          headerLabel={form.text.paymentMethod}
        />
        <SubmitButton
          isSubmitting={form.isTokenizing || form.isProcessing}
          tokenizing={form.isTokenizing}
          isSuccess={form.isSuccess}
        />
      </form>
    </CardFormTextContext.Provider>
  );
}
```

Function entries on the surface (`countriesFound(count)`, `noCountriesFound(query)`) keep their signatures — override them with your own builders. Without a provider, `useCardFormText()` returns the shipped English copy.

## Styling & theming

- **Import the stylesheet** (`@keeratita/card/vanilla/styles.css` or `styles.min.css`) — the React entry has no CSS of its own.
- **Every class is plain CSS** — override any rule in your own stylesheet. The components stay functional and accessible without the sheet.
- **Token theming:** the whole sheet is driven by a `--kg-*` token set. Override tokens on a scope class instead of chasing individual rules: `.kg-theme-light` / `.kg-theme-dark` ship with the stylesheet; with neither class the form follows `prefers-color-scheme`.

```css
.my-checkout {
  --kg-accent: #0f766e;
  --kg-surface: #ffffff;
}
```

```tsx
<div className='my-checkout kg-theme-light'>
  <CardForm adapter={adapter} />
</div>
```

- **Worked examples:** `examples/react/src/themes/` contains four theme demos — `refined-glass.tsx` (the library's own `CardForm` restyled by a single `.kg-theme-light` class, no custom component CSS), plus `dark-theme.tsx`, `corporate.tsx`, and `minimal-theme.tsx` (hand-styled `useCardForm` trees built on a shared fields component — the pattern for fully custom designs).

## Accessibility

What the library wires (preserve it in custom compositions):

- **Labels & associations:** every input has a `<label htmlFor>`, `aria-invalid`, and `aria-describedby` pointing at its row's error element; `autoComplete` tokens (`cc-number`, `cc-exp`, `cc-csc`, `cc-name`, `address-*`, `postal-code`, `country`, `tel`, `email`) and `inputMode` are set per field.
- **Error reporting:** library field rows use an icon + tooltip pattern — the error span is deliberately *not* `role='alert'` (firing every per-field alert at once gets dropped by screen readers); instead `CardForm` renders one assertive summary region (`role='alert'`, `aria-live='assertive'`) and moves focus to the first `[aria-invalid="true"]` field on failure. (`FormField`'s error span is `role='alert'` — it's the generic row, used outside the tooltip pattern.)
- **Live regions:** the form is `aria-busy` during tokenize/processing; the success panel is `role='status'` (polite) and receives focus; the country autocomplete announces filter results through a visually-hidden `role='status'` region.
- **Country autocomplete:** disclosure trigger (`role='button'`, `aria-expanded`, `aria-controls` only while open), single `role='combobox'` search input owning `aria-activedescendant`, `role='option'` rows with `aria-setsize`/`aria-posinset`, full keyboard support, focus returned to the trigger on close/select/Escape/click-outside.
- **The 3D preview is `aria-hidden`** — the inputs are the source of truth for AT.

What consumers must preserve:

- Keep the `name`/`value`/`onChange`/`onBlur` wiring (the hook reads `e.target.name`).
- In custom trees, keep the assertive summary region for `paymentError` and move focus somewhere meaningful on success (a `role='status'` panel with `tabIndex={-1}` is the library's pattern).
- Never strip the `aria-describedby`/`aria-invalid` wiring when restyling rows.
- Never log, cache, or retain PAN/CVC — and remember `token.raw` carries the vault's raw response (cardholder PII); log only `token.id`.

## Pitfalls

- **Controlled inputs.** Always bind `value={values.<field>}` + `onChange={handleChange}`; never mutate `values` directly. For programmatic changes use `setFieldValue(name, value)` — it applies the same formatting, clears the field's error, and resets `isSuccess`.
- **CVC blur/flip ordering.** `handleCvcFocus` (flip on) and `handleCvcBlur` (flip off) are separate from `handleBlur` (validation). On a hand-built CVC input wire `onFocus={handleCvcFocus}` and, on blur, call `handleCvcBlur()` then `handleBlur(e)` — `CvcInput` does this internally. Calling only `handleBlur` leaves the card flipped.
- **Post-success re-entry.** After success the number field holds `•••• •••• •••• <last4>`; the hook handles re-typing (mask-strip vs full-replace) and masked-blur automatically, but if you build your own display of `values.number`, expect the masked shape while `isSuccess` is true.
- **Never log card data.** The library scrubs on success and never logs; your `onSubmit`/`onError` handlers are the only place card-adjacent data can leak. Log `token.id` only.
- **Secret keys throw.** Adapter constructors accept only `pk_test_`/`pk_live_` (Stripe) and `pkey_test_`/`pkey_live_` (Omise) and throw for secret (`sk_…`, `skey_…`), restricted (`rk_…`), or mistyped keys. Public keys only, always.
- **SSR.** `useId` gives SSR-stable ids (no hydration mismatch for the autocomplete), but the Popover API is client-only — the dropdown panel is a plain positioned element until hydrated. In the Next.js App Router, mark your checkout components `'use client'`. In jsdom-based tests, the Popover API needs a minimal polyfill (this repo's `tests/setup.ts` provides one — `showPopover`/`hidePopover`/`:popover-open`).
- **React version.** React 18/19 required (`useId`). On React 16.8/17, stay on `v3.0.1`.
- **`CardForm` has no `submitTimeoutMs`.** The pre-built component uses the 60s default; drop to `useCardForm` if you need a different bound.
- **Duplicate submits are already guarded.** The hook ignores re-entrant `handleSubmit` calls while a tokenize is in flight — don't add your own in-flight flag on top of it.

---

[README](../README.md) · [Vanilla](vanilla.md) · [Angular](angular.md)
