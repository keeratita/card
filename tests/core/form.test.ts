import { describe, it, expect, vi } from 'vitest';
import {
  validateField,
  getFieldErrorMessage,
  parseExpiry,
  buildCard,
  getCardNumberMaxLength,
  computeCaretIndex,
  filterCountries,
  findCountryByCode,
  buildSuccessSummary,
} from '../../src/core/form';

describe('validateField', () => {
  it('validates a valid card number', () => {
    expect(validateField('number', '4242424242424242').isValid).toBe(true);
  });

  it('rejects an invalid card number', () => {
    const result = validateField('number', '1234567890123456');
    expect(result.isValid).toBe(false);
    expect(result.errorCode).toBe('invalidCardNumber');
  });

  it('validates expiry through parseExpiry — one rule for every binding', () => {
    expect(validateField('expiry', '12/30').isValid).toBe(true);
    // MMYYYY is accepted: parseExpiry owns the shapes, so the core table,
    // the Angular validator, and buildCard agree on every verdict.
    expect(validateField('expiry', '122030').isValid).toBe(true);
    expect(validateField('expiry', '12/2030').isValid).toBe(true);
    // Five raw digits read as MMYY + the first two year digits — the same
    // interpretation buildCard's parseExpiry has always applied.
    expect(validateField('expiry', '12345').isValid).toBe(true);
    // Too short to parse; expired in any accepted shape; bad month.
    expect(validateField('expiry', '123').isValid).toBe(false);
    expect(validateField('expiry', '12/2025').isValid).toBe(false);
    expect(validateField('expiry', '1330').isValid).toBe(false);
  });

  it('validates CVC using the card number brand', () => {
    expect(
      validateField('cvc', '123', { cardNumber: '4242424242424242' }).isValid,
    ).toBe(true);
    expect(
      validateField('cvc', '123', { cardNumber: '378282246310005' }).isValid,
    ).toBe(false); // Amex requires 4 digits
    expect(
      validateField('cvc', '1234', { cardNumber: '378282246310005' }).isValid,
    ).toBe(true);
  });

  it('validates name, email, phone, postalCode, country', () => {
    expect(validateField('name', 'John Doe').isValid).toBe(true);
    expect(validateField('email', 'a@b.com').isValid).toBe(true);
    expect(validateField('email', 'nope').isValid).toBe(false);
    expect(validateField('phone', '12345678').isValid).toBe(true);
    expect(validateField('postalCode', '12345').isValid).toBe(true);
    expect(validateField('country', 'US').isValid).toBe(true);
  });

  it('falls back to non-empty for unknown fields', () => {
    expect(validateField('city', 'Bangkok').isValid).toBe(true);
    expect(validateField('city', '').isValid).toBe(false);
  });

  it('treats addressLine2 as valid when empty', () => {
    expect(validateField('addressLine2', '').isValid).toBe(true);
  });

  it('still treats other optional-row fields as required', () => {
    expect(validateField('addressLine1', '').isValid).toBe(false);
  });

  // The field table is a plain object; without an own-property guard these
  // keys resolve to Object.prototype members and crash or validate wrongly.
  it('never resolves prototype keys as field validators', () => {
    expect(() => validateField('toString', 'x')).not.toThrow();
    expect(() => validateField('constructor', '')).not.toThrow();
    expect(validateField('toString', 'x').isValid).toBe(true);
    expect(validateField('toString', '').isValid).toBe(false);
    expect(validateField('constructor', '').isValid).toBe(false);
  });

  it('reports the field-specific errorCode for every known field', () => {
    const cases: Array<[string, string, string]> = [
      ['number', '1234567890123456', 'invalidCardNumber'],
      ['expiry', '99/99', 'invalidExpiry'],
      ['cvc', '12', 'invalidCvc'],
      ['name', '', 'invalidName'],
      ['email', 'nope', 'invalidEmail'],
      ['phone', '1', 'invalidPhone'],
      ['postalCode', '1', 'invalidPostalCode'],
      ['country', '', 'invalidCountry'],
    ];
    for (const [field, invalidValue, errorCode] of cases) {
      const result = validateField(field, invalidValue);
      expect(result.isValid, field).toBe(false);
      expect(result.errorCode, field).toBe(errorCode);
      // Every code must resolve to copy a consumer can render.
      expect(getFieldErrorMessage(field), field).toBeTruthy();
    }
  });
});

describe('getFieldErrorMessage', () => {
  it('returns a message for known fields', () => {
    expect(getFieldErrorMessage('number')).toContain('card');
    expect(getFieldErrorMessage('expiry')).toBeTruthy();
    expect(getFieldErrorMessage('unknown')).toBeTruthy();
  });
});

