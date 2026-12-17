import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { CountryAutocomplete } from '../../src/react/country-autocomplete';
import { COUNTRIES } from '../../src/data/countries';

describe('CountryAutocomplete Component', () => {
  const mockOnChange = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    mockOnChange.mockReset();
  });

  describe('rendering', () => {
    it('should render the component with an input', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      expect(input).toBeDefined();
    });

    it('should render with default placeholder', () => {
      render(<CountryAutocomplete value="" onChange={mockOnChange} />);

      const input = screen.getByPlaceholderText('Select a country...') as HTMLInputElement;
      expect(input).toBeDefined();
    });

    it('should render with custom placeholder', () => {
      render(
        <CountryAutocomplete
          value=""
          onChange={mockOnChange}
          placeholder="Choose a country..."
        />
      );

      const input = screen.getByPlaceholderText('Choose a country...') as HTMLInputElement;
      expect(input).toBeDefined();
    });

    it('should render with custom search placeholder', () => {
      const { container } = render(
        <CountryAutocomplete
          value=""
          onChange={mockOnChange}
          searchPlaceholder="Find your country..."
        />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const searchInput = container.querySelector('.country-autocomplete-search') as HTMLInputElement;
      expect(searchInput?.placeholder).toBe('Find your country...');
    });

    it('should render with custom className', () => {
      const { container } = render(
        <CountryAutocomplete
          value=""
          onChange={mockOnChange}
          className="custom-class"
        />
      );

      const wrapper = container.querySelector('.country-autocomplete-wrapper');
      expect(wrapper?.classList.contains('custom-class')).toBe(true);
    });

    it('should render with custom id', () => {
      const { container } = render(
        <CountryAutocomplete
          value=""
          onChange={mockOnChange}
          id="my-country-input"
        />
      );

      const input = container.querySelector('#my-country-input');
      expect(input).toBeDefined();
    });
  });

  describe('display text', () => {
    it('should show placeholder when no country is selected', () => {
      render(<CountryAutocomplete value="" onChange={mockOnChange} placeholder="Select..." />);

      const input = screen.getByPlaceholderText('Select...') as HTMLInputElement;
      expect(input.value).toBe('Select...');
    });

    it('should show selected country with emoji and name', () => {
      render(
        <CountryAutocomplete value="US" onChange={mockOnChange} />
      );

      const input = document.querySelector('.country-autocomplete-input') as HTMLInputElement;
      expect(input?.value).toBe('🇺🇸 United States');
    });

    it('should show selected country for non-US countries', () => {
      render(
        <CountryAutocomplete value="JP" onChange={mockOnChange} />
      );

      const input = document.querySelector('.country-autocomplete-input') as HTMLInputElement;
      expect(input?.value).toBe('🇯🇵 Japan');
    });
  });

  describe('dropdown open/close', () => {
    it('should open dropdown when input is clicked', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const dropdown = document.querySelector('.country-autocomplete-dropdown');
      expect(dropdown).not.toBeNull();
    });

    it('should show search input when dropdown opens', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const searchInput = document.querySelector('.country-autocomplete-search');
      expect(searchInput).toBeDefined();
    });

    it('should show country list when dropdown opens', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const list = document.querySelector('.country-autocomplete-list');
      expect(list).toBeDefined();
    });

    it('should close dropdown when clicking outside', async () => {
      const { container } = render(
        <>
          <div id="outside">Outside</div>
          <CountryAutocomplete value="" onChange={mockOnChange} />
        </>
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const outside = document.getElementById('outside');
      if (outside) {
        fireEvent.mouseDown(outside);
      }

      await waitFor(() => {
        const dropdown = document.querySelector('.country-autocomplete-dropdown');
        expect(dropdown).toBeNull();
      });
    });
  });

  describe('ESC key handling', () => {
    it('should close dropdown when ESC is pressed while dropdown is open', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      fireEvent.keyDown(document, { key: 'Escape' });

      expect(document.querySelector('.country-autocomplete-dropdown')).toBeNull();
    });

    it('should close dropdown when ESC is pressed on search input', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      if (searchInput) {
        fireEvent.focus(searchInput);
        fireEvent.keyDown(searchInput, { key: 'Escape' });
      }

      expect(document.querySelector('.country-autocomplete-dropdown')).toBeNull();
      // The key map's restoreFocusToTrigger must catch keyboard users.
      expect(document.activeElement).toBe(input);
    });
  });

  describe('search functionality', () => {
    it('should filter countries by name when typing in search', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const list = document.querySelector('.country-autocomplete-list');
      expect(list).not.toBeNull();

      if (list) {
        const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
        if (searchInput) {
          fireEvent.input(searchInput, { target: { value: 'Japan' } });
        }
      }

      const japanItem = document.querySelector('[data-code="JP"]');
      expect(japanItem).toBeDefined();

      const usItem = document.querySelector('[data-code="US"]');
      expect(list).toBeDefined();
    });

    it('should filter countries by code when typing in search', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      if (searchInput) {
        fireEvent.input(searchInput, { target: { value: 'GB' } });
      }

      const ukItem = document.querySelector('[data-code="GB"]');
      expect(ukItem).toBeDefined();
    });

    it('should reset search term when dropdown reopens', () => {
      const { container } = render(
        <CountryAutocomplete value="US" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      if (searchInput) {
        fireEvent.input(searchInput, { target: { value: 'Japan' } });
      }

      // Close and reopen
      fireEvent.mouseDown(document.body);

      const reopenInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(reopenInput);

      const newSearchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      expect(newSearchInput?.value).toBe('');
    });
  });

  describe('country selection', () => {
    it('should call onChange when a country is clicked', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const list = document.querySelector('.country-autocomplete-list');
      expect(list).toBeDefined();

      if (list) {
        const firstItem = list.querySelector('.country-autocomplete-item');
        expect(firstItem).toBeDefined();
        if (firstItem) {
          fireEvent.click(firstItem);
        }
      }

      expect(mockOnChange).toHaveBeenCalled();
    });

    it('should call onChange with correct country code', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const list = document.querySelector('.country-autocomplete-list');
      expect(list).toBeDefined();

      if (list) {
        const afItem = list.querySelector('[data-code="AF"]');
        if (afItem) {
          fireEvent.click(afItem);
        }
      }

      expect(mockOnChange).toHaveBeenCalledWith('AF');
    });

    it('should update display text after selection', () => {
      // Since this is a controlled component, we need to verify the display text
      // by rendering a new instance with the updated value after onChange is called.
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const list = document.querySelector('.country-autocomplete-list');
      if (list) {
        const countryItem = list.querySelector('[data-code="AU"]');
        if (countryItem) {
          fireEvent.click(countryItem);
        }
      }

      expect(mockOnChange).toHaveBeenCalledWith('AU');

      const { container: newContainer } = render(
        <CountryAutocomplete value="AU" onChange={mockOnChange} />
      );

      const newInput = newContainer.querySelector('.country-autocomplete-input') as HTMLInputElement;
      expect(newInput?.value).toBe('🇦🇺 Australia');
    });

    it('should close dropdown after selection', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const list = document.querySelector('.country-autocomplete-list');
      if (list) {
        const countryItem = list.querySelector('[data-code="AT"]');
        if (countryItem) {
          fireEvent.click(countryItem);
        }
      }

      expect(document.querySelector('.country-autocomplete-dropdown')).toBeNull();
    });
  });

  describe('keyboard navigation', () => {
    it('should navigate with ArrowDown when dropdown is open', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      fireEvent.keyDown(mainInput, { key: 'ArrowDown' });

      const firstItem = document.querySelector('[data-index="0"].highlighted');
      expect(firstItem).not.toBeNull();
    });

    it('should navigate with ArrowUp when dropdown is open', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      fireEvent.keyDown(mainInput, { key: 'ArrowDown' });
      // Press ArrowUp to wrap to the last rendered row
      fireEvent.keyDown(mainInput, { key: 'ArrowUp' });

      const items = document.querySelectorAll('.country-autocomplete-item');
      expect(items.length).toBeGreaterThan(0);
      const lastItem = document.querySelector(
        `[data-index="${items.length - 1}"].highlighted`,
      );
      expect(lastItem).not.toBeNull();
    });

    it('should keep the highlight on rendered rows when arrowing after a filter', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);
      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      fireEvent.input(searchInput, { target: { value: 'tha' } });

      const rendered = () =>
        document.querySelectorAll('.country-autocomplete-item').length;
      for (let i = 0; i < rendered() + 1; i++) {
        fireEvent.keyDown(searchInput, { key: 'ArrowDown' });
        const highlighted = document.querySelector(
          '.country-autocomplete-item.highlighted',
        );
        // A regression using the unfiltered count would highlight a row
        // that was never rendered.
        expect(highlighted).not.toBeNull();
      }
    });

    it('should keep the highlight rendered when arrowing deep into the list', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);
      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      fireEvent.input(searchInput, { target: { value: 'a' } });

      // The whole match set renders, so every arrow step keeps a visible,
      // rendered highlight — no pagination layer to outrun.
      for (let i = 0; i < 25; i++) {
        fireEvent.keyDown(searchInput, { key: 'ArrowDown' });
        expect(
          document.querySelector('.country-autocomplete-item.highlighted'),
        ).not.toBeNull();
      }
      expect(
        document.querySelectorAll('.country-autocomplete-item').length,
      ).toBeGreaterThan(20);
    });

    it('should select highlighted country with Enter', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      fireEvent.keyDown(mainInput, { key: 'ArrowDown' });

      fireEvent.keyDown(mainInput, { key: 'Enter' });

      expect(mockOnChange).toHaveBeenCalledWith('AF'); // First country alphabetically
    });

    it('should select the filtered highlighted country with Enter from search', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);
      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      fireEvent.input(searchInput, { target: { value: 'thailan' } });
      fireEvent.keyDown(searchInput, { key: 'ArrowDown' });
      fireEvent.keyDown(searchInput, { key: 'Enter' });

      // Wrong-row regressions (unfiltered list instead of filtered) land here.
      expect(mockOnChange).toHaveBeenCalledWith('TH');
    });

    it('dismisses the open list with Enter on the trigger when nothing is highlighted', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      // Enter on the open trigger with no highlighted row dismisses the list
      // instead of committing — and the resulting close must not move focus
      // (restoreFocusToTrigger is false for the trigger target).
      fireEvent.keyDown(mainInput, { key: 'Enter' });

      expect(document.querySelector('.country-autocomplete-dropdown')).toBeNull();
      expect(mockOnChange).not.toHaveBeenCalled();
    });

    it('should open dropdown with ArrowDown when closed', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;

      fireEvent.keyDown(mainInput, { key: 'ArrowDown' });

      const dropdown = document.querySelector('.country-autocomplete-dropdown');
      expect(dropdown).not.toBeNull();
    });

    it('should open dropdown with Enter when closed', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;

      fireEvent.keyDown(mainInput, { key: 'Enter' });

      const dropdown = document.querySelector('.country-autocomplete-dropdown');
      expect(dropdown).not.toBeNull();
    });

    it('should open dropdown with Space when closed', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;

      fireEvent.keyDown(mainInput, { key: ' ' });

      const dropdown = document.querySelector('.country-autocomplete-dropdown');
      expect(dropdown).not.toBeNull();
    });

    it('should open with a typed character and pre-apply it to the filter (type-ahead parity)', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      const triggerValueBefore = mainInput.value;
      fireEvent.keyDown(mainInput, { key: 't' });

      const dropdown = document.querySelector('.country-autocomplete-dropdown');
      expect(dropdown).not.toBeNull();
      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      expect(searchInput.value).toBe('t');
      // Thailand (starts with T) must be at the top; exact-code-only
      // semantics mean Chad (TD) never appears for "t".
      const codes = [...document.querySelectorAll('.country-autocomplete-item')].map(
        (el) => el.getAttribute('data-code'),
      );
      expect(codes).toContain('TH');
      expect(codes).not.toContain('TD');
      // The readOnly trigger never accepts the typed character.
      expect(mainInput.value).toBe(triggerValueBefore);
    });

    it('should keep the active filter when clicking the already-open trigger', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);
      const searchInput = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      fireEvent.input(searchInput, { target: { value: 'Japan' } });

      // Re-click the trigger to refocus — the filter must survive.
      fireEvent.click(mainInput);

      expect(
        (document.querySelector('.country-autocomplete-search') as HTMLInputElement).value,
      ).toBe('Japan');
      expect(document.querySelector('[data-code="JP"]')).not.toBeNull();
    });

    // Consume-policy contract through the real binding: executeComboboxCommand
    // owns preventDefault + stopPropagation for handled keys and leaves
    // unhandled keys untouched. The core tests exercise the policy with fake
    // events; these pin it through the binding's actual keydown listeners.
    // The events are dispatched natively (cancelable + bubbling) so the
    // assertion reads defaultPrevented off the real event object.
    it('consumes a handled key while open (preventDefault)', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const event = new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        mainInput.dispatchEvent(event);
      });

      expect(event.defaultPrevented).toBe(true);
      expect(document.querySelector('[data-index="0"].highlighted')).not.toBeNull();
    });

    it('leaves an unhandled key untouched while open', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        mainInput.dispatchEvent(event);
      });

      expect(event.defaultPrevented).toBe(false);
      expect(document.querySelector('.country-autocomplete-item.highlighted')).toBeNull();
    });
  });

  describe('list semantics', () => {
    it('exposes each row position within the filtered set', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );
      fireEvent.click(container.querySelector('.country-autocomplete-input')!);
      const search = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      fireEvent.input(search, { target: { value: 'land' } });

      const rows = [...document.querySelectorAll('.country-autocomplete-item')];
      expect(rows.length).toBeGreaterThan(1);
      // aria-setsize reports the full filtered count while aria-posinset is
      // the row's position within it.
      const sizes = rows.map((r) => Number(r.getAttribute('aria-setsize')));
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(rows.length);
      expect(new Set(sizes).size).toBe(1);
      rows.forEach((row, i) => {
        expect(row.getAttribute('aria-posinset')).toBe(String(i + 1));
      });
    });

    it('announces a no-results state inside the listbox', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );
      fireEvent.click(container.querySelector('.country-autocomplete-input')!);
      const search = document.querySelector('.country-autocomplete-search') as HTMLInputElement;
      fireEvent.input(search, { target: { value: 'zzzzz' } });

      const empty = document.querySelector('.country-autocomplete-empty');
      expect(empty).not.toBeNull();
      expect(empty?.textContent).toContain('zzzzz');
      // Not selectable: it must never become the activedescendant target.
      expect(empty?.getAttribute('aria-disabled')).toBe('true');
      expect(
        document.querySelector(
          '.country-autocomplete-item:not(.country-autocomplete-empty)',
        ),
      ).toBeNull();
    });

    it('announces the filtered result count in a live region', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );
      fireEvent.click(container.querySelector('.country-autocomplete-input')!);
      const status = document.querySelector('.country-autocomplete-status');
      expect(status?.getAttribute('aria-live')).toBe('polite');
      expect(status?.textContent).toContain(String(COUNTRIES.length));
    });
  });

  describe('placement', () => {
    function stubRect(el: Element, rect: Partial<DOMRect>): void {
      el.getBoundingClientRect = () => ({
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
        width: 320,
        height: 44,
        x: 0,
        y: 0,
        toJSON: () => ({}),
        ...rect,
      }) as DOMRect;
    }

    function openWith(rect: Partial<DOMRect>, innerHeight: number) {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );
      const input = container.querySelector('.country-autocomplete-input')!;
      stubRect(input, rect);
      vi.stubGlobal('innerHeight', innerHeight);
      fireEvent.click(input);
      return document.querySelector(
        '.country-autocomplete-dropdown-container',
      ) as HTMLElement;
    }

    it('renders below the trigger when there is room', () => {
      const dropdown = openWith({ top: 100, bottom: 140 }, 800);
      expect(dropdown.style.top).toBe('148px');
      expect(dropdown.style.maxHeight).toBe('300px');
      vi.unstubAllGlobals();
    });

    it('flips above the trigger when the bottom of the viewport is tight', () => {
      // Space below (60px) is smaller than the list while space above (250px)
      // is larger, so the list renders above the trigger: gap-aware clamp
      // (242px) with the top derived from it (250 - 8 - 242 = 0).
      const dropdown = openWith({ top: 250, bottom: 290 }, 350);
      expect(dropdown.style.top).toBe('0px');
      expect(dropdown.style.maxHeight).toBe('242px');
      const list = document.querySelector('.country-autocomplete-list') as HTMLElement;
      expect(list.style.maxHeight).toBe('242px');
      vi.unstubAllGlobals();
    });

    it('stays below and clamps the list when neither side fits the full height', () => {
      // spaceBelow (190px) is smaller than the list but larger than
      // spaceAbove (100px), so the dropdown stays below and clamps instead
      // of flipping or collapsing — minus the 8px anchor gap.
      const dropdown = openWith({ top: 100, bottom: 110 }, 300);
      expect(dropdown.style.top).toBe('118px');
      expect(dropdown.style.maxHeight).toBe('182px');
      const list = document.querySelector('.country-autocomplete-list') as HTMLElement;
      expect(list.style.maxHeight).toBe('182px');
      vi.unstubAllGlobals();
    });
  });

  describe('selected state', () => {
    it('should mark the selected country as selected', () => {
      const { container } = render(
        <CountryAutocomplete value="US" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const selectedItem = document.querySelector('[data-code="US"].selected');
      expect(selectedItem).toBeDefined();
    });
  });

  describe('full list rendering', () => {
    it('should render the entire match set — no windowing layer', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const items = document.querySelectorAll('.country-autocomplete-item');
      // The list size equals the data, not a page size: there is no windowing
      // or scroll/load-more layer (one less state channel to keep in sync,
      // and the highlighted row is always in the DOM).
      expect(items.length).toBe(COUNTRIES.length);
      expect(
        document.querySelector('.country-autocomplete-loading'),
      ).toBeNull();
    });
  });

  describe('accessibility', () => {
    it('should make the trigger a disclosure button that owns the listbox', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input');
      // The trigger is never the combobox: while open the focused search
      // input carries that role (same contract as Angular and vanilla).
      expect(input?.getAttribute('role')).toBe('button');
      expect(input?.getAttribute('aria-expanded')).toBe('false');
    });

    it('should make the search input the combobox while the list is open', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );
      fireEvent.click(container.querySelector('.country-autocomplete-input')!);

      const search = document.querySelector('.country-autocomplete-search');
      expect(search?.getAttribute('role')).toBe('combobox');
      expect(search?.getAttribute('aria-expanded')).toBe('true');
      expect(search?.getAttribute('aria-haspopup')).toBe('listbox');
    });

    it('should have aria-haspopup="listbox" on the main input', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input');
      expect(input?.getAttribute('aria-haspopup')).toBe('listbox');
    });

    it('should expose aria-expanded on the focused combobox in each state', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input');
      expect(input?.getAttribute('aria-expanded')).toBe('false');

      // Open: both the trigger (disclosure) and the focused search input
      // (combobox) report expanded, and both reference the live listbox.
      fireEvent.click(input!);
      const search = document.querySelector('.country-autocomplete-search');
      const list = document.querySelector('[role="listbox"]');
      expect(input?.getAttribute('aria-expanded')).toBe('true');
      expect(input?.getAttribute('aria-controls')).toBe(list?.getAttribute('id'));
      expect(search?.getAttribute('role')).toBe('combobox');
      expect(search?.getAttribute('aria-expanded')).toBe('true');
      expect(search?.getAttribute('aria-controls')).toBe(list?.getAttribute('id'));
    });

    it('should have role="listbox" on the dropdown list', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const list = document.querySelector('.country-autocomplete-list');
      expect(list?.getAttribute('role')).toBe('listbox');
    });

    it('should have role="option" on country items', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const item = document.querySelector('.country-autocomplete-item');
      expect(item?.getAttribute('role')).toBe('option');
    });

    it('should have aria-selected on country items', () => {
      const { container } = render(
        <CountryAutocomplete value="AF" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const afItem = document.querySelector('[data-code="AF"]');
      expect(afItem?.getAttribute('aria-selected')).toBe('true');

      const otherItem = document.querySelector('[data-code="AX"]');
      expect(otherItem?.getAttribute('aria-selected')).toBe('false');
    });
  });

  describe('dropdown positioning', () => {
    it('should render dropdown in a fixed position container', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const dropdownContainer = document.querySelector('.country-autocomplete-dropdown-container');
      expect(dropdownContainer).toBeDefined();
      expect(dropdownContainer?.style.position).toBe('fixed');
    });

    it('should have proper z-index on dropdown', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const mainInput = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(mainInput);

      const dropdownContainer = document.querySelector('.country-autocomplete-dropdown-container');
      expect(dropdownContainer?.style.zIndex).toBe('9999');
    });
  });

  describe('input behavior', () => {
    it('should have tabIndex=0 on the main input', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      expect(input.tabIndex).toBe(0);
    });

    it('should be clickable to open dropdown', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      fireEvent.click(input);

      const dropdown = document.querySelector('.country-autocomplete-dropdown');
      expect(dropdown).not.toBeNull();
    });

    it('should display value without requiring onChange handler for basic rendering', () => {
      const { container } = render(
        <CountryAutocomplete value="US" onChange={mockOnChange} />
      );

      const input = container.querySelector('.country-autocomplete-input') as HTMLInputElement;
      expect(input.value).toBe('🇺🇸 United States');
    });
  });

  // Every close path must hand focus back to the trigger: the search input is
  // unmounted on close, so without this focus lands on <body> and keyboard
  // users lose their place. Same contract as the vanilla and Angular bindings.
  describe('focus management', () => {
    function openAndGetHandles() {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />,
      );
      const trigger = container.querySelector(
        '.country-autocomplete-input',
      ) as HTMLInputElement;
      fireEvent.click(trigger);
      const search = document.querySelector(
        '.country-autocomplete-search',
      ) as HTMLInputElement;
      return { trigger, search };
    }

    it('returns focus to the trigger after a keyboard selection', () => {
      const { trigger, search } = openAndGetHandles();
      fireEvent.focus(search);
      fireEvent.keyDown(search, { key: 'ArrowDown' });
      fireEvent.keyDown(search, { key: 'Enter' });

      expect(mockOnChange).toHaveBeenCalledWith('AF');
      expect(document.activeElement).toBe(trigger);
    });

    it('returns focus to the trigger after a pointer selection', () => {
      const { trigger, search } = openAndGetHandles();
      fireEvent.focus(search);
      const row = document.querySelector(
        '.country-autocomplete-item',
      ) as HTMLElement;
      fireEvent.click(row);

      expect(mockOnChange).toHaveBeenCalled();
      expect(document.activeElement).toBe(trigger);
    });

    it('returns focus to the trigger when an outside mousedown closes the list', () => {
      const { trigger, search } = openAndGetHandles();
      const outside = document.createElement('div');
      document.body.appendChild(outside);

      // Real focus (not fireEvent.focus, which only dispatches an event):
      // the handler reads document.activeElement.
      search.focus();
      expect(document.activeElement).toBe(search);
      fireEvent.mouseDown(outside);

      expect(document.activeElement).toBe(trigger);
      outside.remove();
    });

    it('leaves focus alone when the outside click happened with nothing focused inside', () => {
      const { search } = openAndGetHandles();
      const outside = document.createElement('div');
      document.body.appendChild(outside);
      const other = document.createElement('button');
      document.body.appendChild(other);
      other.focus();

      fireEvent.mouseDown(outside);

      // Focus was never inside the widget: don't steal it.
      expect(document.activeElement).toBe(other);
      expect(search.isConnected).toBe(false);
      other.remove();
      outside.remove();
    });

    it('moves focus into the search input when the dropdown opens', () => {
      // The open effect schedules the focus on a frame; stub rAF into a
      // queue so it can be flushed deterministically. Focus landing inside
      // the popover also proves showPopover() ran: a closed popover is
      // display:none and its descendants are unfocusable.
      const frames: Array<FrameRequestCallback> = [];
      const rafSpy = vi
        .spyOn(window, 'requestAnimationFrame')
        .mockImplementation((cb) => frames.push(cb));
      const cancelSpy = vi
        .spyOn(window, 'cancelAnimationFrame')
        .mockImplementation(() => {});
      const showSpy = vi.spyOn(HTMLElement.prototype, 'showPopover');
      try {
        const { container } = render(
          <CountryAutocomplete value="" onChange={mockOnChange} />,
        );
        const trigger = container.querySelector(
          '.country-autocomplete-input',
        ) as HTMLInputElement;
        fireEvent.click(trigger);
        frames.forEach((cb) => cb(0));

        const search = document.querySelector(
          '.country-autocomplete-search',
        ) as HTMLInputElement;
        expect(search).not.toBeNull();
        expect(document.activeElement).toBe(search);
        expect(showSpy).toHaveBeenCalled();
      } finally {
        showSpy.mockRestore();
        rafSpy.mockRestore();
        cancelSpy.mockRestore();
      }
    });

    it('restores focus to the trigger when ESC closes the list via the document fallback', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />,
      );
      const trigger = container.querySelector(
        '.country-autocomplete-input',
      ) as HTMLInputElement;
      fireEvent.click(trigger);
      const search = document.querySelector(
        '.country-autocomplete-search',
      ) as HTMLInputElement;
      search.focus();
      expect(document.activeElement).toBe(search);

      // The keydown targets the document directly: only the document-level
      // fallback listener runs (the input's key map never sees it), so this
      // is the path a highlighted row reached by Tab takes on Escape.
      fireEvent.keyDown(document, { key: 'Escape' });

      expect(
        document.querySelector('.country-autocomplete-dropdown'),
      ).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });

    it('syncs state when the UA light-dismisses the popover (toggle event)', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />,
      );
      const trigger = container.querySelector(
        '.country-autocomplete-input',
      ) as HTMLInputElement;
      fireEvent.click(trigger);

      const popover = container.querySelector('[popover]') as HTMLElement;
      expect(popover).not.toBeNull();

      // jsdom has no ToggleEvent; mirror the polyfill's event shape.
      // fireEvent (not raw dispatchEvent) so the resulting state update is
      // flushed inside act().
      const toggle = new Event('toggle');
      Object.assign(toggle, { newState: 'closed' });
      fireEvent(popover, toggle);

      // React must learn the list is gone instead of rendering it open.
      expect(
        document.querySelector('.country-autocomplete-dropdown'),
      ).toBeNull();
    });

    it('keeps at most one popover open when a second widget opens', () => {
      // Exercises the polyfill's single-open invariant (it mirrors native
      // light-dismiss by hiding the prior popover). If a binding ever drops
      // a close path, two dropdowns would be visible here and this fails —
      // without it the polyfill safeguard sits untested.
      const { container } = render(
        <>
          <CountryAutocomplete value="" onChange={mockOnChange} />
          <CountryAutocomplete value="" onChange={mockOnChange} />
        </>,
      );
      const triggers = container.querySelectorAll<HTMLInputElement>(
        '.country-autocomplete-input',
      );
      expect(triggers).toHaveLength(2);

      fireEvent.click(triggers[0]);
      expect(
        container.querySelectorAll('.country-autocomplete-dropdown'),
      ).toHaveLength(1);

      fireEvent.click(triggers[1]);

      const open = container.querySelectorAll('.country-autocomplete-dropdown');
      expect(open).toHaveLength(1);
      const popovers = container.querySelectorAll('[popover]');
      expect(popovers[0].hasAttribute('data-popover-open')).toBe(false);
      expect(popovers[1].contains(open[0])).toBe(true);
    });
  });

  // The rows carry their own activation handler for the case where focus
  // lands directly on an option (programmatic/screen-reader focus), so
  // Enter/Space must commit on the row itself — not only through the search
  // input's activedescendant key map.
  describe('option keyboard activation', () => {
    function openListAndGetFirstRow() {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />,
      );
      const trigger = container.querySelector(
        '.country-autocomplete-input',
      ) as HTMLInputElement;
      fireEvent.click(trigger);
      const row = document.querySelector('[data-code="AF"]') as HTMLElement;
      return { trigger, row };
    }

    it('selects the option with Enter and consumes the key', () => {
      const { row } = openListAndGetFirstRow();

      // Dispatched natively (cancelable + bubbling) so the assertion reads
      // defaultPrevented off the real event object, matching the consume
      // policy tests above.
      const event = new KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        row.dispatchEvent(event);
      });

      expect(mockOnChange).toHaveBeenCalledWith('AF');
      expect(event.defaultPrevented).toBe(true);
      expect(document.querySelector('.country-autocomplete-dropdown')).toBeNull();
    });

    it('selects the option with Space', () => {
      const { row } = openListAndGetFirstRow();

      fireEvent.keyDown(row, { key: ' ' });

      expect(mockOnChange).toHaveBeenCalledWith('AF');
    });

    it('leaves other keys on an option untouched (no selection, list stays open)', () => {
      const { row } = openListAndGetFirstRow();

      const event = new KeyboardEvent('keydown', {
        key: 'a',
        bubbles: true,
        cancelable: true,
      });
      act(() => {
        row.dispatchEvent(event);
      });

      expect(mockOnChange).not.toHaveBeenCalled();
      expect(event.defaultPrevented).toBe(false);
      expect(document.querySelector('[data-code="AF"]')).not.toBeNull();
    });
  });

  describe('invalid state association', () => {
    it('links the described error element when the trigger is invalid', () => {
      const { container } = render(
        <CountryAutocomplete
          value=""
          onChange={mockOnChange}
          invalid
          describedBy="country-error"
        />,
      );

      const input = container.querySelector(
        '.country-autocomplete-input',
      ) as HTMLInputElement;
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.getAttribute('aria-describedby')).toBe('country-error');
    });

    it('omits aria-describedby when invalid without an error id (no dangling IDREF)', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} invalid />,
      );

      const input = container.querySelector(
        '.country-autocomplete-input',
      ) as HTMLInputElement;
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(input.hasAttribute('aria-describedby')).toBe(false);
    });
  });

  describe('external popover open (toggle sync)', () => {
    it('renders the unpositioned list when the popover opens without a component-driven measurement', () => {
      const { container } = render(
        <CountryAutocomplete value="" onChange={mockOnChange} />,
      );
      const popover = container.querySelector(
        '.country-autocomplete-dropdown-container',
      ) as HTMLElement;

      // A host-driven open (e.g. an external showPopover call) fires toggle
      // before the component ever measured the trigger: the list must render
      // in its unpositioned fallback instead of keeping stale geometry or
      // crashing.
      const toggle = new Event('toggle');
      Object.assign(toggle, { newState: 'open' });
      fireEvent(popover, toggle);

      expect(document.querySelector('.country-autocomplete-dropdown')).not.toBeNull();
      const list = document.querySelector(
        '.country-autocomplete-list',
      ) as HTMLElement;
      expect(list.style.maxHeight).toBe('');
      // No placement measured yet: the container carries no fixed geometry.
      expect(popover.style.position).toBe('');
    });
  });
});