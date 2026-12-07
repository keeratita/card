import {
  Component,
  Injector,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  CardFormPreset,
  OptionalCardField,
} from '../core/domain/card';
import {
  FIELD_METADATA,
  getFieldDisplayText,
  ALWAYS_OPTIONAL_FIELDS,
} from '../core/domain/optional-fields';
import { COUNTRIES, getCountryByCode } from '../data/countries';
import type { Country } from '../data/countries';
import { escapeHtml } from '../core/security';
import {
  resolveCardFormText,
  type CardFormText,
  type CardFormTextOverrides,
} from '../lang/text';
import {
  filterCountries,
  comboboxReduce,
  comboboxKeyCommand,
  isComboboxKeyHandled,
  computeDropdownPlacement,
  INITIAL_COMBOBOX_STATE,
} from '../core/form';
import { DROPDOWN_DEFAULT_MAX_HEIGHT, DROPDOWN_Z_INDEX } from '../core/constants';
import type { ComboboxAction, ComboboxState } from '../core/form';

// Unique DOM-id namespace per instance, so multiple country selects on one
// page never collide on aria-controls / aria-activedescendant IDREFs.
let nextInstanceId = 0;

/** Angular component for searchable country dropdown with flag emojis. */
@Component({
  selector: 'kg-country-select',
  // Standalone is stated explicitly rather than inherited from the v19+
  // default: the published entry is ngtsc partial output (see
  // scripts/ship-angular-partial.js), and consumers compile that with their own
  // toolchain, so the metadata should not depend on a compiler default version.
  host: {
    '(document:click)': 'onDocumentClick($event)',
    '(window:resize)': 'onWindowResize()',
    '(window:scroll)': 'onWindowScroll()',
  },
  styles: [`
    /* Dark-first chrome mirroring the library house style. Every palette,
       effect, and motion value consumes the same --kg-* token layer the
       stylesheet defines — custom properties pierce Angular's view
       encapsulation, so a theme block retimes all three bindings at once.
       Structure stays inline so the component is self-contained without
       the shared stylesheet. */
    .country-select-wrapper {
      position: relative;
    }

    .country-select-trigger {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 14px;
      border: 1.5px solid var(--kg-border, rgba(255, 255, 255, 0.08));
      border-radius: 8px;
      background-color: var(--kg-surface-raised, rgba(255, 255, 255, 0.05));
      color: var(--kg-text, #ffffff);
      cursor: pointer;
      transition: all 0.15s ease;
      font-size: 15px;
      /* Tier 2 edge cue — the same lit-rim inset the sheet's glass surfaces
         carry, so the trigger reads as cut glass inside the form. */
      box-shadow: inset 0 1px 0 var(--kg-rim-lit, rgba(255, 255, 255, 0.34));
    }

    .country-select-trigger:hover {
      border-color: var(--kg-hover-border, rgba(255, 255, 255, 0.25));
      background-color: var(--kg-hover, rgba(255, 255, 255, 0.08));
    }

    .country-select-trigger.open {
      border-color: var(--kg-accent, #0a84ff);
      box-shadow:
        inset 0 1px 0 var(--kg-rim-lit, rgba(255, 255, 255, 0.34)),
        0 0 0 3px var(--kg-focus-ring, rgba(10, 132, 255, 0.12));
    }

    .country-select-trigger:focus-visible {
      /* The unified focus language: the same outline ring the stylesheet
         paints for every other interactive element across the bindings. */
      outline: 2px solid var(--kg-accent, #0a84ff);
      outline-offset: 2px;
    }

    .country-select-trigger.invalid {
      border-color: var(--kg-danger, #ff453a);
      background-color: var(--kg-danger-soft, rgba(255, 69, 58, 0.08));
    }

    .country-select-display {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }

    .country-select-flag {
      font-size: 20px;
    }

    .country-select-name {
      color: var(--kg-text, #ffffff);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .country-select-placeholder {
      color: var(--kg-text-muted, rgba(255, 255, 255, 0.55));
    }

    .country-select-arrow {
      color: var(--kg-icon, rgba(255, 255, 255, 0.5));
      font-size: 12px;
      transition: transform 0.2s ease;
    }

    .country-select-arrow.open {
      transform: rotate(180deg);
    }

    .country-select-dropdown {
      /* Fixed, like the React/vanilla dropdowns: escapes overflow-clipping
         ancestors. top/left/width are computed from the trigger's rect
         (see updateDropdownPosition); before the first computation the
         static-flow position is the graceful fallback. */
      position: fixed;
      /* Tier 1 recipe in lockstep with the kg-glass-panel mixin: fallbacks
         aligned with the token defaults (the old 40px/0.95 literals predated
         Refined Glass), the uniform border replaced by the directional edge
         stack, and the saturate routed through --kg-saturate-panel. */
      background: var(--kg-panel, rgba(16, 18, 24, 0.92));
      backdrop-filter: blur(var(--kg-blur-panel, 20px)) saturate(var(--kg-saturate-panel, 190%));
      -webkit-backdrop-filter: blur(var(--kg-blur-panel, 20px)) saturate(var(--kg-saturate-panel, 190%));
      border: none;
      border-radius: var(--kg-radius-panel, 14px);
      /* Lockstep with the kg-glass-panel mixin: no min-width — the panel
         is sized inline from the field row (trigger fallback), so its
         edges align with the field. */
      background-image: linear-gradient(115deg, transparent 42%, var(--kg-sheen-cool, rgba(255, 255, 255, 0.04)) 50%, transparent 58%);
      box-shadow:
        inset 0 1px 0 var(--kg-rim-lit, rgba(255, 255, 255, 0.34)),
        inset 0 -1px 0 var(--kg-rim-faint, rgba(255, 255, 255, 0.08)),
        inset 0 0 0 1px var(--kg-edge-hairline, rgba(255, 255, 255, 0.16)),
        inset 0 0 18px var(--kg-edge-refract, rgba(0, 0, 0, 0.34)),
        var(--kg-shadow-panel, 0 20px 40px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05));
      overflow: hidden;
    }

    .country-select-search {
      padding: 12px;
      border-bottom: 1px solid var(--kg-border, rgba(255, 255, 255, 0.08));
    }

    .country-select-search-input {
      width: 100%;
      padding: 10px 12px;
      border: 1px solid var(--kg-border, rgba(255, 255, 255, 0.08));
      border-radius: 8px;
      background-color: var(--kg-surface-raised, rgba(255, 255, 255, 0.05));
      color: var(--kg-text, #ffffff);
      font-size: 14px;
      transition: all 0.15s ease;
      box-sizing: border-box;
    }

    .country-select-search-input::placeholder {
      color: var(--kg-text-faint, rgba(255, 255, 255, 0.3));
    }

    .country-select-search-input:focus-visible {
      /* Same unified outline ring as the trigger — and as every focusable
         element in the stylesheet. */
      outline: 2px solid var(--kg-accent, #0a84ff);
      outline-offset: 2px;
    }

    .country-select-list {
      /* Height is bound inline from DROPDOWN_DEFAULT_MAX_HEIGHT. */
      overflow-y: auto;
    }

    .country-select-list::-webkit-scrollbar {
      width: 6px;
    }

    .country-select-list::-webkit-scrollbar-track {
      background: transparent;
    }

    .country-select-list::-webkit-scrollbar-thumb {
      background: var(--kg-scrollbar, rgba(255, 255, 255, 0.2));
      border-radius: 3px;
    }

    .country-select-list::-webkit-scrollbar-thumb:hover {
      background: var(--kg-scrollbar-hover, rgba(255, 255, 255, 0.3));
    }

    .country-select-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 10px 14px;
      cursor: pointer;
      transition: background-color 0.15s ease;
    }

    .country-select-item:hover {
      background-color: var(--kg-hover, rgba(255, 255, 255, 0.08));
    }

    .country-select-item.selected {
      background-color: var(--kg-selected, rgba(10, 132, 255, 0.15));
    }

    /* Keyboard highlight must stay unmistakable next to hover (0.08 white)
       and the selected row (0.15 blue): the stronger translucent brand
       blue matches the React binding's .country-autocomplete-item. */
    .country-select-item.highlighted {
      background-color: var(--kg-highlight, rgba(10, 132, 255, 0.2));
    }

    .country-select-item.highlighted .country-select-item-name,
    .country-select-item.highlighted .country-select-item-code {
      color: var(--kg-text, #fff);
    }

    .country-select-item-flag {
      font-size: 20px;
    }

    .country-select-item-name {
      flex: 1;
      color: var(--kg-text, #ffffff);
      font-size: 14px;
    }

    .country-select-item-code {
      color: var(--kg-text-muted, rgba(255, 255, 255, 0.55));
      font-size: 12px;
    }

    .country-select-no-results {
      padding: 20px;
      text-align: center;
      color: var(--kg-text-muted, rgba(255, 255, 255, 0.55));
      font-size: 14px;
    }

    .ios-input-row {
      margin-bottom: 16px;
    }

    .ios-label {
      display: block;
      margin-bottom: 8px;
      font-weight: 500;
      color: var(--kg-text-muted, rgba(255, 255, 255, 0.55));
      font-size: 14px;
    }

    .ios-label .required-star {
      color: var(--kg-danger, #ff453a);
    }

    .visually-hidden {
      position: absolute;
      width: 1px;
      height: 1px;
      margin: -1px;
      padding: 0;
      overflow: hidden;
      clip: rect(0 0 0 0);
      clip-path: inset(50%);
      white-space: nowrap;
      border: 0;
    }
  `],
  template: `
    <div class="ios-input-row row-country" [class.invalid]="invalid()">
      <label class="ios-label" [id]="labelId" [attr.for]="triggerId">
        {{ label() }}
        @if (required()) {
          <span class="required-star" aria-hidden="true">*</span>
        }
      </label>

      <div class="country-select-wrapper" (click)="toggleDropdown()" (keydown)="onKeydown($event)">
        <!--
          Trigger: always a plain disclosure button, in both states. While the
          list is open the focused search input is the single role=combobox
          (it owns aria-autocomplete / aria-controls / aria-activedescendant).
          Same contract as the React and vanilla bindings — a trigger that
          announced itself as a combobox while closed would make the three
          entry points behave differently for screen readers.
        -->
        <div
          #countryTrigger
          [id]="triggerId"
          class="country-select-trigger"
          [class.open]="isOpen()"
          [class.invalid]="invalid()"
          role="button"
          [attr.aria-expanded]="isOpen()"
          [attr.aria-haspopup]="'listbox'"
          [attr.aria-controls]="isOpen() ? listId : null"
          [attr.aria-invalid]="invalid() ? 'true' : null"
          [attr.aria-labelledby]="labelId"
          [attr.aria-required]="required()"
          tabindex="0"
        >
          <div class="country-select-display">
            @if (selectedCountry()) {
              <ng-container>
                <span class="country-select-flag">{{ selectedCountry()?.emoji }}</span>
                <span class="country-select-name">{{ selectedCountry()?.name }}</span>
              </ng-container>
            } @else {
              <span class="country-select-placeholder">{{ placeholder() }}</span>
            }
          </div>
          <span class="country-select-arrow" [class.open]="isOpen()">▼</span>
        </div>

        <!-- Dropdown -->
        @if (isOpen()) {
          <div
            class="country-select-dropdown"
            [style.zIndex]="dropdownZIndex"
            [style.top.px]="dropdownPosition()?.top"
            [style.left.px]="dropdownPosition()?.left"
            [style.width.px]="dropdownPosition()?.width"
            (click)="$event.stopPropagation()"
          >
            <!-- Search -->
            <div class="country-select-search">
              <input
                #searchInput
                type="text"
                class="country-select-search-input"
                [id]="searchId"
                autocomplete="off"
                role="combobox"
                [placeholder]="searchPlaceholder()"
                [attr.aria-label]="searchAriaLabel()"
                [attr.aria-expanded]="isOpen()"
                [attr.aria-haspopup]="'listbox'"
                [attr.aria-autocomplete]="'list'"
                [attr.aria-controls]="listId"
                [attr.aria-activedescendant]="activeOptionId()"
                [value]="searchQuery()"
                (input)="onSearchChange($event)"
              />
            </div>

            <!-- Country List -->
            <div
              class="country-select-list"
              role="listbox"
              [id]="listId"
              [attr.aria-labelledby]="triggerId"
              [style.max-height]="listMaxHeight() + 'px'"
              (mouseleave)="clearHoverHighlight()"
            >
              @if (filteredCountries().length > 0) {
                @for (country of filteredCountries(); track country.code; let i = $index) {
                  <div
                    class="country-select-item"
                    [id]="optionId(country.code)"
                    [attr.data-code]="country.code"
                    [class.selected]="selectedCountry()?.code === country.code"
                    [class.highlighted]="highlightedIndex() === i"
                    [attr.aria-setsize]="filteredCountries().length"
                    [attr.aria-posinset]="i + 1"
                    (mouseenter)="highlightItem(i)"
                    (click)="selectCountry(country)"
                    role="option"
                    [attr.aria-selected]="selectedCountry()?.code === country.code"
                  >
                    <span class="country-select-item-flag">{{ country.emoji }}</span>
                    <span class="country-select-item-name">{{ country.name }}</span>
                    <span class="country-select-item-code">{{ country.code }}</span>
                  </div>
                }
              } @else {
                <div
                  class="country-select-no-results"
                  role="option"
                  aria-disabled="true"
                >
                  {{ noResultsText() }}
                </div>
              }
            </div>

            <!-- Polite announcement of the filtered result count. The inline
                 SR-only styles mirror .visually-hidden: apps that skip the
                 library stylesheet must not render the live-region text. -->
            <div
              class="visually-hidden country-select-status"
              style="position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0"
              role="status"
              aria-live="polite"
            >
              {{ listStatus() }}
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class CountrySelectComponent {
  /**
   * Signal-based inputs/outputs (`input()`/`output()`) — the modern Angular
   * API; components are standalone by default since Angular 19.
   */
  controlName = input<string>('country');
  value = input<string>('');
  preset = input<CardFormPreset>('none');
  invalid = input<boolean>(false);
  required = input<boolean>(true);
  /** Additive copy overrides for the component's own strings (search
   *  placeholder, result-count announcements) — merged over the shipped
   *  defaults. */
  text = input<CardFormTextOverrides | undefined>(undefined);

  readonly countries = COUNTRIES;

  /** The resolved text surface for this instance. */
  private readonly resolvedText = computed<CardFormText>(() =>
    resolveCardFormText(this.text()),
  );

  /** Signal-derived label/placeholder (`computed()` instead of getters). */
  readonly label = computed(() => {
    const { label } = getFieldDisplayText('country', this.preset());
    return label;
  });

  readonly placeholder = computed(() => {
    const { placeholder } = getFieldDisplayText('country', this.preset());
    return placeholder;
  });

  readonly searchPlaceholder = computed(() => this.resolvedText().searchCountries);

  /** The search input's accessible name — the dedicated aria copy, not
   *  the placeholder text (parity with the React/vanilla country
   *  comboboxes). */
  readonly searchAriaLabel = computed(
    () => this.resolvedText().searchCountriesAria,
  );

  /** Layout facts of the dropdown (kept in sync with the styles block). */
  private static readonly LIST_MAX_HEIGHT = DROPDOWN_DEFAULT_MAX_HEIGHT;
  /** Minimum usable list height before the dropdown is simply unusable. */
  private static readonly LIST_MIN_HEIGHT = 96;
  /** Distance from the trigger to the list top: dropdown offset + search row. */
  private static readonly SEARCH_ROW_OFFSET = 68;

  private readonly uid = `kg-country-${++nextInstanceId}`;
  /** Stable listbox id, referenced by both comboboxes' aria-controls. */
  readonly listId = `${this.uid}-list`;
  /** Stable trigger id, referenced by the label's `for`. */
  readonly triggerId = `${this.uid}-trigger`;
  /** Stable search-input id, used as the focus fallback (see `open`). */
  readonly searchId = `${this.uid}-search`;
  /** Stable label id, referenced by the trigger's `aria-labelledby`. */
  readonly labelId = `${this.uid}-label`;

  /**
   * Single source of truth for open/query/highlight: every transition goes
   * through the shared combobox reducer, so the three bindings cannot drift
   * and no per-signal copies can disagree with the reducer's last word.
   */
  private readonly comboboxState = signal<ComboboxState>(INITIAL_COMBOBOX_STATE);
  readonly isOpen = computed(() => this.comboboxState().isOpen);
  readonly searchQuery = computed(() => this.comboboxState().query);
  readonly highlightedIndex = computed(
    () => this.comboboxState().highlightedIndex,
  );
  /** Max height of the list, clamped to the viewport on open. */
  listMaxHeight = signal(CountrySelectComponent.LIST_MAX_HEIGHT);

  /** Fixed-position coordinates for the open dropdown, computed from the
   *  trigger's rect. Null until the first computation — the CSS static-flow
   *  position is the graceful fallback for that sliver. */
  private readonly dropdownPosition = signal<{
    top: number;
    left: number;
    width: number;
  } | null>(null);

  /** Popover stacking, shared with the other two bindings through core. */
  readonly dropdownZIndex = DROPDOWN_Z_INDEX;

  // Selected country computed from value input — O(1) through the data
  // module's lazy index; the render path must not scan the country list.
  selectedCountry = computed(() => {
    const value = this.value();
    if (!value) return null;
    return getCountryByCode(value) || null;
  });

  // Filtered countries based on search query
  filteredCountries = computed(() => {
    return filterCountries(this.searchQuery());
  });

  // Reference to search input for focus management (exists only while open).
  searchInputRef = viewChild<ElementRef<HTMLInputElement>>('searchInput');
  /** The disclosure trigger, present in every render. */
  triggerRef = viewChild<ElementRef<HTMLElement>>('countryTrigger');

  private readonly hostElement = inject(ElementRef<HTMLElement>);
  private readonly injector = inject(Injector);

  /** Stable id of the option row for a country code. */
  optionId(code: string): string {
    return `${this.uid}-option-${code}`;
  }

  /**
   * id of the highlighted option, referenced by aria-activedescendant on
   * the active combobox — the search input while the dropdown is open.
   */
  readonly activeOptionId = computed(() => {
    const index = this.highlightedIndex();
    if (index < 0) return '';
    const country = this.filteredCountries()[index];
    return country ? this.optionId(country.code) : '';
  });

  /** No-results copy shared with the live-region announcement. */
  readonly noResultsText = computed(() =>
    this.resolvedText().noCountriesFound(this.searchQuery()),
  );

  /** Text for the polite live region (result count / no-results feedback). */
  readonly listStatus = computed(() => {
    if (!this.isOpen()) return '';
    const count = this.filteredCountries().length;
    return count === 0
      ? this.noResultsText()
      : this.resolvedText().countriesFound(count);
  });

  /**
   * Emits the selected ISO country code (mirrors React's `onChange` contract).
   */
  readonly countrySelected = output<string>();

  /**
   * @deprecated Prefer `countrySelected`. Kept for backward compatibility;
   * note that `name` here is the control name, not the country name.
   */
  readonly countryChange = output<{ name: string; value: string }>();

  toggleDropdown(): void {
    if (this.isOpen()) {
      this.dispatch({ type: 'close' });
      return;
    }
    this.openDropdown();
  }

  /** Opens (no-op when already open, so re-clicking never wipes the filter). */
  private openDropdown(): void {
    if (this.isOpen()) return;
    this.dispatch({ type: 'open' });

    // Position the fixed dropdown under its trigger and clamp the list to
    // the viewport below it, so it never renders off-screen.
    this.updateDropdownPosition();

    // Focus the search input once the open state has rendered. A
    // `setTimeout(0)` raced change detection and could fire before the
    // input existed; `afterNextRender` runs right after the commit that
    // creates it. Mirror `focusTrigger`: the JIT test harness never
    // resolves signal queries, so fall back to the stable id there.
    afterNextRender(
      () =>
        (
          this.searchInputRef()?.nativeElement ??
          this.hostElement.nativeElement.querySelector(`#${this.searchId}`)
        )?.focus(),
      { injector: this.injector },
    );
  }

  /** rAF-coalesced reposition (scroll/resize while open). */
  private repositionQueued = false;

  private scheduleReposition(): void {
    if (!this.isOpen() || this.repositionQueued) return;
    this.repositionQueued = true;
    requestAnimationFrame(() => {
      this.repositionQueued = false;
      if (this.isOpen()) {
        this.updateDropdownPosition();
      }
    });
  }

  onWindowResize(): void {
    this.scheduleReposition();
  }

  /** The page scrolled: the fixed dropdown must follow its trigger. */
  onWindowScroll(): void {
    this.scheduleReposition();
  }

  /** The trigger element — the viewChild when the shipped AOT build
   *  resolves signal queries, the stable id otherwise (this repo's JIT test
   *  harness never wires them; see the note at the top of
   *  tests/angular/country-select.test.ts). */
  private triggerElement(): HTMLElement | null {
    return (
      this.triggerRef()?.nativeElement ??
      this.hostElement.nativeElement.querySelector(`#${this.triggerId}`)
    );
  }

  /**
   * Positions the fixed dropdown under its trigger and clamps the list to
   * the viewport below it — shared placement math with `forceBelow` (this
   * dropdown always renders below), parity with the React/vanilla bindings'
   * fixed positioning. Recomputed on open and on scroll/resize while open,
   * so the panel escapes overflow-clipping ancestors and stays attached to
   * the trigger.
   */
  private updateDropdownPosition(): void {
    const trigger = this.triggerElement();
    if (!trigger) return;
    const rect = trigger.getBoundingClientRect();
    const rowRect =
      trigger.closest('.ios-input-row')?.getBoundingClientRect();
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
    // Ask the shared placement math for the height of the *whole* dropdown
    // (search row + list), then hand the remainder to the list. Clamping the
    // list alone would let the search row push it past the viewport bottom.
    const placement = computeDropdownPlacement(
      anchor,
      CountrySelectComponent.LIST_MAX_HEIGHT +
        CountrySelectComponent.SEARCH_ROW_OFFSET,
      window.innerHeight,
      { viewportWidth: window.innerWidth },
    );
    this.dropdownPosition.set({
      top: placement.top,
      left: placement.left,
      width: placement.width,
    });
    // Keep the list bottom inside the viewport (subtract the trigger→list
    // gap + search row height), but never collapse to an unusable height:
    // an invisible list is worse than one the user can scroll at the fold.
    this.listMaxHeight.set(
      Math.max(
        CountrySelectComponent.LIST_MIN_HEIGHT,
        Math.min(
          CountrySelectComponent.LIST_MAX_HEIGHT,
          placement.maxHeight - CountrySelectComponent.SEARCH_ROW_OFFSET,
        ),
      ),
    );
  }

  /** Updates highlight on hover, skipping no-op writes (each still costs a CD pass). */
  highlightItem(index: number): void {
    this.comboboxState.update((s) =>
      s.highlightedIndex === index ? s : { ...s, highlightedIndex: index },
    );
  }

  /**
   * Pointer leaving the list returns the highlight to the current selection
   * so a stray hover never leaves a hovered row feeding activedescendant.
   */
  clearHoverHighlight(): void {
    if (!this.isOpen()) return;
    const selected = this.selectedCountry();
    const index = selected
      ? this.filteredCountries().findIndex((c) => c.code === selected.code)
      : -1;
    this.comboboxState.update((s) => ({ ...s, highlightedIndex: index }));
  }

  private scrollHighlightedIntoView(): void {
    // Resolve the target from state via its stable option id, so the scroll
    // happens even though the `highlighted` class is only applied on the
    // next change-detection pass (one render behind otherwise).
    const id = this.activeOptionId();
    if (!id) return;
    this.hostElement.nativeElement
      .querySelector(`#${id}`)
      ?.scrollIntoView({ block: 'nearest' });
  }

  private dispatch(action: ComboboxAction): void {
    this.comboboxState.update((s) => comboboxReduce(s, action));
  }

  /** Closes the dropdown when a click lands outside the component (host listener). */
  onDocumentClick(event: MouseEvent): void {
    if (!this.isOpen()) return;
    const host = this.hostElement.nativeElement as HTMLElement;
    if (!host.contains(event.target as Node)) {
      // Focus inside the list would be dropped to <body> when the list
      // unmounts, so return it to the trigger — the same rule the vanilla and
      // React bindings apply on every close path.
      const focusWasInside = host.contains(document.activeElement);
      this.dispatch({ type: 'close' });
      if (focusWasInside) this.focusTrigger();
    }
  }

  onSearchChange(event: Event): void {
    const target = event.target as HTMLInputElement;
    this.dispatch({ type: 'setQuery', query: target.value });
  }

  selectCountry(country: Country): void {
    this.countrySelected.emit(country.code);
    this.countryChange.emit({
      name: this.controlName(),
      value: country.code,
    });
    this.dispatch({ type: 'close' });
    this.focusTrigger();
  }

  /** Returns focus to the trigger so keyboard users stay in the tab order. */
  private focusTrigger(): void {
    this.triggerElement()?.focus();
  }

  // Keyboard navigation
  onKeydown(event: KeyboardEvent): void {
    // The wrapper hosts keydown for both the trigger and the search input, so
    // the target is derived from what actually has focus. The key map itself
    // lives in core (`comboboxKeyCommand`) and is shared with the other two
    // bindings; this method only executes the returned command.
    const target = (event.target as HTMLElement | null)?.classList?.contains(
      'country-select-search-input',
    )
      ? 'search'
      : 'trigger';
    const command = comboboxKeyCommand(event.key, this.comboboxState(), target, {
      metaKey: event.metaKey,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
    });
    if (!isComboboxKeyHandled(command)) return;
    event.preventDefault();
    // A consumed key must not bubble to document-level handlers: without
    // this, Escape closing the dropdown also triggers any document-level
    // Escape listener (e.g. a host page's modal). React already stops
    // propagation — parity.
    event.stopPropagation();

    if (command.type === 'open') {
      this.openDropdown();
      if (command.query !== undefined) {
        this.dispatch({ type: 'setQuery', query: command.query });
      }
      return;
    }
    if (command.type === 'close') {
      // Every keydown reaching this handler originates inside the component, so
      // the trigger always gets focus back. The "don't steal focus" rule belongs
      // to the outside-click path (`onDocumentClick`), which is the only close
      // that can originate elsewhere.
      this.dispatch({ type: 'close' });
      this.focusTrigger();
      return;
    }
    if (command.type === 'move') {
      this.dispatch({
        type: 'move',
        direction: command.direction,
        count: this.filteredCountries().length,
      });
      this.scrollHighlightedIntoView();
      return;
    }
    /* istanbul ignore else -- comboboxKeyCommand only ever returns open/close/move/select for handled keys */
    if (command.type === 'select') {
      const highlighted = this.filteredCountries()[this.highlightedIndex()];
      /* istanbul ignore else -- the reducer resets the highlight when the query (and with it the filtered list) changes */
      if (highlighted) this.selectCountry(highlighted);
    }
  }
}

