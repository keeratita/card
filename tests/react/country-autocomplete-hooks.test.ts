import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, fireEvent } from '@testing-library/react';
import {
  useClickOutsideClose,
  useDropdownPosition,
  useEscapeClose,
  useFocusSearchOnOpen,
  usePopoverSync,
  usePopoverToggleSync,
  useRepositionOnScrollResize,
  useScrollHighlightIntoView,
} from '../../src/react/country-autocomplete-hooks';

// The setup polyfills the Popover API with `data-popover-open` state, which
// jsdom's `:popover-open` matcher cannot see (it always answers false), so
// tests exercising the hide branch mock `matches` per element.

function createPopover(): HTMLDivElement {
  const popover = document.createElement('div');
  popover.setAttribute('popover', 'auto');
  document.body.append(popover);
  return popover;
}

function createWidget(): {
  container: HTMLDivElement;
  input: HTMLInputElement;
} {
  const container = document.createElement('div');
  const input = document.createElement('input');
  container.append(input);
  document.body.append(container);
  return { container, input };
}

function createList(rowCount: number): {
  list: HTMLUListElement;
  rows: HTMLElement[];
} {
  const list = document.createElement('ul');
  const rows: HTMLElement[] = [];
  for (let i = 0; i < rowCount; i++) {
    const row = document.createElement('li');
    row.className = 'country-autocomplete-item';
    list.append(row);
    rows.push(row);
  }
  document.body.append(list);
  return { list, rows };
}

function toggleEvent(newState: string): Event {
  // jsdom has no ToggleEvent; mirror the polyfill's event shape.
  const event = new Event('toggle');
  Object.assign(event, { newState });
  return event;
}

function stubRect(el: Element, rect: Partial<DOMRect>): void {
  el.getBoundingClientRect = () =>
    ({
      top: 0,
      left: 0,
      bottom: 0,
      right: 0,
      width: 0,
      height: 0,
      x: 0,
      y: 0,
      toJSON: () => ({}),
      ...rect,
    }) as DOMRect;
}

/** Captures rAF callbacks into a queue so frames flush deterministically. */
function queueAnimationFrame(): FrameRequestCallback[] {
  const frames: FrameRequestCallback[] = [];
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
    frames.push(cb);
    return frames.length;
  });
  return frames;
}

