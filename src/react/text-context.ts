import { createContext, useContext } from 'react';
import { CARD_FORM_TEXT_EN } from '../lang/en';
import type { CardFormText } from '../lang/text';

/**
 * The resolved text surface for a React subtree. `CardForm` provides the
 * copy merged from its `text` prop; standalone field components (and
 * custom forms built directly on `useCardForm`) read the shipped copy
 * from the default context. Custom compositions that mix library
 * components can provide their own resolved text at any level.
 */
const CardFormTextContext = createContext<CardFormText>(CARD_FORM_TEXT_EN);

/** The text surface in effect for this component — overridden copy when
 *  an ancestor provides it, the shipped defaults otherwise. */
export function useCardFormText(): CardFormText {
  return useContext(CardFormTextContext);
}

export { CardFormTextContext };
