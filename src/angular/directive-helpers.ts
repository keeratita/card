import {
  applyCardNumberFormatting,
  applyExpiryFormatting,
  applyCvcFormatting,
} from '../shared/input-mutation';

/**
 * Directive input handlers — thin delegates over the shared
 * bindings-support mutation path (src/shared/input-mutation.ts), so the
 * Angular directives and the vanilla form run one tested mutation
 * sequence instead of two drifting copies.
 */

/**
 * Normalizes a card-number input in place: brand grouping, caret
 * restoration, and the brand's maxLength bound.
 */
export function handleCardNumberInput(inputEl: HTMLInputElement): void {
  applyCardNumberFormatting(inputEl);
}

/**
 * Normalizes an expiry input in place (MM / YY display, four-digit-year
 * reduction, display bound).
 */
export function handleExpiryInput(inputEl: HTMLInputElement): void {
  applyExpiryFormatting(inputEl);
}

/**
 * Bounds a CVC input to the brand's expected length (Amex 4, everyone
 * else 3).
 */
export function handleCvcInput(
  inputEl: HTMLInputElement,
  cardNumber: string,
): void {
  applyCvcFormatting(inputEl, cardNumber);
}
