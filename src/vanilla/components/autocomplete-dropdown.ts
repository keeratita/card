/**
 * AutocompleteDropdown - A reusable, iOS-styled autocomplete dropdown component
 *
 * Features:
 * - Searchable/filterable dropdown list
 * - iOS glassmorphism styling
 * - Keyboard navigation (↑ ↓ Enter Escape)
 * - Icon/emoji support per option
 * - Click outside to close
 * - Extensible for custom rendering
 *
 * All decision logic (open/close state, filtering, highlight navigation,
 * viewport placement) comes from the shared, framework-agnostic combobox
 * core in `src/core/form/combobox.ts`. This class is a thin DOM binder.
 */

import { reducedMotionScrollOptions } from '../../shared/reduced-motion';
import {
  comboboxFilter,
  comboboxReduce,
  comboboxKeyCommand,
  isComboboxKeyHandled,
  computeDropdownPlacement,
  INITIAL_COMBOBOX_STATE,
} from '../../core/form';
import {
  DROPDOWN_DEFAULT_MAX_HEIGHT,
  DROPDOWN_Z_INDEX,
} from '../../core/constants';
import type {
  ComboboxAction,
  ComboboxState,
  DropdownAnchor,
  DropdownPlacement,
} from '../../core/form';
import {
  resolveCardFormText,
  type CardFormText,
  type CardFormTextOverrides,
} from '../../lang/text';

export interface AutocompleteOption {
  value: string;
  label: string;
  icon?: string; // emoji or icon identifier
  customRender?: (option: AutocompleteOption) => string; // custom HTML rendering
}

export interface AutocompleteDropdownConfig {
  container: HTMLElement | string;
  options: AutocompleteOption[];
  onSelect: (value: string, option: AutocompleteOption) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  noResultsText?: string;
  maxHeight?: number;
  showIcons?: boolean;
  /**
   * When true (default), option `value`s also match on prefix/contains —
   * the widget's original generic behavior. Set false for short-code values
   * (e.g. ISO country codes) so a partial query does not surface unrelated
   * options whose code happens to start with the query; the country binding
   * does exactly this, matching the React/Angular bindings.
   */
  includeValuePrefixMatch?: boolean;
  /** Additive copy overrides for the widget's own strings (aria-labels,
   *  result-count announcements) — merged over the shipped defaults. */
  text?: CardFormTextOverrides;
  /** The search input's accessible name — defaults to the generic
   *  shipped copy; country wrappers pass the country-specific copy. */
  searchAriaLabel?: string;
}

// Use a reasonable max z-index instead of the fragile Integer.MAX_VALUE
// Estimated search input height inside the dropdown
const SEARCH_INPUT_HEIGHT = 50;

// Unique DOM-id namespace per instance, so multiple dropdowns on one page
// never collide on aria-controls / aria-activedescendant IDREFs.
let instanceCounter = 0;

export class AutocompleteDropdown {
  private container: HTMLElement;
  private options: AutocompleteOption[];
  private onSelect: (value: string, option: AutocompleteOption) => void;
  private placeholder: string;
  private searchPlaceholder: string;
  private noResultsText: string;
  private readonly text: CardFormText;
  private searchAriaLabel: string;
  private maxHeight: number;
  private showIcons: boolean;
  private includeValuePrefixMatch: boolean;

  // Incremental-highlight trackers: the row indices whose class/aria state
  // was last applied, so a highlight move touches two nodes, not the list.
  private lastHighlightIndex = -1;
  private lastSelectedIndex = -1;

  private readonly uid = `autocomplete-${++instanceCounter}`;
  private inputEl!: HTMLInputElement;
  private searchInputEl!: HTMLInputElement;
  private dropdownEl!: HTMLElement;
  private resultsEl!: HTMLElement;
  private statusEl!: HTMLElement;
  private state: ComboboxState = INITIAL_COMBOBOX_STATE;
  private filteredOptions: AutocompleteOption[] = [];

  // Track global listeners for cleanup
  private documentClickHandler: (e: MouseEvent) => void;
  private windowResizeHandler: () => void;
  private windowScrollHandler: () => void;
  private resultsClickHandler: (e: MouseEvent) => void;
  private resultsMouseMoveHandler: (e: MouseEvent) => void;
  private repositionQueued = false;

