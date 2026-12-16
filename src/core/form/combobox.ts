/**
 * Pure, framework-agnostic combobox state machine shared by the vanilla,
 * React, and Angular country-autocomplete bindings. All decision logic
 * (open/close, filtering, highlight navigation, viewport placement)
 * lives here so the three bindings can never drift apart.
 *
 * This module is self-contained: it must not import from any
 * country-specific module (that would both reverse the dependency and pull
 * the country dataset into generic combobox consumers). The country
 * module adapts its data to the generic `ComboboxItem` shape here.
 */

export interface ComboboxItem {
  /** Stable identifier (e.g. the ISO country code). */
  value: string;
  /** Human-readable label (e.g. the country name). */
  label: string;
}

/** Moves a highlighted index within bounds, wrapping at the ends. */
export function moveHighlight(
  current: number,
  direction: 'up' | 'down',
  length: number,
): number {
  if (length === 0) return -1;
  // No current selection: both directions should land on the first item
  // rather than wrapping a "phantom" index onto the last one.
  if (current < 0) return 0;
  if (direction === 'down') {
    return current < length - 1 ? current + 1 : 0;
  }
  return current > 0 ? current - 1 : length - 1;
}

export interface ComboboxState {
  isOpen: boolean;
  query: string;
  highlightedIndex: number;
}

export type ComboboxAction =
  | {
      /**
       * Opens with a fresh list by default. `query` pre-applies a filter
       * (type-ahead from the closed trigger) and `highlight` pre-selects a row
       * (the current selection, so `aria-activedescendant` starts somewhere
       * meaningful). Bindings must not spread the reduced state to seed these
       * themselves — that is how "reopen highlights the selection" ended up a
       * vanilla-only behavior.
       */
      type: 'open';
      query?: string;
      highlight?: number;
    }
  | { type: 'close' }
  | { type: 'toggle' }
  | { type: 'setQuery'; query: string }
  | { type: 'setHighlight'; index: number }
  | { type: 'move'; direction: 'up' | 'down'; count: number };

export const INITIAL_COMBOBOX_STATE: ComboboxState = {
  isOpen: false,
  query: '',
  highlightedIndex: -1,
};

/**
 * State transition function. Opening resets the query and highlight so a
 * fresh list (with the search box cleared) is shown on every open; closing
 * also resets, so the previous filter never persists.
 */
export function comboboxReduce(
  state: ComboboxState,
  action: ComboboxAction,
): ComboboxState {
  switch (action.type) {
    case 'open':
      return {
        isOpen: true,
        query: action.query ?? '',
        highlightedIndex: action.highlight ?? -1,
      };
    case 'close':
      return { isOpen: false, query: '', highlightedIndex: -1 };
    case 'toggle':
      return state.isOpen
        ? comboboxReduce(state, { type: 'close' })
        : comboboxReduce(state, { type: 'open' });
    case 'setQuery':
      return { ...state, query: action.query, highlightedIndex: -1 };
    case 'setHighlight':
      return { ...state, highlightedIndex: action.index };
    case 'move':
      return {
        ...state,
        highlightedIndex: moveHighlight(
          state.highlightedIndex,
          action.direction,
          action.count,
        ),
      };
    default: {
      // Exhaustiveness guard: adding a new action to the union without
      // handling it here is a compile-time error. At runtime (untyped JS
      // callers) fail loudly at the dispatch site instead of poisoning the
      // state with `undefined` and crashing later inside a binding.
      const _exhaustive: never = action;
      throw new Error(
        `Unknown combobox action: ${String((_exhaustive as { type?: unknown }).type)}`,
      );
    }
  }
}

/**
 * Which element received the key. `trigger` is the always-present disclosure
 * control (closed or open); `search` is the filter input that only exists while
 * the list is open. The distinction is load-bearing: Space must stay a typeable
 * character in the search box, and closing from the search box has to hand
 * focus back to the trigger while closing from the trigger must not move focus.
 */
