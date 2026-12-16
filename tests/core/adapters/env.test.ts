import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  currentLocation,
  isAbortError,
} from '../../../src/core/adapters/env';

describe('Adapter env seam', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('currentLocation', () => {
    it('returns undefined outside a browser environment', () => {
      vi.stubGlobal('window', undefined);
      expect(currentLocation()).toBeUndefined();
    });

    it('returns the page location inside a browser', () => {
      vi.stubGlobal('location', {
        protocol: 'https:',
        hostname: 'checkout.example',
      });
      expect(currentLocation()).toEqual({
        protocol: 'https:',
        hostname: 'checkout.example',
      });
    });
  });

  describe('isAbortError', () => {
    it('recognizes a DOMException AbortError', () => {
      expect(isAbortError(new DOMException('aborted', 'AbortError'))).toBe(
        true,
      );
    });

    it('rejects DOMExceptions with a different name', () => {
      expect(
        isAbortError(new DOMException('denied', 'NotAllowedError')),
      ).toBe(false);
    });

    it('rejects plain errors and non-error values', () => {
      expect(isAbortError(new Error('boom'))).toBe(false);
      expect(isAbortError('string failure')).toBe(false);
    });
  });
});