  private get isOpen(): boolean {
    return this.state.isOpen;
  }

  private get highlightedIndex(): number {
    return this.state.highlightedIndex;
  }

  constructor(config: AutocompleteDropdownConfig) {
    this.container = this.resolveContainer(config.container);
    this.options = [...config.options];
    this.onSelect = config.onSelect;
    // Resolve the text surface before the placeholder defaults read it.
    this.text = resolveCardFormText(config.text);
    this.placeholder = config.placeholder || this.text.selectPlaceholder;
    this.searchPlaceholder =
      config.searchPlaceholder || this.text.searchPlaceholderDefault;
    this.noResultsText = config.noResultsText || this.text.noResultsPlaceholder;
    this.searchAriaLabel = config.searchAriaLabel || this.text.searchOptions;
    this.maxHeight = config.maxHeight || DROPDOWN_DEFAULT_MAX_HEIGHT;
    this.showIcons = config.showIcons !== false;
    this.includeValuePrefixMatch = config.includeValuePrefixMatch !== false;

    this.filteredOptions = [...this.options];

    // Bind handlers once for consistent reference in removeEventListener
    this.documentClickHandler = this.onDocumentClick.bind(this);
    this.windowResizeHandler = this.onWindowResize.bind(this);
    this.windowScrollHandler = this.onWindowScroll.bind(this);
    this.resultsClickHandler = this.onResultsClick.bind(this);
    this.resultsMouseMoveHandler = this.onResultsMouseMove.bind(this);

    this.render();
    this.bindEvents();
  }

  private dispatch(action: ComboboxAction): void {
    this.state = comboboxReduce(this.state, action);
  }

  private onDocumentClick(e: MouseEvent): void {
    // The listener attaches on open and detaches on close, so it only ever
    // runs while the dropdown is open; close() guards its own state reset.
    const target = e.target as Node;
    // Only close if clicking outside both container and dropdown
    if (
      !this.container.contains(target) &&
      !this.dropdownEl.contains(target)
    ) {
      this.close();
    }
  }

  private onWindowResize(): void {
    this.scheduleReposition();
  }

  private onWindowScroll(): void {
    // The dropdown is position:fixed; a page/list scroll detaches it from
    // the trigger, so reposition (rAF-coalesced, like the React binding).
    this.scheduleReposition();
  }

  private scheduleReposition(): void {
    if (!this.isOpen || this.repositionQueued) return;
    this.repositionQueued = true;
    requestAnimationFrame(() => {
      this.repositionQueued = false;
      this.repositionDropdown();
    });
  }

  private onResultsClick(e: MouseEvent): void {
    const optionEl = (e.target as HTMLElement).closest('.autocomplete-result');
    if (optionEl) {
      const index = parseInt(optionEl.getAttribute('data-index') || '-1', 10);
      if (index >= 0 && index < this.filteredOptions.length) {
        this.selectOption(index);
      }
    }
  }

  private onResultsMouseMove(e: MouseEvent): void {
    const optionEl = (e.target as HTMLElement).closest('.autocomplete-result');
    if (optionEl) {
      const index = parseInt(optionEl.getAttribute('data-index') || '-1', 10);
      if (index >= 0 && index < this.filteredOptions.length) {
        this.dispatch({ type: 'setHighlight', index });
        this.updateHighlight();
      }
    }
  }

  private resolveContainer(container: HTMLElement | string): HTMLElement {
    if (typeof container === 'string') {
      const el = document.querySelector(container);
      if (!el) {
        throw new Error(`Container element not found: ${container}`);
      }
      return el as HTMLElement;
    }
    return container;
  }