export type ComboboxKeyTarget = 'trigger' | 'search';

export interface ComboboxKeyModifiers {
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
}

export type ComboboxKeyCommand =
  | { type: 'open'; query?: string }
  | { type: 'close'; restoreFocusToTrigger: boolean }
  | { type: 'move'; direction: 'up' | 'down' }
  | { type: 'select' }
  | { type: 'ignore' };

/** True when a command consumes the key event (caller should `preventDefault`). */
export function isComboboxKeyHandled(command: ComboboxKeyCommand): boolean {
  return command.type !== 'ignore';
}

/**
 * The single source of truth for combobox keyboard behavior.
 *
 * Each binding used to hand-write this switch, and the same decisions drifted
 * apart — ArrowUp opened the list in vanilla but not in React/Angular, Enter
 * while closed selected a row in one binding and did nothing in another, and
 * the type-ahead modifier guard was copy-pasted three times. Anything about
 * *which key does what* belongs here; bindings only execute the returned
 * command (and supply `count` when dispatching `move`, which they know and
 * this module must not).
 */
export function comboboxKeyCommand(
  key: string,
  state: ComboboxState,
  target: ComboboxKeyTarget,
  modifiers: ComboboxKeyModifiers = {},
): ComboboxKeyCommand {
  if (key === 'Escape') {
    // Closing from the search box leaves focus on a removed element, so hand
    // it back to the trigger; from the trigger, focus is already there.
    return { type: 'close', restoreFocusToTrigger: target === 'search' };
  }

  if (!state.isOpen) {
    // Only the trigger can open the list. The search input does not exist while
    // closed, and letting it open (or navigate) would let a key reaching a
    // hidden element drive the widget.
    if (target === 'search') return { type: 'ignore' };
    if (key === 'ArrowDown' || key === 'ArrowUp' || key === 'Enter' || key === ' ') {
      return { type: 'open' };
    }
    // Type-ahead: a bare printable character opens the list with that
    // character pre-applied to the filter.
    if (
      key.length === 1 &&
      !modifiers.metaKey &&
      !modifiers.ctrlKey &&
      !modifiers.altKey
    ) {
      return { type: 'open', query: key };
    }
    return { type: 'ignore' };
  }

  switch (key) {
    case 'ArrowDown':
      return { type: 'move', direction: 'down' };
    case 'ArrowUp':
      return { type: 'move', direction: 'up' };
    case 'Enter':
      if (state.highlightedIndex >= 0) return { type: 'select' };
      // Nothing is highlighted: activating the trigger dismisses the list it
      // just opened, while the search box leaves the open list alone (Space
      // and typing must not be interpreted as a commit).
      return target === 'trigger'
        ? { type: 'close', restoreFocusToTrigger: false }
        : { type: 'ignore' };
    default:
      return { type: 'ignore' };
  }
}

/** The slice of a keyboard event the combobox consume policy touches. */
export interface ComboboxKeyEvent {
  preventDefault(): void;
  stopPropagation(): void;
}

/** Binding-supplied effects for each combobox command. Bindings own the
 *  mechanics (DOM writes, state dispatch, scroll-into-view); core owns
 *  which command fulfils which effect. */
export interface ComboboxCommandHandlers {
  open(query: string | undefined): void;
  close(restoreFocusToTrigger: boolean): void;
  move(direction: 'up' | 'down'): void;
  select(): void;
}

/**
 * Executes a command from `comboboxKeyCommand` against binding-supplied
 * handlers and owns the consume policy: a handled key gets preventDefault +
 * stopPropagation (a consumed key must not bubble to document-level
 * handlers such as a host page's modal), an unhandled key leaves the event
 * untouched. Returns whether the key was consumed.
 */
