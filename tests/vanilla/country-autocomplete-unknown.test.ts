/**
 * The vanilla CountryAutocomplete renders every row through
 * renderCountryOption(), which defensively falls back when the picked
 * value is not a known ISO code (`countryData?.emoji || ''` /
 * `countryData?.name || option.label`). With the real COUNTRIES data every
 * lookup hits, so these fallback arms are only reachable by stubbing the
 * core lookup — done here for the whole file.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/core/form', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/core/form')>();
  return {
    ...actual,
    // Force the renderCountryOption fallbacks: every code misses.
    findCountryByCode: () => undefined,
  };
});

import { CountryAutocomplete } from '../../src/vanilla/components/country-autocomplete';

describe('Vanilla CountryAutocomplete — unknown-code render fallbacks (coverage)', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
    document
      .querySelectorAll('.autocomplete-dropdown-wrapper, .autocomplete-dropdown')
      .forEach((el) => el.remove());
  });

  it('renders rows from the option label with an empty flag when the code is unknown', () => {
    const onSelect = vi.fn();
    new CountryAutocomplete({ container, onSelect });

    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    input.click();

    const rows = [...document.querySelectorAll<HTMLElement>('.autocomplete-result')];
    expect(rows.length).toBeGreaterThan(0);

    const first = rows[0];
    const flag = first.querySelector('.country-flag');
    const name = first.querySelector('.country-name');
    // findCountryByCode is stubbed to miss → emoji falls back to '' and the
    // visible name comes from the option label, escaped.
    expect(flag?.textContent).toBe('');
    expect((name?.textContent ?? '').trim().length).toBeGreaterThan(0);
  });
});