  private render(): void {
    // Create wrapper — a plain container. The combobox semantics live on
    // the trigger input; a second role=combobox here would give ATs two
    // conflicting nodes to choose from.
    const wrapper = document.createElement('div');
    wrapper.className = 'autocomplete-dropdown-wrapper';

    // Trigger input: a disclosure button (readOnly, so typed characters can
    // never strand raw text in the field — they are forwarded into the
    // dropdown's search box instead, see keydown). The combobox semantics
    // live on the search input while open, in all three bindings.
    this.inputEl = document.createElement('input');
    this.inputEl.type = 'text';
    this.inputEl.className = 'autocomplete-input';
    this.inputEl.placeholder = this.placeholder;
    this.inputEl.autocomplete = 'off';
    this.inputEl.spellcheck = false;
    this.inputEl.readOnly = true;
    this.inputEl.setAttribute('role', 'button');
    this.inputEl.setAttribute('aria-haspopup', 'listbox');
    this.inputEl.setAttribute('aria-expanded', 'false');

    // Dropdown container - positioned fixed to avoid overflow: hidden clipping
    this.dropdownEl = document.createElement('div');
    this.dropdownEl.className = 'autocomplete-dropdown';
    this.dropdownEl.style.display = 'none';

    // Search input (inside dropdown): while open, the focused element is
    // the combobox, mirroring the React/Angular bindings.
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'autocomplete-search-input';
    searchInput.placeholder = this.searchPlaceholder;
    searchInput.autocomplete = 'off';
    searchInput.spellcheck = false;
    searchInput.setAttribute('role', 'combobox');
    searchInput.setAttribute('aria-expanded', 'true');
    searchInput.setAttribute('aria-haspopup', 'listbox');
    searchInput.setAttribute('aria-autocomplete', 'list');
    searchInput.setAttribute('aria-controls', `${this.uid}-list`);
    searchInput.setAttribute('aria-activedescendant', '');
    searchInput.setAttribute('aria-label', this.searchAriaLabel);
    this.searchInputEl = searchInput;

    // Results container: the listbox referenced by both comboboxes'
    // aria-controls. Kept a sibling of the search input (not an ancestor)
    // so options are direct listbox children.
    this.resultsEl = document.createElement('div');
    this.resultsEl.className = 'autocomplete-results';
    this.resultsEl.style.maxHeight = `${this.maxHeight}px`;
    this.resultsEl.setAttribute('role', 'listbox');
    this.resultsEl.setAttribute('id', `${this.uid}-list`);
    this.resultsEl.setAttribute('aria-label', this.text.optionsList);

    // Polite live region announcing result counts (screen readers get no
    // feedback from a filtered list otherwise). The inline SR-only styles
    // mirror the .visually-hidden class: apps that do not import the
    // library stylesheet must not render the live-region text.
    this.statusEl = document.createElement('div');
    this.statusEl.className = 'autocomplete-status visually-hidden';
    this.statusEl.setAttribute(
      'style',
      'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0',
    );
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.setAttribute('aria-live', 'polite');

    // Assemble dropdown
    this.dropdownEl.appendChild(searchInput);
    this.dropdownEl.appendChild(this.resultsEl);
    this.dropdownEl.appendChild(this.statusEl);

    // Assemble wrapper
    wrapper.appendChild(this.inputEl);

    // Append to container
    this.container.appendChild(wrapper);

    // Append dropdown to body to escape all parent overflow constraints
    document.body.appendChild(this.dropdownEl);

    // Initial render of results
    this.renderResults();
  }

