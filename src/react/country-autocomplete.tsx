import React, {
  useId,
  useReducer,
  useRef,
  useCallback,
  useMemo,
} from 'react';
import {
  filterCountries,
  comboboxReduce,
  comboboxKeyCommand,
  executeComboboxCommand,
  comboboxStatusText,
  INITIAL_COMBOBOX_STATE,
} from '../core/form';
import { getCountryByCode } from '../data/countries';
import type { Country } from '../data/countries';
import {
  usePopoverSync,
  usePopoverToggleSync,
  useClickOutsideClose,
  useEscapeClose,
  useDropdownPosition,
  useRepositionOnScrollResize,
  useFocusSearchOnOpen,
  useScrollHighlightIntoView,
} from './country-autocomplete-hooks';
import type { DropdownPosition } from './country-autocomplete-hooks';
import { VISUALLY_HIDDEN_STYLE } from '../shared/visually-hidden';
import { DROPDOWN_DEFAULT_MAX_HEIGHT, DROPDOWN_Z_INDEX } from '../core/constants';
import { useCardFormText } from './text-context';

export interface CountryAutocompleteProps {
  value: string;
  onChange: (countryCode: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  className?: string;
  id?: string;
  /** Marks the trigger as invalid (pair with `describedBy`). */
  invalid?: boolean;
  /** Id of the error element to associate with the trigger input. */
  describedBy?: string;
}

interface CountryTriggerProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  id: string | undefined;
  displayText: string;
  triggerPlaceholder: string;
  isOpen: boolean;
  listId: string;
  invalid: boolean;
  describedBy: string | undefined;
  onClick: () => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
}

/**
 * The disclosure trigger: an always-present read-only input that reports
 * expansion and opens the list on click/keyboard.
 */
function CountryTrigger({
  inputRef,
  id,
  displayText,
  triggerPlaceholder,
  isOpen,
  listId,
  invalid,
  describedBy,
  onClick,
  onKeyDown,
}: CountryTriggerProps) {
  return (
    <input
      ref={inputRef}
      id={id}
      type='text'
      className='country-autocomplete-input'
      value={displayText}
      readOnly
      autoComplete='off'
      onClick={onClick}
      onKeyDown={onKeyDown}
      placeholder={triggerPlaceholder}
      aria-haspopup='listbox'
      // The trigger is a disclosure button that always reports expansion;
      // while open, the focused search input carries the combobox role and
      // owns aria-activedescendant (same contract in the Angular binding).
      // aria-controls is only set while the listbox exists in the DOM, so
      // the IDREF never dangles while collapsed.
      role='button'
      aria-expanded={isOpen}
      aria-controls={isOpen ? listId : undefined}
      aria-label={triggerPlaceholder}
      aria-invalid={invalid}
      aria-describedby={invalid && describedBy ? describedBy : undefined}
      tabIndex={0}
    />
  );
}

interface CountryDropdownListProps {
  popoverRef: React.RefObject<HTMLDivElement | null>;
  uid: string;
  style: React.CSSProperties;
  isOpen: boolean;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  searchPlaceholderText: string;
  query: string;
  onSearchChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onSearchKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void;
  activeOptionId: string | undefined;
  searchAriaLabel: string;
  listRef: React.RefObject<HTMLUListElement | null>;
  listId: string;
  listAriaLabel: string;
  dropdownPosition: DropdownPosition | null;
  countries: readonly Country[];
  selectedCode: string;
  highlightedIndex: number;
  onSelect: (countryCode: string) => void;
  statusText: string;
  noResultsText: string;
}

/**
 * The popover panel: search input, option list, and the live-region status
 * announcement. The listbox renders only while open, so the trigger's
 * aria-controls IDREF never dangles.
 */
