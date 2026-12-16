/**
 * The single seam through which the adapter layer touches browser globals.
 * Core modules must not use DOM APIs directly (AGENTS.md), so every
 * host-environment read lives here: one documented module keeps the rest of
 * core testable without a DOM and makes each assumption explicit.
 */

/**
 * The page location the HTTPS guard reads, or undefined outside a browser
 * (SSR, worker, harness without a window).
 */
export function currentLocation():
  | { protocol: string; hostname: string }
  | undefined {
  if (typeof window === 'undefined' || !window.location) return undefined;
  return window.location;
}

/**
 * True for the DOMException AbortError that fetch rejects with on abort().
 * DOMException inherits from Error in modern browsers, so this check must
 * run before any generic Error classification or timeouts would surface as
 * plain network errors.
 */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
