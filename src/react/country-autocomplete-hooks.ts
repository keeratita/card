import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, RefObject } from 'react';
import { computeDropdownPlacement, resolveDropdownAnchor } from '../core/form';
import type { ComboboxAction } from '../core/form';
import { createRafCoalescer } from '../shared/raf-coalesce';
import { focusWasInsideList, isOutsideClick } from '../shared/outside-click';
import { DROPDOWN_DEFAULT_MAX_HEIGHT } from '../core/constants';

/** Fixed-position geometry a dropdown panel is placed at. */
export interface DropdownPosition {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
}

/**
 * Effect blocks lifted out of `CountryAutocomplete`, one hook per block.
 * Each hook reproduces its component effect exactly — same body, same
 * dependency array — with the refs, the combobox dispatch, and the open
 * state passed in by the component. Do not "improve" a dependency array
 * here without changing the component's behavior in lockstep.
 */

/**
 * Sync isOpen state with popover show/hide. Feature-detect the popover
 * API and only swallow the known DOMExceptions, so genuine programming
 * errors (state/DOM desync) reach the integrator's error boundary
 * instead of being silently erased.
 */
export function usePopoverSync(
  popoverRef: RefObject<HTMLDivElement | null>,
  isOpen: boolean,
): void {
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
}

/**
 * Listen to popover toggle events to sync state back to React (e.g. on
 * click-outside or Escape).
 */
export function usePopoverToggleSync(
  popoverRef: RefObject<HTMLDivElement | null>,
  isOpen: boolean,
  dispatch: Dispatch<ComboboxAction>,
): void {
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
}

/**
 * Handle click outside to close dropdown (Fallback for jsdom/older
 * browsers).
 */
export function useClickOutsideClose(
  containerRef: RefObject<HTMLDivElement | null>,
  inputRef: RefObject<HTMLInputElement | null>,
  dispatch: Dispatch<ComboboxAction>,
  isOpen: boolean,
): void {
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      // The dropdown lives inside the container, so the container alone is
      // the protected region. Same rule as the other bindings: if focus was
      // inside the list, it must land back on the trigger instead of <body>.
      if (isOutsideClick(event.target as Node, [containerRef.current])) {
        const focusWasInside = focusWasInsideList(
          [containerRef.current],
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
}

/**
 * Handle ESC key to close dropdown (Fallback for jsdom/older browsers).
 */
export function useEscapeClose(
  containerRef: RefObject<HTMLDivElement | null>,
  inputRef: RefObject<HTMLInputElement | null>,
  dispatch: Dispatch<ComboboxAction>,
  isOpen: boolean,
): void {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        // Respect an ancestor that already handled Escape (host-app modal,
        // dialog): a consumed event must not also dismiss this list.
        // Same rule as the key-map path and click-outside: focus that sat
        // inside the list (e.g. on a highlighted row reached by Tab) must
        // land back on the trigger instead of dropping to <body>.
        const focusWasInside = focusWasInsideList(
          [containerRef.current],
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
}

/**
 * Calculate and set dropdown position when it opens. Returns the position
 * state plus the updater the open/scroll/resize paths share.
 */
export function useDropdownPosition(
  inputRef: RefObject<HTMLInputElement | null>,
): { dropdownPosition: DropdownPosition | null; updatePosition: () => void } {
  const [dropdownPosition, setDropdownPosition] =
    useState<DropdownPosition | null>(null);

  const updatePosition = useCallback(() => {
    if (!inputRef.current) return;

    const rect = inputRef.current.getBoundingClientRect();
    const rowRect =
      inputRef.current.closest('.ios-input-row')?.getBoundingClientRect();
    const anchor = resolveDropdownAnchor(rect, rowRect);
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

  return { dropdownPosition, updatePosition };
}

/**
 * Reposition on scroll/resize - use passive listeners and throttle position
 * updates.
 */
export function useRepositionOnScrollResize(
  isOpen: boolean,
  updatePosition: () => void,
): void {
  useEffect(() => {
    if (!isOpen) return;

    const coalesceReposition = createRafCoalescer(updatePosition);
    const handleScroll = () => coalesceReposition();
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
}

/**
 * Focus search input when dropdown opens.
 */
export function useFocusSearchOnOpen(
  isOpen: boolean,
  searchInputRef: RefObject<HTMLInputElement | null>,
): void {
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      // Use requestAnimationFrame to ensure DOM is ready
      requestAnimationFrame(() => {
        searchInputRef.current?.focus();
      });
    }
  }, [isOpen]);
}

/**
 * Scroll the highlighted item into view on navigation.
 */
export function useScrollHighlightIntoView(
  listRef: RefObject<HTMLUListElement | null>,
  highlightedIndex: number,
): void {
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
}
