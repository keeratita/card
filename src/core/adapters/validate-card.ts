import { Card } from '../domain/card';
import {
  validateCardNumber,
  validateExpiry,
  validateCvc,
  validateName,
} from '../domain/validation';
import { ApiValidationError } from './base';
import { CARD_FORM_TEXT_EN } from '../../lang/en';

export interface ValidationError {
  field: string;
  code: string;
  message: string;
}

/** Validate all required card fields and return structured errors.
 *  Messages come from the shared lang table — the same copy every
 *  binding renders for the same failure — so an adapter's raw error can
 *  never drift from the form's wording. The snake_case codes below are
 *  the adapter layer's stable identifiers; they stay as they are because
 *  consumers branch on them. */
export function validateCardFields(card: Card): ValidationError[] {
  const errors: ValidationError[] = [];

  if (!validateCardNumber(card.number)) {
    errors.push({
      field: 'number',
      code: 'invalid_card_number',
      message: CARD_FORM_TEXT_EN.invalidCardNumber,
    });
  }
  if (!validateExpiry(card.expMonth, card.expYear)) {
    errors.push({
      field: 'expiry',
      code: 'invalid_expiry',
      message: CARD_FORM_TEXT_EN.invalidExpiry,
    });
  }
  if (!validateCvc(card.cvc, card.number)) {
    errors.push({
      field: 'cvc',
      code: 'invalid_cvc',
      message: CARD_FORM_TEXT_EN.invalidCvc,
    });
  }
  if (!validateName(card.name)) {
    errors.push({
      field: 'name',
      code: 'invalid_name',
      message: CARD_FORM_TEXT_EN.invalidName,
    });
  }

  return errors;
}

/** Validate card fields and throw a structured error if any field is invalid.
 * The error includes all validation failures for better UX.
 */
export function validateCardFieldsStrict(card: Card): void {
  const errors = validateCardFields(card);
  if (errors.length > 0) {
    const detailedError = new ApiValidationError(
      errors.map((e) => e.message).join(' '),
      // Single stable code — the per-field codes live in `raw` as a structured
      // array. Comma-joined pseudo-codes fragmented consumer branching and
      // error-tracker grouping.
      undefined,
      errors,
    );
    throw detailedError;
  }
}
