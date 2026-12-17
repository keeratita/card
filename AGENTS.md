# AGENTS.md

Guidance for AI agents (and human contributors) working in this repository.

## Project Overview

`@keeratita/card` is a lightweight, framework-agnostic TypeScript library for building secure, iOS-style credit card input forms with real-time formatting/validation, a 3D card preview, and direct REST tokenization to Stripe and Omise.

Key characteristics:

- **No SDK/CDN scripts** — the library talks directly to Stripe (`api.stripe.com/v1/tokens`) and Omise (`vault.omise.co/tokens`) over REST.
- **Framework-agnostic** — ships separate entry points for Vanilla JS, React, and Angular.
- **Security-sensitive code** — this package processes PAN/CVC data. Treat all changes with extra care (see [Security](#security)).
- **Clean architecture** — `src/core` contains all framework-agnostic logic; framework directories are thin wrappers over it.

## Repository Structure

```
src/
  index.ts            # Core entry point (shared API: domain, validation, formatters, adapters, data)
  core/               # Framework-agnostic logic — the heart of the library
    constants.ts      # Package version + max field length constants (single source of truth)
    security.ts       # sanitizeInput, escapeHtml — applied to all user input before rendering
    domain/           # card.ts, brand.ts, token.ts, validation.ts, optional-fields.ts, card-brand-logos.ts
    form/             # Framework-agnostic form state machine: validateField, buildCard, masking, caret, success summary
    form/combobox.ts  # Shared combobox core (comboboxReduce, comboboxFilter, comboboxKeyCommand, isComboboxKeyHandled, computeDropdownPlacement) used by all 3 bindings; the key-command pair is also public on the `.` entry for custom bindings
    formatters/       # card-formatter.ts: formatCardNumber, formatExpiry, formatCvc, cleanDigits
    adapters/         # base.ts (errors), stripe.ts, omise.ts, validate-card.ts
  vanilla/            # Vanilla JS: CardForm (inline), CardModal (popover checkout), autocomplete dropdowns, styles.scss
  react/              # React: useCardForm hook + form components + country autocomplete
  angular/            # Angular: validators, directives, form-group helpers, components
  data/               # countries.ts (+ COUNTRIES data, flag emojis)
  lang/               # Localization strings (en.ts)
tests/                # Mirrors src/ layout (tests/core, tests/vanilla, tests/react, tests/angular)
docs/                 # Committed per-binding API guides (vanilla.md, react.md,
                      # angular.md); any other docs/ content stays gitignored
examples/             # Runnable demos: vanilla/, react/, angular/ — npm workspaces,
                      # installed from the repo root (no per-example npm install, no per-example lockfile)
scripts/              # generate-dist-package-json.js + ship-angular-partial.js (build helpers)
                      # build-pages-site.sh assembles the GitHub Pages site/ from built
                      # artifacts only (library dist/, examples/react/dist/, the Angular
                      # browser build) — CI and local verification both run it.
```

Source layout rule: **code lives in `src/`, tests in `tests/`, mirroring the same folder structure** (e.g. `src/react/useCardForm.ts` → `tests/react/useCardForm.test.ts`).

## Commands

| Command | Purpose |
| --- | --- |
| `npm run build` | Full build: Angular partial compile (`ngc -p tsconfig.ngc.partial.json`), tsup (all 4 entry points, CJS+ESM+dts), dist package.json generation, shipping the Angular partial output (`node scripts/ship-angular-partial.js`), and SASS compilation |
| `npm run build:core` / `build:vanilla` / `build:react` / `build:angular` | Build a single entry point |
| `npm run dev` | Watch mode for tsup + sass |
| `npm test` | Run all Vitest tests (jsdom environment) |
| `npm run test:dist` | Consumer suite against the **built** `dist` artifacts (run after `npm run build`; skips itself when `dist/` is missing) |
| `npm run verify` | The quality gate: lint → build → coverage-pinned test suite → dist-consumer check — the exact sequence CI runs, and the single source of truth for it |
| `npm run lint` | ESLint (flat config, typescript-eslint) over `src` |
| `npm run release` | Tag + GitHub release via release-it (bumps version) |
| `npm run deploy` | Build then `npm publish --access public` |
| `npm run demo` / `demo:react` / `demo:angular` / `demo:all` | Run the demos for local validation |

The Husky pre-commit hook runs `npm run lint && npm test` — the full suite, including the Angular
suites. (Three Angular files were excluded from this hook while a decorator-lowering
bug in the test toolchain made them fail; `experimentalDecorators` in
`tsconfig.json` fixed that, so the exclusions are gone.)

### Traps when validating in a browser

The examples consume `dist`, so a green demo run only says something about your
change if the served artifacts are actually current:

- **Build before you serve.** Running `npm run build` while `ng serve` is
  watching makes it rebuild the instant tsup deletes `dist/*.d.ts`, so it
  reports `TS7016 Could not find a declaration file` and
  `NG1010 'imports' must be an array of components` — then *caches* that
  failure, and later rebuilds replay identical errors in 0.000s. Restart the
  dev server; a build started mid-watch says nothing about your code.
- **Bypass the HTTP cache.** Vite serves pre-bundled dependencies with
  `Cache-Control: max-age=31536000, immutable`, so a demo can keep executing
  pre-change modules even after a rebuild and an `.angular/cache` wipe. Reload
  with the cache disabled before trusting browser verification.

## Architecture Principles

1. **Keep `src/core` framework-agnostic.** Core modules must not import React, Angular, or DOM/framework APIs. Framework-specific behavior lives in `src/react`, `src/angular`, `src/vanilla` and delegates to core.
2. **Adapters implement `PaymentGateway`** (`src/core/domain/card.ts: tokenize(card): Promise<Token>`). To add a new provider, implement the interface and register it in `src/core/adapters/` and `src/index.ts`.
3. **Constants are the single source of truth.** Max lengths and the package version live in `src/core/constants.ts`; validation and adapters must reference them, never hardcode. The version is auto-synced by `@release-it/bumper` — do not hand-edit `PACKAGE_VERSION`.
4. **All user input is sanitized/escaped** via `src/core/security.ts` helpers before it reaches the DOM (see Security).
5. **Styles are written in SCSS** (`src/vanilla/styles.scss`) and compiled to `dist/vanilla/styles.css` + `styles.min.css`. Do not edit generated dist CSS by hand.

## Code Conventions

Enforced by ESLint (`eslint.config.mjs`) and `tsconfig.json`:

- **TypeScript strict mode** is on. No `@ts-ignore`/`any` without a strong reason (`no-explicit-any` is a warning).
- **Interfaces are PascalCase and must NOT be prefixed with `I`** (e.g. `CardFormOptions`, not `ICardFormOptions`).
- **Max 6 parameters** per function (`@typescript-eslint/max-params`).
- **No unused variables** — arguments named with a leading `_` are exempt.
- **No `debugger` statements.** `console.*` is warned.
- Imports use the `@/` alias only in tests (Vitest resolves `@` → `./src`). Source files use relative imports.
- `Target ES2022`, `moduleResolution: bundler`, `jsx: react-jsx`.

## Testing

- **Vitest**, `jsdom` environment, globals enabled. See `vitest.config.ts` and `tests/setup.ts` (Angular JIT + DOM mocks).
- The React autocomplete uses the browser Popover API; jsdom recognizes the `popover` attribute (a closed
  popover is not focusable) but does not implement `showPopover()`, so `tests/setup.ts` polyfills the minimal
  API surface. Keep that polyfill or the focus-restoration suites fail.
- Tests live in `tests/` mirroring `src/` layout. DOM-rendering tests use `@testing-library/react`.
- Follow existing conventions: `describe`/`it` with behavioral naming, per-framework suites (e.g. `Angular Components - renderOptionalFieldHtml`).
- Coverage is collected with v8 for `src/**/*.ts` — run `npm test` before finalizing changes and make sure you haven't broken existing suites.
- **`tests/dist-consumer.test.ts` validates the published artifacts**, not `src`: it resolves every entry (plus both stylesheets) through the `package.json`
  `exports` map and JIT-renders the shipped `CountrySelectComponent`. Every
  other suite imports `src`, so only this one catches a broken tsup config, a
  missing `exports` subpath, or a stale `.ngcompile` intermediate. Run
  `npm run build && npm run test:dist` before releasing.

## Dependencies & `npm audit` posture

The library ships **no runtime dependencies** (peer deps only), so `npm audit --omit=dev` is clean and every
finding is dev/release tooling. Current state — read this before "cleaning up" `package.json`:

- **`overrides.basic-ftp` (keep it).** `release-it → proxy-agent → pac-proxy-agent → get-uri` pins
  `basic-ftp ^5.x`, a line with no patched release; 6.2.1+ fixes the quadratic-time directory-listing
  parser (GHSA-c475-qrg2-pj4r). `get-uri` only uses basic-ftp for `ftp:` fetches, and basic-ftp v6's sole
  breaking change (separate transfer hosts now off by default) does not apply there.
- **`release-it` v21 + `@release-it/bumper` v8.** v21 pins a patched `undici`
  (currently 7.30.1 — it tracks release-it's own pin); v8 of bumper is the
  release-it-21-compatible peer. Bumper 8 still honours the `text/typescript` bump of `PACKAGE_VERSION`.
- **TypeScript stays on 6.x.** `@angular/compiler-cli` v22 peers `typescript >=6.0 <6.1`, so TypeScript 7
  is not installable against the Angular toolchain the build runs on (`ngc -p tsconfig.ngc.partial.json`).
- **`braces` (GHSA-vfj7-8cjw-p6xm) — accepted, do not chase.** No patched release exists upstream
  (`first_patched_version: null`), and `npm audit fix --force` "fixes" it by downgrading
  `@release-it/bumper` to 1.2.0 — worse than the finding. It is reachable only through
  `@release-it/bumper → fast-glob`, which globs the file patterns in `.release-it.json` (repo-controlled,
  not attacker-controlled). Never run `npm audit fix --force` in this repo.
- **`examples/angular` has no `@angular-devkit/build-angular`** on purpose — the example builds and serves
  with `@angular/build` (`angular.json` uses `@angular/build:application` / `:dev-server` / `:extract-i18n`).
  That devDependency was the only path to `webpack-dev-server → http-proxy-middleware → micromatch → braces`;
  re-adding it re-opens four advisories.

## Security

This library handles **raw payment card data (PAN, CVC)** in the browser. Non-negotiables:

- Never log, cache, or retain card numbers/CVCs. `maskSensitiveValue` is used for display; card data is dereferenced after tokenization (see `useCardForm.handleSubmit`).
- Any new handling of input must go through `sanitizeInput`/`escapeHtml` (XSS prevention).
- Tokenization must be direct-to-vault via the adapters — do not introduce server-side relays or SDK CDNs.
- Secrets (Stripe/Omise keys) are never part of the library; consumers pass `publicKey` in adapter options at runtime.

## Public API & Entry Points

`package.json` `exports` map is the public surface. Always keep it in sync when adding exports:

- `.` → core (`src/index.ts`)
- `./vanilla` → `src/vanilla/index.ts`
- `./react` → `src/react/index.ts`
- `./angular` → `src/angular/index.ts`
- `./vanilla/styles.css` / `./vanilla/styles.min.css` → the compiled stylesheet
  (`src/vanilla/styles.scss`). Both guides tell consumers to import these, so a
  missing subpath breaks every app that follows the docs; keep the root
  `exports` map and `scripts/generate-dist-package-json.js` (dist copy) in sync.

New exports must be re-exported from the matching entry file, and types must be exported alongside runtime values.

## Release Process

1. `npm run release` — release-it bumps the version, syncs `src/core/constants.ts` via `@release-it/bumper`, commits `chore: release vX.Y.Z`, and creates a GitHub release.
2. `npm run deploy` — builds and publishes to npm (`access: public`).
3. Version bumps are the only intentional edit to `PACKAGE_VERSION` in `src/core/constants.ts`.

The GitHub Actions workflow (`demo-pages.yml`) builds the package and deploys the demo site to GitHub Pages on `main` (Node 22, `npm ci`).

## Validation Checklist

Before considering a change complete:

1. `npm run lint` — no new errors.
2. `npm test` — full suite passes (including Angular tests that pre-commit skips).
3. `npm run build` — dist artifacts build cleanly and entry-point exports resolve.
4. `npm run test:dist` — the built artifacts (all four entries, both stylesheets,
   the shipped Angular component) behave like the source they were built from.
   Items 1–4 are bundled as `npm run verify` — the same sequence CI runs, with
   item 2's suite under the 100% coverage ratchet (`vitest run --coverage`).
5. If examples/tests touch rendering, sanity-check via `npm run demo` where feasible.
6. `npm audit --omit=dev` — stays clean (the shipped package has no runtime deps). A dev-only finding may be
   accepted per [Dependencies & `npm audit` posture](#dependencies--npm-audit-posture); never fix one with
   `npm audit fix --force`.