describe('parseExpiry', () => {
  it('parses MMYY', () => {
    expect(parseExpiry('1230')).toEqual({ month: '12', year: '30' });
  });

  it('parses MM/YY', () => {
    expect(parseExpiry('12/30')).toEqual({ month: '12', year: '30' });
  });

  it('parses MM/YYYY', () => {
    expect(parseExpiry('12/2030')).toEqual({ month: '12', year: '2030' });
  });

  it('returns empty for too-short values', () => {
    expect(parseExpiry('12')).toEqual({ month: '', year: '' });
  });
});

describe('buildCard', () => {
  it('builds a card from form values', () => {
    const card = buildCard(
      {
        number: '4242 4242 4242 4242',
        expiry: '12/30',
        cvc: '123',
        name: '  John Doe  ',
      },
      ['country', 'email'],
    );
    expect(card).toEqual({
      number: '4242424242424242',
      expMonth: '12',
      expYear: '30',
      cvc: '123',
      name: 'John Doe',
    });
  });

  it('spreads active optional fields', () => {
    const card = buildCard(
      {
        number: '4242424242424242',
        expiry: '12/30',
        cvc: '123',
        name: 'John Doe',
        country: 'TH',
        email: 'a@b.com',
      },
      ['country', 'email'],
    );
    expect(card.country).toBe('TH');
    expect(card.email).toBe('a@b.com');
  });

  it('ignores empty optional fields', () => {
    const card = buildCard(
      {
        number: '4242424242424242',
        expiry: '12/30',
        cvc: '123',
        name: 'John Doe',
        country: '',
      },
      ['country'],
    );
    expect(card.country).toBeUndefined();
  });
});

describe('getCardNumberMaxLength', () => {
  it('returns 17 for Amex and 23 for every other brand (safe upper bound)', () => {
    expect(getCardNumberMaxLength('34')).toBe(17);
    expect(getCardNumberMaxLength('4')).toBe(23);
    expect(getCardNumberMaxLength('55')).toBe(23);
    expect(getCardNumberMaxLength('36')).toBe(23);
    expect(getCardNumberMaxLength('')).toBe(23);
    // The bound must never be smaller than the formatted length of the
    // longest accepted PAN (19 digits + 4 spaces)
    expect(getCardNumberMaxLength('4'.repeat(19))).toBeGreaterThanOrEqual(23);
  });
});

describe('computeCaretIndex', () => {
  it('returns null for a null selection (nothing to position)', () => {
    expect(computeCaretIndex('4111', '4111', null)).toBeNull();
  });

  it('keeps the caret at the end when typing past a group boundary', () => {
    // Raw "42424" with the caret at 5 formats to "4242 4"; the caret must
    // land after the newly formatted space: "4242 4|".
    expect(computeCaretIndex('42424', '4242 4', 5)).toBe(6);
  });

  it('keeps the caret aligned to its digit when editing in the middle', () => {
    // Raw "4242 54242" with the caret after the inserted 5 formats to
    // "4242 5424 2"; the caret stays after the 5th digit.
    expect(computeCaretIndex('4242 54242', '4242 5424 2', 6)).toBe(6);
  });

  it('positions the caret by digit count for an unchanged value', () => {
    // Positioning counts digits: a caret after two digits stays after two
    // digits (index 2).
    expect(
      computeCaretIndex('4111 1111 1111 1111', '4111 1111 1111 1111', 2),
    ).toBe(2);
  });
});

