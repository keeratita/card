/**
 * Element builders for the AutocompleteDropdown DOM skeleton.
 *
 * Each builder owns the creation of one node (class, attributes, initial
 * styles); `render()` composes them in order. Pure construction: no
 * listeners, no state, nothing appended to the document — the widget
 * assigns the returned nodes to its element fields and does the assembly.
 */

import { VISUALLY_HIDDEN_CSS } from '../../shared/visually-hidden';

export interface TriggerInputSpec {
  placeholder: string;
}

export interface SearchInputSpec {
  placeholder: string;
  /** Instance-scoped id prefix; the listbox id is `${uid}-list`. */
  uid: string;
  ariaLabel: string;
}

export interface ResultsContainerSpec {
  uid: string;
  maxHeight: number;
  ariaLabel: string;
}

/**
 * Trigger input: a disclosure button (readOnly, so typed characters can
 * never strand raw text in the field — they are forwarded into the
 * dropdown's search box instead, see keydown). The combobox semantics
 * live on the search input while open, in all three bindings.
 */
export function buildTriggerInput(spec: TriggerInputSpec): HTMLInputElement {
  const input = document.createElement('input');
  input.type = 'text';
  input.className = 'autocomplete-input';
  input.placeholder = spec.placeholder;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.readOnly = true;
  input.setAttribute('role', 'button');
  input.setAttribute('aria-haspopup', 'listbox');
  input.setAttribute('aria-expanded', 'false');
  return input;
}

/** Dropdown container - positioned fixed to avoid overflow: hidden clipping. */
export function buildDropdown(): HTMLElement {
  const dropdown = document.createElement('div');
  dropdown.className = 'autocomplete-dropdown';
  dropdown.style.display = 'none';
  return dropdown;
}

/**
 * Search input (lives inside the dropdown): while open, the focused element
 * is the combobox, mirroring the React/Angular bindings.
 */
export function buildSearchInput(spec: SearchInputSpec): HTMLInputElement {
  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.className = 'autocomplete-search-input';
  searchInput.placeholder = spec.placeholder;
  searchInput.autocomplete = 'off';
  searchInput.spellcheck = false;
  searchInput.setAttribute('role', 'combobox');
  searchInput.setAttribute('aria-expanded', 'true');
  searchInput.setAttribute('aria-haspopup', 'listbox');
  searchInput.setAttribute('aria-autocomplete', 'list');
  searchInput.setAttribute('aria-controls', `${spec.uid}-list`);
  searchInput.setAttribute('aria-activedescendant', '');
  searchInput.setAttribute('aria-label', spec.ariaLabel);
  return searchInput;
}

/**
 * Results container: the listbox referenced by both comboboxes'
 * aria-controls. Kept a sibling of the search input (not an ancestor)
 * so options are direct listbox children.
 */
export function buildResultsContainer(
  spec: ResultsContainerSpec,
): HTMLElement {
  const results = document.createElement('div');
  results.className = 'autocomplete-results';
  results.style.maxHeight = `${spec.maxHeight}px`;
  results.setAttribute('role', 'listbox');
  results.setAttribute('id', `${spec.uid}-list`);
  results.setAttribute('aria-label', spec.ariaLabel);
  return results;
}

/**
 * Polite live region announcing result counts (screen readers get no
 * feedback from a filtered list otherwise). The inline SR-only styles
 * mirror the .visually-hidden class: apps that do not import the
 * library stylesheet must not render the live-region text.
 */
export function buildStatusRegion(): HTMLElement {
  const status = document.createElement('div');
  status.className = 'autocomplete-status visually-hidden';
  status.setAttribute('style', VISUALLY_HIDDEN_CSS);
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  return status;
}
