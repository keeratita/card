# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [4.0.0] - 2026-12-07

### Added

- **Refined Glass theme** — the new default look: a clean, professional take on
  iOS Liquid Glass with automatic light/dark modes (`prefers-color-scheme`,
  plus `.kg-theme-light` / `.kg-theme-dark` force classes), WCAG AA contrast,
  and a bounded blur budget. The whole sheet is driven by a `--kg-*` token set;
  `docs/theming.md` is the token reference, mode guide, and brand-theme recipe.
- **Additive text overrides** — every binding accepts a `text` option (vanilla
  `CardFormOptions`, React `UseCardFormParams` / `CardForm`, Angular
  `CardSubmitConfig`): any subset of the shipped copy, merged over the defaults
  for every string the form renders. The shipped copy is exported as
  `CARD_FORM_TEXT_EN` from the package root.
- **A shared submit pipeline** owns the sequence every binding runs — validate
  → build → tokenize → await host → scrub → report — and the new Angular
  `CardSubmit` injectable exposes it as signals (`state`, `isSubmitting`,
  `isSuccess`, `token`, `error`). React gains the success-summary panel (token
  id, brand, masked fields) that vanilla always had.
- **Bounded host `onSubmit` await** — `submitTimeoutMs` (default 60s) on all
  three binding surfaces: a hung backend surfaces as a failed phase instead of
  stranding the form in its processing state.
- **Table-driven adapters** — `restTokenize` is the single vault-call
  implementation; Stripe and Omise are payload/auth configs over it.

### Changed

- **Breaking — the stylesheet is replaced, not patched.** The v3 "Liquid
  Glass" sheet gave way to Refined Glass. Class names are preserved (every
  hook and structural class survives), but the visual values changed: bounded
  blur, an AA-contrast palette, container-provided atmosphere, and the token
  layer. Apps that leaned on the old translucency need a pass;
  `docs/theming.md` documents how to restore a pre-4.0 look through tokens.
- **Breaking — the adapter error taxonomy.** `PaymentGatewayError` now carries
  the HTTP `status` of the failure; timeouts get a `request_timeout` code (the
  request may have reached the vault — retry semantics differ); `enforceHttps`
  throws a typed `https_required` error instead of a plain `Error`;
  `validateCardFieldsStrict` uses one stable `validation_error` code with the
  per-field array in `raw`. Client-side validation failures in the vanilla and
  React bindings are typed `ApiValidationError`s, so consumers can branch on
  `error.code` instead of matching message strings.
- **Behavior change — React preset-field validation.** Untouched required
  preset fields (ZIP, country) now block submit, matching vanilla and
  Angular; before, an untouched preset field slipped through to tokenization.
- **Documented relaxations.** `MMYYYY` expiry shapes are accepted everywhere
  (one parsing rule across all three bindings), and the brand length pre-gate
  widened to the networks' current maxima (Visa/Mastercard/JCB to 19 digits,
  Diners to 14–16).
- The example shell no longer restyles the library's preview — every demo now
  renders exactly what consumers get.

### Fixed

- **Security:** adapter constructors accept only publishable keys (`pk_` /
  `pkey_` allowlists — secret and restricted keys can no longer reach a
  browser bundle); the Omise PAN is capped before the request; error `raw`
  payloads carry field names, never cardholder values; `luhnCheck` length-gates
  before slicing.
- **Correctness:** one expiry-parsing rule across every binding; the Angular
  CVC cross-validation propagates to the group; brand-aware CVC maxlength
  parity; row-hook parity between bindings.
- **Accessibility:** the modal focus trap pulls escaped focus back and ignores
  disabled elements; the modal's first focus lands on the first form input
  (Enter no longer dismisses checkout); user-initiated dismissal is ignored
  mid-tokenization; the success panel is announced and focused; `aria-busy`
  tracks tokenization; the React `FormField` associates its error; focus rings
  cover every interactive element in all three bindings.
