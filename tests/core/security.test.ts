import { describe, it, expect } from 'vitest';
import {
  sanitizeInput,
  escapeHtml,
  normalizeText,
} from '../../src/core/security';

describe('sanitizeInput', () => {
  it('strips control characters but keeps printable text', () => {
    expect(sanitizeInput('a\u0000b\u0007c\nd')).toBe('abc\nd');
  });

  it('is a no-op on ordinary input', () => {
    expect(sanitizeInput('John Doe')).toBe('John Doe');
  });
});

describe('escapeHtml', () => {
  it('escapes HTML-significant characters', () => {
    expect(escapeHtml(`<img src=x onerror="alert('1')">&`)).toBe(
      '&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;',
    );
  });

  it('strips null bytes', () => {
    expect(escapeHtml('a\0b')).toBe('ab');
  });
});

describe('normalizeText', () => {
  it('trims and strips control characters before vault submission', () => {
    expect(normalizeText('  John\u0000 Doe  ', 50)).toBe('John Doe');
  });

  it('clamps to the gateway-allowed length', () => {
    expect(normalizeText('x'.repeat(60), 45)).toBe('x'.repeat(45));
  });

  it('applies the optional case transform after trimming', () => {
    expect(normalizeText('  usa  ', 2, (v) => v.toUpperCase())).toBe('US');
    expect(normalizeText('  JOHN@Example.COM  ', 50, (v) => v.toLowerCase())).toBe(
      'john@example.com',
    );
  });

  it('escapes nowhere: it sanitizes, never HTML-encodes', () => {
    // The vault receives sanitized (control-char-free) text; HTML escaping
    // is a render-time concern handled separately by escapeHtml.
    expect(normalizeText('<b>Jo</b>', 50)).toBe('<b>Jo</b>');
  });
});
