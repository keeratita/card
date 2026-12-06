# Theming — the `--kg-*` token set

The stylesheet ("Refined Glass") is driven entirely by CSS custom properties. Themes override **tokens on a scope class** — never individual rules. Every consuming rule keeps its value as a `var()` fallback, so a token that is never overridden renders exactly the default.

```html
<!-- Force light glass inside a dark host page: -->
<div class="kg-theme-light"> …forms, previews, modals… </div>
```

## Modes

| How | Effect |
|---|---|
| (nothing) | Follows `prefers-color-scheme` — dark glass by default, light glass on light-OS hosts |
| `.kg-theme-dark` | Force dark glass on the subtree |
| `.kg-theme-light` | Force light glass on the subtree |

The active mode also sets `color-scheme`, so UA form controls (autofill, scrollbars, native selects) match the rendered surface. Tokens inherit, so a wrapper class reaches every component inside it — including body-appended dropdowns rendered while the wrapper is the focus origin… (dropdowns resolve tokens where they render; for modals opened inside a themed wrapper, the theme class must be on an ancestor of the modal content or on `:root`).

`@media (prefers-reduced-transparency: reduce)` drops the blur budget to zero; the near-opaque panel alphas carry legibility alone.

## Token reference

### Palette

| Token | Dark (default) | Light | Role |
|---|---|---|---|
| `--kg-accent` | `#0a84ff` | `#0062cc` | Focus rings, borders, highlights |
| `--kg-cta-bg` / `--kg-cta-fg` | `#0062cc` / `#ffffff` | `#0062cc` / `#ffffff` | Submit button (AA: 5.8:1) |
| `--kg-danger` | `#ff453a` | `#b42318` | Errors, invalid states (AA: 5.0 / 6.6:1) |
| `--kg-danger-soft` | `rgba(255,69,58,0.1)` | `rgba(180,35,24,0.08)` | Invalid row wash |
| `--kg-success` | `#30d158` | `#1e7e34` | Success text, success button bg |
| `--kg-success-fg` | `#08290f` | `#ffffff` | Text on the success button (AA: 7.8 / 5.1:1) |
| `--kg-success-soft` / `--kg-success-border` | green alphas | green alphas | Status panel |
| `--kg-text` | `#ffffff` | `#16181d` | Primary text |
| `--kg-text-muted` | `rgba(255,255,255,0.55)` | `rgba(22,24,29,0.62)` | Labels, secondary text (AA: 6.0 / 5.0:1) |
| `--kg-text-faint` | `rgba(255,255,255,0.58)` | `rgba(22,24,29,0.6)` | Placeholders (AA: 6.5 / 4.7:1) |
| `--kg-border` | `rgba(255,255,255,0.08)` | `rgba(22,24,29,0.14)` | Hairlines |
| `--kg-border-strong` | `rgba(255,255,255,0.14)` | `rgba(22,24,29,0.2)` | Panel/card borders |
| `--kg-hover-border` | `rgba(255,255,255,0.25)` | `rgba(22,24,29,0.28)` | Hover border emphasis |
| `--kg-icon` | `rgba(255,255,255,0.5)` | `rgba(22,24,29,0.55)` | Chevrons, arrows |
| `--kg-hover` | `rgba(255,255,255,0.08)` | `rgba(22,24,29,0.06)` | Row hover / focus tints |
| `--kg-selected` | `rgba(10,132,255,0.15)` | `rgba(0,98,204,0.1)` | Selected list row |
| `--kg-highlight` | `rgba(10,132,255,0.22)` | `rgba(0,98,204,0.14)` | Keyboard-highlighted row |
| `--kg-focus-ring` | `rgba(10,132,255,0.14)` | `rgba(0,98,204,0.16)` | Glow rings |
| `--kg-scrollbar` / `--kg-scrollbar-hover` | white alphas | ink alphas | List scrollbars |
| `--kg-chevron` | white-ink data-URI | ink data-URI | Disclosure chevron (paints in the mode's ink) |

### Surfaces & atmosphere

| Token | Dark | Light | Role |
|---|---|---|---|
| `--kg-atmosphere` | deep slate gradient | cool paper gradient | The container's own backdrop — the form is legible on any host page |
| `--kg-surface` | `rgba(255,255,255,0.04)` | `rgba(255,255,255,0.72)` | Grouped list |
| `--kg-surface-raised` | `rgba(255,255,255,0.06)` | `rgba(255,255,255,0.92)` | Inputs, search fields, autofill |
| `--kg-panel` | `rgba(16,18,24,0.92)` | `rgba(255,255,255,0.97)` | Dropdown panels |
| `--kg-modal-bg` | `rgba(16,18,24,0.88)` | `rgba(248,249,252,0.95)` | Modal content |
| `--kg-scrim` | `rgba(0,0,0,0.65)` | `rgba(22,24,29,0.45)` | Modal overlay |
| `--kg-face-bg` / `--kg-face-tint-a` / `--kg-face-tint-b` | opaque-leaning gradients + blue/violet tints | white gradients + subtle tints | Card faces (gradient-only — no blur) |
| `--kg-face-border` | `rgba(255,255,255,0.14)` | `rgba(22,24,29,0.14)` | Card face border |
| `--kg-signature` / `--kg-signature-alt` | white alphas | ink alphas | Signature-strip pattern |

### Effects, geometry, type, motion

| Token | Value | Role |
|---|---|---|
| `--kg-blur-panel` | `20px` | The only blur surfaces: dropdown panels |
| `--kg-blur-overlay` | `20px` | The only other blur surface: modal overlay |
| `--kg-shadow-card` / `--kg-shadow-panel` | mode-tuned | Elevations |
| `--kg-radius-card` / `-panel` / `-modal` / `-container` / `-pill` | `20/14/24/24/9999px` | Radii |
| `--kg-font` / `--kg-font-mono` | Inter stack / mono stack | Typography (the font is referenced, not bundled — load it yourself or override) |
| `--kg-duration-fast` / `-modal` / `-flip` | `0.2s / 0.3s / 0.45s` | Motion |
| `--kg-ease-out` / `--kg-ease-spring` | standard / overshoot | Easings |
| `--kg-z-modal` | `1000` | Modal stacking |

**Blur budget:** real `backdrop-filter` exists only on the modal overlay and dropdown panels. Card faces, the grouped list, and the status panel render glass through gradients and alpha alone — the old sheet stacked up to six concurrent blur regions, and the 3D flip animated two blurred faces (worst-case GPU combination on mobile checkout).

## Custom brand theme

Override tokens on your own scope class. Base it on a shipped mode and re-tint:

```css
/* Acme brand: light-glass base, brand accents. */
.kg-theme-acme {
  /* start from the light set (copy the block from the stylesheet's
     .kg-theme-light rule), then override what the brand owns: */
  --kg-accent: #6d28d9;
  --kg-cta-bg: #5b21b6;
  --kg-highlight: rgba(109, 40, 217, 0.14);
  --kg-focus-ring: rgba(109, 40, 217, 0.16);
  --kg-atmosphere: linear-gradient(165deg, #faf5ff 0%, #f3e8ff 100%);
}
```

Apply the class to any wrapper around the components (or to your app root). Contrast is your responsibility: the shipped values are computed to WCAG AA — keep new values ≥4.5:1 for text and ≥3:1 for UI boundaries.

## Restoring the pre-4.0.0 look (migration)

The v3.0.2 sheet is in git history (`git show v3.0.2:src/vanilla/styles.scss`). The highest-impact differences to restore, as a token block:

```css
.kg-theme-legacy-dark {
  --kg-accent: #0a84ff;
  --kg-cta-bg: #0a84ff;          /* old CTA was 3.65:1 — do not ship this */
  --kg-text-faint: rgba(255, 255, 255, 0.2); /* old placeholders were 1.9:1 */
  --kg-blur-panel: 40px;
  --kg-blur-overlay: 25px;
  --kg-panel: rgba(10, 11, 14, 0.95);
  --kg-modal-bg: rgba(10, 11, 14, 0.7);
  --kg-radius-card: 20px;        /* unchanged */
}
```

Plus: the old sheet had no container atmosphere (it assumed a dark host page), blurred card faces, and a 0.6s flip. Full fidelity means copying the v3.0.2 literals into tokens — the compiled old sheet (`dist/vanilla/styles.css` at tag `v3.0.2`) is the literal source of truth.

## Class map & enforcement

The stylesheet styles ~105 class names across the form, preview, modal, and both combobox families (`.autocomplete-*` for vanilla, `.country-autocomplete-*` for React, `.country-select-*` inside the Angular component). A documented set of **hook classes** (`row-*`, `card-*-input`, `card-*-preview`, `submit-btn`, `token-status`, …) carry no visual rules by design — they exist for JS/tests.

This contract is enforced, not documented-by-vibes: the dist-consumer suite scans every emitter, mounts the built forms, and fails if a rendered class is neither styled nor allowlisted; every `var(--kg-*)` must resolve to a `:root` definition; React components may not hardcode palette values. **If you rename or drop a class, those tests fail loudly** — run `npm run build && npm run test:dist` before shipping a theme change.
