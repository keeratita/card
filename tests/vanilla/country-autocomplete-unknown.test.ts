/**
 * The vanilla CountryAutocomplete's onSelect bridge resolves the picked
 * code through the data module's O(1) lookup before emitting. With the
 * real COUNTRIES data every code resolves, so the `if (country)` guard for
 * unresolvable codes is only reachable by stubbing the lookup — done here
 * for the whole file.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../../src/data/countries', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../src/data/countries')>();
  return {
    ...actual,
    // Force the selection guard: every code misses.
    getCountryByCode: () => undefined,
  };
});

import { CountryAutocomplete } from '../../src/vanilla/components/country-autocomplete';

describe('Vanilla CountryAutocomplete — unknown-code selection guard (coverage)', () => {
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

  it('dropping a click on an unresolvable code never calls onSelect', () => {
    const onSelect = vi.fn();
    new CountryAutocomplete({ container, onSelect });

    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    input.click();
    const first = document.querySelector<HTMLElement>('.autocomplete-result')!;
    expect(first).toBeDefined();
    first.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    // getCountryByCode is stubbed to miss → the `if (country)` guard in the
    // onSelect bridge must swallow the selection, not emit a broken country.
    expect(onSelect).not.toHaveBeenCalled();
  });
});