export function executeComboboxCommand(
  command: ComboboxKeyCommand,
  event: ComboboxKeyEvent,
  handlers: ComboboxCommandHandlers,
): boolean {
  if (!isComboboxKeyHandled(command)) return false;
  event.preventDefault();
  event.stopPropagation();
  switch (command.type) {
    case 'open':
      handlers.open(command.query);
      break;
    case 'close':
      handlers.close(command.restoreFocusToTrigger);
      break;
    case 'move':
      handlers.move(command.direction);
      break;
    case 'select':
      handlers.select();
      break;
  }
  return true;
}

export interface ComboboxFilterOptions {
  /**
   * When false (default), values match only on exact equality. When true,
   * values also participate in prefix/contains matching. Consumers whose
   * `value` is a short code should keep the default so a partial query
   * does not surface unrelated items whose code happens to start with it.
   */
  includeValuePrefixMatch?: boolean;
}

/**
 * Filters combobox items by label or value (case-insensitive).
 * - Label matches that start with the query are prioritized, then label
 *   matches that merely contain it.
 * - Values match exactly unless `includeValuePrefixMatch` is set, in which
 *   case values also match on prefix/contains.
 */
export function comboboxFilter<T extends ComboboxItem>(
  items: readonly T[],
  query: string,
  options: ComboboxFilterOptions = {},
): T[] {
  const term = (query ?? '').toLowerCase().trim();
  if (!term) return [...items];

  const { includeValuePrefixMatch = false } = options;

  const startsWith: T[] = [];
  const contains: T[] = [];

  for (const item of items) {
    const label = item.label.toLowerCase();
    const value = item.value.toLowerCase();
    const valuePrefix = includeValuePrefixMatch
      ? value.startsWith(term)
      : value === term;

    if (label.startsWith(term) || valuePrefix) {
      startsWith.push(item);
    } else if (label.includes(term) || (includeValuePrefixMatch && value.includes(term))) {
      contains.push(item);
    }
  }

  return [...startsWith, ...contains];
}

/** Copy functions for the result-count live region. Each binding supplies
 *  its own text surface: the generic vanilla widget announces
 *  "options found", the country bindings announce countries. */
export interface ComboboxStatusCopy {
  /** Copy announced when the filter matches nothing. */
  noResults(): string;
  /** Copy announcing a non-zero result count. */
  found(count: number): string;
}

/**
 * Text for the polite live region announcing filter results: the
 * no-results copy when nothing matches, otherwise the result-count
 * announcement. Pure — the open/closed gating stays with the bindings
 * (vanilla and Angular announce only while the list is open).
 */
export function comboboxStatusText(
  count: number,
  copy: ComboboxStatusCopy,
): string {
  return count === 0 ? copy.noResults() : copy.found(count);
}

/**
 * Margin left above an above-placement dropdown, so its top edge does not
 * touch the top of the viewport. Load-bearing for all three bindings —
 * change deliberately, not accidentally.
 */
/** Gap (px) between the panel and its anchor on either side. Single source
 *  of truth: the sheet no longer adds a margin of its own, so every binding
 *  gets the same distance. The floor is 5px (input-to-panel separation);
 *  this sits above it so both placements clear it by construction. */
const DROPDOWN_GAP = 8;
/** Distance kept from the viewport edges when clamping horizontally. */
const VIEWPORT_PADDING = 12;
/** Fallback panel width for anchors that supply none (legacy/test callers).
 *  Real anchors always carry a width — the field row, or the trigger when
 *  there is no row — so this never overrides a real anchor. */
const MIN_PANEL_WIDTH = 280;

export interface DropdownAnchor {
  top: number;
  bottom: number;
  /** Horizontal extent of the anchor (DOMRect carries both). Optional so
   *  height-only callers keep working; width then falls back to the min
   *  panel width. */
  left?: number;
  width?: number;
}

export interface DropdownPlacement {
  placement: 'above' | 'below';
  top: number;
  maxHeight: number;
  /** Viewport-clamped horizontal position and rendered width — bindings
   *  position with these, so clamp and width always agree. */
  left: number;
  width: number;
}

