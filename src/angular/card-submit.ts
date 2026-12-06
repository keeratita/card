import {
  Injectable,
  InjectionToken,
  computed,
  inject,
  signal,
} from '@angular/core';
import type { Signal } from '@angular/core';
import {
  CardFormPreset,
  OptionalCardField,
  PaymentGateway,
  Token,
} from '../core/domain/card';
import {
  OPTIONAL_FIELD_KEYS,
  resolveActiveFields,
} from '../core/domain/optional-fields';
import { validateField } from '../core/form';
import type { CardFormValuesLike } from '../core/form';
import type { CardFormTextOverrides } from '../lang/text';
import {
  runSubmit,
  type SubmitOutcome,
  type SubmitPhase,
} from '../core/form/submit';

/**
 * The Angular binding's submit service. Consumers provide the gateway and
 * host callbacks through `CARD_SUBMIT_CONFIG`; the service owns the
 * sequence (validate → build → tokenize → await host → report) and
 * exposes it as signals, so any component — template-driven or not — can
 * drive tokenization without hand-rolling the flow. It composes with any
 * reactive form: `submit()` reads the values you hand it and never owns
 * or mutates them.
 */

export interface CardSubmitConfig {
  adapter: PaymentGateway;
  /** Activates optional fields (required semantics), parity with the
   *  other bindings' `preset`/`fields` options. */
  preset?: CardFormPreset;
  fields?: OptionalCardField[];
  /** Additive copy overrides for the pipeline's own strings (the
   *  validation summary, the payment-failed fallback). */
  text?: CardFormTextOverrides;
  /** How long the host `onSubmit` may run before the service treats it as
   *  failed and re-enables (default 60s). */
  submitTimeoutMs?: number;
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
}

/** Provides the gateway + host callbacks the CardSubmit service runs. */
export const CARD_SUBMIT_CONFIG = new InjectionToken<CardSubmitConfig>(
  'CARD_SUBMIT_CONFIG',
);

/** Lifecycle states the service exposes. `validating` covers the
 *  synchronous validation gate; `error` carries the failure for both
 *  client-side validation and gateway/host rejections (branch on
 *  `error.code === 'validation_error'` to tell them apart). */
export type CardSubmitState =
  | 'idle'
  | 'validating'
  | 'tokenizing'
  | 'processing'
  | 'success'
  | 'error';

/** Values the service reads at submit time. Angular's form values are
 *  partial — every control reports `string | null | undefined` — so the
 *  core fields are optional here too; the validation gate rejects empty
 *  core fields before tokenization. The optional keys are mapped from the
 *  core union, so a new core field appears here automatically. */
export type CardSubmitValues = Partial<
  {
    number: string | null;
    expiry: string | null;
    cvc: string | null;
    name: string | null;
  } & {
    [K in OptionalCardField]: string | null;
  }
>;

@Injectable()
export class CardSubmit {
  private readonly config = inject(CARD_SUBMIT_CONFIG);

  private readonly stateSignal = signal<CardSubmitState>('idle');
  private readonly errorSignal = signal<Error | null>(null);
  private readonly tokenSignal = signal<Token | null>(null);

  /** Concurrent submits share the in-flight run instead of tokenizing
   *  twice (the same contract as the other bindings' re-entrancy guards). */
  private inFlight: Promise<SubmitOutcome> | null = null;

  readonly state: Signal<CardSubmitState> = this.stateSignal.asReadonly();
  readonly error: Signal<Error | null> = this.errorSignal.asReadonly();
  readonly token: Signal<Token | null> = this.tokenSignal.asReadonly();
  readonly isSubmitting = computed(
    () =>
      this.stateSignal() === 'tokenizing' ||
      this.stateSignal() === 'processing',
  );
  readonly isSuccess = computed(() => this.stateSignal() === 'success');

  /**
   * Runs the submit pipeline over the given values. Resolves with the
   * terminal outcome; the signals track the lifecycle for templates.
   */
  submit(values: CardSubmitValues): Promise<SubmitOutcome> {
    if (this.inFlight) return this.inFlight;
    this.inFlight = this.run(values).finally(() => {
      this.inFlight = null;
    });
    return this.inFlight;
  }

  private async run(values: CardSubmitValues): Promise<SubmitOutcome> {
    const config = this.config;
    const activeFields = resolveActiveFields(
      config.preset ?? 'none',
      config.fields ?? [],
    );

    this.stateSignal.set('validating');
    this.errorSignal.set(null);
    this.tokenSignal.set(null);

    // CardFormValuesLike admits strings only; Angular reports unset
    // controls (core included) as null. Normalize once so the pipeline
    // receives a clean shape — the gate rejects empty core fields, and
    // buildCard skips falsy optional values either way.
    const pipelineValues: CardFormValuesLike = {
      number: values.number ?? '',
      expiry: values.expiry ?? '',
      cvc: values.cvc ?? '',
      name: values.name ?? '',
    };
    OPTIONAL_FIELD_KEYS.forEach((field) => {
      const value = values[field];
      if (value) {
        pipelineValues[field] = value;
      }
    });

    return runSubmit(
      {
        adapter: config.adapter,
        onSubmit: config.onSubmit,
        onError: config.onError,
        // The pipeline's own copy honors the config's text overrides.
        text: config.text,
        // The host await is bounded — a hung onSubmit surfaces as a
        // failed phase instead of stranding the service.
        submitTimeoutMs: config.submitTimeoutMs,
        onPhase: (phase: SubmitPhase) => {
          if (phase.name === 'tokenizing') {
            this.stateSignal.set('tokenizing');
          } else if (phase.name === 'processing') {
            this.stateSignal.set('processing');
          } else if (phase.name === 'invalid' || phase.name === 'failed') {
            this.errorSignal.set(phase.error);
            this.stateSignal.set('error');
          } else {
            // success — SubmitPhase is exhaustive, so everything that is
            // not tokenizing/processing/invalid/failed lands here.
            this.tokenSignal.set(phase.token);
            this.stateSignal.set('success');
          }
        },
      },
      {
        values: pipelineValues,
        buildFields: OPTIONAL_FIELD_KEYS,
        validate: () => {
          const context = { cardNumber: values.number ?? '' };
          let isValid = true;
          const check = (
            field: string,
            value: string | null | undefined,
            required: boolean,
          ) => {
            // Inactive fields only need a structural check when they hold
            // a value — an empty inactive control is legitimately unset
            // (Angular's own validators skip empty for the same reason).
            if (!required && !value) return;
            if (!validateField(field, value || '', context).isValid) {
              isValid = false;
            }
          };
          check('number', values.number, true);
          check('expiry', values.expiry, true);
          check('cvc', values.cvc, true);
          check('name', values.name, true);
          activeFields.forEach((field) => check(field, values[field], true));
          OPTIONAL_FIELD_KEYS.forEach((field) => {
            if (!activeFields.includes(field)) {
              check(field, values[field], false);
            }
          });
          return isValid;
        },
        // The caller owns these values (typically a reactive form's
        // snapshot) — the service must not mutate what it does not own.
        // Clearing the form after success is the caller's job.
        scrub: () => {},
      },
    );
  }
}