- **Documentation:** corrected false guidance in the framework guides;
  tokenization and gateway caveats documented (Stripe raw-card-data enablement
  and PCI responsibility, the Tokens API fallback trajectory; Omise token
  semantics).

### Performance

- The country comboboxes do zero list scans on the render path (O(1) lookups),
  update highlight state incrementally, and render the full match set (the
  React windowing layer is gone).
- Preview and logo writes are cached and brand-guarded; the dropdowns' global
  listeners live only while open; closed modals leave no node behind; country
  indexes build lazily.

## [3.0.2] - 2026-11-07

### Changed

- **Breaking — shipped in a patch release (a semver violation this changelog
  now records honestly): React 18 is now the minimum.** The React entry's
  `peerDependencies` narrowed from `^16.8.0 || ^17.0.0 || ^18.0.0 || ^19.0.0`
  to `^18.0.0 || ^19.0.0`, and `CountryAutocomplete` calls `useId()`
  (React 18+) unconditionally. **The last release supporting React 16.8/17 is
  v3.0.1** — apps that cannot move off 16/17 must pin it. (An earlier draft of
  this changelog framed the break as pending for 4.0.0; it shipped in 3.0.2.)
- React `FormField` renders correct autocomplete hints — `country` for the
  country field (the stored value is an ISO 2-letter code, not a country
  name) and `tel` for the phone field.

### Fixed

- **Angular `CountrySelectComponent` styles dark-first.** The component
  originally shipped hardcoded light styles and read as a white box in dark
  pages and demos; it now mirrors the React `.country-autocomplete-*` tokens,
  and a regression guard fails the suite if the light tokens return.
- The Angular country dropdown list is 300px tall and stacks like the vanilla
  and React widgets (it was 240px and in a different stacking range), so the
  three country fields look and layer the same.
- **Accessibility of the vanilla country field**: the visible control is the
  labeled, `aria-required`/`aria-describedby`/`aria-invalid` carrier (the
  hidden value input is invisible to ATs), the trigger is `readOnly` so
  type-ahead can never strand a character in it, and closed-state keystrokes
  are ignored so the hidden search box cannot mutate widget state.

## [3.0.1] - 2026-10-11

### Added

- **New core exports**: `formatPhone`, `reformatExpiryDate`,
  `validateCardNumberLength`, and `isCardLengthValid` are now exported from
  the package root entry (previously documented in `docs/react-usage.md` but
  unreachable).
- **New core export**: `getExpectedCvcLength(brand)` returns how many digits a
  brand's CVC prints — Amex 4, every other brand 3.
- **Angular**: `CountrySelectComponent` now emits `countrySelected` — a
  code-only output mirroring the React `onChange` contract.
- **Country autocomplete behaves the same in every binding**: vanilla, React
  and Angular now share one implementation of open/close, filtering, keyboard
  navigation and viewport placement, so the country field no longer differs
  depending on which framework you use.
- **Stylesheets are importable subpaths**: `@keeratita/card/vanilla/styles.css`
  and `@keeratita/card/vanilla/styles.min.css` are now in the `exports` map, so
  the documented React statement `import '@keeratita/card/vanilla/styles.css'`
  actually resolves (it previously threw `ERR_PACKAGE_PATH_NOT_EXPORTED`).
- **React `FormField` is styled by the library**: the shared stylesheet gained a
  `.form-field` block (`__label`, `__input`, `__error`, `__required`, the
  `--error` modifier), so an app that imports the library stylesheet gets a
  styled stacked field instead of an unstyled one.

### Changed

- **React `useCardForm` failure copy changed** (de-duplicated with the
  vanilla/Angular bindings, which already shipped these strings): the
  client-side validation failure `paymentError` / `onError` message is now
  `"Please correct the invalid fields above."` (was `"Please correct the
  invalid fields."`) and the generic tokenize-failure fallback is now
  `"Payment processing failed. Please try again."` (was `"Payment processing
  failed."`). Consumers that match these strings (tests, analytics alert
  filters) should update their matchers; error `name`/shape are unchanged.
