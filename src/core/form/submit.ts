import {
  Card,
  OptionalCardField,
  PaymentGateway,
  Token,
} from '../domain/card';
import { ApiValidationError } from '../adapters/base';
import { buildCard, CardFormValuesLike } from './card';
import { isThenable } from './is-thenable';
import { CARD_FORM_TEXT_EN } from '../../lang/en';

/**
 * The submit pipeline — one owner for the sequence every binding used to
 * hand-roll: validate → build → tokenize → await the host callback →
 * scrub → report. Bindings render the phases (DOM state, React state,
 * Angular signals); they never re-implement the order, and the
 * security-critical scrub hook runs exactly once, in exactly one place.
 *
 * Re-entrancy guarding stays with the binding (it must be synchronous and
 * owns the state container); everything after the gate is here.
 */

export type SubmitPhaseName =
  | 'tokenizing'
  | 'processing'
  | 'success'
  | 'failed';

export type SubmitOutcome =
  | { phase: 'invalid'; error: Error }
  | { phase: 'failed'; error: Error }
  | { phase: 'success'; token: Token };

export interface SubmitRunnerOptions {
  adapter: PaymentGateway;
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
  /** Binding-rendered lifecycle transitions (button state, DOM classes). */
  onPhase?: (phase: SubmitPhaseName, outcome?: SubmitOutcome) => void;
}

export interface SubmitRunnerInput {
  values: CardFormValuesLike;
  /** Fields spread into the built Card (vanilla passes the resolved active
   * set; React passes every optional key it can hold values for). */
  buildFields: readonly OptionalCardField[];
  /** Binding-owned validation; the binding renders per-field errors and
   * returns whether the whole form passed the gate. */
  validate: () => boolean;
  /** Binding-owned scrub, applied after the host callback resolves and
   * before success is reported — dereference sensitive state first. */
  scrub: () => void;
}

export async function runSubmit(
  options: SubmitRunnerOptions,
  input: SubmitRunnerInput,
): Promise<SubmitOutcome> {
  // 1. Validation gate — the binding has already rendered per-field errors.
  if (!input.validate()) {
    // The typed error lets consumers branch programmatically instead of
    // matching message strings (documented onError contract).
    const validationError = new ApiValidationError(
      CARD_FORM_TEXT_EN.validationError,
    );
    options.onError?.(validationError);
    options.onPhase?.('failed', { phase: 'invalid', error: validationError });
    return { phase: 'invalid', error: validationError };
  }

  // 2. Build from the validated values.
  const card: Card = buildCard(input.values, input.buildFields);

  // 3. Tokenize.
  options.onPhase?.('tokenizing');
  let token: Token;
  try {
    token = await options.adapter.tokenize(card);
  } catch (err) {
    const error =
      err instanceof Error
        ? err
        : // Non-Error rejections surface the generic copy in the UI (a raw
          // rejection value can be internal junk); the value itself stays
          // reachable on `cause` for consumers.
          new Error(CARD_FORM_TEXT_EN.paymentFailed, { cause: err });
    options.onError?.(error);
    options.onPhase?.('failed', { phase: 'failed', error });
    return { phase: 'failed', error };
  }

  // 4. Hand off to the host, awaiting thenables (incl. cross-realm
  // promises) so the double-loading lifecycle waits for the backend.
  options.onPhase?.('processing');
  try {
    const result = options.onSubmit?.({ token });
    if (isThenable(result)) {
      await result;
    }
  } catch (err) {
    const error =
      err instanceof Error
        ? err
        : new Error(CARD_FORM_TEXT_EN.paymentFailed, { cause: err });
    options.onError?.(error);
    options.onPhase?.('failed', { phase: 'failed', error });
    return { phase: 'failed', error };
  }

  // 5. Scrub — dereference sensitive state before reporting success.
  input.scrub();

  // 6. Report.
  const outcome: SubmitOutcome = { phase: 'success', token };
  options.onPhase?.('success', outcome);
  return outcome;
}

/**
 * The masked display every scrub applies to the card-number field — the
 * mask format lives here so no binding can drift into a different one.
 */
export function maskedNumberDisplay(number: string): string {
  const lastFour = number.replace(/\D/g, '').slice(-4);
  return `•••• •••• •••• ${lastFour || ''}`;
}
