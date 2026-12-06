/**
 * Reduced-motion gates for SCRIPT-driven animation. The CSS media query in
 * the stylesheet covers declarative animation/transition; WAAPI calls and
 * `scrollIntoView({ behavior: 'smooth' })` need an explicit check.
 */

/** True when the user asked for reduced motion. jsdom (and any
 *  non-browser harness) may lack matchMedia entirely — treat that as
 *  "no preference". */
export function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Degrades a smooth scroll to an instant one under reduced motion; every
 * other option passes through unchanged.
 */
export function reducedMotionScrollOptions(
  base: ScrollIntoViewOptions,
): ScrollIntoViewOptions {
  return prefersReducedMotion() ? { ...base, behavior: 'auto' } : base;
}