- `addressLine2` is now consistently optional across all bindings: an empty
  value no longer fails `validateField` (was already optional in Angular), and
  the vanilla form no longer marks it `required`.
- Angular `CountrySelectComponent`: click-outside closes the dropdown,
  Escape restores focus to the trigger, the live region is wired as a proper
  `combobox`/`listbox` with `aria-activedescendant`, and the list is clamped
  to the viewport.
- The shared combobox filter matches country **codes exactly** in the country
  field of **all three bindings** (a partial query like `"t"` no longer
  surfaces Chad `"TD"` in the vanilla form either). The generic
  `AutocompleteDropdown` keeps its original value-prefix matching by default;
  `CountryAutocomplete` opts out with the new `includeValuePrefixMatch: false`
  config option, which is also available to custom consumers of the widget.
- Vanilla `AutocompleteDropdown`/`CountryAutocomplete` keyboard navigation
  now **wraps** at the list ends instead of clamping.
- `moveHighlight` (root export): the first Arrow key press with no current
  selection now highlights the first item (previously ArrowUp jumped to the
  last item).
- React `CountryAutocomplete`: option rows expose
  `aria-setsize`/`aria-posinset`, the "scroll or type to find more" hint
  moved into an `aria-live` region, the list clamps to the viewport,
  arrowing past the rendered page grows the lazy window instead of
  highlighting unrendered rows, and an empty filter result now renders a
  "no countries found" row instead of a silently empty listbox.
- **One combobox ARIA contract across vanilla, React and Angular**: the
  trigger is a disclosure `button` that always reports `aria-expanded`, while
  the search input is the single `role=combobox` while open and owns
  `aria-activedescendant`; option rows carry `aria-setsize`/`aria-posinset`
  in every binding.
- **Placement**: dropdowns no longer render past the bottom of the viewport —
  the shared placement math clamps the height to the space that actually
  exists below the anchor, the Angular list keeps a usable minimum height
  instead of collapsing, and all three bindings reposition on resize.
- `reformatExpiryDate` now normalizes `MM/YYYY` (and a short month) correctly:
  `"12/2025"` → `"12 / 25"` and `"1 / 2030"` → `"01 / 30"` (previously the
  4-digit-year form could produce the century digits or a clamped month).
- `validateCardNumberLength` results now include the detected `brand`, so UI
  code can label a length message without detecting the brand a second time.
- Styling: form field labels and error text meet contrast guidelines on the
  dark surface, chevrons and the dropdown arrow rotate consistently, and the
  screen-reader-only helper (`visually-hidden`) is shared by all bindings.
- React `CountryAutocomplete` hides its live-region text with inline styles
  instead of relying only on the shared `.visually-hidden` class, so the
  result count cannot appear on screen for apps that do not import the
  stylesheet. Both framework guides now document importing
  `@keeratita/card/vanilla/styles.css` (React import, Angular `angular.json`
  `styles` entry).
- **Keyboard behavior is now identical across the three bindings**: **`ArrowUp`
  on a closed country select opens the list in React and Angular** (it already
  did in vanilla), Escape or Enter from the search box returns focus to the
  trigger, closing from the trigger leaves focus alone, and keys reaching the
  hidden search input can no longer drive a closed list.
### Deprecated

- Angular `CountrySelectComponent.countryChange` — use `countrySelected`;
  `countryChange` still emits `{ name, value }` where `name` is the control
  name (not the country name).

### Fixed

- **React: the CVC field no longer accepts 4 digits for non-Amex cards** — the
  limit now follows the brand, matching what the formatter already enforced.
- **The shipped `CountrySelectComponent` works in an AOT application with
  `strictTemplates`**, so Angular apps can import it from
  `@keeratita/card/angular` instead of keeping a local copy.
