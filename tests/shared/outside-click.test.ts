import { describe, it, expect, afterEach } from 'vitest';
import {
  isOutsideClick,
  focusWasInsideList,
} from '../../src/shared/outside-click';

describe('shared/outside-click', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  function mount(): HTMLElement {
    const el = document.createElement('div');
    document.body.appendChild(el);
    return el;
  }

  describe('isOutsideClick', () => {
    it('reports a click inside the region as not outside', () => {
      const container = mount();
      const inside = document.createElement('span');
      container.appendChild(inside);

      expect(isOutsideClick(inside, [container])).toBe(false);
    });

    it('reports a click inside the dropdown panel as not outside', () => {
      const container = mount();
      const panel = mount();
      const inside = document.createElement('span');
      panel.appendChild(inside);

      expect(isOutsideClick(inside, [container, panel])).toBe(false);
    });

    it('reports a click outside every region as outside', () => {
      const container = mount();
      const panel = mount();
      const outside = document.createElement('span');
      document.body.appendChild(outside);

      expect(isOutsideClick(outside, [container, panel])).toBe(true);
    });

    it('skips nullish regions but still protects the mounted ones', () => {
      const container = mount();
      const inside = document.createElement('span');
      container.appendChild(inside);
      const outside = document.createElement('span');
      document.body.appendChild(outside);

      expect(isOutsideClick(inside, [undefined, container, null])).toBe(
        false,
      );
      expect(isOutsideClick(outside, [undefined, container, null])).toBe(
        true,
      );
    });

    it('never reports outside when no region is mounted', () => {
      const outside = document.createElement('span');
      document.body.appendChild(outside);

      expect(isOutsideClick(outside, [null, undefined])).toBe(false);
      expect(isOutsideClick(outside, [])).toBe(false);
    });
  });

  describe('focusWasInsideList', () => {
    it('reports focus inside a region as inside the list', () => {
      const container = mount();
      const search = document.createElement('input');
      container.appendChild(search);
      search.focus();

      expect(focusWasInsideList([container], document.activeElement)).toBe(
        true,
      );
    });

    it('reports focus outside every region as not inside', () => {
      const container = mount();
      const trigger = document.createElement('input');
      document.body.appendChild(trigger);
      trigger.focus();

      expect(focusWasInsideList([container], document.activeElement)).toBe(
        false,
      );
    });

    it('treats nullish regions as never matching', () => {
      const container = mount();
      const search = document.createElement('input');
      container.appendChild(search);
      search.focus();

      expect(
        focusWasInsideList([null, undefined], document.activeElement),
      ).toBe(false);
      expect(focusWasInsideList([], document.activeElement)).toBe(false);
    });

    it('treats a null active element as not inside', () => {
      const container = mount();
      expect(focusWasInsideList([container], null)).toBe(false);
    });
  });
});