describe('country helpers', () => {
  it('filters countries by name and code', () => {
    const results = filterCountries('thai');
    expect(results.some((c) => c.code === 'TH')).toBe(true);
    const byCode = filterCountries('US');
    expect(byCode.some((c) => c.code === 'US')).toBe(true);
  });

  it('prioritizes starts-with matches over contains matches', () => {
    const results = filterCountries('t');
    // Thailand starts with "T" and must come before a country that merely
    // contains "t" (e.g. Afghanistan).
    const thaiIndex = results.findIndex((c) => c.code === 'TH');
    const afIndex = results.findIndex((c) => c.code === 'AF');
    expect(thaiIndex).toBeGreaterThanOrEqual(0);
    expect(afIndex).toBeGreaterThanOrEqual(0);
    expect(thaiIndex).toBeLessThan(afIndex);
  });

  it('returns all countries for empty query', () => {
    expect(filterCountries('').length).toBeGreaterThan(200);
  });

  // Exact-code semantics (shared with the React/Angular/vanilla bindings):
  // a short query must not surface countries whose code merely starts with
  // it — typing "t" finds Thailand by name, never Chad ("TD").
  it('matches codes exactly, never by prefix', () => {
    const results = filterCountries('t');
    expect(results.some((c) => c.code === 'TD')).toBe(false);
    expect(results.some((c) => c.code === 'TH')).toBe(true);
    expect(filterCountries('TD').map((c) => c.code)).toContain('TD');
  });

  it('returns the same country objects, not copies', () => {
    const [thailand] = filterCountries('Thailand');
    expect(findCountryByCode('TH')).toBe(thailand);
  });

  it('finds a country by code', () => {
    expect(findCountryByCode('TH')?.name).toBe('Thailand');
    expect(findCountryByCode('XX')).toBeUndefined();
  });

  it('treats an empty code as no country (the bindings render unset values)', () => {
    expect(findCountryByCode('')).toBeUndefined();
  });

  it('honors a custom country list (the extension point)', () => {
    // Consumers can pass their own list (regional builds, internal
    // catalogs); both helpers must search the given list, never the
    // built-in one.
    const custom = [
      { code: 'XX', name: 'Testland', emoji: '🧪', dialCode: '+999' },
      { code: 'YY', name: 'Yugoslavia', emoji: '🏳️' },
    ];

    expect(filterCountries('test', custom).map((c) => c.code)).toEqual(['XX']);
    expect(findCountryByCode('YY', custom)?.name).toBe('Yugoslavia');
    // The built-in list is not consulted when a custom one is passed.
    expect(findCountryByCode('TH', custom)).toBeUndefined();
    expect(filterCountries('thailand', custom)).toHaveLength(0);
  });
});

describe('buildSuccessSummary', () => {
  it('masks sensitive fields', () => {
    const summary = buildSuccessSummary(
      ['email', 'city'],
      (f) => (f === 'email' ? 'john@example.com' : 'Bangkok'),
      'contact',
    );
    const email = summary.find((s) => s.label === 'Email');
    const city = summary.find((s) => s.label === 'City');
    expect(email?.masked).toBe(true);
    expect(email?.value).not.toContain('john@example.com');
    expect(city?.masked).toBe(true);
    expect(city?.value).toBe('*** masked ***');
  });
});

describe('Branch completions (coverage)', () => {
  it('parseExpiry survives a nullish value', () => {
    expect(parseExpiry(null as unknown as string)).toEqual({
      month: '',
      year: '',
    });
  });

  it('buildCard copies only non-empty active optional fields', () => {
    const base = {
      number: '4242424242424242',
      expMonth: '12',
      expYear: '2030',
      cvc: '123',
      name: 'JANE',
      email: 'jane@example.com',
      phone: '',
      city: 'Bangkok',
    } as Record<string, string>;
    const card = buildCard(base, ['email', 'phone', 'city']);
    expect(card.email).toBe('jane@example.com');
    expect(card.city).toBe('Bangkok');
    // Empty active fields are omitted, never carried as ''
    expect('phone' in card).toBe(false);
  });

  it('buildCard is unchanged with no active fields', () => {
    const card = buildCard({
      number: '4242',
      expMonth: '1',
      expYear: '30',
      cvc: '1',
      name: 'A',
    });
    expect(card).not.toHaveProperty('email');
  });

  it('buildSuccessSummary masks every sensitive field', () => {
    // Every member of OptionalCardField is in SENSITIVE_FIELDS, so the
    // escapeHtml arm of the masked ternary is a defensive default only.
    const items = buildSuccessSummary(
      ['email', 'phone'],
      (field) => (field === 'email' ? 'jane@example.com' : '+66 123 4567'),
      'with_billing',
    );
    expect(items[0].masked).toBe(true);
    expect(items[0].value).toBe('j***@***.com');
    expect(items[1].masked).toBe(true);
    expect(items[1].value).toBe('+***-****67');
  });

  it('validateField passes always-optional fields even when empty', () => {
    expect(validateField('addressLine2', '').isValid).toBe(true);
  });

  it('validateField treats unknown non-optional keys as required-but-present', () => {
    expect(validateField('totallyUnknownField', '').isValid).toBe(false);
    expect(validateField('totallyUnknownField', 'x').isValid).toBe(true);
  });
});

describe('buildCard — name fallback (coverage)', () => {
  it('defaults a missing name to the empty string', () => {
    const card = buildCard({
      number: '4242424242424242',
      expMonth: '12',
      expYear: '2030',
      cvc: '123',
      name: undefined as unknown as string,
    });
    expect(card.name).toBe('');
  });
});

describe('validateField — nullish value guard (coverage)', () => {
  it('treats a nullish value as empty via the ?? fallback', () => {
    expect(validateField('number', undefined as unknown as string).isValid).toBe(
      false,
    );
    expect(validateField('addressLine2', undefined as unknown as string).isValid).toBe(
      true,
    );
  });
});
