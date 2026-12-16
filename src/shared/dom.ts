/**
 * DOM helpers shared by the bindings: per-instance id generation and
 * widget container resolution. DOM-dependent and framework-agnostic, so
 * they live in the shared tier (next to input-mutation.ts) and are not
 * exported from any package entry point.
 */

/** Counters are per prefix so folding call sites into this factory does
 *  not change the id values widgets already emit; ids are referenced from
 *  aria-controls / aria-activedescendant IDREFs, and multiple widgets on
 *  one page must never collide. */
const instanceCounters = new Map<string, number>();

/** The next unique DOM id for `prefix`, e.g. `autocomplete-1`. */
export function nextDomId(prefix: string): string {
  const next = (instanceCounters.get(prefix) ?? 0) + 1;
  instanceCounters.set(prefix, next);
  return `${prefix}-${next}`;
}

/**
 * Resolves a widget container given as an element or a CSS selector.
 * Throws when a selector matches nothing: mounting into a missing
 * container would otherwise defer the failure to an opaque render error.
 */
export function resolveContainer(
  container: HTMLElement | string,
): HTMLElement {
  if (typeof container !== 'string') return container;
  const el = document.querySelector(container);
  if (!el) {
    throw new Error(`Container element not found: ${container}`);
  }
  return el as HTMLElement;
}
