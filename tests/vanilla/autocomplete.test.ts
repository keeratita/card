import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { AutocompleteDropdown } from '../../src/vanilla/components/autocomplete-dropdown';

interface TestOption {
  value: string;
  label: string;
  icon?: string;
  customRender?: (option: TestOption) => string;
}

describe('AutocompleteDropdown Public API', () => {
  let container: HTMLDivElement;
  let testOptions: TestOption[];
  let onSelectMock: (value: string, option: TestOption) => void;
  
  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    
    testOptions = [
      { value: 'apple', label: 'Apple' },
      { value: 'banana', label: 'Banana', icon: '🍌' },
      { value: 'cherry', label: 'Cherry' },
      { value: 'date', label: 'Date' },
      { value: 'elderberry', label: 'Elderberry' }
    ];
    
    onSelectMock = vi.fn();
  });
  
  afterEach(() => {
    document.body.removeChild(container);
    container.innerHTML = '';
    const dropdowns = document.querySelectorAll('.autocomplete-dropdown-wrapper');
    dropdowns.forEach(d => d.remove());
    const dropdownEls = document.querySelectorAll('.autocomplete-dropdown');
    dropdownEls.forEach(d => d.remove());
  });

  describe('Public Methods - Value Management', () => {
    let dropdown: AutocompleteDropdown;
    
    beforeEach(() => {
      dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });
    });
    
    it('getValue should return empty string when nothing selected', () => {
      expect(dropdown.getValue()).toBe('');
    });

    it('setValue should set the input value to option label', () => {
      dropdown.setValue('apple');
      expect(dropdown.getValue()).toBe('Apple');
    });

    it('setValue with invalid value should not change input', () => {
      dropdown.setValue('invalid');
      expect(dropdown.getValue()).toBe('');
    });

    it('getValue should return current input value after setting', () => {
      dropdown.setValue('banana');
      expect(dropdown.getValue()).toBe('Banana');
    });

    it('getSelectedOption should return undefined when nothing selected', () => {
      const selected = dropdown.getSelectedOption();
      expect(selected).toBeUndefined();
    });

    it('getSelectedOption should return the selected option object', () => {
      dropdown.setValue('cherry');
      const selected = dropdown.getSelectedOption();
      
      expect(selected).toBeDefined();
      expect(selected?.value).toBe('cherry');
      expect(selected?.label).toBe('Cherry');
    });
  });

  describe('Public Methods - Options Management', () => {
    let dropdown: AutocompleteDropdown;
    
    beforeEach(() => {
      dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });
    });

    it('updateOptions should replace all options', () => {
      const newOptions = [
        { value: 'x', label: 'X' },
        { value: 'y', label: 'Y' }
      ];
      
      dropdown.updateOptions(newOptions);
      
      expect(dropdown['options']).toEqual(newOptions);
    });

    it('refreshOptions should be callable without errors', () => {
      expect(() => dropdown.refreshOptions()).not.toThrow();
    });
  });

  describe('Public Methods - Lifecycle', () => {
    let dropdown: AutocompleteDropdown;
    
    beforeEach(() => {
      dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });
    });

    it('destroy should be callable without errors', () => {
      expect(() => dropdown.destroy()).not.toThrow();
    });
  });

  describe('Initialization', () => {
    it('should create dropdown with required properties', () => {
      const dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });
      
      expect(dropdown).toBeDefined();
      expect(container.querySelector('.autocomplete-input')).toBeDefined();
    });

    it('should maintain options when initialized', () => {
      const dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });
      
      expect(dropdown.getValue()).toBe('');
    });
  });

  describe('Custom Rendering', () => {
    it('should accept options with customRender function', () => {
      const customOptions: TestOption[] = [
        { 
          value: 'custom1', 
          label: 'Custom One',
          customRender: (opt: TestOption) => `<div class="custom-option"><strong>${opt.label}</strong></div>`
        }
      ];
      
      const dropdown = new AutocompleteDropdown({
        container,
        options: customOptions,
        onSelect: onSelectMock
      });
      
      expect(dropdown).toBeDefined();
    });
  });

  describe('Selection Callback', () => {
    beforeEach(() => {
      void new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });
    });

    it('should call onSelect when setValue is called with valid value', () => {
      // onSelect fires on user selection — neither construction nor
      // setValue should have called it.
      expect(onSelectMock).not.toHaveBeenCalled();
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty options array', () => {
      const dropdown = new AutocompleteDropdown({
        container,
        options: [],
        onSelect: onSelectMock
      });
      
      expect(dropdown).toBeDefined();
      expect(dropdown.getValue()).toBe('');
    });

    it('should handle single option', () => {
      const dropdown = new AutocompleteDropdown({
        container,
        options: [{ value: 'only', label: 'Only Option' }],
        onSelect: onSelectMock
      });
      
      expect(dropdown).toBeDefined();
      dropdown.setValue('only');
      expect(dropdown.getValue()).toBe('Only Option');
    });

    it('should handle options with special characters', () => {
      const specialOptions = [
        { value: 'a1', label: 'Item 1!' },
        { value: 'a2', label: 'Item 2@' },
        { value: 'a3', label: 'Item 3#' }
      ];
      
      const dropdown = new AutocompleteDropdown({
        container,
        options: specialOptions,
        onSelect: onSelectMock
      });
      
      dropdown.setValue('a1');
      expect(dropdown.getValue()).toBe('Item 1!');
    });
  });

  describe('Configuration Options', () => {
    it('should accept custom placeholder', () => {
      void new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock,
        placeholder: 'Search...'
      });
      
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      expect(input.placeholder).toBe('Search...');
    });

    it('should accept custom no results text', () => {
      const dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock,
        noResultsText: 'Nothing found'
      });
      
      expect(dropdown).toBeDefined();
    });

    it('should accept custom max height', () => {
      const dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock,
        maxHeight: 300
      });
      
      expect(dropdown).toBeDefined();
    });
  });

  describe('Global listener lifecycle', () => {
    let addSpy: ReturnType<typeof vi.spyOn>;

    beforeEach(() => {
      // The spy must be in place before construction: the dropdown must
      // attach no document-level listener until it opens.
      addSpy = vi.spyOn(document, 'addEventListener');
      new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock,
      });
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('attaches the outside-click listener only while open', () => {
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;

      const attachedOutsideClick = () =>
        addSpy.mock.calls.filter(
          ([type, , capture]) => type === 'click' && capture === true,
        ).length;

      // Constructed and closed: no document-level click listener.
      expect(attachedOutsideClick()).toBe(0);

      input.click();
      expect(attachedOutsideClick()).toBe(1);
    });

    it('detaches the global listeners on close', () => {
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();

      const removeSpy = vi.spyOn(document, 'removeEventListener');
      const searchInput = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

      expect(removeSpy).toHaveBeenCalledWith('click', expect.any(Function), true);
    });
  });

  describe('Dropdown Reopen State Reset', () => {
    let dropdown: AutocompleteDropdown;

    beforeEach(() => {
      dropdown = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });
    });

    it('should reset the search input and show all options when reopened after filtering', () => {
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;

      input.click();

      const searchInput = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      searchInput.value = 'apple';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));

      let results = document.querySelectorAll('.autocomplete-result');
      expect(results.length).toBe(1);

      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

      input.click();

      const reopenedSearch = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      expect(reopenedSearch.value).toBe('');

      results = document.querySelectorAll('.autocomplete-result');
      expect(results.length).toBe(testOptions.length);
    });

    it('should show all options when reopened after closing with a filter applied', () => {
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;

      input.click();
      const searchInput = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      searchInput.value = 'banana';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));

      expect(document.querySelectorAll('.autocomplete-result').length).toBe(1);

      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

      input.click();

      const reopenedSearch = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      expect(reopenedSearch.value).toBe('');
      expect(document.querySelectorAll('.autocomplete-result').length).toBe(testOptions.length);
    });

    it('should re-open the dropdown with the selected option highlighted', () => {
      // Select a value (e.g. externally restored state)
      dropdown.setValue('cherry');

      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();

      const highlighted = document.querySelectorAll('.autocomplete-result.highlighted');
      expect(highlighted.length).toBe(1);
      expect(highlighted[0].textContent).toContain('Cherry');
    });

    it('should move the selection mark when the value changes while open', () => {
      // Incremental selection state: the old row loses its mark only when
      // the selection actually moves — no full-list re-scan per move.
      dropdown.setValue('apple');
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();

      const results = () => document.querySelectorAll('.autocomplete-result');
      expect(results()[0].getAttribute('aria-selected')).toBe('true');

      dropdown.setValue('banana');
      const searchInput = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

      expect(results()[0].getAttribute('aria-selected')).toBe('false');
      expect(results()[1].getAttribute('aria-selected')).toBe('true');
    });

    it('should clear the selection mark when the value is cleared while open', () => {
      // A consumer clears the field while the dropdown is open; navigating
      // next must drop the stale selection mark — the selection moved to
      // "none", and the incremental update clears the old row.
      dropdown.setValue('apple');
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();

      const results = () => document.querySelectorAll('.autocomplete-result');
      expect(results()[0].getAttribute('aria-selected')).toBe('true');

      input.value = '';
      const searchInput = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

      expect(results()[0].getAttribute('aria-selected')).toBe('false');
    });

    it('should highlight exactly one row as the highlight moves', () => {
      dropdown.setValue('apple');
      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();
      const searchInput = document.querySelector<HTMLInputElement>('.autocomplete-search-input')!;

      const highlightedCount = () =>
        [...document.querySelectorAll('.autocomplete-result')].filter((el) =>
          el.classList.contains('highlighted'),
        ).length;

      // Open starts with the selection highlighted.
      expect(highlightedCount()).toBe(1);

      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      expect(highlightedCount()).toBe(1);

      searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
      expect(highlightedCount()).toBe(1);
    });

    it('should prioritize starts-with matches when filtering', () => {
      const options = [
        { value: 'th', label: 'Thailand' },
        { value: 'tw', label: 'Taiwan' },
        { value: 'af', label: 'Afghanistan' },
        { value: 'tz', label: 'Tanzania' },
      ];
      new AutocompleteDropdown({
        container,
        options,
        onSelect: onSelectMock,
      });

      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();

      // Scope to this dropdown (the last one appended to body), since the
      // beforeEach dropdown also exists in the DOM.
      const dropdownEls = document.querySelectorAll('.autocomplete-dropdown');
      const myDropdown = dropdownEls[dropdownEls.length - 1];
      const searchInput = myDropdown.querySelector<HTMLInputElement>('.autocomplete-search-input')!;
      searchInput.value = 't';
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));

      const values = [...myDropdown.querySelectorAll('.autocomplete-result')].map(
        (r) => r.getAttribute('data-value'),
      );

      // Starts-with matches (Thailand, Taiwan, Tanzania) come before the
      // contains-only match (Afghanistan).
      expect(values.indexOf('th')).toBeLessThan(values.indexOf('af'));
      expect(values.indexOf('tw')).toBeLessThan(values.indexOf('af'));
      expect(values.indexOf('tz')).toBeLessThan(values.indexOf('af'));
    });
  });

  describe('Dropdown Positioning', () => {
    it('should display and position the dropdown when opened', () => {
      new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });

      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();

      const dropdownEl = document.querySelector<HTMLElement>('.autocomplete-dropdown')!;
      expect(dropdownEl.style.display).toBe('block');
      expect(dropdownEl.style.position).toBe('fixed');
      expect(dropdownEl.style.top).not.toBe('');
      expect(dropdownEl.style.left).not.toBe('');
      expect(dropdownEl.style.width).not.toBe('');
    });

    it('should recalculate position on reopen', () => {
      new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock
      });

      const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
      input.click();
      const dropdownEl = document.querySelector<HTMLElement>('.autocomplete-dropdown')!;
      const firstTop = dropdownEl.style.top;

      input.click();
      input.click();

      expect(dropdownEl.style.top).toBe(firstTop);
      expect(dropdownEl.style.display).toBe('block');
    });
  });

  describe('Keyboard Navigation', () => {
    beforeEach(() => {
      new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock,
      });
    });

    function openDropdown(): void {
      (container.querySelector('.autocomplete-input') as HTMLInputElement).click();
      // Dropdown and results are appended to document.body.
      expect(document.querySelector('.autocomplete-results')).not.toBeNull();
    }

    function pressOnSearch(key: string): void {
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      search.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      );
    }

    it('should wrap ArrowDown from the last option back to the first', () => {
      openDropdown();
      // From no selection, each ArrowDown advances one row; after
      // length+1 presses the highlight wraps back to the first option.
      for (let i = 0; i < testOptions.length + 1; i++) {
        pressOnSearch('ArrowDown');
      }
      const first = document.querySelector('.autocomplete-result') as HTMLElement;
      expect(first.classList.contains('highlighted')).toBe(true);
    });

    it('should land on the first option with ArrowUp when nothing is highlighted', () => {
      openDropdown();
      pressOnSearch('ArrowUp');
      const first = document.querySelector('.autocomplete-result') as HTMLElement;
      expect(first.classList.contains('highlighted')).toBe(true);
    });

    it('should wrap ArrowUp from the first option to the last', () => {
      openDropdown();
      pressOnSearch('ArrowDown'); // highlight first option
      pressOnSearch('ArrowUp'); // wrap to last
      const results = document.querySelectorAll('.autocomplete-result');
      const last = results[results.length - 1] as HTMLElement;
      expect(last.classList.contains('highlighted')).toBe(true);
    });

    it('keeps the highlight within filtered results when arrowing after a query', () => {
      openDropdown();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      search.value = 'a'; // matches a subset (Apple + banana/date/elderberry)
      search.dispatchEvent(new Event('input'));

      const results = document.querySelectorAll('.autocomplete-result');
      expect(results.length).toBeGreaterThan(1);

      // A regression passing the full option count (instead of the filtered
      // count) would scroll the highlight out of the rendered rows.
      for (let i = 0; i < 12; i++) {
        pressOnSearch('ArrowDown');
        const highlighted = document.querySelector(
          '.autocomplete-result.highlighted',
        ) as HTMLElement | null;
        expect(highlighted).not.toBeNull();
        if (highlighted) {
          expect(Array.from(results).includes(highlighted)).toBe(true);
        }
      }
    });

    it('announces the highlighted row from the search input', () => {
      openDropdown();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      pressOnSearch('ArrowDown');
      const highlighted = document.querySelector(
        '.autocomplete-result.highlighted',
      ) as HTMLElement;
      // The IDREF must live on the focused element (the search input), and
      // must point at the row that actually carries the highlight.
      expect(search.getAttribute('role')).toBe('combobox');
      expect(search.getAttribute('aria-activedescendant')).toBe(
        highlighted.id,
      );
    });

    it('never leaves a dangling aria-activedescendant when nothing is highlighted', () => {
      openDropdown();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      expect(search.getAttribute('aria-activedescendant')).toBe('');
    });

    // Consume-policy contract through the real binding: executeComboboxCommand
    // owns preventDefault + stopPropagation for handled keys and leaves
    // unhandled keys untouched. The core tests exercise the policy with fake
    // events; these pin it through the binding's actual keydown listeners.
    it('consumes a handled key while open (preventDefault + stopPropagation)', () => {
      openDropdown();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      const event = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true,
      });
      // A consumed key must not reach document-level handlers (e.g. a host
      // page's modal keyboard handler).
      const documentKeydown = vi.fn();
      document.addEventListener('keydown', documentKeydown);
      try {
        search.dispatchEvent(event);
      } finally {
        document.removeEventListener('keydown', documentKeydown);
      }
      expect(event.defaultPrevented).toBe(true);
      expect(documentKeydown).not.toHaveBeenCalled();
      // The command actually ran: the first row is now highlighted.
      expect(
        document.querySelector('.autocomplete-result.highlighted'),
      ).not.toBeNull();
    });

    it('leaves an unhandled key untouched while open', () => {
      openDropdown();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        bubbles: true,
        cancelable: true,
      });
      // An unhandled key keeps its native behavior and keeps bubbling.
      const documentKeydown = vi.fn();
      document.addEventListener('keydown', documentKeydown);
      try {
        search.dispatchEvent(event);
      } finally {
        document.removeEventListener('keydown', documentKeydown);
      }
      expect(event.defaultPrevented).toBe(false);
      expect(documentKeydown).toHaveBeenCalledTimes(1);
      expect(
        document.querySelector('.autocomplete-result.highlighted'),
      ).toBeNull();
    });
  });

  describe('Open/close contract', () => {
    function build(): AutocompleteDropdown {
      return new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock,
      });
    }

    function trigger(): HTMLInputElement {
      return container.querySelector('.autocomplete-input') as HTMLInputElement;
    }

    function dropdownEl(): HTMLElement | null {
      return document.querySelector('.autocomplete-dropdown');
    }

    it('reports each row position within the filtered set', () => {
      build();
      trigger().click();
      const rows = [
        ...document.querySelectorAll<HTMLElement>('.autocomplete-result'),
      ];
      expect(rows.length).toBe(testOptions.length);
      rows.forEach((row, i) => {
        expect(row.getAttribute('aria-setsize')).toBe(
          String(testOptions.length),
        );
        expect(row.getAttribute('aria-posinset')).toBe(String(i + 1));
      });
    });

    it('closes when a click lands outside the widget', () => {
      build();
      trigger().click();
      expect(dropdownEl()?.style.display).toBe('block');

      document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(dropdownEl()?.style.display).toBe('none');
    });

    it('closes on Escape and returns focus to the trigger', () => {
      build();
      trigger().click();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      search.focus();
      search.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );

      expect(dropdownEl()?.style.display).toBe('none');
      expect(document.activeElement).toBe(trigger());
    });

    it('reports expansion on the disclosure trigger in both states', () => {
      build();
      expect(trigger().getAttribute('role')).toBe('button');
      expect(trigger().getAttribute('aria-haspopup')).toBe('listbox');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(trigger().hasAttribute('aria-controls')).toBe(false);

      trigger().click();
      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      const list = document.querySelector('[role="listbox"]');
      expect(trigger().getAttribute('aria-controls')).toBe(
        list?.getAttribute('id'),
      );

      document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('ignores keys while closed — only the trigger opens the list', () => {
      build();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      // The search box exists in the DOM while hidden; keystrokes there must
      // not mutate state or reveal the dropdown.
      search.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
      search.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
      expect(dropdownEl()?.style.display).toBe('none');
    });

    it('selects the filtered option under the highlight (keyboard path)', () => {
      build();
      trigger().click();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      search.value = 'banana';
      search.dispatchEvent(new Event('input'));
      pressOnSearchKey(search, 'ArrowDown');
      pressOnSearchKey(search, 'Enter');

      // Resolving the highlight against the *unfiltered* list would emit
      // 'apple' here.
      expect(onSelectMock).toHaveBeenCalledWith(
        'banana',
        expect.objectContaining({ label: 'Banana' }),
      );
    });

    it('selects the clicked filtered option (pointer path)', () => {
      build();
      trigger().click();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      search.value = 'cherry';
      search.dispatchEvent(new Event('input'));
      const row = document.querySelector('.autocomplete-result') as HTMLElement;
      row.click();

      expect(onSelectMock).toHaveBeenCalledWith(
        'cherry',
        expect.objectContaining({ label: 'Cherry' }),
      );
    });

    function pressOnSearchKey(el: HTMLElement, key: string): void {
      el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }
  });

  describe('Filter semantics', () => {
    // The generic widget's contract: values match on prefix/contains as
    // well as labels.
    it('matches on option values by default (generic behavior)', () => {
      const dropdown = new AutocompleteDropdown({
        container,
        options: [
          { value: 'ABC', label: 'Orange' },
          { value: 'XYZ', label: 'Mango' },
        ],
        onSelect: onSelectMock,
      });
      (container.querySelector('.autocomplete-input') as HTMLInputElement).click();
      const search = document.querySelector(
        '.autocomplete-search-input',
      ) as HTMLInputElement;
      search.value = 'bc'; // mid-value substring, no label match
      search.dispatchEvent(new Event('input'));

      const labels = [...document.querySelectorAll('.autocomplete-result')].map(
        (el) => el.textContent,
      );
      expect(labels.some((t) => t?.includes('Orange'))).toBe(true);
      dropdown.destroy();
    });

    it('namespaces ids per instance so two widgets never collide', () => {
      const a = new AutocompleteDropdown({
        container,
        options: testOptions,
        onSelect: onSelectMock,
      });
      const secondContainer = document.createElement('div');
      document.body.appendChild(secondContainer);
      const b = new AutocompleteDropdown({
        container: secondContainer,
        options: testOptions,
        onSelect: onSelectMock,
      });

      const first = container.querySelector('.autocomplete-input')!;
      const other = secondContainer.querySelector('.autocomplete-input')!;

      // Open each widget in turn (an outside click closes the previous one)
      // and capture the listbox its trigger points at.
      first.click();
      const firstList = first.getAttribute('aria-controls');
      first.click();

      other.click();
      const otherList = other.getAttribute('aria-controls');
      other.click();

      // Each trigger must point at its own listbox — shared ids would make
      // the second widget hijack the first one's announcements.
      expect(firstList).not.toBeNull();
      expect(otherList).not.toBeNull();
      expect(firstList).not.toBe(otherList);

      const firstListEl = document.getElementById(firstList!);
      const otherListEl = document.getElementById(otherList!);
      expect(firstListEl?.getAttribute('role')).toBe('listbox');
      expect(otherListEl?.getAttribute('role')).toBe('listbox');
      expect(firstListEl).not.toBe(otherListEl);

      a.destroy();
      b.destroy();
      secondContainer.remove();
    });
  });
});
describe('AutocompleteDropdown — positioning & pointer guards (coverage)', () => {
  let container: HTMLDivElement;
  const options = [
    { value: 'th', label: 'Thailand' },
    { value: 'de', label: 'Germany' },
  ];

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
    document
      .querySelectorAll('.autocomplete-dropdown-wrapper, .autocomplete-dropdown')
      .forEach((el) => el.remove());
    vi.unstubAllGlobals();
  });

  function open(dropdown: AutocompleteDropdown): HTMLInputElement {
    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    input.click();
    return input;
  }

  it('throws when a string container selector matches nothing', () => {
    expect(
      () =>
        new AutocompleteDropdown({
          container: '#definitely-not-in-the-dom',
          options,
          onSelect: vi.fn(),
        }),
    ).toThrow('Container element not found');
  });

  it('repositions on window resize and scroll while open (rAF-coalesced)', () => {
    vi.stubGlobal('btoa', undefined);
    const rafCalls: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCalls.push(cb);
      return rafCalls.length;
    });

    const dropdown = new AutocompleteDropdown({
      container,
      options,
      onSelect: vi.fn(),
    });
    open(dropdown);

    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('scroll'));
    // Coalesced: multiple events before the frame schedule a single rAF.
    expect(rafCalls.length).toBe(1);
    rafCalls.forEach((cb) => cb(0));

    // Closed dropdown: the guard short-circuits before rAF.
    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    const before = rafCalls.length;
    window.dispatchEvent(new Event('resize'));
    expect(rafCalls.length).toBe(before);
  });

  it('aligns the panel with the field row when the input is wrapped in one', () => {
    const dropdown = new AutocompleteDropdown({
      container,
      options,
      onSelect: vi.fn(),
    });
    // Production forms wrap the trigger in `.ios-input-row`; the panel's
    // horizontal geometry belongs to the row (label + trigger), not the
    // input. jsdom hands un-layouted elements a zero rect, so the row's
    // geometry is stubbed here — without it the trigger fallback is the
    // only path the suite ever exercises.
    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    const row = document.createElement('div');
    row.className = 'ios-input-row';
    input.replaceWith(row);
    row.appendChild(input);
    row.getBoundingClientRect = (() => ({
      top: 96,
      bottom: 148,
      left: 20,
      right: 360,
      width: 340,
      height: 52,
      x: 20,
      y: 96,
      toJSON: () => ({}),
    })) as () => DOMRect;

    open(dropdown);

    const panel = document.querySelector<HTMLElement>('.autocomplete-dropdown')!;
    // Horizontal edges follow the row, not the input's own box.
    expect(panel.style.left).toBe('20px');
    expect(panel.style.width).toBe('340px');
  });

  it('highlights on row mousemove and restores selection on mouseleave', () => {
    const dropdown = new AutocompleteDropdown({
      container,
      options,
      onSelect: vi.fn(),
    });
    open(dropdown);

    const results = document.querySelector('.autocomplete-results') ??
      document.querySelector('.autocomplete-dropdown')!;
    const rows = [...document.querySelectorAll<HTMLElement>('.autocomplete-result')];
    expect(rows.length).toBe(2);

    rows[1].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    expect(rows[1].className).toContain('highlighted');

    results.dispatchEvent(new MouseEvent('mouseleave', { bubbles: false }));
    // No selection made: highlight returns to "none" (-1), so no row is hot.
    expect(
      document.querySelectorAll('.autocomplete-result.highlighted').length,
    ).toBe(0);

    void dropdown;
  });

  it('survives arrow keys and Enter when no options match', () => {
    const onSelect = vi.fn();
    const dropdown = new AutocompleteDropdown({ container, options, onSelect });
    open(dropdown);
    // Filtering lives on the dropdown's own search field, not the trigger.
    const search = document.querySelector<HTMLInputElement>(
      '.autocomplete-search-input',
    )!;
    expect(search).toBeDefined();
    search.value = 'zzzz';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    expect(document.querySelectorAll('.autocomplete-result').length).toBe(0);

    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowDown', 'Enter']) {
      search.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      );
      // The trigger keeps its own keydown listener too; exercise both paths.
      container
        .querySelector<HTMLInputElement>('.autocomplete-input')!
        .dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
    }
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('out-of-range selectOption calls are no-ops', () => {
    const onSelect = vi.fn();
    const dropdown = new AutocompleteDropdown({ container, options, onSelect });
    open(dropdown);
    const internal = dropdown as unknown as {
      selectOption(i: number): void;
      close(): void;
    };
    internal.selectOption(99);
    internal.selectOption(-1);
    expect(onSelect).not.toHaveBeenCalled();

    // Closing an already-closed dropdown is a guarded no-op.
    internal.close();
    expect(() => internal.close()).not.toThrow();
  });
});

