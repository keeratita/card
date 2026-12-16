import { describe, it, expect } from 'vitest';
import {
  buildDropdown,
  buildResultsContainer,
  buildSearchInput,
  buildStatusRegion,
  buildTriggerInput,
} from '../../src/vanilla/components/dropdown-builders';
import { VISUALLY_HIDDEN_CSS } from '../../src/shared/visually-hidden';

describe('dropdown-builders (AutocompleteDropdown DOM skeleton)', () => {
  it('builders create detached nodes — nothing is appended to the document', () => {
    const before = document.body.getElementsByTagName('*').length;

    buildTriggerInput({ placeholder: 'Select' });
    buildDropdown();
    buildSearchInput({
      placeholder: 'Search',
      uid: 'autocomplete-1',
      ariaLabel: 'Search options',
    });
    buildResultsContainer({
      uid: 'autocomplete-1',
      maxHeight: 240,
      ariaLabel: 'Options',
    });
    buildStatusRegion();

    expect(document.body.getElementsByTagName('*').length).toBe(before);
  });

  describe('buildTriggerInput', () => {
    it('builds a readOnly disclosure input with listbox semantics', () => {
      const input = buildTriggerInput({ placeholder: 'Select a country' });

      expect(input.tagName).toBe('INPUT');
      expect(input.type).toBe('text');
      expect(input.className).toBe('autocomplete-input');
      expect(input.placeholder).toBe('Select a country');
      // Typed characters must never strand in the field: the trigger is a
      // disclosure button that forwards typing into the search box.
      expect(input.readOnly).toBe(true);
      expect(input.autocomplete).toBe('off');
      expect(input.spellcheck).toBe(false);
      expect(input.getAttribute('role')).toBe('button');
      expect(input.getAttribute('aria-haspopup')).toBe('listbox');
      expect(input.getAttribute('aria-expanded')).toBe('false');
    });
  });

  describe('buildDropdown', () => {
    it('builds a hidden dropdown container', () => {
      const dropdown = buildDropdown();

      expect(dropdown.tagName).toBe('DIV');
      expect(dropdown.className).toBe('autocomplete-dropdown');
      // The fixed-position panel stays hidden until the first open.
      expect(dropdown.style.display).toBe('none');
    });
  });

  describe('buildSearchInput', () => {
    it('builds the combobox search input wired to the listbox', () => {
      const search = buildSearchInput({
        placeholder: 'Search countries',
        uid: 'autocomplete-42',
        ariaLabel: 'Search countries',
      });

      expect(search.tagName).toBe('INPUT');
      expect(search.type).toBe('text');
      expect(search.className).toBe('autocomplete-search-input');
      expect(search.placeholder).toBe('Search countries');
      expect(search.autocomplete).toBe('off');
      expect(search.spellcheck).toBe(false);
      expect(search.getAttribute('role')).toBe('combobox');
      expect(search.getAttribute('aria-expanded')).toBe('true');
      expect(search.getAttribute('aria-haspopup')).toBe('listbox');
      expect(search.getAttribute('aria-autocomplete')).toBe('list');
      expect(search.getAttribute('aria-controls')).toBe('autocomplete-42-list');
      expect(search.getAttribute('aria-activedescendant')).toBe('');
      expect(search.getAttribute('aria-label')).toBe('Search countries');
    });
  });

  describe('buildResultsContainer', () => {
    it('builds the listbox results container', () => {
      const results = buildResultsContainer({
        uid: 'autocomplete-7',
        maxHeight: 240,
        ariaLabel: 'Country options',
      });

      expect(results.tagName).toBe('DIV');
      expect(results.className).toBe('autocomplete-results');
      expect(results.style.maxHeight).toBe('240px');
      expect(results.getAttribute('role')).toBe('listbox');
      expect(results.getAttribute('id')).toBe('autocomplete-7-list');
      expect(results.getAttribute('aria-label')).toBe('Country options');
    });
  });

  describe('buildStatusRegion', () => {
    it('builds a polite, visually-hidden live region', () => {
      const status = buildStatusRegion();

      expect(status.tagName).toBe('DIV');
      expect(status.className).toBe('autocomplete-status visually-hidden');
      // Inline SR-only styles: apps that do not import the stylesheet must
      // not render the announcement text.
      expect(status.getAttribute('style')).toBe(VISUALLY_HIDDEN_CSS);
      expect(status.getAttribute('role')).toBe('status');
      expect(status.getAttribute('aria-live')).toBe('polite');
    });
  });
});
