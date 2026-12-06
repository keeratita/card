import { describe, it, expect, vi } from 'vitest';
import {
  creditCardValidator,
  expiryValidator,
  cvcValidator,
  cardholderNameValidator,
  emailValidator,
  phoneValidator,
  postalCodeValidator,
  countryValidator,
} from '../../src/angular/validators';

// Mock AbstractControl for testing
interface MockAbstractControl {
  value: unknown;
  root: { get(path: string): MockAbstractControl | null } | null;
  get(path: string): MockAbstractControl | null;
}

describe('Angular Validators', () => {
  describe('creditCardValidator', () => {
    it('should accept valid credit card numbers', () => {
      const validator = creditCardValidator();
      const control: MockAbstractControl = {
        value: '4532015112830366',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should reject invalid credit card numbers', () => {
      const validator = creditCardValidator();
      const control: MockAbstractControl = {
        value: '1234567890123456',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      // Static descriptor: the raw value (PAN) must never be echoed into errors
      expect(result).toEqual({ creditCard: true, invalidCardNumber: true });
    });

    it('should accept valid credit card with spaces', () => {
      const validator = creditCardValidator();
      const control: MockAbstractControl = {
        value: '4532 0151 1283 0366',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should return null for empty values', () => {
      const validator = creditCardValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });
  });

  describe('expiryValidator', () => {
    it('should accept valid expiry dates', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '12/30',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should accept MMYYYY shapes now that core owns the parsing rule', () => {
      // Was { expiryInvalid } under the hand-rolled parser; the core table
      // delegates to parseExpiry, which accepts MM/YYYY — the same verdict
      // vanilla/React give the same value.
      const validator = expiryValidator();
      expect(
        validator({
          value: '12/2030',
          root: null,
          get: () => null,
        } as MockAbstractControl),
      ).toBeNull();
      expect(
        validator({
          value: '122030',
          root: null,
          get: () => null,
        } as MockAbstractControl),
      ).toBeNull();
    });

    it('should reject a past MMYYYY expiry', () => {
      const validator = expiryValidator();
      const result = validator({
        value: '12/2025',
        root: null,
        get: () => null,
      } as MockAbstractControl);
      expect(result).toEqual({ expiryInvalid: true, invalidExpiry: true });
    });

    it('should reject invalid expiry dates', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '13/25',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ expiryInvalid: true, invalidExpiry: true });
    });

    it('should reject past expiry dates', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '01/20',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ expiryInvalid: true, invalidExpiry: true });
    });

    it('should return null for empty values', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should accept arbitrary separators — core owns the shape', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '12//30',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      // The old slash-aware parser rejected malformed formats like "12//25";
      // parseExpiry now owns the shapes — the digits define the date.
      expect(result).toBeNull();
    });

    it('should reject values too short to parse', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '123',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ expiryInvalid: true, invalidExpiry: true });
    });

    it('should accept valid MMYY format with 4 digits', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '1227',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should reject expired MMYY format', () => {
      const validator = expiryValidator();
      const control: MockAbstractControl = {
        value: '0120', // January 2020
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ expiryInvalid: true, invalidExpiry: true });
    });
  });

  describe('cvcValidator', () => {
    it('should accept valid CVC for Visa', () => {
      const validator = cvcValidator();
      const control: MockAbstractControl = {
        value: '123',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should accept valid CVC for Amex', () => {
      const validator = cvcValidator('cardNumber');
      const control: MockAbstractControl = {
        value: '1234',
        root: {
          get: (path: string) => {
            if (path === 'cardNumber') {
              return {
                value: '378282246310005', // Amex test number
                root: null,
                get: () => null,
              };
            }
            return null;
          },
        },
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should reject invalid CVC length', () => {
      const validator = cvcValidator();
      const control: MockAbstractControl = {
        value: '12',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ cvcInvalid: true, invalidCvc: true });
    });

    it('should return null for empty values', () => {
      const validator = cvcValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });
  });

  describe('cardholderNameValidator', () => {
    it('should accept valid cardholder names', () => {
      const validator = cardholderNameValidator();
      const control: MockAbstractControl = {
        value: 'John Doe',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should only require a non-empty name (single names are valid)', () => {
      const validator = cardholderNameValidator();
      const control: MockAbstractControl = {
        value: 'John',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should return null for empty values', () => {
      const validator = cardholderNameValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });
  });

  describe('emailValidator', () => {
    it('should accept valid emails', () => {
      const validator = emailValidator();
      const control: MockAbstractControl = {
        value: 'john@example.com',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should reject invalid emails', () => {
      const validator = emailValidator();
      const control: MockAbstractControl = {
        value: 'invalid-email',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ emailInvalid: true, invalidEmail: true });
    });

    it('should return null for empty values', () => {
      const validator = emailValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });
  });

  describe('phoneValidator', () => {
    it('should accept valid phone numbers', () => {
      const validator = phoneValidator();
      const control: MockAbstractControl = {
        value: '1234567890',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should reject invalid phone numbers', () => {
      const validator = phoneValidator();
      const control: MockAbstractControl = {
        value: '123',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ phoneInvalid: true, invalidPhone: true });
    });

    it('should return null for empty values', () => {
      const validator = phoneValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });
  });

  describe('postalCodeValidator', () => {
    it('should accept valid postal codes', () => {
      const validator = postalCodeValidator();
      const control: MockAbstractControl = {
        value: '12345',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should reject invalid postal codes', () => {
      const validator = postalCodeValidator();
      const control: MockAbstractControl = {
        value: '123',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toEqual({ postalCodeInvalid: true, invalidPostalCode: true });
    });

    it('should return null for empty values', () => {
      const validator = postalCodeValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });
  });

  describe('countryValidator', () => {
    it('should accept valid 2 or 3 letter country codes', () => {
      const validator = countryValidator();
      const control: MockAbstractControl = {
        value: 'US',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should accept 3 letter country codes', () => {
      const validator = countryValidator();
      const control: MockAbstractControl = {
        value: 'USA',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });

    it('should return null for empty values', () => {
      const validator = countryValidator();
      const control: MockAbstractControl = {
        value: '',
        root: null,
        get: () => null,
      };

      const result = validator(control);
      expect(result).toBeNull();
    });
  });

  // The factory maps an unknown field name to core's "non-empty passes"
  // fallback, so these two validators had no invalid-value coverage at all:
  // a mistyped field or swapped legacy key would keep every test green while
  // accepting garbage. Pin the exact invalid descriptor for each.
  describe('factory invalid descriptors', () => {
    it('rejects a whitespace-only cardholder name with legacy + core keys', () => {
      const validator = cardholderNameValidator();
      const control: MockAbstractControl = {
        value: '   ',
        root: null,
        get: () => null,
      };

      expect(validator(control)).toEqual({
        cardholderNameInvalid: true,
        invalidName: true,
      });
    });

    it('rejects a one-letter country code with legacy + core keys', () => {
      const validator = countryValidator();
      const control: MockAbstractControl = {
        value: 'U',
        root: null,
        get: () => null,
      };

      expect(validator(control)).toEqual({
        countryInvalid: true,
        invalidCountry: true,
      });
    });

    it('rejects a whitespace-only country code', () => {
      const validator = countryValidator();
      const control: MockAbstractControl = {
        value: '   ',
        root: null,
        get: () => null,
      };

      expect(validator(control)).toEqual({
        countryInvalid: true,
        invalidCountry: true,
      });
    });
  });
});

describe('Angular Validators — cross-control path tolerance (coverage)', () => {
  // The sibling-read helper must never throw: an unreachable root must
  // degrade to "no cross-validation context", not break the form.
  it('tolerates a control whose root.get throws', () => {
    const validator = cvcValidator('number');
    const control = {
      value: '123',
      root: {
        get() {
          throw new Error('control registry exploded');
        },
      },
      get: () => null,
    };
    expect(validator(control as never)).toBeNull();
  });

  it('tolerates a missing sibling and a nullish value', () => {
    const validator = cvcValidator('number');
    const missing = {
      value: '123',
      root: { get: () => null },
      get: () => null,
    };
    expect(validator(missing as never)).toBeNull();

    const empty = {
      value: '123',
      root: { get: () => ({ value: null, root: null, get: () => null }) },
      get: () => null,
    };
    expect(validator(empty as never)).toBeNull();
  });

  it('skips the sibling read entirely without a path', () => {
    const read = vi.fn();
    const validator = cvcValidator(); // no cross path
    const control = {
      value: '123',
      root: { get: read },
      get: () => null,
    };
    expect(validator(control as never)).toBeNull();
    expect(read).not.toHaveBeenCalled();
  });
});
