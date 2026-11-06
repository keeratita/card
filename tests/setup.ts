// Import Angular compiler for JIT compilation
import '@angular/compiler';

// jsdom 31 understands the `popover` attribute (a closed popover gets
// computed `display: none`, so its descendants are not focusable) but does
// not yet implement the Popover API — `showPopover` is missing entirely.
// The React country-autocomplete feature-detects `showPopover`, so without
// this polyfill its dropdown can never "open" in tests and focus never lands
// inside it. Emulate just the API surface the component relies on: opening
// restores visibility and a `toggle` event fires, mirroring the browser.
// Note: the polyfill is feature-detected at load time. If a future jsdom
// ships the native Popover API these tests run against the real (stricter)
// implementation — triage any resulting focus-suite drift as an upgrade
// artifact, not flakiness.
if (
  typeof HTMLElement !== 'undefined' &&
  typeof (HTMLElement.prototype as Partial<HTMLElement>).showPopover !==
    'function'
) {
  const isOpen = (el: HTMLElement): boolean =>
    el.getAttribute('data-popover-open') === 'true';

  const dispatchToggle = (el: HTMLElement, newState: string): void => {
    const event = new Event('toggle');
    Object.assign(event, { newState });
    el.dispatchEvent(event);
  };

  Object.assign(HTMLElement.prototype, {
    showPopover(this: HTMLElement): void {
      if (this.getAttribute('popover') === null) {
        throw new DOMException(
          'The element does not have a popover attribute',
          'NotSupportedError',
        );
      }
      if (isOpen(this)) return;
      // Native invariant: at most one popover may be "showing" — the browser
      // light-dismisses the previous one. Mirror it, otherwise a regression
      // that drops a close path would grow two open dropdowns with the
      // suite still green.
      document
        .querySelectorAll<HTMLElement>('[data-popover-open="true"]')
        .forEach((other) => {
          if (other !== this) other.hidePopover();
        });
      this.setAttribute('data-popover-open', 'true');
      // Undo jsdom's closed-popover `display: none` gate.
      this.style.display = 'block';
      dispatchToggle(this, 'open');
    },
    hidePopover(this: HTMLElement): void {
      if (this.getAttribute('popover') === null) {
        throw new DOMException(
          'The element does not have a popover attribute',
          'NotSupportedError',
        );
      }
      if (!isOpen(this)) return;
      this.removeAttribute('data-popover-open');
      this.style.display = 'none';
      dispatchToggle(this, 'closed');
    },
  });
}

// Mock scrollIntoView for jsdom
if (typeof Element !== 'undefined') {
  Element.prototype.scrollIntoView = function () {
    // No-op for testing
  };
}

// Mock getBoundingClientRect for more accurate tests
if (typeof Element !== 'undefined') {
  const originalGetBoundingClientRect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const rect = originalGetBoundingClientRect.call(this);
    // Return a mock rect if the element doesn't have layout
    if (rect.width === 0 && rect.height === 0) {
      return {
        x: 0,
        y: 0,
        top: 0,
        bottom: 40,
        left: 0,
        right: 200,
        width: 200,
        height: 40,
        toJSON: () => '{}'
      };
    }
    return rect;
  };
}