  private bindEvents(): void {
    // Input click - open the dropdown (no-op while open, so clicking the
    // visible field to refocus never wipes an active filter).
    this.inputEl.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.open();
    });

    // Input keydown - handle navigation
    this.inputEl.addEventListener('keydown', (e) => {
      this.handleInputKeydown(e);
    });

    // Search input - filter results
    const searchInput = this.dropdownEl.querySelector(
      '.autocomplete-search-input',
    ) as HTMLInputElement;
    searchInput.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      this.filterOptions(target.value);
    });

    // Search input keydown - handle navigation
    searchInput.addEventListener('keydown', (e) => {
      this.handleSearchKeydown(e);
    });

    // The document/window listeners (outside-click close, resize/scroll
    // repositioning) attach on open and detach on close — a closed dropdown
    // holds no global listeners. Element-scoped listeners stay bound here.

    // Handle result clicks
    this.resultsEl.addEventListener('click', this.resultsClickHandler);

    // Handle result hover for keyboard-like navigation; leaving the list
    // returns the highlight to the current selection so a stray pointer
    // pass never leaves the announced row hovering mid-list.
    this.resultsEl.addEventListener('mousemove', this.resultsMouseMoveHandler);
    this.resultsEl.addEventListener('mouseleave', () => {
      if (!this.isOpen) return;
      this.dispatch({
        type: 'setHighlight',
        index: this.getSelectedIndex(this.filteredOptions),
      });
      this.updateHighlight();
    });
  }

  /**
   * Both keydown paths funnel through `comboboxKeyCommand`, so the key map is
   * decided once in core for all three bindings; this method only executes the
   * returned command against the DOM. `target` distinguishes the always-present
   * trigger from the search input that exists only while the list is open.
   */
  private handleKeydown(e: KeyboardEvent, target: 'trigger' | 'search'): void {
    const command = comboboxKeyCommand(e.key, this.state, target, {
      metaKey: e.metaKey,
      ctrlKey: e.ctrlKey,
      altKey: e.altKey,
    });
    if (!isComboboxKeyHandled(command)) return;
    e.preventDefault();
    // A consumed key must not bubble: without this, Escape closing the
    // dropdown ALSO closed the checkout modal on the same press (React
    // already stopped propagation; Angular now matches).
    e.stopPropagation();

    switch (command.type) {
      case 'open':
        this.open(command.query ?? '');
        break;
      case 'close':
        this.close();
        if (command.restoreFocusToTrigger) this.inputEl.focus();
        break;
      case 'move':
        if (command.direction === 'down') this.highlightNext();
        else this.highlightPrevious();
        break;
      case 'select':
        this.selectOption(this.state.highlightedIndex);
        break;
    }
  }

  private handleInputKeydown(e: KeyboardEvent): void {
    this.handleKeydown(e, 'trigger');
  }

  private handleSearchKeydown(e: KeyboardEvent): void {
    this.handleKeydown(e, 'search');
  }

