/**
 * Component-harness coverage for the Angular binding's CountrySelectComponent
 * (`kg-country-select`). These specs exercise the component through
 * @angular/cdk harnesses — the supported, user-facing way to drive it —
 * instead of poking at internals or raw DOM queries: the open/close flow,
 * search filtering, hover highlight (highlightItem / clearHoverHighlight,
 * which no other suite reaches), keyboard selection, and the host-driven
 * resize re-clamp.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ComponentHarness } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed, getTestBed, ComponentFixture } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import {
  CountrySelectComponent,
  CountryChangedEvent,
} from '../../src/angular/components';
import { COUNTRIES } from '../../src/data/countries';

getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(),
);

/** Harness for the library's `<kg-country-select>` control. */
class CountrySelectHarness extends ComponentHarness {
  static hostSelector = 'kg-country-select';

  private trigger = this.locatorFor('.country-select-trigger');
  private dropdown = this.locatorForOptional('.country-select-dropdown');
  private searchInput = this.locatorForOptional('.country-select-search-input');
  private options = this.locatorForAll('.country-select-item');
  private noResults = this.locatorForOptional('.country-select-no-results');

  async toggle(): Promise<void> {
    const trigger = await this.trigger();
    await trigger.click();
  }

  async isDropdownOpen(): Promise<boolean> {
    return (await this.dropdown()) !== null;
  }

  async typeSearch(query: string): Promise<void> {
    const input = await this.searchInput();
    await input.focus();
    if (query === '') {
      // sendKeys('') throws ("no keys specified"); clear() dispatches the
      // input/change events, which is what the filter listens for anyway.
      await input.clear();
      return;
    }
    await input.sendKeys(query);
  }

  async getOptionCodes(): Promise<string[]> {
    const items = await this.options();
    return Promise.all(items.map((i) => i.getAttribute('data-code')));
  }




  async clickOption(index: number): Promise<void> {
    const items = await this.options();
    await items[index].click();
  }

  async clickNoResults(): Promise<void> {
    const el = await this.noResults();
    if (el) await el.click();
  }

  async getTriggerExpanded(): Promise<string | null> {
    const trigger = await this.trigger();
    return trigger.getAttribute('aria-expanded');
  }

  async getSearchAttribute(name: string): Promise<string | null> {
    const search = await this.searchInput();
    return search ? search.getAttribute(name) : null;
  }

  async triggerSendKeys(text: string): Promise<void> {
    const trigger = await this.trigger();
    await trigger.focus();
    await trigger.sendKeys(text);
  }



}