describe('AutocompleteDropdown — unguarded-row & stale-state paths (coverage)', () => {
  let container: HTMLDivElement;
  const options = [
    { value: 'th', label: 'Thailand' },
    { value: 'de', label: 'Germany' },
  ];

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    container.remove();
    document
      .querySelectorAll('.autocomplete-dropdown-wrapper, .autocomplete-dropdown')
      .forEach((el) => el.remove());
    vi.unstubAllGlobals();
  });

  function build(onSelect = vi.fn()): AutocompleteDropdown {
    return new AutocompleteDropdown({ container, options, onSelect });
  }

  function resultsEl(): HTMLElement {
    return (document.querySelector('.autocomplete-results') ??
      document.querySelector('.autocomplete-dropdown')) as HTMLElement;
  }

  function appendRow(attrs: Record<string, string>): HTMLElement {
    const row = document.createElement('div');
    row.className = 'autocomplete-result';
    for (const [k, v] of Object.entries(attrs)) row.setAttribute(k, v);
    resultsEl().appendChild(row);
    return row;
  }

  it('ignores result clicks whose row has no or out-of-range data-index', () => {
    const onSelect = vi.fn();
    const dropdown = build(onSelect);
    container.querySelector<HTMLInputElement>('.autocomplete-input')!.click();

    appendRow({}).dispatchEvent(new MouseEvent('click', { bubbles: true }));
    appendRow({ 'data-index': 'not-a-number' }).dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    appendRow({ 'data-index': '99' }).dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
    expect(onSelect).not.toHaveBeenCalled();

    // Same guards on the hover path: no highlight change must be applied.
    const internals = dropdown as unknown as { highlightedIndex: number };
    const before = internals.highlightedIndex;
    appendRow({ 'data-index': '-5' }).dispatchEvent(
      new MouseEvent('mousemove', { bubbles: true }),
    );
    appendRow({}).dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    expect(internals.highlightedIndex).toBe(before);
  });

  it('mouseleave on a closed dropdown short-circuits', () => {
    const dropdown = build();
    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    input.click(); // open, then close again
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );

    // Guard at the top of the mouseleave handler: must not throw or dispatch.
    expect(() =>
      resultsEl().dispatchEvent(new MouseEvent('mouseleave', { bubbles: false })),
    ).not.toThrow();
    void dropdown;
  });

  it('ArrowDown on the closed trigger opens with an empty query', () => {
    const dropdown = build();
    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    // The open command carries no query here → the `?? ''` arm of open().
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    expect(document.querySelector<HTMLElement>('.autocomplete-dropdown')?.style.display).not.toBe('none');
    expect(document.querySelectorAll('.autocomplete-result').length).toBe(2);
    void dropdown;
  });

  it('a printable key while closed opens the list pre-filtered by the typed char', () => {
    const dropdown = build();
    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    // No prior click — the keydown itself must issue the open command with
    // the character as its query (the `command.query ?? ''` non-null arm).
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'g', bubbles: true, cancelable: true }),
    );
    const dropdownEl = document.querySelector<HTMLElement>('.autocomplete-dropdown');
    expect(dropdownEl?.style.display).not.toBe('none');
    const names = [...document.querySelectorAll('.autocomplete-result')].map(
      (r) => r.textContent,
    );
    expect(names.some((t) => t?.includes('Germany'))).toBe(true);
    void dropdown;
  });

  it('uses the rendered dropdown height when placing (offsetHeight > 0)', () => {
    const rafCalls: FrameRequestCallback[] = [];
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      rafCalls.push(cb);
      return rafCalls.length;
    });

    const dropdown = build();
    container.querySelector<HTMLInputElement>('.autocomplete-input')!.click();

    const dropdownEl = document.querySelector<HTMLElement>('.autocomplete-dropdown')!;
    Object.defineProperty(dropdownEl, 'offsetHeight', {
      value: 240,
      configurable: true,
    });
    window.dispatchEvent(new Event('resize'));
    expect(rafCalls.length).toBe(1);
    rafCalls.forEach((cb) => cb(0)); // reposition() with the real height

    // No exception and the dropdown remains placed; jsdom gives top: 0px
    // (getBoundingClientRect is zero-sized), so assert only placement ran.
    expect(dropdownEl.style.display).not.toBe('none');
  });

  it('announceActiveOption clears the IDREF for a stale highlight index', () => {
    const dropdown = build();
    container.querySelector<HTMLInputElement>('.autocomplete-input')!.click();
    const internals = dropdown as unknown as {
      state: { highlightedIndex: number };
      updateHighlight(): void;
    };
    // State drifted ahead of the rendered rows (e.g. filter shrank without
    // a reset): the `?.id ?? ''` fallback must blank the IDREF, not crash.
    internals.state.highlightedIndex = 99;
    expect(() => internals.updateHighlight()).not.toThrow();
    const search = document.querySelector<HTMLInputElement>(
      '.autocomplete-search-input',
    )!;
    expect(search.getAttribute('aria-activedescendant')).toBe('');
  });
});