describe('country-autocomplete hooks', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  describe('usePopoverSync', () => {
    it('shows the popover when the widget opens', () => {
      const popover = createPopover();
      renderHook(() => usePopoverSync({ current: popover }, true));
      // The setup polyfill records the open state as `data-popover-open`.
      expect(popover.hasAttribute('data-popover-open')).toBe(true);
    });

    it('does not show an already-open popover', () => {
      const popover = createPopover();
      popover.showPopover();
      vi.spyOn(popover, 'matches').mockReturnValue(true);
      const showSpy = vi.spyOn(popover, 'showPopover');
      renderHook(() => usePopoverSync({ current: popover }, true));
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('hides an open popover when the widget closes', () => {
      const popover = createPopover();
      popover.showPopover();
      // jsdom's `:popover-open` matcher cannot see the polyfill's open
      // state; fake the selector so the hook's hide branch runs.
      vi.spyOn(popover, 'matches').mockReturnValue(true);
      renderHook(() => usePopoverSync({ current: popover }, false));
      expect(popover.hasAttribute('data-popover-open')).toBe(false);
    });

    it('skips hiding when hidePopover is unavailable', () => {
      const popover = createPopover();
      popover.showPopover();
      Object.defineProperty(popover, 'hidePopover', {
        value: undefined,
        configurable: true,
      });
      vi.spyOn(popover, 'matches').mockReturnValue(true);
      renderHook(() => usePopoverSync({ current: popover }, false));
      // Feature detection must skip the call instead of throwing.
      expect(popover.hasAttribute('data-popover-open')).toBe(true);
    });

    it('skips showing when showPopover is unavailable', () => {
      const popover = createPopover();
      Object.defineProperty(popover, 'showPopover', {
        value: undefined,
        configurable: true,
      });
      renderHook(() => usePopoverSync({ current: popover }, true));
      expect(popover.hasAttribute('data-popover-open')).toBe(false);
    });

    it('does not show the popover while it itself has focus', () => {
      const popover = createPopover();
      // A closed popover is display:none (unfocusable); show it first so the
      // focus check can actually land on it.
      popover.showPopover();
      popover.setAttribute('tabindex', '-1');
      popover.focus();
      expect(document.activeElement).toBe(popover);
      const showSpy = vi.spyOn(popover, 'showPopover');
      renderHook(() => usePopoverSync({ current: popover }, true));
      expect(showSpy).not.toHaveBeenCalled();
    });

    it('does nothing when the popover is not mounted', () => {
      renderHook(() => usePopoverSync({ current: null }, true));
    });

    it('swallows InvalidStateError from the popover API', () => {
      const popover = createPopover();
      const showSpy = vi
        .spyOn(popover, 'showPopover')
        .mockImplementation(() => {
          throw new DOMException('conflict', 'InvalidStateError');
        });
      renderHook(() => usePopoverSync({ current: popover }, true));
      expect(showSpy).toHaveBeenCalled();
    });

    it('swallows NotSupportedError from the popover API', () => {
      const popover = createPopover();
      vi.spyOn(popover, 'showPopover').mockImplementation(() => {
        throw new DOMException('unsupported', 'NotSupportedError');
      });
      renderHook(() => usePopoverSync({ current: popover }, true));
    });

    it('rethrows DOMExceptions it does not recognise', () => {
      const popover = createPopover();
      vi.spyOn(popover, 'showPopover').mockImplementation(() => {
        throw new DOMException('something else', 'AbortError');
      });
      expect(() =>
        renderHook(() => usePopoverSync({ current: popover }, true)),
      ).toThrow('something else');
    });

    it('rethrows errors that are not DOMExceptions', () => {
      const popover = createPopover();
      vi.spyOn(popover, 'showPopover').mockImplementation(() => {
        throw new Error('boom');
      });
      expect(() =>
        renderHook(() => usePopoverSync({ current: popover }, true)),
      ).toThrow('boom');
    });
  });

  describe('usePopoverToggleSync', () => {
    it('dispatches open when the UA opens the popover against React state', () => {
      const popover = createPopover();
      const dispatch = vi.fn();
      renderHook(() =>
        usePopoverToggleSync({ current: popover }, false, dispatch),
      );
      fireEvent(popover, toggleEvent('open'));
      expect(dispatch).toHaveBeenCalledWith({ type: 'open' });
    });

    it('dispatches close when the UA dismisses the popover against React state', () => {
      const popover = createPopover();
      const dispatch = vi.fn();
      renderHook(() =>
        usePopoverToggleSync({ current: popover }, true, dispatch),
      );
      fireEvent(popover, toggleEvent('closed'));
      expect(dispatch).toHaveBeenCalledWith({ type: 'close' });
    });

    it('ignores toggle events that match the current state', () => {
      const dispatch = vi.fn();
      const openPopover = createPopover();
      const { unmount: unmountOpen } = renderHook(() =>
        usePopoverToggleSync({ current: openPopover }, true, dispatch),
      );
      fireEvent(openPopover, toggleEvent('open'));
      unmountOpen();

      const closedPopover = createPopover();
      renderHook(() =>
        usePopoverToggleSync({ current: closedPopover }, false, dispatch),
      );
      fireEvent(closedPopover, toggleEvent('closed'));

      expect(dispatch).not.toHaveBeenCalled();
    });

    it('removes the toggle listener on unmount', () => {
      const popover = createPopover();
      const dispatch = vi.fn();
      const { unmount } = renderHook(() =>
        usePopoverToggleSync({ current: popover }, false, dispatch),
      );
      unmount();
      fireEvent(popover, toggleEvent('open'));
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('does nothing when the popover is not mounted', () => {
      const dispatch = vi.fn();
      renderHook(() =>
        usePopoverToggleSync({ current: null }, false, dispatch),
      );
    });
  });

  describe('useClickOutsideClose', () => {
    it('closes and returns focus to the trigger when focus sat inside', () => {
      const { container, input } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useClickOutsideClose(
          { current: container },
          { current: input },
          dispatch,
          true,
        ),
      );
      input.focus();
      const outside = document.createElement('div');
      document.body.append(outside);
      fireEvent.mouseDown(outside);
      expect(dispatch).toHaveBeenCalledWith({ type: 'close' });
      expect(document.activeElement).toBe(input);
    });

    it('closes without moving focus when nothing inside was focused', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useClickOutsideClose(
          { current: container },
          { current: null },
          dispatch,
          true,
        ),
      );
      const other = document.createElement('button');
      document.body.append(other);
      other.focus();
      const outside = document.createElement('div');
      document.body.append(outside);
      fireEvent.mouseDown(outside);
      expect(dispatch).toHaveBeenCalledWith({ type: 'close' });
      expect(document.activeElement).toBe(other);
    });

    it('ignores clicks inside the widget', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useClickOutsideClose(
          { current: container },
          { current: null },
          dispatch,
          true,
        ),
      );
      fireEvent.mouseDown(container);
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('does not listen while the dropdown is closed', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useClickOutsideClose(
          { current: container },
          { current: null },
          dispatch,
          false,
        ),
      );
      const outside = document.createElement('div');
      document.body.append(outside);
      fireEvent.mouseDown(outside);
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('removes the mousedown listener on unmount', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      const { unmount } = renderHook(() =>
        useClickOutsideClose(
          { current: container },
          { current: null },
          dispatch,
          true,
        ),
      );
      unmount();
      const outside = document.createElement('div');
      document.body.append(outside);
      fireEvent.mouseDown(outside);
      expect(dispatch).not.toHaveBeenCalled();
    });
  });

  describe('useEscapeClose', () => {
    it('closes and restores focus on Escape', () => {
      const { container, input } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useEscapeClose({ current: container }, { current: input }, dispatch, true),
      );
      input.focus();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(dispatch).toHaveBeenCalledWith({ type: 'close' });
      expect(document.activeElement).toBe(input);
    });

    it('closes without moving focus when nothing inside was focused', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useEscapeClose({ current: container }, { current: null }, dispatch, true),
      );
      const other = document.createElement('button');
      document.body.append(other);
      other.focus();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(dispatch).toHaveBeenCalledWith({ type: 'close' });
      expect(document.activeElement).toBe(other);
    });

    it('ignores an Escape an ancestor already consumed', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useEscapeClose({ current: container }, { current: null }, dispatch, true),
      );
      const event = new KeyboardEvent('keydown', {
        key: 'Escape',
        cancelable: true,
        bubbles: true,
      });
      event.preventDefault();
      document.dispatchEvent(event);
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('ignores other keys', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useEscapeClose({ current: container }, { current: null }, dispatch, true),
      );
      fireEvent.keyDown(document, { key: 'a' });
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('does not listen while the dropdown is closed', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      renderHook(() =>
        useEscapeClose({ current: container }, { current: null }, dispatch, false),
      );
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(dispatch).not.toHaveBeenCalled();
    });

    it('removes the keydown listener on unmount', () => {
      const { container } = createWidget();
      const dispatch = vi.fn();
      const { unmount } = renderHook(() =>
        useEscapeClose({ current: container }, { current: null }, dispatch, true),
      );
      unmount();
      fireEvent.keyDown(document, { key: 'Escape' });
      expect(dispatch).not.toHaveBeenCalled();
    });
  });

  describe('useDropdownPosition', () => {
    it('does nothing when the trigger input is not mounted', () => {
      const { result } = renderHook(() => useDropdownPosition({ current: null }));
      expect(result.current.dropdownPosition).toBeNull();
      act(() => {
        result.current.updatePosition();
      });
      expect(result.current.dropdownPosition).toBeNull();
    });

    it('places the dropdown below the trigger', () => {
      const input = document.createElement('input');
      document.body.append(input);
      stubRect(input, { top: 100, bottom: 140, left: 0, width: 320 });
      vi.stubGlobal('innerHeight', 800);
      vi.stubGlobal('innerWidth', 1024);
      const { result } = renderHook(() => useDropdownPosition({ current: input }));
      act(() => {
        result.current.updatePosition();
      });
      // 8px anchor gap below the trigger; 320px anchor width clamped to the
      // viewport with the 12px edge padding.
      expect(result.current.dropdownPosition).toEqual({
        top: 148,
        left: 12,
        width: 320,
        maxHeight: 300,
      });
    });

    it('extends the anchor horizontally to the field row when one exists', () => {
      const row = document.createElement('div');
      row.className = 'ios-input-row';
      const input = document.createElement('input');
      row.append(input);
      document.body.append(row);
      stubRect(input, { top: 100, bottom: 140, left: 0, width: 320 });
      stubRect(row, { top: 96, bottom: 144, left: 50, width: 400 });
      vi.stubGlobal('innerHeight', 800);
      vi.stubGlobal('innerWidth', 1024);
      const { result } = renderHook(() => useDropdownPosition({ current: input }));
      act(() => {
        result.current.updatePosition();
      });
      // Vertical extent stays the trigger's; horizontal extent becomes the
      // row's, so the panel edges align with the field.
      expect(result.current.dropdownPosition).toEqual({
        top: 148,
        left: 50,
        width: 400,
        maxHeight: 300,
      });
    });
  });

  describe('useRepositionOnScrollResize', () => {
    it('repositions on scroll (coalesced to a frame) and on resize', () => {
      const updatePosition = vi.fn();
      const frames = queueAnimationFrame();
      renderHook(() => useRepositionOnScrollResize(true, updatePosition));

      window.dispatchEvent(new Event('scroll'));
      // Scroll updates wait for a frame; at most one stays pending.
      expect(updatePosition).not.toHaveBeenCalled();
      act(() => {
        frames.forEach((cb) => cb(0));
      });
      expect(updatePosition).toHaveBeenCalledTimes(1);

      window.dispatchEvent(new Event('resize'));
      expect(updatePosition).toHaveBeenCalledTimes(2);
    });

    it('does not listen while the dropdown is closed', () => {
      const updatePosition = vi.fn();
      renderHook(() => useRepositionOnScrollResize(false, updatePosition));
      window.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));
      expect(updatePosition).not.toHaveBeenCalled();
    });

    it('removes the scroll and resize listeners on unmount', () => {
      const updatePosition = vi.fn();
      const { unmount } = renderHook(() =>
        useRepositionOnScrollResize(true, updatePosition),
      );
      unmount();
      window.dispatchEvent(new Event('scroll'));
      window.dispatchEvent(new Event('resize'));
      expect(updatePosition).not.toHaveBeenCalled();
    });
  });

  describe('useFocusSearchOnOpen', () => {
    it('focuses the search input on the next frame when the dropdown opens', () => {
      const frames = queueAnimationFrame();
      const search = document.createElement('input');
      document.body.append(search);
      renderHook(() => useFocusSearchOnOpen(true, { current: search }));
      expect(frames).toHaveLength(1);
      frames.forEach((cb) => cb(0));
      expect(document.activeElement).toBe(search);
    });

    it('does nothing while the dropdown is closed', () => {
      const frames = queueAnimationFrame();
      renderHook(() => useFocusSearchOnOpen(false, { current: null }));
      expect(frames).toHaveLength(0);
    });

    it('does nothing when the search input is not mounted', () => {
      const frames = queueAnimationFrame();
      renderHook(() => useFocusSearchOnOpen(true, { current: null }));
      expect(frames).toHaveLength(0);
    });

    it('skips the focus when the input is gone by the time the frame runs', () => {
      const frames = queueAnimationFrame();
      const search = document.createElement('input');
      document.body.append(search);
      const focusSpy = vi.spyOn(search, 'focus');
      const searchRef: { current: HTMLInputElement | null } = { current: search };
      renderHook(() => useFocusSearchOnOpen(true, searchRef));
      expect(frames).toHaveLength(1);
      searchRef.current = null;
      frames.forEach((cb) => cb(0));
      expect(focusSpy).not.toHaveBeenCalled();
    });
  });

  describe('useScrollHighlightIntoView', () => {
    it('scrolls the highlighted row into view', () => {
      const { list, rows } = createList(3);
      const spy = vi.spyOn(rows[1], 'scrollIntoView');
      renderHook(() => useScrollHighlightIntoView({ current: list }, 1));
      expect(spy).toHaveBeenCalledWith({ block: 'nearest' });
    });

    it('follows the highlight across rerenders', () => {
      const { list, rows } = createList(3);
      const spies = rows.map((row) => vi.spyOn(row, 'scrollIntoView'));
      const { rerender } = renderHook(
        ({ index }: { index: number }) =>
          useScrollHighlightIntoView({ current: list }, index),
        { initialProps: { index: 0 } },
      );
      expect(spies[0]).toHaveBeenCalledTimes(1);
      rerender({ index: 2 });
      expect(spies[2]).toHaveBeenCalledTimes(1);
    });

    it('does nothing for a negative highlight', () => {
      const { list, rows } = createList(3);
      const spies = rows.map((row) => vi.spyOn(row, 'scrollIntoView'));
      renderHook(() => useScrollHighlightIntoView({ current: list }, -1));
      spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
    });

    it('does nothing when the highlighted row is not rendered', () => {
      const { list, rows } = createList(2);
      const spies = rows.map((row) => vi.spyOn(row, 'scrollIntoView'));
      renderHook(() => useScrollHighlightIntoView({ current: list }, 5));
      spies.forEach((spy) => expect(spy).not.toHaveBeenCalled());
    });

    it('does nothing when the list ref is not mounted', () => {
      renderHook(() => useScrollHighlightIntoView({ current: null }, 0));
    });
  });
});
