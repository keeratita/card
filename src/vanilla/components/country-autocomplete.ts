/**
 * CountryAutocomplete - A country-specific autocomplete dropdown
 * 
 * Extends the base AutocompleteDropdown component with country-specific
 * functionality and iOS-styled rendering with flag emojis.
 */

import { AutocompleteDropdown, AutocompleteOption } from './autocomplete-dropdown';
import { COUNTRIES, getCountryByCode } from '../../data/countries';
import { resolveCardFormText } from '../../lang/text';
import type { CardFormTextOverrides } from '../../lang/text';

export interface CountryAutocompleteConfig {
  container: HTMLElement | string;
  onSelect: (countryCode: string, country: typeof COUNTRIES[0]) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  noResultsText?: string;
  maxHeight?: number;
  /** Additive copy overrides for the dropdown's own strings. */
  text?: CardFormTextOverrides;
}

export class CountryAutocomplete {
  private autocomplete: AutocompleteDropdown;

  constructor(config: CountryAutocompleteConfig) {
    // Resolved copy for the country-specific defaults — overrides flow
    // through even when the consumer passes no explicit placeholders.
    const text = resolveCardFormText(config.text);

    // Country options ride the dropdown's default icon/label path (the
    // icon carries the flag, the label the name) — no per-option custom
    // render, so the render path does zero lookups.
    const options: AutocompleteOption[] = COUNTRIES.map((country) => ({
      value: country.code,
      label: country.name,
      icon: country.emoji,
    }));

    // Create the base autocomplete with custom onSelect.
    // `includeValuePrefixMatch: false` pins the country field to the same
    // filter semantics as the React/Angular bindings: names match
    // starts-with/contains, ISO codes match exactly — typing "T" must not
    // surface Chad ("TD").
    this.autocomplete = new AutocompleteDropdown({
      container: config.container,
      options,
      placeholder: config.placeholder || text.selectCountryPlaceholder,
      searchPlaceholder: config.searchPlaceholder || text.searchCountries,
      searchAriaLabel: text.searchCountriesAria,
      noResultsText: config.noResultsText || text.noCountriesFoundPlaceholder,
      text: config.text,
      maxHeight: config.maxHeight,
      showIcons: true,
      includeValuePrefixMatch: false,
      onSelect: (value: string, _option: AutocompleteOption) => {
        const country = getCountryByCode(value);
        if (country) {
          config.onSelect(country.code, country);
        }
      }
    });
  }

  // Public methods that delegate to the underlying autocomplete
  public setValue(countryCode: string): void {
    this.autocomplete.setValue(countryCode);
  }

  public getValue(): string {
    return this.autocomplete.getValue();
  }

  public getSelectedCountry(): typeof COUNTRIES[0] | undefined {
    const selected = this.autocomplete.getSelectedOption();
    if (selected) {
      return getCountryByCode(selected.value);
    }
    return undefined;
  }

  public refreshOptions(): void {
    this.autocomplete.refreshOptions();
  }

  public destroy(): void {
    this.autocomplete.destroy();
  }
}