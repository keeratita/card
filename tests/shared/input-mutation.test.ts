import { describe, it, expect, vi } from 'vitest';
import {
  restoreCaret,
  applyCardNumberFormatting,
  applyExpiryFormatting,
  applyCvcFormatting,
} from '../../src/shared/input-mutation';
import { MAX_EXPIRY_DISPLAY_LENGTH } from '../../src/core/constants';

function makeInput(value = ''): HTMLInputElement {
  const input = document.createElement('input');
  input.value = value;
  return input;
}

describe('restoreCaret (bindings-support)', () => {
  it('applies the computed index to the input', () => {
    const input = makeInput('4242 4');
    const spy = vi
      .spyOn(input, 'setSelectionRange')
      .mockImplementation(() => {});
    restoreCaret(input, '42424', '4242 4', 5);
    expect(spy).toHaveBeenCalledWith(6, 6);
  });

  it('does nothing when the selection is null', () => {
    const input = makeInput('4242 4');
    const spy = vi
      .spyOn(input, 'setSelectionRange')
      .mockImplementation(() => {});
    restoreCaret(input, '42424', '4242 4', null);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe('applyCardNumberFormatting', () => {
  it('formats the value, restores the caret, and tightens the bound', () => {
    const input = makeInput('42424');
    const spy = vi
      .spyOn(input, 'setSelectionRange')
      .mockImplementation(() => {});
    const formatted = applyCardNumberFormatting(input);

    expect(formatted).toBe('4242 4');
    expect(input.value).toBe('4242 4');
    expect(input.maxLength).toBe(23);
    expect(spy).toHaveBeenCalledWith(6, 6);
  });

  it('applies the Amex bound (17) for amex-prefixed numbers', () => {
    const input = makeInput('34');
    applyCardNumberFormatting(input);
    expect(input.maxLength).toBe(17);
  });

  it('does not rewrite the value when the formatting is already applied', () => {
    const input = makeInput('4242 4242 4242 4242');
    const formatted = applyCardNumberFormatting(input);
    expect(formatted).toBe('4242 4242 4242 4242');
    expect(input.value).toBe('4242 4242 4242 4242');
  });
});

describe('applyExpiryFormatting', () => {
  it('reduces a four-digit-year shape and enforces the display bound', () => {
    const input = makeInput('12/2026');
    const formatted = applyExpiryFormatting(input);
    expect(formatted).toBe('12 / 26');
    expect(input.value).toBe('12 / 26');
    expect(input.maxLength).toBe(MAX_EXPIRY_DISPLAY_LENGTH);
  });

  it('leaves an already-formatted value stable', () => {
    const input = makeInput('12 / 26');
    expect(applyExpiryFormatting(input)).toBe('12 / 26');
  });
});

describe('applyCvcFormatting', () => {
  it('bounds the CVC to the brand length', () => {
    const visa = makeInput('1234');
    expect(applyCvcFormatting(visa, '4242 4242 4242 4242')).toBe('123');

    const amex = makeInput('1234');
    expect(applyCvcFormatting(amex, '34')).toBe('1234');
  });

  it('strips non-digits', () => {
    const input = makeInput('1a2');
    expect(applyCvcFormatting(input, '4242')).toBe('12');
  });
});
