import { validateField } from '../core/form';
import type { CardFieldName, ValidateFieldContext } from '../core/form';
import { validateExpiry } from '../core/domain/validation';
import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

/**
 * Shared factory for the core-backed validators: skip empty controls (the
 * `required` validator owns presence), delegate the structural check to the
 * core `validateField` table, and report a static descriptor on failure —
 * the raw value must never be echoed into `control.errors`, as consumers
 * commonly serialize it into logging/analytics. The core `errorCode` is
 * added alongside the legacy key so integrators can branch on one stable
 * identifier across all bindings. `field` is typed as `CardFieldName` so a
 * mistyped name is a compile error rather than a silently always-passing
 * validator (core falls back to "non-empty passes" for unknown fields).
 */
function coreFieldValidator(
  field: CardFieldName,
  legacyErrorKey: string,
  context?: (control: AbstractControl) => ValidateFieldContext,
): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control?.value) return null;
    const { isValid, errorCode } = validateField(
      field,
      String(control.value),
      context ? context(control) : {},
    );
    return isValid ? null : { [legacyErrorKey]: true, [errorCode]: true };
  };
}

/**
 * Validates that the credit card number passes Luhn's algorithm.
 */
export function creditCardValidator(): ValidatorFn {
  return coreFieldValidator('number', 'creditCard');
}

/**
 * Validates that the card expiry date is in MM/YY format and is in the future.
 * An empty value is considered valid (no error, no auto-generated default).
 *
 * Note: this keeps its own slash-aware parsing (rejecting malformed formats
 * like "12//25") rather than delegating to the shared `validateField('expiry')`,
 * which is intentionally more lenient for the vanilla/React input masks.
 */
export function expiryValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!control?.value) {
      // Empty expiry is valid; the required validator handles presence.
      return null;
    }

    const value = String(control.value);
    let month: string;
    let year: string;

    if (value.includes('/')) {
      const parts = value.split('/');
      if (parts.length !== 2) {
        return { expiryInvalid: true };
      }
      month = parts[0].trim();
      year = parts[1].trim();
    } else {
      const val = value.replace(/\D/g, '');
      if (val.length !== 4) {
        return { expiryInvalid: true };
      }
      month = val.substring(0, 2);
      year = val.substring(2, 4);
    }

    const isValid = validateExpiry(month, year);
    return isValid ? null : { expiryInvalid: true };
  };
}

/**
 * Validates that the CVC security code matches the required length (3 or 4 digits depending on brand).
 * Can cross-validate using another form control for card number.
 */
export function cvcValidator(cardNumberControlPath?: string): ValidatorFn {
  return coreFieldValidator('cvc', 'cvcInvalid', (control) => ({
    cardNumber: readCrossControlValue(control, cardNumberControlPath),
  }));
}

/** Reads a sibling control's value from the form root, tolerating an unreachable path. */
function readCrossControlValue(
  control: AbstractControl,
  path: string | undefined,
): string {
  if (!path || !control.root) return '';
  try {
    const sibling = control.root.get(path);
    return sibling ? String(sibling.value || '') : '';
  } catch {
    // If we can't access the root or get the control, proceed without cross-validation
    return '';
  }
}

/**
 * Validates that the cardholder name is non-empty.
 */
export function cardholderNameValidator(): ValidatorFn {
  return coreFieldValidator('name', 'cardholderNameInvalid');
}

/**
 * Validates email formatting.
 */
export function emailValidator(): ValidatorFn {
  return coreFieldValidator('email', 'emailInvalid');
}

/**
 * Validates phone formatting.
 */
export function phoneValidator(): ValidatorFn {
  return coreFieldValidator('phone', 'phoneInvalid');
}

/**
 * Validates postal code formatting.
 */
export function postalCodeValidator(): ValidatorFn {
  return coreFieldValidator('postalCode', 'postalCodeInvalid');
}

/**
 * Validates ISO country code formatting.
 */
export function countryValidator(): ValidatorFn {
  return coreFieldValidator('country', 'countryInvalid');
}
