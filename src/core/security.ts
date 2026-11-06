/**
 * Remove null bytes and dangerous control characters from input.
 */
export function sanitizeInput(value: string): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

/**
 * Normalizes a free-text field for a vault request: strips control
 * characters, trims, optionally transforms (case folding), then clamps to the
 * gateway-allowed length. Shared by all adapters so neither can drift on how
 * far user input is sanitized before it leaves the browser.
 */
export function normalizeText(
  value: string,
  maxLength: number,
  transform: (value: string) => string = (v) => v,
): string {
  return transform(sanitizeInput(value).trim()).slice(0, maxLength);
}

/**
 * Escape HTML special characters to prevent XSS attacks.
 * Strips null bytes first, then escapes: & < > " '
 */
export function escapeHtml(value: string): string {
  return value
    .replaceAll('\0', '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

