import { detectCardBrand } from '../domain/brand';
import {
  AMEX_CARD_NUMBER_LENGTH,
  MAX_CARD_NUMBER_LENGTH,
} from '../constants';

/**
 * Returns the maximum character length for a card-number input, accounting
 * for the spaces added by formatting:
 * - Amex: 15 digits + 2 spaces (4-6-5 layout) = 17
 * - Others: up to MAX_CARD_NUMBER_LENGTH digits + 4 spaces (groups of
 *   four) = 23
 *
 * The bound is derived from the length constants and the formatter's
 * grouping arithmetic, so it can never drift from what the formatter
 * produces. This is a safe upper bound per brand; `formatCardNumber`
 * enforces the actual digit limit so inputs can never hold more digits
 * than the validators accept.
 */
export function getCardNumberMaxLength(cardNumber: string): number {
  const brand = detectCardBrand(cardNumber);
  const maxDigits =
    brand === 'amex' ? AMEX_CARD_NUMBER_LENGTH : MAX_CARD_NUMBER_LENGTH;
  // Amex groups 4-6-5 (two separators); every other brand groups in fours
  // (floor((digits - 1) / 4) separators).
  const separators =
    brand === 'amex' ? 2 : Math.floor((maxDigits - 1) / 4);
  return maxDigits + separators;
}

/**
 * Pure caret-index math: where the caret belongs in `formatted` after the
 * input was reformatted, given the pre-format raw value and the caret's
 * position in it. The DOM application lives in the bindings-support
 * module (`restoreCaret` in src/shared/input-mutation.ts) — core keeps
 * the computation framework- and DOM-free.
 *
 * `rawValue` must be the input value as it was when the input event fired
 * (before formatting). Positioning in raw coordinates matters because once
 * a space is inserted before the caret — e.g. typing the 5th digit inserts
 * one at position 4 — the formatted string no longer maps 1:1 onto the
 * typed value and the caret would land in front of the space instead of
 * at the end.
 */
export function computeCaretIndex(
  rawValue: string,
  formatted: string,
  selectionStart: number | null,
): number | null {
  if (selectionStart === null) return null;

  const preCursorDigits = rawValue
    .substring(0, selectionStart)
    .replace(/\D/g, '').length;

  let postCursorDigits = 0;
  let index = 0;
  while (index < formatted.length && postCursorDigits < preCursorDigits) {
    if (/\d/.test(formatted[index])) {
      postCursorDigits++;
    }
    index++;
  }

  return index;
}
