import {
  formatCardNumber,
  reformatExpiryDate,
  formatCvc,
} from '../core/formatters/card-formatter';
import { restoreCaret } from '../core/form';

/**
 * Normalizes input element caret position and updates value with credit card layout format.
 */
export function handleCardNumberInput(inputEl: HTMLInputElement): void {
  const selectionStart = inputEl.selectionStart;
  const rawValue = inputEl.value;
  const formatted = formatCardNumber(rawValue);
  // Only update if the value changed to prevent infinite input event loops
  if (inputEl.value !== formatted) {
    inputEl.value = formatted;
  }
  restoreCaret(inputEl, rawValue, formatted, selectionStart);
}

/**
 * Updates value of input element with expiry format layout (MM / YY).
 */
export function handleExpiryInput(inputEl: HTMLInputElement): void {
  // reformatExpiryDate reduces four-digit-year shapes (autofill/paste)
  // before display formatting — plain formatExpiry would truncate "12/2026"
  // to "12 / 20".
  const formatted = reformatExpiryDate(inputEl.value);
  // Only update if the value changed to prevent infinite input event loops
  if (inputEl.value !== formatted) {
    inputEl.value = formatted;
  }
}

/**
 * Updates value of input element with standard CVC bounds.
 */
export function handleCvcInput(
  inputEl: HTMLInputElement,
  cardNumber: string,
): void {
  const formatted = formatCvc(inputEl.value, cardNumber);
  // Only update if the value changed to prevent infinite input event loops
  if (inputEl.value !== formatted) {
    inputEl.value = formatted;
  }
}
