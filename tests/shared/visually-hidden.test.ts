import { describe, it, expect } from 'vitest';
import {
  VISUALLY_HIDDEN_STYLE,
  VISUALLY_HIDDEN_CSS,
} from '../../src/shared/visually-hidden';

describe('shared/visually-hidden', () => {
  // The byte-exact recipe the vanilla and Angular bindings inlined before
  // the refactor: any change here changes rendered DOM output in every
  // binding, so treat edits as deliberate behavior changes.
  const LEGACY_CSS =
    'position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0';

  it('serializes to the exact SR-only recipe every binding renders', () => {
    expect(VISUALLY_HIDDEN_CSS).toBe(LEGACY_CSS);
  });

  it('exposes the recipe as a style object for the React binding', () => {
    expect(VISUALLY_HIDDEN_STYLE).toEqual({
      position: 'absolute',
      width: '1px',
      height: '1px',
      margin: '-1px',
      padding: 0,
      overflow: 'hidden',
      clip: 'rect(0 0 0 0)',
      clipPath: 'inset(50%)',
      whiteSpace: 'nowrap',
      border: 0,
    });
  });

  it('keeps the serialized form declaration-for-declaration equal to the object', () => {
    const kebab = (key: string): string =>
      key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
    const declarations = Object.entries(VISUALLY_HIDDEN_STYLE).map(
      ([key, value]) => `${kebab(key)}:${value}`,
    );
    expect(VISUALLY_HIDDEN_CSS.split(';')).toEqual(declarations);
  });
});
