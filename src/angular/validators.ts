import { validateField } from '../core/form';
import type { CardFieldName, ValidateFieldContext } from '../core/form';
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
 * Validates that the card expiry is a real, non-expired date. Empty values
 * are valid (the `required` validator owns presence).
 *
 * Delegates to the core `validateField('expiry')` table like every sibling:
 * parseExpiry owns the accepted shapes (MMYY, MM/YYYY, separators, raw
 * digits), so the same value gets the same verdict in all three bindings.
 * The hand-rolled slash-aware parser that used to live here rejected shapes
 * core accepts ("12//25") and rejected MMYYYY that core's own parseExpiry
 * supports — the comment justifying the split had it backwards.
 */
export function expiryValidator(): ValidatorFn {
  return coreFieldValidator('expiry', 'expiryInvalid');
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
