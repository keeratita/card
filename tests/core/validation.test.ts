import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  luhnCheck,
  validateExpiry,
  validateCvc,
  validateName,
  validateEmail,
  validatePhone,
  validatePostalCode,
  validateCountry,
  validateGeneric,
  validateCardNumber,
} from '../../src/core/domain/validation';

describe('Domain Validations', () => {
  describe('Luhn Check', () => {
    it('should validate valid card numbers', () => {
      // Standard Luhn-valid numbers
      expect(luhnCheck('4242 4242 4242 4242')).toBe(true);
      expect(luhnCheck('4111 1111 1111 1111')).toBe(true);
    });

    it('should reject invalid card numbers', () => {
      expect(luhnCheck('49927398717')).toBe(false);
      expect(luhnCheck('12345')).toBe(false); // too short
    });

    it('should ignore non-digit separators in card numbers', () => {
      expect(luhnCheck('4242-4242-4242-4242')).toBe(true);
    });

    it('should reject all-zero card numbers', () => {
      // All-zero PANs pass the Luhn checksum but are never real cards.
      expect(luhnCheck('0000 0000 0000 0000')).toBe(false);
      expect(luhnCheck('0000000000000')).toBe(false);
      expect(luhnCheck('0000000000000000000')).toBe(false);
      // And therefore the public card-number validator rejects them too.
      expect(validateCardNumber('0000 0000 0000 0000')).toBe(false);
      expect(validateCardNumber('0000000000000000000')).toBe(false);
    });
  });

  describe('Expiry Validation', () => {
    beforeEach(() => {
      vi.useFakeTimers();
      // Mock system time to June 7, 2026
      vi.setSystemTime(new Date(2026, 5, 7));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('should accept future expiry dates', () => {
      expect(validateExpiry('06', '26')).toBe(true); // Current month/year is valid
      expect(validateExpiry('12', '2028')).toBe(true);
      expect(validateExpiry('01', '30')).toBe(true);
    });

    it('should reject past expiry dates', () => {
      expect(validateExpiry('05', '26')).toBe(false); // Past month, current year
      expect(validateExpiry('12', '2025')).toBe(false); // Past year
    });

    it('should reject invalid values', () => {
      expect(validateExpiry('13', '26')).toBe(false); // Invalid month
      expect(validateExpiry('00', '26')).toBe(false);
      expect(validateExpiry('06', '2')).toBe(false); // Invalid year length
    });

    it('should normalize non-digit characters in month and year', () => {
      expect(validateExpiry('06/', '26x')).toBe(true);
    });
  });

  describe('CVC Validation', () => {
    it('should validate standard 3-digit CVC for non-Amex cards', () => {
      expect(validateCvc('123', '4111111111111111')).toBe(true); // Visa
      expect(validateCvc('1234', '4111111111111111')).toBe(false);
    });

    it('should validate 4-digit CVC for Amex cards', () => {
      expect(validateCvc('1234', '371111111111111')).toBe(true); // Amex
      expect(validateCvc('123', '371111111111111')).toBe(false);
    });

    it('should ignore non-digits in CVC input', () => {
      expect(validateCvc('12-3', '4111111111111111')).toBe(true);
    });
  });

  describe('Cardholder Name Validation', () => {
    it('should accept first and last name separated by space', () => {
      expect(validateName('John Doe')).toBe(true);
      expect(validateName('  Jane   Smith  ')).toBe(true);
    });

    it('should accept single names with at least 1 character', () => {
      expect(validateName('John')).toBe(true);
      expect(validateName(' ')).toBe(false);
    });
  });

  describe('Email & Phone Validation', () => {
    it('should validate standard email formats', () => {
      expect(validateEmail('test@example.com')).toBe(true);
      expect(validateEmail('invalid-email')).toBe(false);
    });

    it('should validate phone numbers with at least 8 digits', () => {
      expect(validatePhone('+6681234567')).toBe(true);
      expect(validatePhone('1234567')).toBe(false); // too short
    });
  });

  describe('Address Validations', () => {
    it('should validate postal code length >= 4', () => {
      expect(validatePostalCode('10110')).toBe(true);
      expect(validatePostalCode('123')).toBe(false);
    });

    it('should validate 2 or 3 letter ISO country code', () => {
      expect(validateCountry('US')).toBe(true);
      expect(validateCountry('THA')).toBe(true);
    });

    it('should trim country code input before validation', () => {
      expect(validateCountry(' TH ')).toBe(true);
    });
  });
});

describe('Security Edge Cases', () => {
  describe('Luhn Check', () => {
    it('should handle empty string', () => {
      expect(luhnCheck('')).toBe(false);
    });

    it('should handle extremely long numbers (DoS protection)', () => {
      const veryLongNumber = '4'.repeat(100);
      expect(luhnCheck(veryLongNumber)).toBe(false);
    });

    it('should handle XSS payloads', () => {
      expect(luhnCheck('<script>alert(1)</script>')).toBe(false);
    });

    it('should reject over-length PANs instead of silently truncating', () => {
      // 19 digits, Luhn-valid — the longest number any network allows.
      expect(luhnCheck('4111111111111111110')).toBe(true);
      // Same prefix plus one digit: the length check runs before any slice,
      // so the over-length input is rejected (the old slice-first order
      // validated the truncated first 19 digits and returned true).
      expect(luhnCheck('41111111111111111109')).toBe(false);
    });
  });

  describe('Expiry Validation', () => {
    it('should handle empty strings', () => {
      expect(validateExpiry('', '')).toBe(false);
    });

    it('should handle extremely long expiry values', () => {
      expect(validateExpiry('01'.repeat(100), '20'.repeat(100))).toBe(false);
    });

    it('should handle SQL injection in month', () => {
      // SQL injection patterns in month get sanitized to digits, resulting in "11"
      // which is a valid month, so validation passes. The year fixture stays
      // far in the future (2099) so the assertion cannot rot with the calendar
      // — a '26 fixture silently expired on 2026-12-01 when month 11 passed it.
      expect(validateExpiry("' OR '1'='1", '99')).toBe(true);
    });
  });

  describe('CVC Validation', () => {
    it('should handle empty CVC', () => {
      expect(validateCvc('', '4111111111111111')).toBe(false);
    });

    it('should handle empty card number (defaults to non-Amex)', () => {
      expect(validateCvc('123', '')).toBe(true);
      expect(validateCvc('1234', '')).toBe(false);
    });

    it('should handle XSS in card number', () => {
      expect(validateCvc('123', '<script>alert(1)</script>')).toBe(true); // Unknown brand -> 3 digits
    });
  });

  describe('Email Validation', () => {
    it('should handle extremely long emails', () => {
      const veryLongEmail = 'a'.repeat(300) + '@example.com';
      expect(validateEmail(veryLongEmail)).toBe(false);
    });

    it('should handle XSS in email (valid pattern)', () => {
      // The XSS payload is a valid email pattern (even though it's malicious)
      // Email validation doesn't block all XSS - that's handled by HTML escaping
      expect(validateEmail('<script>alert(1)</script>@example.com')).toBe(true);
    });

    it('should handle SQL injection patterns', () => {
      expect(validateEmail("' OR '1'='1@example.com")).toBe(false);
    });
  });

  describe('Phone Validation', () => {
    it('should handle extremely long phone numbers', () => {
      // Phone numbers are truncated to 20 characters, which is still >= 8
      const veryLongPhone = '1'.repeat(100);
      expect(validatePhone(veryLongPhone)).toBe(true);
    });
  });

  describe('Name Validation', () => {
    it('should handle empty string', () => {
      expect(validateName('')).toBe(false);
    });
  });

  describe('Postal Code Validation', () => {
    it('should handle empty string', () => {
      expect(validatePostalCode('')).toBe(false);
    });
  });

  describe('Country Validation', () => {
    it('should handle empty string', () => {
      expect(validateCountry('')).toBe(false);
    });
  });

  describe('Card Number Validation', () => {
    it('should validate valid card numbers', () => {
      expect(validateCardNumber('4111111111111111')).toBe(true);
      expect(validateCardNumber('4242 4242 4242 4242')).toBe(true);
    });

    it('should reject invalid card numbers', () => {
      expect(validateCardNumber('1234567890123456')).toBe(false);
    });

    it('should handle empty string', () => {
      expect(validateCardNumber('')).toBe(false);
    });

    it('should handle extremely long numbers', () => {
      expect(validateCardNumber('4'.repeat(100))).toBe(false);
    });

    it('should reject unknown card patterns', () => {
      expect(validateCardNumber('6011111111111111')).toBe(false);
    });
  });
});


describe('card number length gate', () => {
  // Bounds come from MIN/MAX_CARD_NUMBER_LENGTH rather than the per-brand
  // tables, so the extremes are pinned here by behavior.
  it('accepts the shortest PAN any issued brand has (13 digits)', () => {
    expect(validateCardNumber('4222222222222')).toBe(true);
  });

  it('rejects a 12-digit number as too short', () => {
    // 422222222222 satisfies the checksum (it is the 13-digit PAN above minus
    // its check digit's partner), so this can only fail through the length
    // gate — lowering MIN_CARD_NUMBER_LENGTH to 12 turns it red.
    expect(validateCardNumber('422222222222')).toBe(false);
  });
});

describe('validateExpiry — malformed year shapes', () => {
  it('rejects a 3-digit year', () => {
    expect(validateExpiry('12', '203')).toBe(false);
  });

  it('rejects 1-digit and empty years', () => {
    expect(validateExpiry('12', '0')).toBe(false);
    expect(validateExpiry('12', '')).toBe(false);
  });

  it('strips separators before deciding the year shape', () => {
    // '12a3' -> digits '123' (3 long) -> rejected like any malformed year.
    expect(validateExpiry('12', '12a3')).toBe(false);
  });
});

describe('validateExpiry — far-future guard', () => {
  it('rejects years past 2100', () => {
    expect(validateExpiry('12', '9999')).toBe(false);
  });
});
