/**
 * Screen-reader-only styling — the single source of truth for all three
 * country-combobox bindings. The live region that announces filter results
 * must stay in the accessibility tree while disappearing from the visual
 * layout, and the React entry ships no stylesheet of its own: a consumer
 * that does not import `@keeratita/card/vanilla/styles.css` would otherwise
 * see the announcement rendered on the page. That is why every binding
 * inlines the recipe instead of relying on the shared `.visually-hidden`
 * class.
 */

/**
 * The SR-only recipe as a style object (React binding): a 1×1 box, pulled
 * out of flow with a negative margin and clipped — both the legacy `clip`
 * and the modern `clip-path`, so every engine hides the element while
 * screen readers still announce it.
 */
export const VISUALLY_HIDDEN_STYLE = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
} as const;

/**
 * `VISUALLY_HIDDEN_STYLE` serialized for bindings that write a `style`
 * attribute string (vanilla's DOM API, Angular's template). Derived from
 * the object so the two forms cannot drift: camelCase properties become
 * kebab-case declarations, joined declaration-for-declaration.
 */
export const VISUALLY_HIDDEN_CSS: string = Object.entries(
  VISUALLY_HIDDEN_STYLE,
)
  .map(([property, value]) =>
    `${property.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`)}:${value}`,
  )
  .join(';');