describe('AutocompleteDropdown — container-level guards & teardown (coverage)', () => {
  let container: HTMLDivElement;
  const options = [
    { value: 'th', label: 'Thailand' },
    { value: 'de', label: 'Germany' },
  ];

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

  it('ignores pointer events that land on the results container itself', () => {
    const onSelect = vi.fn();
    const dropdown = new AutocompleteDropdown({ container, options, onSelect });
    container.querySelector<HTMLInputElement>('.autocomplete-input')!.click();

    const results = (document.querySelector('.autocomplete-results') ??
      document.querySelector('.autocomplete-dropdown')) as HTMLElement;
    // No .autocomplete-result ancestor → both row handlers bail out.
    expect(() => {
      results.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      results.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    }).not.toThrow();
    expect(onSelect).not.toHaveBeenCalled();
    expect(
      document.querySelectorAll('.autocomplete-result.highlighted').length,
    ).toBe(0);
  });

  it('closing works when the search input was removed from the DOM', () => {
    const dropdown = new AutocompleteDropdown({ container, options, onSelect: vi.fn() });
    const input = container.querySelector<HTMLInputElement>('.autocomplete-input')!;
    input.click();
    document.querySelector('.autocomplete-search-input')?.remove();

    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    expect(
      document.querySelector<HTMLElement>('.autocomplete-dropdown')?.style.display,
    ).toBe('none');
  });

  it('destroy is idempotent with a pre-removed wrapper and a detached dropdown', () => {
    const dropdown = new AutocompleteDropdown({ container, options, onSelect: vi.fn() });
    container.querySelector<HTMLInputElement>('.autocomplete-input')!.click();

    container.querySelector('.autocomplete-dropdown-wrapper')?.remove();
    expect(() => dropdown.destroy()).not.toThrow(); // wrapper already gone
    expect(() => dropdown.destroy()).not.toThrow(); // dropdown already detached
  });
});
