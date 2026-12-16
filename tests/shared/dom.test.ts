import { describe, it, expect, afterEach } from 'vitest';
import { nextDomId, resolveContainer } from '../../src/shared/dom';

describe('shared/dom', () => {
  describe('nextDomId', () => {
    it('numbers ids per prefix, independently', () => {
      const first = nextDomId('test-widget-a');
      const other = nextDomId('test-widget-b');
      const second = nextDomId('test-widget-a');
      expect(first).toBe('test-widget-a-1');
      expect(other).toBe('test-widget-b-1');
      expect(second).toBe('test-widget-a-2');
    });
  });

  describe('resolveContainer', () => {
    afterEach(() => {
      document.body.innerHTML = '';
    });

    it('passes an element through unchanged', () => {
      const el = document.createElement('div');
      expect(resolveContainer(el)).toBe(el);
    });

    it('resolves a CSS selector to its element', () => {
      document.body.innerHTML = '<div id="dom-host"></div>';
      expect(resolveContainer('#dom-host')).toBe(
        document.getElementById('dom-host'),
      );
    });

    it('throws when the selector matches nothing', () => {
      expect(() => resolveContainer('#dom-missing')).toThrow(
        'Container element not found: #dom-missing',
      );
    });
  });
});
