import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TestBed, ComponentFixture, getTestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { CountrySelectComponent } from '../../src/angular/components';
import type { CardFormTextOverrides } from '../../src/lang/text';
import { COUNTRIES } from '../../src/data/countries';

// JIT test environment for standalone component tests (once per file).
// Note: this environment's JIT does not register signal `input()` bindings
// (template `[value]` bindings and `setInput()` both report the input as
// unknown), so the "selected country" display path is covered at the core
// level instead (`findCountryByCode` in tests/core/form.test.ts). It also
// does not wire signal view queries: `viewChild()` signals never resolve,
// so focus paths that prefer `viewChild` must keep an id-based fallback.
getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(),
);

describe('Angular Components - CountrySelectComponent', () => {
  let fixture: ComponentFixture<CountrySelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CountrySelectComponent],
    }).compileComponents();
  });

  function createComponent(): ComponentFixture<CountrySelectComponent> {
    fixture = TestBed.createComponent(CountrySelectComponent);
    fixture.detectChanges();
    return fixture;
  }

  function openDropdown(): void {
    const trigger = fixture.nativeElement.querySelector(
      '.country-select-trigger',
    ) as HTMLElement;
    trigger.click();
    fixture.detectChanges();
  }

  describe('rendering', () => {
    it('should render the placeholder when no country is selected', () => {
      createComponent();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      expect(trigger.textContent).toContain('Country Code (e.g. US, TH)');
    });

    it('should expose the country list with a listbox role when open', () => {
      createComponent();
      openDropdown();
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      ) as HTMLElement;
      expect(list).not.toBeNull();
      expect(list.getAttribute('role')).toBe('listbox');
    });
  });

  describe('open/close behavior', () => {
    it('should open the dropdown when the trigger is clicked', () => {
      createComponent();
      openDropdown();
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      );
      expect(list).not.toBeNull();
    });

    it('should focus the search input when the dropdown opens', async () => {
      createComponent();
      openDropdown();
      await fixture.whenStable();
      fixture.detectChanges();

      const search = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      expect(search).not.toBeNull();
      // AOT takes the `viewChild` branch; the stable id is the fallback the
      // JIT harness (where signal queries never resolve) actually exercises.
      expect(search.id).toBe(fixture.componentInstance.searchId);
      expect(document.activeElement).toBe(search);
    });

    it('should close the dropdown when clicking outside the component', () => {
      createComponent();
      openDropdown();
      document.dispatchEvent(new MouseEvent('click'));
      fixture.detectChanges();
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      );
      expect(list).toBeNull();
    });

    it('should return focus to the trigger when an outside click closes the list', () => {
      createComponent();
      openDropdown();
      const search = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      search.focus();
      expect(document.activeElement).toBe(search);

      document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      fixture.detectChanges();

      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      // The list unmounts, so focus has to be moved explicitly or it lands
      // on <body> and keyboard users lose their place.
      expect(document.activeElement).toBe(trigger);
    });

    it('should close the dropdown on Escape and restore focus to the trigger', () => {
      createComponent();
      openDropdown();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      trigger.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      fixture.detectChanges();
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      );
      expect(list).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  describe('selection', () => {
    it('should emit the selected country code via countrySelected', () => {
      createComponent();
      const spy = vi.fn();
      const sub = fixture.componentInstance.countrySelected.subscribe(spy);
      openDropdown();
      const firstItem = fixture.nativeElement.querySelector(
        '.country-select-item',
      ) as HTMLElement;
      // Derive the expected code from the rendered row rather than
      // hardcoding the first entry of COUNTRIES.
      const firstCode = firstItem.getAttribute('data-code');
      firstItem.click();
      fixture.detectChanges();
      expect(spy).toHaveBeenCalledWith(firstCode);
      sub.unsubscribe();
    });

    it('should close the dropdown and return focus to the trigger after selecting', () => {
      createComponent();
      openDropdown();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      const firstItem = fixture.nativeElement.querySelector(
        '.country-select-item',
      ) as HTMLElement;
      firstItem.click();
      fixture.detectChanges();
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      );
      expect(list).toBeNull();
      expect(document.activeElement).toBe(trigger);
    });
  });

  describe('keyboard navigation', () => {
    it('should highlight the first option on ArrowDown and expose it via aria-activedescendant', () => {
      createComponent();
      openDropdown();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      trigger.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
      fixture.detectChanges();
      const highlighted = fixture.nativeElement.querySelector(
        '.country-select-item.highlighted',
      ) as HTMLElement;
      expect(highlighted).not.toBeNull();
      // The active option is announced from the focused combobox (the search
      // input while open), so the IDREF lives there rather than on the
      // trigger button.
      const search = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLElement;
      expect(search.getAttribute('role')).toBe('combobox');
      expect(search.getAttribute('aria-activedescendant')).toBe(
        highlighted.id,
      );
    });

    it('should select the filtered highlighted option on Enter', () => {
      createComponent();
      const spy = vi.fn();
      const sub = fixture.componentInstance.countrySelected.subscribe(spy);
      openDropdown();
      const search = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      search.value = 'thailan';
      search.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      search.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
      fixture.detectChanges();
      search.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
      fixture.detectChanges();

      // A regression that resolves the highlight against the unfiltered list
      // emits a different code here.
      expect(spy).toHaveBeenCalledWith('TH');
      sub.unsubscribe();
    });

    it('should type-ahead from the collapsed trigger (open + pre-apply the filter)', () => {
      createComponent();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      trigger.dispatchEvent(
        new KeyboardEvent('keydown', { key: 't', bubbles: true }),
      );
      fixture.detectChanges();

      const list = fixture.nativeElement.querySelector('.country-select-list');
      expect(list).not.toBeNull();
      const search = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      expect(search.value).toBe('t');
      const codes = [...fixture.nativeElement.querySelectorAll(
        '.country-select-item',
      )].map((el: HTMLElement) => el.getAttribute('data-code'));
      expect(codes).toContain('TH');
      // Exact-code semantics: "t" matches codes beginning with T, never the
      // "TD" substring inside Chad's name.
      expect(codes).not.toContain('TD');
    });

    it('should announce a no-results state instead of an empty listbox', () => {
      createComponent();
      openDropdown();
      const search = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      search.value = 'zzzzz';
      search.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(
        fixture.nativeElement.querySelector('.country-select-item'),
      ).toBeNull();
      const empty = fixture.nativeElement.querySelector(
        '.country-select-no-results',
      ) as HTMLElement;
      expect(empty?.textContent).toContain('zzzzz');
    });

    it('should keep every rendered row reachable by arrowing through a filter', () => {
      createComponent();
      openDropdown();
      const search = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      search.value = 'land';
      search.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      const rendered = () =>
        fixture.nativeElement.querySelectorAll('.country-select-item').length;
      const count = rendered();
      expect(count).toBeGreaterThan(1);
      for (let i = 0; i < count; i++) {
        search.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
        );
        fixture.detectChanges();
        expect(
          fixture.nativeElement.querySelector('.country-select-item.highlighted'),
        ).not.toBeNull();
      }
    });

    // Consume-policy contract through the real binding: executeComboboxCommand
    // owns preventDefault + stopPropagation for handled keys and leaves
    // unhandled keys untouched. The core tests exercise the policy with fake
    // events; these pin it through the wrapper's actual keydown listener.
    it('consumes a handled key while open (preventDefault + stopPropagation)', () => {
      createComponent();
      openDropdown();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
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
        trigger.dispatchEvent(event);
      } finally {
        document.removeEventListener('keydown', documentKeydown);
      }
      fixture.detectChanges();

      expect(event.defaultPrevented).toBe(true);
      expect(documentKeydown).not.toHaveBeenCalled();
      // The command actually ran: the first row is now highlighted.
      expect(
        fixture.nativeElement.querySelector('.country-select-item.highlighted'),
      ).not.toBeNull();
    });

    it('leaves an unhandled key untouched while open', () => {
      createComponent();
      openDropdown();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      const event = new KeyboardEvent('keydown', {
        key: 'Tab',
        bubbles: true,
        cancelable: true,
      });
      // An unhandled key keeps its native behavior and keeps bubbling.
      const documentKeydown = vi.fn();
      document.addEventListener('keydown', documentKeydown);
      try {
        trigger.dispatchEvent(event);
      } finally {
        document.removeEventListener('keydown', documentKeydown);
      }
      fixture.detectChanges();

      expect(event.defaultPrevented).toBe(false);
      expect(documentKeydown).toHaveBeenCalledTimes(1);
      expect(
        fixture.nativeElement.querySelector('.country-select-item.highlighted'),
      ).toBeNull();
    });
  });

  describe('search', () => {
    it('should filter the list by the search query', () => {
      createComponent();
      openDropdown();
      const searchInput = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      searchInput.value = 'Thailand';
      searchInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      const items = fixture.nativeElement.querySelectorAll(
        '.country-select-item',
      );
      expect(items.length).toBe(1);
      expect((items[0] as HTMLElement).textContent).toContain('Thailand');
    });

    it('should exclude exact-code-only substring matches (parity with React)', () => {
      createComponent();
      openDropdown();
      const searchInput = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      searchInput.value = 't';
      searchInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      const codes = [...fixture.nativeElement.querySelectorAll(
        '.country-select-item',
      )].map((el: HTMLElement) => el.getAttribute('data-code'));
      expect(codes).toContain('TH');
      expect(codes).not.toContain('TD');
    });
  });

  describe('text overrides', () => {
    // This JIT environment does not wire signal input() bindings (see the
    // file header), so the input is stubbed at the instance level before
    // the first change detection — the computeds read `this.text()` lazily,
    // so the stub is what the resolved surface sees. The input-signal
    // mechanics themselves are Angular's contract, not this suite's.
    function stubText(overrides: CardFormTextOverrides): void {
      fixture = TestBed.createComponent(CountrySelectComponent);
      Object.defineProperty(fixture.componentInstance, 'text', {
        value: () => overrides,
        configurable: true,
        writable: true,
      });
      fixture.detectChanges();
    }

    it('honors additive overrides for the search placeholder, aria copy, and no-results text', () => {
      stubText({
        searchCountries: 'Länder suchen...',
        searchCountriesAria: 'Länder durchsuchen',
        noCountriesFound: (query: string) =>
          `Kein Land gefunden für "${query}"`,
      });
      openDropdown();

      const searchInput = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      // The visible placeholder comes from `searchCountries`; the
      // accessible name from the dedicated aria copy (parity with the
      // React/vanilla country comboboxes).
      expect(searchInput.placeholder).toBe('Länder suchen...');
      expect(searchInput.getAttribute('aria-label')).toBe(
        'Länder durchsuchen',
      );

      searchInput.value = 'zzzzz';
      searchInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      const noResults = fixture.nativeElement.querySelector(
        '.country-select-no-results',
      ) as HTMLElement;
      expect(noResults.textContent).toContain(
        'Kein Land gefunden für "zzzzz"',
      );
      // The polite live region carries the same overridden copy.
      const status = fixture.nativeElement.querySelector(
        '.country-select-status',
      ) as HTMLElement;
      expect(status.textContent).toContain(
        'Kein Land gefunden für "zzzzz"',
      );
    });

    it('keeps the shipped copy when no override is provided', () => {
      createComponent();
      openDropdown();
      const searchInput = fixture.nativeElement.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;
      expect(searchInput.placeholder).toBe('Search countries...');
    });
  });

  describe('accessibility wiring', () => {
    it('should associate the label with the trigger and expose disclosure semantics', () => {
      createComponent();
      const label = fixture.nativeElement.querySelector(
        '.ios-label',
      ) as HTMLElement;
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      // `for`/`id` pairing plus an explicit aria-labelledby: the trigger is a
      // div[role=button], which `label[for]` alone cannot name.
      expect(label.getAttribute('for')).toBe(trigger.id);
      expect(trigger.getAttribute('aria-labelledby')).toBe(label.id);
      expect(trigger.textContent).toContain('Country');
      // The trigger is a disclosure button in *both* states — the same
      // contract the React and vanilla bindings implement. (The search input
      // owns the combobox role while the list is open; asserting 'combobox'
      // here would lock in per-binding drift.)
      expect(trigger.getAttribute('role')).toBe('button');
      expect(trigger.getAttribute('aria-haspopup')).toBe('listbox');
      expect(trigger.getAttribute('aria-expanded')).toBe('false');
      // No dangling IDREF: aria-controls appears with the listbox only.
      expect(trigger.hasAttribute('aria-controls')).toBe(false);
      // Country is a required field by default.
      expect(trigger.getAttribute('aria-required')).toBe('true');
      expect(
        fixture.nativeElement.querySelector('.required-star'),
      ).not.toBeNull();
    });

    it('should label the listbox with the trigger and report expansion', () => {
      createComponent();
      openDropdown();
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      ) as HTMLElement;
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      expect(trigger.getAttribute('aria-expanded')).toBe('true');
      expect(list.getAttribute('aria-labelledby')).toBe(trigger.id);
    });

    it('should keep one combobox role and a live aria-controls reference', () => {
      createComponent();
      openDropdown();
      const el = fixture.nativeElement as HTMLElement;
      const trigger = el.querySelector('.country-select-trigger') as HTMLElement;
      const list = el.querySelector('.country-select-list') as HTMLElement;
      const search = el.querySelector(
        '.country-select-search-input',
      ) as HTMLInputElement;

      // Exactly one element announces itself as the combobox: the focused
      // search input, never the trigger.
      expect(trigger.getAttribute('role')).toBe('button');
      expect(search.getAttribute('role')).toBe('combobox');
      expect(el.querySelectorAll('[role="combobox"]')).toHaveLength(1);

      // Both point at the listbox that actually exists in the DOM.
      expect(trigger.getAttribute('aria-controls')).toBe(list.id);
      expect(search.getAttribute('aria-controls')).toBe(list.id);

      // And both references go away when the list unmounts.
      trigger.click();
      fixture.detectChanges();
      expect(trigger.hasAttribute('aria-controls')).toBe(false);
    });

    it('should namespace ids per instance so two widgets never collide', () => {
      createComponent();
      const firstTriggerId = fixture.nativeElement
        .querySelector('.country-select-trigger')
        .getAttribute('id');

      const second = TestBed.createComponent(CountrySelectComponent);
      second.detectChanges();
      const secondTriggerId = second.nativeElement
        .querySelector('.country-select-trigger')
        .getAttribute('id');

      expect(secondTriggerId).not.toBe(firstTriggerId);
    });

    it('should announce the result count in a live region', () => {
      createComponent();
      openDropdown();
      const status = fixture.nativeElement.querySelector(
        '.country-select-status',
      ) as HTMLElement;
      expect(status?.getAttribute('aria-live')).toBe('polite');
      expect(status?.textContent).toContain(String(COUNTRIES.length));
    });
  });

  describe('positioning', () => {
    // The component measures its trigger, so the stub lives there.
    function stubTriggerRect(rect: Partial<DOMRect>): void {
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      trigger.getBoundingClientRect = () => ({
        top: 0,
        left: 0,
        bottom: 0,
        right: 0,
        width: 300,
        height: 40,
        x: 0,
        y: 0,
        toJSON: () => ({}),
        ...rect,
      }) as DOMRect;
    }

    function dropdownStyle(prop: string): string {
      return (fixture.nativeElement.querySelector(
        '.country-select-dropdown',
      ) as HTMLElement).style.getPropertyValue(prop);
    }

    it('should flip above when the space below is tight and above has room', () => {
      createComponent();
      stubTriggerRect({ top: 460, bottom: 500 });
      vi.stubGlobal('innerHeight', 800);
      openDropdown();
      // Flip: the space below (300px) can't hold the dropdown (368px + gap)
      // while the space above (460px) can — the panel renders above at full
      // height, 8px clear of the trigger.
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      ) as HTMLElement;
      expect(list.style.maxHeight).toBe('300px');
      expect(dropdownStyle('top')).toBe('84px');
      vi.unstubAllGlobals();
    });

    it('should keep a usable minimum height instead of collapsing to 0', () => {
      createComponent();
      // Neither side fits and below wins (space above is smaller): the clamp
      // would produce an unusable height, so the list floors at
      // LIST_MIN_HEIGHT instead of collapsing.
      stubTriggerRect({ top: 60, bottom: 100 });
      vi.stubGlobal('innerHeight', 180);
      openDropdown();
      const list = fixture.nativeElement.querySelector(
        '.country-select-list',
      ) as HTMLElement;
      expect(list.style.maxHeight).toBe('96px');
      vi.unstubAllGlobals();
    });

    it('should position the dropdown fixed under the trigger', () => {
      createComponent();
      stubTriggerRect({ top: 100, bottom: 140, left: 24, width: 320 });
      // The row (label + trigger) owns the panel's horizontal geometry, so
      // the test controls both rects: without a stub the suite's rect
      // polyfill hands the un-layouted row a 200px mock.
      const row = fixture.nativeElement.querySelector('.ios-input-row');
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
      vi.stubGlobal('innerHeight', 800);
      openDropdown();

      // Fixed positioning escapes overflow-clipping ancestors (parity with
      // the React/vanilla bindings); vertical from the trigger + the 8px
      // anchor gap, horizontal from the row.
      expect(dropdownStyle('top')).toBe('148px');
      expect(dropdownStyle('left')).toBe('20px');
      expect(dropdownStyle('width')).toBe('340px');
      vi.unstubAllGlobals();
    });

    it('should fall back to the trigger geometry when the row is degenerate', () => {
      createComponent();
      stubTriggerRect({ top: 100, bottom: 140, left: 24, width: 320 });
      // A zero-width row (jsdom's un-layouted default, or a hostile host)
      // must not collapse the panel horizontally: the trigger's own rect
      // takes over as the anchor.
      const row = fixture.nativeElement.querySelector('.ios-input-row');
      row.getBoundingClientRect = (() => ({
        top: 0,
        bottom: 0,
        left: 0,
        right: 0,
        width: 0,
        height: 0,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      })) as () => DOMRect;
      vi.stubGlobal('innerHeight', 800);
      openDropdown();

      // Vertical still comes from the trigger (+ the 8px anchor gap);
      // horizontal mirrors the trigger's box instead of the row's.
      expect(dropdownStyle('top')).toBe('148px');
      expect(dropdownStyle('left')).toBe('24px');
      expect(dropdownStyle('width')).toBe('320px');
      vi.unstubAllGlobals();
    });

    it('should reposition on scroll while open', () => {
      createComponent();
      const rafs: Array<() => void> = [];
      vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
        rafs.push(cb);
        return 1;
      });
      stubTriggerRect({ top: 100, bottom: 140 });
      vi.stubGlobal('innerHeight', 800);
      openDropdown();
      expect(dropdownStyle('top')).toBe('148px');

      // The page scrolled: the trigger moved up by 200px.
      stubTriggerRect({ top: 260, bottom: 300 });
      window.dispatchEvent(new Event('scroll'));
      rafs.forEach((cb) => cb());
      fixture.detectChanges();

      expect(dropdownStyle('top')).toBe('308px');
      vi.unstubAllGlobals();
    });

    it('should recompute placement on window resize while open', () => {
      createComponent();
      const rafs: Array<() => void> = [];
      vi.stubGlobal('requestAnimationFrame', (cb: () => void) => {
        rafs.push(cb);
        return 1;
      });
      vi.stubGlobal('cancelAnimationFrame', () => undefined);
      stubTriggerRect({ top: 100, bottom: 140 });
      vi.stubGlobal('innerHeight', 800);
      openDropdown();
      expect(
        fixture.nativeElement.querySelector('.country-select-list').style
          .maxHeight,
      ).toBe('300px');

      vi.stubGlobal('innerHeight', 300);
      window.dispatchEvent(new Event('resize'));
      rafs.forEach((cb) => cb());
      fixture.detectChanges();

      // available = 300 - 140 = 160; minus the 8px gap and the 68px
      // search row = 84 -> floored at 96.
      expect(
        fixture.nativeElement.querySelector('.country-select-list').style
          .maxHeight,
      ).toBe('96px');

      vi.unstubAllGlobals();
    });

    it('should survive opening when the trigger was removed from the DOM', () => {
      createComponent();
      fixture.nativeElement
        .querySelector('.country-select-trigger')
        ?.remove();
      // The guard in updateDropdownPosition must degrade gracefully: the
      // dropdown still opens (its position falls back to the static-flow
      // default) instead of throwing on a missing measurement.
      expect(() =>
        fixture.componentInstance.toggleDropdown(),
      ).not.toThrow();
      fixture.detectChanges();
      expect(
        fixture.nativeElement.querySelector('.country-select-dropdown'),
      ).toBeDefined();
    });

    it('should scroll the highlighted row into view while arrowing', () => {
      const spy = vi.spyOn(Element.prototype, 'scrollIntoView');
      createComponent();
      openDropdown();
      const trigger = fixture.nativeElement.querySelector(
        '.country-select-trigger',
      ) as HTMLElement;
      trigger.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
      );
      fixture.detectChanges();
      expect(spy).toHaveBeenCalled();
      spy.mockRestore();
    });
  });
});

