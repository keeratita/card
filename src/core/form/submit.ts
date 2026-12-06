import {
  Card,
  OptionalCardField,
  PaymentGateway,
  Token,
} from '../domain/card';
import { ApiValidationError } from '../adapters/base';
import { buildCard, CardFormValuesLike } from './card';
import { isThenable } from './is-thenable';
import {
  resolveCardFormText,
  type CardFormTextOverrides,
} from '../../lang/text';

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

/** Every transition of the submit lifecycle. The terminal members carry
 *  their result; bindings switch on `name` and narrow — no optional
 *  payload fields, so no defensive guards in binding renderers. */
export type SubmitOutcome =
  | { name: 'invalid'; error: Error }
  | { name: 'failed'; error: Error }
  | { name: 'success'; token: Token };

export type SubmitPhase =
  | { name: 'tokenizing' }
  | { name: 'processing' }
  | SubmitOutcome;

export interface SubmitRunnerOptions {
  adapter: PaymentGateway;
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
  /** Binding-rendered lifecycle transitions (button state, DOM classes). */
  onPhase?: (phase: SubmitPhase) => void;
  /** Additive copy overrides for the pipeline's own strings (the
   *  validation summary, the payment-failed fallback) — merged over the
   *  shipped defaults. */
  text?: CardFormTextOverrides;
  /** How long the host callback may run before the pipeline gives up on
   *  it (default {@link DEFAULT_SUBMIT_TIMEOUT_MS}). A hung host must not
   *  park the form in `processing` forever — the timeout surfaces as a
   *  failed phase with the reason on `onError`. */
  submitTimeoutMs?: number;
}

/** The default bound on the host callback: generous enough for slow
 *  backends, short enough that a hung one cannot strand the form. */
export const DEFAULT_SUBMIT_TIMEOUT_MS = 60_000;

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
  // The pipeline's own copy honors the binding's text overrides.
  const text = resolveCardFormText(options.text);

  // 1. Validation gate — the binding has already rendered per-field errors.
  if (!input.validate()) {
    // The typed error lets consumers branch programmatically instead of
    // matching message strings (documented onError contract).
    const validationError = new ApiValidationError(
      text.validationError,
    );
    options.onError?.(validationError);
    options.onPhase?.({ name: 'invalid', error: validationError });
    return { name: 'invalid', error: validationError };
  }

  // 2. Build from the validated values.
  const card: Card = buildCard(input.values, input.buildFields);

  // 3. Tokenize.
  options.onPhase?.({ name: 'tokenizing' });
  let token: Token;
  try {
    token = await options.adapter.tokenize(card);
  } catch (err) {
    const error = toPaymentError(err, text.paymentFailed);
    options.onError?.(error);
    options.onPhase?.({ name: 'failed', error });
    return { name: 'failed', error };
  }

  // 4. Hand off to the host, awaiting thenables (incl. cross-realm
  // promises) so the double-loading lifecycle waits for the backend. The
  // await is bounded: a hung host callback must not park the form in
  // `processing` forever — the timeout surfaces as a failed phase (the UI
  // re-enables) with the reason on onError. The token already exists at
  // this point; the scrub is deliberately skipped on failure so a retry
  // still has the card data.
  options.onPhase?.({ name: 'processing' });
  try {
    const result = options.onSubmit?.({ token });
    if (isThenable(result)) {
      await awaitHostResult(
        result,
        options.submitTimeoutMs ?? DEFAULT_SUBMIT_TIMEOUT_MS,
        text.processingTimeout,
      );
    }
  } catch (err) {
    const error = toPaymentError(err, text.paymentFailed);
    options.onError?.(error);
    options.onPhase?.({ name: 'failed', error });
    return { name: 'failed', error };
  }

  // 5. Scrub — dereference sensitive state before reporting success.
  input.scrub();

  // 6. Report.
  const outcome: SubmitOutcome = { name: 'success', token };
  options.onPhase?.(outcome);
  return outcome;
}

/**
 * Rejection reasons surface as Errors: an Error passes through untouched,
 * anything else wraps with the generic payment-failed copy (a raw rejection
 * value can be internal junk and must not reach the UI) while staying
 * reachable on `cause` for consumers.
 */
function toPaymentError(err: unknown, fallbackMessage: string): Error {
  return err instanceof Error
    ? err
    : new Error(fallbackMessage, { cause: err });
}

/**
 * Awaits the host callback under a time bound. The timeout rejects with
 * the caller's copy; the timer is always cleared once the race settles, so
 * a fast host leaves no dangling timer behind.
 */
function awaitHostResult(
  result: PromiseLike<unknown>,
  timeoutMs: number,
  timeoutMessage: string,
): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(
      () => reject(new Error(timeoutMessage)),
      timeoutMs,
    );
  });
  return Promise.race([result, timeout]).finally(() => {
    clearTimeout(timer);
  });
}

/**
 * The masked display every scrub applies to the card-number field — the
 * mask format lives here so no binding can drift into a different one.
 */
export function maskedNumberDisplay(number: string): string {
  const lastFour = number.replace(/\D/g, '').slice(-4);
  return `•••• •••• •••• ${lastFour || ''}`;
}
