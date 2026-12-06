import { CARD_FORM_TEXT_EN } from './en';

/**
 * The text API: the shipped copy's type surface and the additive
 * override mechanism. Bindings resolve `{ ...defaults, ...overrides }`
 * once and render from the resolved object, so an override never has to
 * restate the whole table — and the shipped copy stays the single
 * default every binding falls back to.
 */

/** The shipped copy's surface with string entries widened, so overrides
 *  can carry any localization instead of being locked to the literal
 *  defaults. Function entries (the count/message builders) keep their
 *  signatures. */
export type CardFormText = {
  [K in keyof typeof CARD_FORM_TEXT_EN]: typeof CARD_FORM_TEXT_EN[K] extends (
    ...args: never[]
  ) => unknown
    ? typeof CARD_FORM_TEXT_EN[K]
    : string;
};

/** Additive overrides: any subset of the shipped copy. */
export type CardFormTextOverrides = Partial<CardFormText>;

/** Merges overrides over the shipped defaults. Without overrides the
 *  default object is returned as-is (no copy per submit). */
export function resolveCardFormText(
  overrides?: CardFormTextOverrides,
): CardFormText {
  return overrides ? { ...CARD_FORM_TEXT_EN, ...overrides } : CARD_FORM_TEXT_EN;
}