describe('Angular Components - CountrySelectComponent dark theme', () => {
  // Regression guard: the component must stay on the dark-first token set
  // shared with the React .country-autocomplete tokens. If a future edit
  // reintroduces light tokens (#fff surface, #0366d6 focus, #cf222e
  // invalid), fail here rather than in a screenshot.
  function componentStyles(): string {
    const fixture = TestBed.createComponent(CountrySelectComponent);
    fixture.detectChanges(); // force JIT compilation of ɵcmp
    const styles = (
      CountrySelectComponent as unknown as {
        ɵcmp?: { styles?: Array<string | { toString(): string }> };
      }
    ).ɵcmp?.styles;
    if (!styles?.length) {
      throw new Error('ɵcmp.styles missing — JIT compilation regressed?');
    }
    return styles.map(String).join('\n');
  }

  it('uses the dark-first token set shared with the React autocomplete', () => {
    const css = componentStyles();
    expect(css).toContain('#0a84ff'); // focus/selection accent
    expect(css).toContain('#ff453a'); // invalid accent
    expect(css).toContain('rgba(255, 255, 255, 0.05)'); // input fill
    // The hairline is unified with the stylesheet's --kg-border (0.08); a
    // trigger-only value (0.1) would be drift.
    expect(css).toContain('rgba(255, 255, 255, 0.08)'); // border hairline
  });

  it('keeps the GitHub-light tokens out of the stylesheet', () => {
    const css = componentStyles();
    for (const light of ['#0366d6', '#cf222e', '#d0d7de', '#24292e', '#e1e4e8']) {
      expect(css).not.toContain(light);
    }
    expect(css).not.toMatch(/background-color:\s*#fff\b/i);
  });
});

describe('Angular Components - CountrySelectComponent defensive instance paths (coverage)', () => {
  let fixture: ComponentFixture<CountrySelectComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CountrySelectComponent],
    }).compileComponents();
  });

  function create(): ComponentFixture<CountrySelectComponent> {
    fixture = TestBed.createComponent(CountrySelectComponent);
    fixture.detectChanges();
    return fixture;
  }

  function open(): void {
    (
      fixture.nativeElement.querySelector('.country-select-trigger') as HTMLElement
    ).click();
    fixture.detectChanges();
  }

  /** Internal combobox signal, exposed for state seeding in tests. */
  function state(component: CountrySelectComponent & Record<string, unknown>) {
    return component['comboboxState'] as {
      update(fn: (s: { highlightedIndex: number }) => unknown): void;
    };
  }

  // The value signal override must land BEFORE the first detectChanges:
  // selectedCountry() caches its first evaluation against the original
  // (unwritable) input signal, so overriding afterwards returns stale null.
  function createWithValue(value: string): CountrySelectComponent {
    fixture = TestBed.createComponent(CountrySelectComponent);
    Object.defineProperty(fixture.componentInstance, 'value', {
      value: () => value,
      configurable: true,
    });
    fixture.detectChanges();
    return fixture.componentInstance;
  }

  it('selectedCountry maps a truthy unknown code to null (|| fallback)', () => {
    const component = createWithValue('ZZ'); // truthy, but findCountryByCode misses
    expect(component.selectedCountry()).toBeNull();
  });

  it('selectedCountry resolves a known code', () => {
    const component = createWithValue('TH');
    expect(component.selectedCountry()?.code).toBe('TH');
  });

  it('activeOptionId returns empty when the highlight index is stale', () => {
    const component = create().componentInstance;
    open();
    state(component).update((s) => ({ ...s, highlightedIndex: 9999 }));
    expect(component.activeOptionId()).toBe('');

    state(component).update((s) => ({ ...s, highlightedIndex: 0 }));
    expect(component.activeOptionId()).not.toBe('');
  });

  it('listStatus announces counts while open and nothing while closed', () => {
    const component = create().componentInstance;
    expect(component.listStatus()).toBe(''); // closed arm

    open();
    expect(component.listStatus()).toContain(String(component.countries.length));

    const countStatus = component.listStatus();
    state(component).update((st) => ({ ...st, query: 'zzzznomatch' }));
    const noResultsStatus = component.listStatus();
    expect(noResultsStatus).not.toBe(''); // no-results copy arm
    expect(noResultsStatus).not.toBe(countStatus);
  });

  it('clearHoverHighlight is a no-op while closed (defensive guard)', () => {
    const component = create().componentInstance;
    component.clearHoverHighlight();
    expect(component.highlightedIndex()).toBe(-1);
  });

  it('clearHoverHighlight restores the highlight to the selected row', () => {
    // Open with a selection: the pointer-leave reset resolves the selected
    // row's index against the filtered list (the `selected ? … : -1` arm).
    const component = createWithValue('TH');
    open();
    state(component).update((st) => ({ ...st, highlightedIndex: 7 }));
    component.clearHoverHighlight();
    expect(component.highlightedIndex()).toBe(
      component.filteredCountries().findIndex((c) => c.code === 'TH'),
    );
  });

  it('scrollHighlightedIntoView tolerates a missing highlight id', () => {
    const component = create().componentInstance;
    open();
    const scroll = component as unknown as {
      scrollHighlightedIntoView(): void;
    };
    expect(() => scroll.scrollHighlightedIntoView()).not.toThrow(); // id '' → early return
  });

  it('drops the deferred resize clamp when the list closes first', () => {
    // rAF is captured so we decide when the queued clamp runs — by then the
    // dropdown is closed, exercising the isOpen re-check inside the frame.
    const rafCalls: FrameRequestCallback[] = [];
    const realRaf = globalThis.requestAnimationFrame;
    globalThis.requestAnimationFrame = ((cb: FrameRequestCallback) => {
      rafCalls.push(cb);
      return rafCalls.length;
    }) as typeof globalThis.requestAnimationFrame;
    try {
      const component = create().componentInstance;
      open();
      window.dispatchEvent(new Event('resize')); // queues the clamp
      open(); // second trigger click closes
      expect(component.isOpen()).toBe(false);
      expect(() => rafCalls.forEach((cb) => cb(0))).not.toThrow();
    } finally {
      globalThis.requestAnimationFrame = realRaf;
    }
  });

  it('outside-click close skips focus restoration when focus was never inside', () => {
    const component = create().componentInstance;
    open();
    const trigger = fixture.nativeElement.querySelector(
      '.country-select-trigger',
    ) as HTMLElement;
    (document.activeElement as HTMLElement | null)?.blur();

    component.onDocumentClick(new MouseEvent('click') as unknown as MouseEvent);
    fixture.detectChanges();

    expect(component.isOpen()).toBe(false);
    // focusWasInside was false → focusTrigger() must NOT have run.
    expect(document.activeElement).not.toBe(trigger);
  });

  it('opens from ArrowDown without seeding a search query', () => {
    const component = create().componentInstance;
    const trigger = fixture.nativeElement.querySelector(
      '.country-select-trigger',
    ) as HTMLElement;
    // ArrowDown's open command carries no query → the `!== undefined`
    // guard skips the setQuery dispatch.
    trigger.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(component.isOpen()).toBe(true);
    expect(component.searchQuery()).toBe('');
  });

  it('openDropdown is idempotent while already open', () => {
    const component = create().componentInstance;
    open();
    const internals = component as unknown as { openDropdown(): void };
    expect(() => internals.openDropdown()).not.toThrow(); // isOpen guard
    expect(component.isOpen()).toBe(true);
  });
});