export interface DropdownPlacementOptions {
  /** Never flip above; clamp maxHeight to the space below the anchor. */
  forceBelow?: boolean;
  /** Viewport width for the horizontal clamp (bindings pass
   *  window.innerWidth; omitted = no horizontal clamp). */
  viewportWidth?: number;
  /** Fallback panel width for anchors that supply none. */
  minPanelWidth?: number;
  /** Distance kept from the viewport edges when clamping. */
  viewportPadding?: number;
}

/**
 * Resolves the anchor that dropdown placement is computed from. Vertical
 * extent comes from the trigger rect; horizontal extent comes from the
 * field row, so panel edges align with the field (label + trigger). Falls
 * back to the trigger's own rect when there is no row, or the row is
 * degenerate (zero width — jsdom, hostile hosts), so standalone comboboxes
 * keep their own geometry.
 */
export function resolveDropdownAnchor(
  triggerRect: DropdownAnchor,
  rowRect?: Pick<DropdownAnchor, 'left' | 'width'> | null,
): DropdownAnchor {
  const { top, bottom } = triggerRect;
  if (rowRect && (rowRect.width ?? 0) > 0) {
    return { top, bottom, left: rowRect.left, width: rowRect.width };
  }
  return { top, bottom, left: triggerRect.left, width: triggerRect.width };
}

/**
 * Computes where a dropdown should be positioned relative to its anchor:
 * below by default, flipped above when the space below can't hold it,
 * offset from the anchor by a fixed gap on either side, and clamped inside
 * the viewport horizontally at the anchor's width — the field row in every
 * binding; the 280 fallback applies only to anchors that carry no width.
 */
export function computeDropdownPlacement(
  anchor: DropdownAnchor,
  dropdownHeight: number,
  viewportHeight: number,
  options: DropdownPlacementOptions = {},
): DropdownPlacement {
  const padding = options.viewportPadding ?? VIEWPORT_PADDING;
  const viewportWidth = options.viewportWidth ?? Number.POSITIVE_INFINITY;
  const minPanelWidth = options.minPanelWidth ?? MIN_PANEL_WIDTH;

  // Horizontal: the anchor's width wins (the field row in every binding,
  // clamped to the viewport as a safety net). There is no floor — the row
  // is the width. The 280 fallback applies only to anchors that carry no
  // width at all.
  const usable = Math.max(0, viewportWidth - 2 * padding);
  const width = Math.min(
    usable,
    anchor.width !== undefined && anchor.width > 0
      ? anchor.width
      : minPanelWidth,
  );
  const left = Math.min(
    Math.max(anchor.left ?? padding, padding),
    Math.max(padding, viewportWidth - width - padding),
  );

  const spaceBelow = viewportHeight - anchor.bottom;
  const spaceAbove = anchor.top;

  if (
    !options.forceBelow &&
    spaceBelow - DROPDOWN_GAP < dropdownHeight &&
    spaceAbove > spaceBelow
  ) {
    const maxHeight = Math.max(
      0,
      Math.min(dropdownHeight, spaceAbove - DROPDOWN_GAP),
    );
    return {
      placement: 'above',
      // Derived from the gap-bounded maxHeight, so top lands at 0-or-more
      // on its own and the panel bottom always sits DROPDOWN_GAP clear of
      // the anchor — no viewport-padding clamp that could crowd it.
      top: anchor.top - DROPDOWN_GAP - maxHeight,
      maxHeight,
      left,
      width,
    };
  }

  return {
    placement: 'below',
    top: anchor.bottom + DROPDOWN_GAP,
    // Never taller than the space that actually exists below the anchor:
    // an unclamped list would run past the bottom of the viewport (the
    // dropdown is position:fixed, so nothing clips it back).
    maxHeight: Math.max(0, Math.min(dropdownHeight, spaceBelow - DROPDOWN_GAP)),
    left,
    width,
  };
}