- **Angular trigger role inversion**: the trigger reported `role="combobox"`
  while *closed* and `role="button"` while *open* — the inverse of the contract
  the React and vanilla bindings implement, which left screen readers with no
  stable disclosure control and a second combobox competing with the search
  input. The trigger is now a `button` in both states and points
  `aria-controls` at the listbox only while that listbox exists, so a screen
  reader sees one stable disclosure control and one combobox.
- **Focus dropped to `<body>` when a country list closed** (React selection and
  outside click; Angular outside click). The search input is unmounted on close,
  so unless focus is moved explicitly the keyboard user loses their place. Every
  close path in all three bindings now returns focus to the trigger — matching a
  native `<select>` — and only when focus was actually inside the widget, so an
  outside click that hit nothing focused does not steal focus.
- **Documented React stylesheet import failed**: `@keeratita/card/vanilla/styles.css`
  was not in the `exports` map, so every React app that followed the guide
  failed to build. (The Angular guide's `angular.json` path kept working because
  it references the file directly rather than through the exports map.)

### Removed

- Dead rules in the published stylesheet: `.form-section-header` was declared
  twice with the earlier block fully shadowed by the later one, and
  `.row-country .ios-input-row` was declared twice with identical declarations.
  Both were unreachable, so no rendered output changes.

## [3.0.0] - 2026-08-13

### Added

- **Angular 22 support**: peer dependencies now require Angular `>= 21` and the
  library is built/tested against the latest stable release (22.x). The Angular
  entry point uses modern signal-based syntax throughout: `input()`/`output()`/
  `computed()`, the `@if`/`@for` control flow, `inject()` DI, and standalone
  components/directives (shipped with explicit `standalone: true` so consumer
  AOT builds can resolve them).
- `disposeCardFormGroup` releases the internal CVC cross-validation
  subscription created by `createCardFormGroup` (call it when the form group is
  no longer needed, e.g. on component destroy, to avoid a per-form leak).
- Stripe/Omise adapters throw immediately at **construction** when given a
  secret-looking key (`sk_` / `skey_`) instead of sending it to the vault.
- Shared `isThenable` helper so the double-loading `onSubmit` lifecycle awaits
  cross-realm promises and thenables consistently in every binding.
- Form submits are now guarded against re-entrancy (Enter key / double-click)
  to prevent duplicate `tokenize()` calls and double charges; guarded-out
  submits are silently ignored (no `onError`).
- Reject submit buttons and validation error regions in React announce state
  via `aria-busy` / `role="alert"`; visible keyboard focus rings and
  `prefers-reduced-motion` overrides added to the stylesheet.
- README + integration guides now state the env-key rule explicitly: frontend
  env vars may hold **public/publishable keys only** (`pk_` / `pkey_`); secret
  keys (`sk_` / `skey_`) must never enter `.env` files or client bundles.

### Fixed

- Card numbers are no longer truncated by brand: 19-digit PANs (e.g. modern
  Visa) and 16-digit Diners Club International cards (`36`/`38`/`39` prefixes)
  can be entered and tokenized again; the input `maxLength` is a safe upper
  bound (17 Amex / 23 others).
- Expiry typing: typing `2` `0` `2` `5` now formats as `02 / 25` instead of
  being silently clamped to `12 / 25`; a single leading `0` is preserved as an
  intermediate state; `13`-`19` still clamp to `12`.
- Network timeouts now surface as `NetworkError` with the message
  `"Request timed out."` (previously the raw `AbortError` message surfaced,
  and the branch was effectively unreachable); the timeout now covers the
  response body read, not just the headers.
- React: editing a field after a successful payment resets the success state,
  and re-entering a card number strips the masked `•••• •••• •••• 4242` prefix
  instead of appending digits to it; blurring the masked number (without
  typing) no longer surfaces an "Invalid card number." error.
- Card-number caret position: typing the 5th digit (which makes the formatter
  insert a space) no longer jumps the caret in front of the new space; caret
  restoration now positions against the raw typed value.
