/**
 * maskSensitiveValue is the display-masking helper named in the repo
 * security policy — the success panels must never render a full email,
 * phone number, or address. Every branch of the switch is pinned here:
 * empty values, the degenerate single-char email, short phone numbers,
 * every address field, the escape-HTML default path, and the injection
 * guard on the interpolated email prefix.
 */
import { describe, it, expect } from 'vitest';
import { maskSensitiveValue } from '../../src/core/form/mask';
import type { OptionalCardField } from '../../src/core/domain/card';

describe('maskSensitiveValue', () => {
  it('renders an em dash for empty values on every field', () => {
    for (const field of ['email', 'phone', 'city', 'postalCode'] as OptionalCardField[]) {
      expect(maskSensitiveValue(field, '')).toBe('—');
    }
  });

  describe('email', () => {
    it('shows only the first character plus a fake domain', () => {
      expect(maskSensitiveValue('email', 'john@example.com')).toBe(
        'j***@***.com',
      );
    });

    it('collapses a single-character email to one star', () => {
      expect(maskSensitiveValue('email', 'a')).toBe('*');
    });

    it('escapes HTML in the visible prefix (XSS guard)', () => {
      expect(maskSensitiveValue('email', '<script>x@evil.com')).toBe(
        '&lt;***@***.com',
      );
    });
  });

  describe('phone', () => {
    it('keeps only the last two digits', () => {
      expect(maskSensitiveValue('phone', '+66 123 4567')).toBe('+***-****67');
    });

    it('fully masks numbers with fewer than three digits', () => {
      expect(maskSensitiveValue('phone', '12')).toBe('***-***');
      expect(maskSensitiveValue('phone', 'ab')).toBe('***-***'); // no digits
    });

    it('escapes nothing visible for phone (digits-only path)', () => {
      // '<' contributes no digits; short-digit branch still applies.
      expect(maskSensitiveValue('phone', '<1')).toBe('***-***');
    });
  });

  describe('address fields', () => {
    const addressFields: OptionalCardField[] = [
      'addressLine1',
      'addressLine2',
      'city',
      'state',
      'postalCode',
      'country',
    ];

    it('masks every address-style field to the fixed token', () => {
      for (const field of addressFields) {
        expect(maskSensitiveValue(field, '123 Main St')).toBe('*** masked ***');
      }
    });

    it('masks rather than echoes even HTML payloads', () => {
      expect(maskSensitiveValue('city', '<img onerror=1>')).toBe(
        '*** masked ***',
      );
    });
  });

  describe('default branch', () => {
    it('escapes (not masks) values for fields outside the union', () => {
      // Unknown field keys fall through to escapeHtml, never raw HTML.
      expect(
        maskSensitiveValue('name' as OptionalCardField, '<b>Jane</b>'),
      ).toBe('&lt;b&gt;Jane&lt;/b&gt;');
    });
  });
});
