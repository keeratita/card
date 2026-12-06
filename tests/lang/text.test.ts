import { describe, it, expect } from 'vitest';
import { resolveCardFormText } from '../../src/lang/text';
import { CARD_FORM_TEXT_EN } from '../../src/lang/en';

describe('resolveCardFormText', () => {
  it('returns the shipped copy untouched without overrides', () => {
    expect(resolveCardFormText()).toBe(CARD_FORM_TEXT_EN);
    expect(resolveCardFormText(undefined)).toBe(CARD_FORM_TEXT_EN);
  });

  it('merges additive overrides over the defaults', () => {
    const text = resolveCardFormText({
      submitDefault: 'Jetzt zahlen',
      cardNumber: 'Kartennummer',
    });
    expect(text.submitDefault).toBe('Jetzt zahlen');
    expect(text.cardNumber).toBe('Kartennummer');
    // Untouched entries keep the shipped copy.
    expect(text.paymentSuccess).toBe(CARD_FORM_TEXT_EN.paymentSuccess);
  });

  it('keeps the function entries callable after a merge', () => {
    const text = resolveCardFormText({ submitDefault: 'Pay' });
    expect(text.countriesFound(1)).toBe('1 country found');
    expect(text.countriesFound(3)).toBe('3 countries found');
    expect(text.noCountriesFound('zz').includes('zz')).toBe(true);
  });

  it('does not mutate the shipped defaults', () => {
    resolveCardFormText({ submitDefault: 'Nope' });
    expect(CARD_FORM_TEXT_EN.submitDefault).toBe('Pay Now');
  });
});
