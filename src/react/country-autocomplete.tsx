import React, {
  useId,
  useReducer,
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  type CSSProperties,
} from 'react';
import {
  filterCountries,
  comboboxReduce,
  comboboxKeyCommand,
  isComboboxKeyHandled,
  computeDropdownPlacement,
  INITIAL_COMBOBOX_STATE,
} from '../core/form';
import { getCountryByCode } from '../data/countries';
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

/**
 * Screen-reader-only helper, inlined because the React entry ships no
 * stylesheet of its own: the shared `.visually-hidden` class lives in
 * `@keeratita/card/vanilla/styles.css`, and a consumer that does not import
 * it would otherwise see the live-region text rendered on the page.
 */
const SR_ONLY_STYLE: CSSProperties = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  margin: '-1px',
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  border: 0,
};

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
  const [dropdownPosition, setDropdownPosition] = useState<{
    top: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);
  const listId = `${uid}-list`;
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  // Filter countries based on search term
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

  // Sync isOpen state with popover show/hide. Feature-detect the popover
  // API and only swallow the known DOMExceptions, so genuine programming
  // errors (state/DOM desync) reach the integrator's error boundary
  // instead of being silently erased.
  useEffect(() => {
    const popover = popoverRef.current;
    if (!popover) return;

    try {
      if (isOpen) {
        if (
          document.activeElement !== popover &&
          !popover.matches(':popover-open')
        ) {
          if (typeof popover.showPopover === 'function') {
            popover.showPopover();
          }
        }
      } else if (popover.matches(':popover-open')) {
        if (typeof popover.hidePopover === 'function') {
          popover.hidePopover();
        }
      }
    } catch (error) {
      const known =
        error instanceof DOMException &&
        (error.name === 'InvalidStateError' ||
          error.name === 'NotSupportedError');
      if (!known) throw error;
    }
  }, [isOpen]);

  // Listen to popover toggle events to sync state back to React (e.g. on click-outside or Escape)
  useEffect(() => {
    const popover = popoverRef.current;
    if (!popover) return;

    const handleToggle = (e: Event) => {
      const toggleEvent = e as ToggleEvent;
      const open = toggleEvent.newState === 'open';
      if (open !== isOpen) {
        dispatch(open ? { type: 'open' } : { type: 'close' });
      }
    };

    popover.addEventListener('toggle', handleToggle);
    return () => popover.removeEventListener('toggle', handleToggle);
  }, [isOpen]);

  // Handle click outside to close dropdown (Fallback for jsdom/older browsers)
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        // Same rule as the other bindings: if focus was inside the list, it
        // must land back on the trigger instead of <body>.
        const focusWasInside = containerRef.current.contains(
          document.activeElement,
        );
        dispatch({ type: 'close' });
        if (focusWasInside) inputRef.current?.focus();
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Handle ESC key to close dropdown (Fallback for jsdom/older browsers)
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        // Respect an ancestor that already handled Escape (host-app modal,
        // dialog): a consumed event must not also dismiss this list.
        // Same rule as the key-map path and click-outside: focus that sat
        // inside the list (e.g. on a highlighted row reached by Tab) must
        // land back on the trigger instead of dropping to <body>.
        const focusWasInside = containerRef.current?.contains(
          document.activeElement,
        );
        dispatch({ type: 'close' });
        if (focusWasInside) inputRef.current?.focus();
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Calculate and set dropdown position when it opens
  const updatePosition = useCallback(() => {
    if (!inputRef.current) return;

    const rect = inputRef.current.getBoundingClientRect();
    const rowRect =
      inputRef.current.closest('.ios-input-row')?.getBoundingClientRect();
    // Panel edges align with the field row (label + trigger); the trigger's
    // own rect is the fallback when there is no row, or a degenerate zero-
    // width row (jsdom, hostile hosts).
    const anchor =
      rowRect && rowRect.width > 0
        ? {
            top: rect.top,
            bottom: rect.bottom,
            left: rowRect.left,
            width: rowRect.width,
          }
        : rect;
    const placement = computeDropdownPlacement(
      anchor,
      DROPDOWN_DEFAULT_MAX_HEIGHT,
      window.innerHeight,
      { viewportWidth: window.innerWidth },
    );

    setDropdownPosition({
      top: placement.top,
      left: placement.left,
      width: placement.width,
      maxHeight: placement.maxHeight,
    });
  }, []);

  // Use CSS transform for positioning to prevent layout thrashing and blinking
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

  // Open dropdown
  const openDropdown = useCallback(() => {
    if (isOpen) return; // re-clicking an already-open trigger keeps the filter
    updatePosition();
    dispatch({ type: 'open' });
  }, [isOpen, updatePosition]);

  // Reposition on scroll/resize - use passive listeners and throttle position updates
  useEffect(() => {
    if (!isOpen) return;

    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        requestAnimationFrame(() => {
          updatePosition();
          ticking = false;
        });
        ticking = true;
      }
    };
    const handleResize = () => updatePosition();

    window.addEventListener('scroll', handleScroll, {
      passive: true,
      capture: true,
    });
    window.addEventListener('resize', handleResize, { passive: true });

    return () => {
      window.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('resize', handleResize);
    };
  }, [isOpen, updatePosition]);

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [isOpen]);

  // Scroll the highlighted item into view on navigation
  useEffect(() => {
    if (highlightedIndex >= 0 && listRef.current) {
      const items = listRef.current.querySelectorAll(
        '.country-autocomplete-item',
      );
      const item = items[highlightedIndex] as HTMLElement;
      if (item) {
        item.scrollIntoView({ block: 'nearest' });
      }
    }
  }, [highlightedIndex]);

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

  // Both keydown paths defer the key map to `comboboxKeyCommand` in core, so
  // the three bindings cannot disagree about which key does what; this only
  // executes the returned command against React state and refs.
  const handleKeydown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>, target: 'trigger' | 'search') => {
      const command = comboboxKeyCommand(e.key, state, target, {
        metaKey: e.metaKey,
        ctrlKey: e.ctrlKey,
        altKey: e.altKey,
      });
      if (!isComboboxKeyHandled(command)) return;
      e.preventDefault();
      e.stopPropagation();

      switch (command.type) {
        case 'open':
          openDropdown();
          if (command.query !== undefined) {
            dispatch({ type: 'setQuery', query: command.query });
          }
          break;
        case 'close':
          dispatch({ type: 'close' });
          if (command.restoreFocusToTrigger) inputRef.current?.focus();
          break;
        case 'move':
          moveHighlight(command.direction);
          break;
        case 'select':
          selectHighlighted();
          break;
      }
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
  const statusText =
    filteredCountries.length === 0
      ? text.noCountriesFound(query)
      : text.countriesFound(filteredCountries.length);

  return (
    <div
      ref={containerRef}
      className={`country-autocomplete-wrapper ${className}`}
    >
      <input
        ref={inputRef}
        id={id}
        type='text'
        className='country-autocomplete-input'
        value={displayText}
        readOnly
        autoComplete='off'
        onClick={() => {
          openDropdown();
        }}
        onKeyDown={handleMainInputKeyDown}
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
      <div
        ref={(el) => {
          popoverRef.current = el;
          if (el) el.setAttribute('popover', 'auto');
        }}
        id={`${uid}-popover`}
        className='country-autocomplete-dropdown-container'
        style={getDropdownStyle()}
      >
        {isOpen && (
          <div className='country-autocomplete-dropdown'>
            <input
              ref={searchInputRef}
              type='text'
              className='country-autocomplete-search'
              placeholder={searchPlaceholderText}
              value={query}
              onChange={handleSearchChange}
              onKeyDown={handleSearchKeyDown}
              autoComplete='off'
              role='combobox'
              aria-expanded={true}
              aria-haspopup='listbox'
              aria-autocomplete='list'
              aria-controls={listId}
              aria-activedescendant={activeOptionId}
              aria-label={searchPlaceholder || text.searchCountriesAria}
            />
            <ul
              ref={listRef}
              id={listId}
              className='country-autocomplete-list'
              role='listbox'
              aria-label={text.countryList}
              style={
                dropdownPosition
                  ? {
                      maxHeight: `${Math.min(DROPDOWN_DEFAULT_MAX_HEIGHT, dropdownPosition.maxHeight)}px`,
                    }
                  : undefined
              }
            >
              {filteredCountries.length === 0 && (
                <li
                  className='country-autocomplete-item country-autocomplete-empty'
                  role='option'
                  aria-disabled={true}
                >
                  {text.noCountriesFound(query)}
                </li>
              )}
              {filteredCountries.map((country, index) => (
                <li
                  key={country.code}
                  id={`${uid}-option-${country.code}`}
                  className={`country-autocomplete-item ${country.code === value ? 'selected' : ''} ${index === highlightedIndex ? 'highlighted' : ''}`}
                  role='option'
                  aria-selected={country.code === value}
                  aria-setsize={filteredCountries.length}
                  aria-posinset={index + 1}
                  data-code={country.code}
                  data-index={index}
                  onClick={() => handleSelect(country.code)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelect(country.code);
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
              style={SR_ONLY_STYLE}
            >
              {statusText}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