/**
   * Opens the dropdown, resetting the filter (the previous query must not
   * persist) and highlighting the current selection so reopening shows
   * where it sits in the list. `initialQuery` pre-filters (used by trigger
   * type-ahead). State is written in a single pass: the reducer's `open`
   * reset, then the selection-derived highlight.
   */
  private open(initialQuery = ''): void {
    if (this.isOpen) return;

    this.state = comboboxReduce(this.state, {
      type: 'open',
      query: initialQuery,
      // Type-ahead starts unhighlighted so the first typed character
      // decides the list; a plain open lands on the current selection
      // so aria-activedescendant points somewhere meaningful.
      highlight: initialQuery ? -1 : this.getSelectedIndex(),
    });

    // Reset the search box to match the (re)set query.
    this.searchInputEl.value = initialQuery;
    this.applyFilter(initialQuery);
    this.renderResults();

    // Position the dropdown using fixed positioning to escape all parent
    // overflow constraints. Use the configured maxHeight + search input
    // height as the initial height estimate.
    const inputRect = this.inputEl.getBoundingClientRect();
    const anchor = this.placementAnchor(inputRect);
    const dropdownHeight = this.maxHeight + SEARCH_INPUT_HEIGHT;

    this.dropdownEl.style.position = 'fixed';
    this.dropdownEl.style.zIndex = String(DROPDOWN_Z_INDEX);
    this.dropdownEl.style.display = 'block';

    const placement = computeDropdownPlacement(
      anchor,
      dropdownHeight,
      window.innerHeight,
      { viewportWidth: window.innerWidth },
    );
    this.applyPlacement(placement);
    this.setTriggerExpanded(true);
    this.attachGlobalListeners();

    // Recalculate the position now that the dropdown is displayed, so the
    // actual rendered height (which may differ from the estimate) is used to
    // decide whether to render above or below the input.
    this.repositionDropdown();

    // Bring the highlighted (selected) option into view. Without this a
    // mid-list selection (e.g. "Thailand") reopens with no visible highlight
    // because the highlighted row is scrolled out of the results viewport.
    this.scrollToHighlighted();

    // Focus search input
    setTimeout(() => {
      this.searchInputEl.focus();
      this.searchInputEl.select();
    }, 10);
  }

  /** Placement anchor: vertical from the trigger box, horizontal from the
   *  field row (panel edges align with the field). Falls back to the
   *  trigger's own rect when there is no row, or the row is degenerate
   *  (zero width — jsdom, hostile hosts), so standalone comboboxes keep
   *  their current geometry. */
  private placementAnchor(inputRect: DOMRect): DropdownAnchor {
    const rowRect = this.inputEl
      .closest('.ios-input-row')
      ?.getBoundingClientRect();
    if (rowRect && rowRect.width > 0) {
      return {
        top: inputRect.top,
        bottom: inputRect.bottom,
        left: rowRect.left,
        width: rowRect.width,
      };
    }
    return inputRect;
  }

  private applyPlacement(placement: DropdownPlacement): void {
    this.dropdownEl.style.top = `${placement.top}px`;
    this.dropdownEl.style.left = `${placement.left}px`;
    this.dropdownEl.style.width = `${placement.width}px`;
    this.dropdownEl.style.maxHeight = `${placement.maxHeight}px`;
  }

  private repositionDropdown(): void {
    if (!this.isOpen) return;

    const inputRect = this.inputEl.getBoundingClientRect();
    // Use the actual rendered height of the dropdown if available, otherwise estimate
    const actualHeight = this.dropdownEl.offsetHeight;
    const dropdownHeight =
      actualHeight > 0 ? actualHeight : this.maxHeight + SEARCH_INPUT_HEIGHT;

    const placement = computeDropdownPlacement(
      this.placementAnchor(inputRect),
      dropdownHeight,
      window.innerHeight,
      { viewportWidth: window.innerWidth },
    );
    this.applyPlacement(placement);
  }

  private close(): void {
    // Guard: the document-level capture listener fires this on every page
    // click; an already-closed dropdown must not re-run the reset work
    // (option copy, selection scan, reducer dispatches).
    if (!this.isOpen) return;

    this.dispatch({ type: 'close' });
    this.dropdownEl.style.display = 'none';
    this.setTriggerExpanded(false);
    this.detachGlobalListeners();

    // Clear the search input
    const searchInput = this.dropdownEl.querySelector(
      '.autocomplete-search-input',
    ) as HTMLInputElement;
    if (searchInput) {
      searchInput.value = '';
    }

    // Always reset to all options (don't keep filtered results)
    this.filteredOptions = [...this.options];

    // If focus is inside the dropdown (search box, clicked row), return it
    // to the trigger so keyboard users keep their place in the tab order —
    // clicking elsewhere leaves focus where the user put it.
    if (this.dropdownEl.contains(document.activeElement)) {
      this.inputEl.focus();
    }
  }

  /**
   * Trigger aria bookkeeping. The trigger is always a disclosure `button`;
   * the `combobox` role and `aria-activedescendant` live on the search input
   * while open. `aria-controls` is only advertised while the listbox is
   * actually visible, so the IDREF never points at a hidden subtree.
   */
  private setTriggerExpanded(open: boolean): void {
    this.inputEl.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      this.inputEl.setAttribute('aria-controls', `${this.uid}-list`);
    } else {
      this.inputEl.removeAttribute('aria-controls');
    }
  }

  /**
   * Index of the current selection (matched by visible label) within
   * `list` — the full options on open, the filtered rows on hover reset.
   */
  private getSelectedIndex(
    list: readonly AutocompleteOption[] = this.options,
  ): number {
    const currentValue = this.inputEl.value;
    if (!currentValue) return -1;
    return list.findIndex((o) => o.label === currentValue);
  }

  private filterOptions(query: string): void {
    this.dispatch({ type: 'setQuery', query });
    this.applyFilter(query);
    this.dispatch({
      type: 'setHighlight',
      index: this.filteredOptions.length > 0 ? 0 : -1,
    });
    this.renderResults();
  }

  /** Recomputes the filtered list from `query` (no state dispatch). */
  private applyFilter(query: string): void {
    // Options already satisfy the ComboboxItem shape ({ value, label }), so
    // no conversion or identity round-trip is needed. `includeValuePrefixMatch`
    // preserves the generic widget's original value-prefix/contains semantics;
    // the country binding opts out to match React/Angular exact-code matching.
    this.filteredOptions = comboboxFilter(this.options, query, {
      includeValuePrefixMatch: this.includeValuePrefixMatch,
    });
  }

  private renderResults(): void {
    this.resultsEl.innerHTML = '';

    if (this.filteredOptions.length === 0) {
      const noResults = document.createElement('div');
      noResults.className = 'autocomplete-no-results';
      noResults.textContent = this.noResultsText;
      noResults.setAttribute('role', 'option');
      noResults.setAttribute('aria-disabled', 'true');
      this.resultsEl.appendChild(noResults);
    } else {
      this.filteredOptions.forEach((option, index) => {
        const resultEl = this.createResultElement(option, index);
        this.resultsEl.appendChild(resultEl);
      });
    }

    this.updateStatus();
    // Fresh DOM: the incremental-highlight trackers must not point into
    // the new list — updateHighlight re-applies from the reducer state.
    this.lastHighlightIndex = -1;
    this.lastSelectedIndex = -1;
    this.updateHighlight();

    // Reposition dropdown after results are rendered (height may have changed)
    this.repositionDropdown();
  }

  /** Announce the result count (or the no-results copy) to screen readers. */
  private updateStatus(): void {
    if (!this.isOpen) return;
    this.statusEl.textContent =
      this.filteredOptions.length === 0
        ? this.noResultsText
        : this.text.optionsFound(this.filteredOptions.length);
  }

  private createResultElement(
    option: AutocompleteOption,
    index: number,
  ): HTMLElement {
    const resultEl = document.createElement('div');
    resultEl.className = 'autocomplete-result';
    resultEl.setAttribute('role', 'option');
    // Stable, per-instance id assigned up front so aria-activedescendant
    // can reference the row the moment it is highlighted.
    resultEl.id = `${this.uid}-option-${index}`;
    resultEl.setAttribute('data-index', index.toString());
    resultEl.setAttribute('aria-label', option.label);
    resultEl.setAttribute('data-value', option.value);
    // Selection state lives on every row from creation; the highlight
    // update flips only the rows whose state changed (see updateHighlight).
    resultEl.setAttribute('aria-selected', 'false');
    // Position within the filtered set — same affordance the React and
    // Angular rows expose.
    resultEl.setAttribute('aria-setsize', String(this.filteredOptions.length));
    resultEl.setAttribute('aria-posinset', String(index + 1));

    if (option.customRender) {
      // customRender output is inserted as trusted HTML — integrators must
      // escape any user/API-controlled data themselves.
      resultEl.innerHTML = option.customRender(option);
    } else {
      const iconSpan = document.createElement('span');
      iconSpan.className = 'autocomplete-icon';

      if (this.showIcons && option.icon) {
        iconSpan.textContent = option.icon;
      } else {
        iconSpan.style.display = 'none';
      }

      const labelSpan = document.createElement('span');
      labelSpan.className = 'autocomplete-label';
      labelSpan.textContent = option.label;

      resultEl.appendChild(iconSpan);
      resultEl.appendChild(labelSpan);
    }

    return resultEl;
  }

  private highlightNext(): void {
    if (this.filteredOptions.length === 0) return;

    this.dispatch({
      type: 'move',
      direction: 'down',
      count: this.filteredOptions.length,
    });
    this.updateHighlight();
    this.scrollToHighlighted();
  }

  private highlightPrevious(): void {
    if (this.filteredOptions.length === 0) return;

    this.dispatch({
      type: 'move',
      direction: 'up',
      count: this.filteredOptions.length,
    });
    this.updateHighlight();
    this.scrollToHighlighted();
  }

  private updateHighlight(): void {
    const results = this.resultsEl.querySelectorAll('.autocomplete-result');
    const newHighlight = this.highlightedIndex;
    const selectedIndex = this.getSelectedIndex();

    // Only the rows whose state actually changed: a highlight move touches
    // the old and the new row — two nodes, not the whole list. The trackers
    // reset whenever the DOM is rebuilt (renderResults), so a stale index
    // can never point into a fresh list.
    if (this.lastHighlightIndex !== newHighlight) {
      if (this.lastHighlightIndex >= 0) {
        results[this.lastHighlightIndex]?.classList.remove('highlighted');
      }
      if (newHighlight >= 0) {
        results[newHighlight]?.classList.add('highlighted');
      }
      this.lastHighlightIndex = newHighlight;
    }
    if (this.lastSelectedIndex !== selectedIndex) {
      if (this.lastSelectedIndex >= 0) {
        results[this.lastSelectedIndex]?.setAttribute('aria-selected', 'false');
      }
      if (selectedIndex >= 0) {
        results[selectedIndex]?.setAttribute('aria-selected', 'true');
      }
      this.lastSelectedIndex = selectedIndex;
    }

    // The active option is announced from the focused element — the search
    // input — so the IDREF lives there, not on the closed-trigger button.
    this.searchInputEl.setAttribute(
      'aria-activedescendant',
      newHighlight >= 0 ? (results[newHighlight]?.id ?? '') : '',
    );
  }

  private scrollToHighlighted(): void {
    const highlighted = this.resultsEl.querySelector(
      '.autocomplete-result.highlighted',
    );
    if (highlighted) {
      highlighted.scrollIntoView(
        reducedMotionScrollOptions({
          block: 'nearest',
          behavior: 'smooth',
        }),
      );
    }
  }

  private selectOption(index: number): void {
    if (index < 0 || index >= this.filteredOptions.length) return;

    const option = this.filteredOptions[index];
    this.inputEl.value = option.label;
    this.onSelect(option.value, option);
    this.close();
    // close() restores focus only when it was inside the dropdown; after a
    // mouse click on a row that was true, but guarantee it for every path
    // so keyboard users advance to the next field on Tab, not to <body>.
    this.inputEl.focus();
  }

  // Public methods for external control
  public setValue(value: string): void {
    const option = this.options.find((o) => o.value === value);
    if (option) {
      this.inputEl.value = option.label;
    }
  }

  public getValue(): string {
    return this.inputEl.value;
  }

  public getSelectedOption(): AutocompleteOption | undefined {
    return this.options.find((o) => o.label === this.inputEl.value);
  }

  public updateOptions(newOptions: AutocompleteOption[]): void {
    this.options = [...newOptions];
    this.filteredOptions = [...this.options];
    this.renderResults();
  }

  public refreshOptions(): void {
    this.filteredOptions = [...this.options];
    this.renderResults();
  }

  /**
   * The global listeners (outside-click close, resize/scroll repositioning)
   * live only while the dropdown is open: open() attaches them, close()
   * detaches them, and destroy() detaches whatever remains — a closed
   * dropdown never holds document/window listeners for its lifetime.
   */
  private attachGlobalListeners(): void {
    // Click outside to close - use capture phase to check before other handlers
    document.addEventListener('click', this.documentClickHandler, true);

    // Keep the fixed-position dropdown attached to its trigger while the
    // window resizes or the page scrolls.
    window.addEventListener('resize', this.windowResizeHandler, {
      passive: true,
    });
    window.addEventListener('scroll', this.windowScrollHandler, {
      passive: true,
      capture: true,
    });
  }

  private detachGlobalListeners(): void {
    document.removeEventListener('click', this.documentClickHandler, true);
    window.removeEventListener('resize', this.windowResizeHandler);
    window.removeEventListener('scroll', this.windowScrollHandler, true);
  }

  public destroy(): void {
    // Remove global event listeners to prevent memory leaks
    this.detachGlobalListeners();
    this.resultsEl.removeEventListener('click', this.resultsClickHandler);
    this.resultsEl.removeEventListener('mousemove', this.resultsMouseMoveHandler);

    // Remove the dropdown from body
    if (this.dropdownEl && this.dropdownEl.parentNode) {
      this.dropdownEl.remove();
    }
    // Remove the wrapper from container
    const wrapper = this.container.querySelector(
      '.autocomplete-dropdown-wrapper',
    );
    if (wrapper) {
      wrapper.remove();
    }
  }
}