- Vanilla: the inline error message under an optional field (email, phone,
  postal code, city, …, country) is now rendered — previously only the red
  invalid highlight appeared.
- Vanilla: the CVC input is cleared after successful tokenization (previously
  it stayed in the DOM, e.g. across modal open/close cycles).
- Angular: custom country option text and the email mask are now escaped;
  required-field semantics are consistent between `renderOptionalFieldHtml`,
  `createCardFormGroup`, and the React/vanilla bindings.
- Rust-format documentation mismatches: README presets (`us` includes Country),
  React pre-built components note, HTTPS requirement, `submitButtonText`
  default (`Pay Now`), and the React examples README (removed stale Create
  React App instructions).

### Changed

- React `CvcInput` prop `onBlurCvc` renamed to `handleCvcBlur` for consistency
  with the hook and `FormField`.
- `formatExpiry` normalizes a month typed without a leading zero (`2`, `20`,
  `2025`) as `0X` instead of clamping to `12`. Note for direct callers of the
  exported function: intermediate values like `formatExpiry("20")` now return
  `"02"`, so re-test autofill/saved-value flows that pre-format expiries.
- **`onError` now also fires for client-side validation failures** (previously
  only gateway/network failures, despite docs). It receives a generic
  `Error("Please correct the invalid fields.")`; field-level details stay in
  per-field errors. Consumers using `onError` solely as a "payment failed"
  signal should gate on error type/code.
- Angular validation error objects are now static descriptors (see Breaking).
- The Angular entry is now shipped as **Angular partial-compiled output**
  (`ngc -p tsconfig.ngc.partial.json` + `scripts/ship-angular-partial.js`)
  instead of tsup/esbuild runtime decorators. This is what makes the
  components/directives importable in AOT-compiled Angular CLI apps
  (previously such imports failed with NG2012).
- The Angular test suite no longer mocks `@angular/core`; directive tests
  instantiate inside a real injection context.

### Security

- The Omise adapter no longer attaches the raw card object (PAN + CVC) to
  `ApiValidationError.raw`; only the validated field value is included.
- Angular validators no longer echo raw control values (PAN/CVC) into
  `ValidationErrors`, preventing accidental leakage into logs/analytics.
- Vanilla country autocomplete options and the email success mask are escaped
  before insertion into the DOM.
- Documentation/example code no longer demonstrates `console.log` of raw form
  values (PAN/CVC).

### Breaking

- **Angular `>= 21` required.** Angular 14–20 are no longer supported. The
  Angular entry point uses signal-based APIs and control-flow syntax that
  requires at least Angular 17.3; the declared floor is now 21 to track the
  latest releases. Angular consumers also need Node >= 22 for the example app.
- **Angular validator error shapes changed**: error objects are static
  descriptors, e.g. `{ creditCard: true }` instead of
  `{ creditCard: { value: "4111…" } }`. Error *keys* are unchanged. Consumers
  that read `form.get('x')?.errors?.creditCard` still work; consumers that
  read `.value` inside the error object need updating (and should never have
  held the raw PAN there).
- **Angular signal inputs/outputs are type-level breaking**: the emitted d.ts
  now exposes `InputSignal` (from `input()`) and `OutputEmitterRef` (from
  `output()`) instead of plain fields/`EventEmitter`. Template bindings
  (`[cardNumber]`, `(countryChange)`) are unchanged; only programmatic reads
  of these members (unit tests, wrapper components, `.next()` calls) break.
- **React `CvcInput.onBlurCvc` → `handleCvcBlur`** (prop rename).
- **Expiry validation no longer accepts 6-digit (MMYYYY) values** — the branch
  was unreachable from any input and contradicted the Angular validator;
  regression to the documented MM/YY contract.
- **Adapters reject secret keys at construction** (`sk_` / `skey_` prefixes):
  the throw happens in the adapter constructor, so `new StripeAdapter({ publicKey: 'sk_...' })`
  fails at setup time (any try/catch around `tokenize()` will not catch it).

### Removed

- None.
