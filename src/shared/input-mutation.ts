import { computeCaretIndex, getCardNumberMaxLength } from '../core/form';
import {
  formatCardNumber,
  reformatExpiryDate,
  formatCvc,
} from '../core/formatters/card-formatter';
import { MAX_EXPIRY_DISPLAY_LENGTH } from '../core/constants';

/**
 * Bindings-support module: the input-mutation sequence the DOM-driven
 * bindings (vanilla, Angular directives) run on input events. The
 * per-binding drift this replaces — one binding guarding the write and
 * the other not, one enforcing maxLength and the other not — collapses
 * into one tested path: read the raw value, format it, write only when
 * it changed (so a programmatic re-entry cannot loop), then apply the
 * field-specific bounds. Core keeps the pure caret-index math; the DOM
 * application lives here.
 */

/**
 * Applies the caret position after reformatting a card number, so editing
 * in the middle of the number doesn't jump the cursor to the end. The
 * index math lives in core (`computeCaretIndex`); this is its DOM face.
 */
export function restoreCaret(
  input: HTMLInputElement,
  rawValue: string,
  formatted: string,
  selectionStart: number | null,
): void {
  const index = computeCaretIndex(rawValue, formatted, selectionStart);
  if (index === null) return;
  input.setSelectionRange(index, index);
}

/**
 * Formats a card-number input in place: applies the brand grouping,
 * restores the caret, and tightens the input's maxLength to the brand's
 * safe upper bound. Returns the formatted value for callers that render
 * a preview from it.
 */
export function applyCardNumberFormatting(input: HTMLInputElement): string {
  const selectionStart = input.selectionStart;
  const rawValue = input.value;
  const formatted = formatCardNumber(rawValue);
  if (input.value !== formatted) {
    input.value = formatted;
  }
  restoreCaret(input, rawValue, formatted, selectionStart);
  input.maxLength = getCardNumberMaxLength(rawValue);
  return formatted;
}

/**
 * Normalizes an expiry input in place (reformatExpiryDate reduces
 * four-digit-year shapes — autofill/paste — before display formatting)
 * and enforces the display bound. Returns the formatted value.
 */
export function applyExpiryFormatting(input: HTMLInputElement): string {
  const formatted = reformatExpiryDate(input.value);
  if (input.value !== formatted) {
    input.value = formatted;
  }
  input.maxLength = MAX_EXPIRY_DISPLAY_LENGTH;
  return formatted;
}

/**
 * Bounds a CVC input to the brand's expected length (Amex 4, everyone
 * else 3). Returns the formatted value.
 */
export function applyCvcFormatting(
  input: HTMLInputElement,
  cardNumber: string,
): string {
  const formatted = formatCvc(input.value, cardNumber);
  if (input.value !== formatted) {
    input.value = formatted;
  }
  return formatted;
}
