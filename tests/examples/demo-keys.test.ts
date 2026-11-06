/**
 * The ⚙️ API Keys menu in every demo reads/writes one shared localStorage
 * contract (`@keeratita/card-demo-keys` = `{ stripe, omise }`). The logic
 * lives in two identical copies — examples/react and examples/angular each
 * ship their own demo-keys.ts so the examples stay independent builds.
 * These tests run the whole suite against BOTH copies (they must behave
 * identically) plus cross-copy assertions that pin the storage contract
 * itself: a key saved by one demo must be picked up by the others.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import * as reactDemoKeys from '../../examples/react/src/shared/demo-keys';
import * as angularDemoKeys from '../../examples/angular/src/shared/demo-keys';

// The storage key is deliberately hardcoded here rather than imported:
// it is the cross-demo contract, so the test states the contract and
// fails if either copy ever drifts from it.
const STORAGE = '@keeratita/card-demo-keys';

const COPIES = [
  ['React', reactDemoKeys],
  ['Angular', angularDemoKeys],
] as const;

describe('examples demo-keys (shared storage contract)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  describe.each(COPIES)('%s copy', (_name, mod) => {
    it('loads an empty object when nothing is stored', () => {
      expect(mod.loadDemoKeys()).toEqual({});
    });

    it('loads an empty object for corrupt or non-object JSON', () => {
      localStorage.setItem(STORAGE, 'not json {');
      expect(mod.loadDemoKeys()).toEqual({});
      localStorage.setItem(STORAGE, 'null');
      expect(mod.loadDemoKeys()).toEqual({});
    });

    it('round-trips saved keys through loadDemoKeys', () => {
      mod.saveDemoKeys('pk_test_abc', 'pkey_test_def');
      expect(mod.loadDemoKeys()).toEqual({
        stripe: 'pk_test_abc',
        omise: 'pkey_test_def',
      });
    });

    it('trims keys when saving and reading', () => {
      mod.saveDemoKeys('  pk_test_padded  ', '\tpkey_test_tabbed\n');
      expect(mod.loadDemoKeys()).toEqual({
        stripe: 'pk_test_padded',
        omise: 'pkey_test_tabbed',
      });
      expect(mod.readDemoKey('  pk_x  ')).toBe('pk_x');
      expect(mod.readDemoKey(undefined)).toBe('');
      expect(mod.readDemoKey(null)).toBe('');
    });

    it('accepts public prefixes and empty fields in validateDemoKeys', () => {
      expect(mod.validateDemoKeys('', '')).toBeNull();
      expect(mod.validateDemoKeys('pk_test_1', 'pkey_test_2')).toBeNull();
    });

    it('rejects a secret or malformed Stripe key with a pk_ message', () => {
      expect(mod.validateDemoKeys('sk_live_123', '')).toMatch(/pk_/);
      expect(mod.validateDemoKeys('random', '')).toMatch(/publishable/);
    });

    it('rejects a secret or malformed Omise key with a pkey_ message', () => {
      expect(mod.validateDemoKeys('', 'skey_123')).toMatch(/pkey_/);
      expect(mod.validateDemoKeys('', 'sk_live_wrong_place')).toMatch(/pkey_/);
    });

    it('clears the storage entry', () => {
      mod.saveDemoKeys('pk_test_a', 'pkey_test_b');
      mod.clearDemoKeys();
      expect(localStorage.getItem(STORAGE)).toBeNull();
      expect(mod.loadDemoKeys()).toEqual({});
    });

    it('reports hasCustomDemoKeys only for non-whitespace keys', () => {
      expect(mod.hasCustomDemoKeys()).toBe(false);
      mod.saveDemoKeys('   ', '');
      expect(mod.hasCustomDemoKeys()).toBe(false);
      mod.saveDemoKeys('', 'pkey_test_real');
      expect(mod.hasCustomDemoKeys()).toBe(true);
    });
  });

  describe('cross-copy contract', () => {
    it('keys saved by the React copy are visible to the Angular copy', () => {
      reactDemoKeys.saveDemoKeys(' pk_from_react ', '');
      expect(angularDemoKeys.loadDemoKeys()).toEqual({
        stripe: 'pk_from_react',
        omise: '',
      });
      expect(angularDemoKeys.hasCustomDemoKeys()).toBe(true);
    });

    it('keys saved by the Angular copy are visible to the React copy', () => {
      angularDemoKeys.saveDemoKeys('', 'pkey_from_angular');
      expect(reactDemoKeys.loadDemoKeys()).toEqual({
        stripe: '',
        omise: 'pkey_from_angular',
      });
      expect(reactDemoKeys.hasCustomDemoKeys()).toBe(true);
    });

    it('the two copies are behaviourally identical modules', () => {
      // The examples duplicate the file on purpose; this guards drift.
      expect(Object.keys(reactDemoKeys).sort()).toEqual(
        Object.keys(angularDemoKeys).sort(),
      );
      reactDemoKeys.saveDemoKeys('pk_parity', 'pkey_parity');
      expect(angularDemoKeys.loadDemoKeys()).toEqual(
        reactDemoKeys.loadDemoKeys(),
      );
      expect(
        angularDemoKeys.validateDemoKeys('sk_bad', 'skey_bad'),
      ).toBe(reactDemoKeys.validateDemoKeys('sk_bad', 'skey_bad'));
    });
  });
});