function CountryDropdownList({
  popoverRef,
  uid,
  style,
  isOpen,
  searchInputRef,
  searchPlaceholderText,
  query,
  onSearchChange,
  onSearchKeyDown,
  activeOptionId,
  searchAriaLabel,
  listRef,
  listId,
  listAriaLabel,
  dropdownPosition,
  countries,
  selectedCode,
  highlightedIndex,
  onSelect,
  statusText,
  noResultsText,
}: CountryDropdownListProps) {
  return (
    <div
      ref={(el) => {
        popoverRef.current = el;
        if (el) el.setAttribute('popover', 'auto');
      }}
      id={`${uid}-popover`}
      className='country-autocomplete-dropdown-container'
      style={style}
    >
      {isOpen && (
        <div className='country-autocomplete-dropdown'>
          <input
            ref={searchInputRef}
            type='text'
            className='country-autocomplete-search'
            placeholder={searchPlaceholderText}
            value={query}
            onChange={onSearchChange}
            onKeyDown={onSearchKeyDown}
            autoComplete='off'
            role='combobox'
            aria-expanded={true}
            aria-haspopup='listbox'
            aria-autocomplete='list'
            aria-controls={listId}
            aria-activedescendant={activeOptionId}
            aria-label={searchAriaLabel}
          />
          <ul
            ref={listRef}
            id={listId}
            className='country-autocomplete-list'
            role='listbox'
            aria-label={listAriaLabel}
            style={
              dropdownPosition
                ? {
                    maxHeight: `${Math.min(DROPDOWN_DEFAULT_MAX_HEIGHT, dropdownPosition.maxHeight)}px`,
                  }
                : undefined
            }
          >
            {countries.length === 0 && (
              <li
                className='country-autocomplete-item country-autocomplete-empty'
                role='option'
                aria-disabled={true}
              >
                {noResultsText}
              </li>
            )}
            {countries.map((country, index) => (
              <li
                key={country.code}
                id={`${uid}-option-${country.code}`}
                className={`country-autocomplete-item ${country.code === selectedCode ? 'selected' : ''} ${index === highlightedIndex ? 'highlighted' : ''}`}
                role='option'
                aria-selected={country.code === selectedCode}
                aria-setsize={countries.length}
                aria-posinset={index + 1}
                data-code={country.code}
                data-index={index}
                onClick={() => onSelect(country.code)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(country.code);
                  }
                }}
              >
                <span className='country-autocomplete-flag'>
                  {country.emoji}
                </span>
                <span className='country-autocomplete-name'>
                  {country.name}
                </span>
                <span className='country-autocomplete-code'>
                  {country.code}
                </span>
              </li>
            ))}
          </ul>
          {/* Announce filter results; the no-results state would otherwise
              give screen-reader users no feedback at all. */}
          <div
            role='status'
            aria-live='polite'
            className='visually-hidden country-autocomplete-status'
            style={VISUALLY_HIDDEN_STYLE}
          >
            {statusText}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Combobox state is driven by the shared, framework-agnostic reducer
 * (`comboboxReduce`) so open/close/query/highlight semantics match the
 * vanilla and Angular bindings exactly. This component is a thin view:
 * it adds the popover sync, click-outside handling, lazy rendering, and
 * entry-point rendering.
 */
export function CountryAutocomplete({
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  className = '',
  id,
  invalid = false,
  describedBy,
}: Readonly<CountryAutocompleteProps>) {
  const text = useCardFormText();
  // Country-specific defaults from the text surface (override-aware);
  // the explicit props win.
  const triggerPlaceholder = placeholder ?? text.selectCountryPlaceholder;
  const searchPlaceholderText = searchPlaceholder ?? text.searchCountries;
  // Stable per-instance DOM-id namespace, so two country selects on one page
  // never collide on aria-controls / aria-activedescendant IDREFs. `useId`
  // is SSR-safe: unlike a module counter it produces the same id on the
  // server and client renders.
  const uid = useId();
  const [state, dispatch] = useReducer(
    comboboxReduce,
    INITIAL_COMBOBOX_STATE,
  );
  const { isOpen, query, highlightedIndex } = state;
  const listId = `${uid}-list`;
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const { dropdownPosition, updatePosition } = useDropdownPosition(inputRef);

  const filteredCountries = useMemo(
    () => filterCountries(query),
    [query],
  );

  // Get selected country display — O(1) lookup through the data module's
  // lazy index; the render path must not scan the country list.
  const selectedCountry = getCountryByCode(value);
  const displayText = selectedCountry
    ? `${selectedCountry.emoji} ${selectedCountry.name}`
    : triggerPlaceholder;

  usePopoverSync(popoverRef, isOpen);

  usePopoverToggleSync(popoverRef, isOpen, dispatch);

  useClickOutsideClose(containerRef, inputRef, dispatch, isOpen);

  useEscapeClose(containerRef, inputRef, dispatch, isOpen);

  const getDropdownStyle = useCallback(() => {
    if (!dropdownPosition) return {};
    return {
      position: 'fixed' as const,
      top: `${dropdownPosition.top}px`,
      left: `${dropdownPosition.left}px`,
      width: `${dropdownPosition.width}px`,
      maxHeight: `${dropdownPosition.maxHeight}px`,
      zIndex: DROPDOWN_Z_INDEX,
      // Prevent layout thrashing and blinking during scroll
      willChange: 'transform',
      contain: 'layout style',
      // Reset popover defaults
      margin: 0,
      border: 'none',
      padding: 0,
      background: 'transparent',
      overflow: 'visible',
    };
  }, [dropdownPosition]);

  const openDropdown = useCallback(() => {
    if (isOpen) return; // re-clicking an already-open trigger keeps the filter
    updatePosition();
    dispatch({ type: 'open' });
  }, [isOpen, updatePosition]);

  useRepositionOnScrollResize(isOpen, updatePosition);

  useFocusSearchOnOpen(isOpen, searchInputRef);

  useScrollHighlightIntoView(listRef, highlightedIndex);

  const handleSelect = useCallback(
    (countryCode: string) => {
      onChange(countryCode);
      dispatch({ type: 'close' });
      // Selection closes the list while the search input still has focus; the
      // unmounted input would drop focus to <body>, so hand it back to the
      // trigger — matching the vanilla and Angular bindings and a native
      // <select>, and keeping keyboard users in the tab order.
      inputRef.current?.focus();
    },
    [onChange],
  );

  const moveHighlight = useCallback(
    (direction: 'up' | 'down') => {
      dispatch({ type: 'move', direction, count: filteredCountries.length });
    },
    [filteredCountries.length],
  );

  const selectHighlighted = useCallback(() => {
    // Defensive re-check of the core combobox invariant: `select` is only
    // dispatched while the highlight sits inside the filtered set, and every
    // reducer path (open/close/setQuery/move) keeps it in range — so the
    // false path is unreachable through the public API. The binding cannot
    // drive it without mocking React internals.
    /* istanbul ignore else */
    if (highlightedIndex >= 0 && highlightedIndex < filteredCountries.length) {
      handleSelect(filteredCountries[highlightedIndex].code);
    }
  }, [filteredCountries, highlightedIndex, handleSelect]);

  const handleSearchChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      dispatch({ type: 'setQuery', query: e.target.value });
    },
    [],
  );

  const handleKeydown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>, target: 'trigger' | 'search') => {
      const command = comboboxKeyCommand(e.key, state, target, {
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
      });
      executeComboboxCommand(command, e, {
        open: (query) => {
          openDropdown();
          if (query !== undefined) {
            dispatch({ type: 'setQuery', query });
          }
        },
        close: (restoreFocusToTrigger) => {
          dispatch({ type: 'close' });
          if (restoreFocusToTrigger) inputRef.current?.focus();
        },
        move: (direction) => moveHighlight(direction),
        select: () => selectHighlighted(),
      });
    },
    [state, openDropdown, moveHighlight, selectHighlighted],
  );

  const handleSearchKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => handleKeydown(e, 'search'),
    [handleKeydown],
  );

  const handleMainInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => handleKeydown(e, 'trigger'),
    [handleKeydown],
  );

  const highlightedCountry =
    highlightedIndex >= 0 ? filteredCountries[highlightedIndex] : undefined;
  const activeOptionId = highlightedCountry
    ? `${uid}-option-${highlightedCountry.code}`
    : undefined;
  const statusText = comboboxStatusText(filteredCountries.length, {
    noResults: () => text.noCountriesFound(query),
    found: (count) => text.countriesFound(count),
  });
  const searchAriaLabel = searchPlaceholder || text.searchCountriesAria;
  const noResultsText = text.noCountriesFound(query);

  return (
    <div
      ref={containerRef}
      className={`country-autocomplete-wrapper ${className}`}
    >
      <CountryTrigger
        inputRef={inputRef}
        id={id}
        displayText={displayText}
        triggerPlaceholder={triggerPlaceholder}
        isOpen={isOpen}
        listId={listId}
        invalid={invalid}
        describedBy={describedBy}
        onClick={openDropdown}
        onKeyDown={handleMainInputKeyDown}
      />
      <CountryDropdownList
        popoverRef={popoverRef}
        uid={uid}
        style={getDropdownStyle()}
        isOpen={isOpen}
        searchInputRef={searchInputRef}
        searchPlaceholderText={searchPlaceholderText}
        query={query}
        onSearchChange={handleSearchChange}
        onSearchKeyDown={handleSearchKeyDown}
        activeOptionId={activeOptionId}
        searchAriaLabel={searchAriaLabel}
        listRef={listRef}
        listId={listId}
        listAriaLabel={text.countryList}
        dropdownPosition={dropdownPosition}
        countries={filteredCountries}
        selectedCode={value}
        highlightedIndex={highlightedIndex}
        onSelect={handleSelect}
        statusText={statusText}
        noResultsText={noResultsText}
      />
    </div>
  );
}