/**
 * Render optional fields as HTML strings.
 * @deprecated Prefer using the Angular directives/components over raw HTML
 * injection; they escape values and integrate with reactive forms.
 */
export function renderOptionalFieldHtml(
  field: OptionalCardField,
  preset: CardFormPreset,
  controlName: string,
  value: string = '',
  invalid: boolean = false,
): string {
  const meta = FIELD_METADATA[field];
  if (!meta) return '';

  const { label, placeholder } = getFieldDisplayText(field, preset);
  const invalidClass = invalid ? ' invalid' : '';

  if (field === 'country') {
    const options = COUNTRIES
      .map((c) => `<option value="${escapeHtml(c.code)}" ${c.code === value ? 'selected' : ''}>${escapeHtml(c.emoji)} ${escapeHtml(c.name)}</option>`)
      .join('\n        ');

    return `<div class="ios-input-row row-${escapeHtml(field)}${invalidClass}">
      <label class="ios-label" for="${escapeHtml(controlName)}">${escapeHtml(label)}</label>
      <select id="${escapeHtml(controlName)}" name="${escapeHtml(controlName)}" class="ios-input card-country-input" autocomplete="country" required>
        <option value="" disabled>${escapeHtml(placeholder)}</option>
        ${options}
      </select>
    </div>`;
  }

  const required = ALWAYS_OPTIONAL_FIELDS.has(field) ? '' : 'required';

  return `<div class="ios-input-row row-${escapeHtml(field)}${invalidClass}">
    <label class="ios-label" for="${escapeHtml(controlName)}">${escapeHtml(label)}</label>
    <input type="${escapeHtml(meta.type)}" id="${escapeHtml(controlName)}" name="${escapeHtml(controlName)}" class="ios-input" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" autocomplete="${escapeHtml(meta.autocomplete)}" ${required} />
  </div>`;
}