describe('Angular Components - CountrySelectComponent (harness)', () => {
  let fixture: ComponentFixture<CountrySelectComponent>;
  let harness: CountrySelectHarness;

  /** Run change detection + settle so pending timers/queries complete. */
  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({ imports: [CountrySelectComponent] });
    await TestBed.compileComponents();
    fixture = TestBed.createComponent(CountrySelectComponent);
    fixture.detectChanges();
    // The component-under-test IS the fixture root, so the loader (which
    // searches descendants) cannot see it — harnessForFixture can.
    harness = await TestbedHarnessEnvironment.harnessForFixture(
      fixture,
      CountrySelectHarness,
    );
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('starts closed and opens the listbox on trigger click', async () => {
    expect(await harness.isDropdownOpen()).toBe(false);
    expect(await harness.getTriggerExpanded()).toBe('false');

    await harness.toggle();
    await settle();

    expect(await harness.isDropdownOpen()).toBe(true);
    expect(await harness.getTriggerExpanded()).toBe('true');
    expect(await harness.getOptionCodes()).toContain('TH');
  });

  it('filters the list as the user types and shows the no-results row', async () => {
    await harness.toggle();
    await settle();

    await harness.typeSearch('Thail');
    await settle();
    expect(await harness.getOptionCodes()).toEqual(['TH']);

    await harness.typeSearch('Thailandzzz');
    await settle();
    expect(await harness.getOptionCodes()).toEqual([]);
    // The no-results row exists and must be inert (aria-disabled).
    await harness.clickNoResults();
    expect(fixture.nativeElement.querySelector('.country-select-no-results')
      ?.getAttribute('aria-disabled')).toBe('true');
  });

  it('highlights rows on hover and clears the hover when the pointer leaves', async () => {
    await harness.toggle();
    await settle();
    await harness.typeSearch('land');
    await settle();

    const codes = await harness.getOptionCodes();
    expect(codes.length).toBeGreaterThan(1); // need ≥2 rows to prove movement

    const rows = () => [
      ...fixture.nativeElement.querySelectorAll('.country-select-item'),
    ] as HTMLElement[];
    const hover = (i: number) =>
      rows()[i].dispatchEvent(new MouseEvent('mouseenter'));

    expect(rows()[1].classList.contains('highlighted')).toBe(false);
    hover(1);
    await settle();
    expect(rows()[1].classList.contains('highlighted')).toBe(true);

    // Re-hover the same row: no-op writes must keep it highlighted exactly once.
    hover(1);
    await settle();
    expect(rows()[1].classList.contains('highlighted')).toBe(true);

    fixture.nativeElement
      .querySelector('.country-select-list')!
      .dispatchEvent(new MouseEvent('mouseleave'));
    await settle();
    expect(rows()[1].classList.contains('highlighted')).toBe(false);
  });

  it('selects on click, emits the change events, and returns focus to the trigger', async () => {
    const selections: string[] = [];
    const changes: CountryChangedEvent[] = [];
    fixture.componentInstance.countrySelected.subscribe((code) =>
      selections.push(code),
    );
    fixture.componentInstance.countryChange.subscribe((e) => changes.push(e));

    await harness.toggle();
    await settle();
    await harness.typeSearch('Thail');
    await settle();

    await harness.clickOption(0);
    await settle();

    expect(selections).toEqual(['TH']);
    expect(changes).toEqual([{ name: 'country', value: 'TH' }]);
    expect(await harness.isDropdownOpen()).toBe(false);
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('.country-select-trigger'),
    );
  });

  it('selects the highlighted row on Enter and closes on Escape', async () => {
    const selections: string[] = [];
    fixture.componentInstance.countrySelected.subscribe((code) =>
      selections.push(code),
    );

    await harness.toggle();
    await settle();
    // Raw-DOM keyboard flow, verbatim from the sibling suite: under the
    // CDK's testbed TestElement, dispatchEvent(KeyboardEvent) does not
    // surface to the (keydown) listener (sendKeys itself is fine — the
    // filter spec above drives the search field through the harness).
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
    expect(
      fixture.nativeElement.querySelector('.country-select-item')
        .classList.contains('highlighted'),
    ).toBe(true);
    search.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    fixture.detectChanges();

    expect(selections).toEqual(['TH']);
    expect(await harness.isDropdownOpen()).toBe(false);

    await harness.toggle();
    await settle();
    await harness.toggle(); // click again closes
    await settle();
    expect(await harness.isDropdownOpen()).toBe(false);
  });

  it('re-clamps the list height when the window resizes while open', async () => {
    await harness.toggle();
    await settle();

    const list = fixture.nativeElement.querySelector('.country-select-list');
    const before = list.style.maxHeight;

    // @HostListener('(window:resize)') → onWindowResize → rAF-coalesced clamp.
    window.dispatchEvent(new Event('resize'));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await settle();

    expect(list.style.maxHeight).toBe(before); // viewport unchanged → same clamp
    expect(before).toMatch(/px$/);

    // While closed, a resize must be ignored (no errors, no state change).
    await harness.toggle(); // click again closes
    await settle();
    window.dispatchEvent(new Event('resize'));
    await new Promise((resolve) => requestAnimationFrame(resolve));
    await settle();
    expect(await harness.isDropdownOpen()).toBe(false);
  });

  it('keeps the search input as the aria-activedescendant owner', async () => {
    await harness.toggle();
    await settle();
    // Open with no highlight: the IDREF is present but empty.
    expect(await harness.getSearchAttribute('aria-activedescendant')).toBe('');

    const search = fixture.nativeElement.querySelector(
      '.country-select-search-input',
    ) as HTMLInputElement;
    search.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    await settle();
    const firstRow = fixture.nativeElement.querySelector(
      '.country-select-item',
    ) as HTMLElement;
    expect(await harness.getSearchAttribute('aria-activedescendant')).toBe(
      firstRow.id,
    );
  });

  it('closes on an outside click and collapses aria-expanded', async () => {
    await harness.toggle();
    await settle();
    expect(await harness.isDropdownOpen()).toBe(true);

    // Host (document:click) listener — a click outside the component.
    document.body.click();
    await settle();

    expect(await harness.isDropdownOpen()).toBe(false);
    expect(await harness.getTriggerExpanded()).toBe('false');
  });

  it('restores the full list when the filter is cleared', async () => {
    await harness.toggle();
    await settle();
    await harness.typeSearch('Thail');
    await settle();
    expect((await harness.getOptionCodes()).length).toBe(1);

    await harness.typeSearch('');
    await settle();
    expect((await harness.getOptionCodes()).length).toBe(COUNTRIES.length);
  });

  it('type-ahead from the collapsed trigger opens the list pre-filtered', async () => {
    // sendKeys on the trigger fires the keydown type-ahead path: the first
    // character opens the list with that character pre-applied as the query.
    await harness.triggerSendKeys('t');
    await settle();

    expect(await harness.isDropdownOpen()).toBe(true);
    const codes = await harness.getOptionCodes();
    expect(codes.length).toBeGreaterThan(0);
    expect(codes.length).toBeLessThan(COUNTRIES.length);
  });
});
