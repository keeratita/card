import { useState, useCallback, useMemo, useRef } from 'react';
import type { ChangeEvent, FocusEvent, FormEvent } from 'react';
import {
  CardFormPreset,
  OptionalCardField,
  PaymentGateway,
  Token,
} from '../core/domain/card';
import { detectCardBrand } from '../core/domain/brand';
import {
  formatCardNumber,
  reformatExpiryDate,
  formatCvc,
} from '../core/formatters/card-formatter';
import {
  validateField as validateFieldCore,
  getFieldErrorMessage,
  buildSuccessSummary,
} from '../core/form';
import type { CardFormValuesLike, SuccessSummaryItem } from '../core/form';
import { runSubmit, maskedNumberDisplay } from '../core/form/submit';
import {
  OPTIONAL_FIELD_KEYS,
  resolveActiveFields,
} from '../core/domain/optional-fields';
import { resolveCardFormText, type CardFormTextOverrides } from '../lang/text';

export interface CardFormValues {
  number: string;
  expiry: string;
  cvc: string;
  name: string;
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string;
  phone?: string;
  email?: string;
}

export interface UseCardFormParams {
  adapter: PaymentGateway;
  /**
   * Activates the preset's optional fields — parity with the vanilla
   * `CardFormOptions.preset`. The hook validates and builds exactly the
   * fields `FormFieldsGroup` renders, so an untouched required preset field
   * (ZIP, country) blocks submit like it does in vanilla/Angular.
   */
  preset?: CardFormPreset;
  /** Extra optional fields to activate — parity with `CardFormOptions.fields`. */
  fields?: OptionalCardField[];
  initialValues?: Partial<CardFormValues>;
  /** Additive copy overrides — any subset of the shipped text surface,
   *  merged over the defaults for the hook's own copy and (via CardForm)
   *  every component in the subtree. */
  text?: CardFormTextOverrides;
  /** How long the host `onSubmit` may run before the hook treats it as
   *  failed and re-enables (default 60s). */
  submitTimeoutMs?: number;
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
}

/** The success payload the hook exposes for bindings to render — token id,
 *  detected brand, and the masked summary of the active optional fields. */
export interface CardFormSuccessSummary {
  tokenId: string;
  brand: string;
  items: SuccessSummaryItem[];
}

export function useCardForm(params: UseCardFormParams) {
  const [values, setValues] = useState<CardFormValues>({
    number: '',
    expiry: '',
    cvc: '',
    name: '',
    ...params.initialValues,
  });

  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const [isTokenizing, setIsTokenizing] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [successSummary, setSuccessSummary] =
    useState<CardFormSuccessSummary | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);

  // Use a ref to always access the latest card number for CVC formatting
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Guards against re-entrant submits (Enter key / double-click) while a
  // tokenize request is in flight, preventing duplicate charges.
  const isSubmittingRef = useRef(false);

  // Memoize brand detection to avoid recomputing on every render
  const brand = useMemo(() => detectCardBrand(values.number), [values.number]);

  // The resolved text surface: shipped copy + additive overrides. The
  // hook renders its own copy from here and exposes it so custom forms
  // built directly on the hook can render the same resolved strings.
  const text = useMemo(
    () => resolveCardFormText(params.text),
    [params.text],
  );

  // The resolved active-field set — the same function vanilla and the
  // Angular form group resolve from the same preset/fields options, and the
  // same one FormFieldsGroup renders. The hook must validate and build
  // exactly the fields the UI renders.
  const activeFields = useMemo(
    () => resolveActiveFields(params.preset ?? 'none', params.fields ?? []),
    [params.preset, params.fields],
  );

  const setFieldValue = useCallback(
    (name: keyof CardFormValues, value: string) => {
      let formattedValue = value;

      if (name === 'number') {
        formattedValue = formatNumberForInput(
          valuesRef.current.number,
          value,
        );
      } else if (name === 'expiry') {
        // Normalizes four-digit-year shapes (autofill/paste) before display
        // formatting — plain formatExpiry would truncate "12/2026" to "12 / 20".
        formattedValue = reformatExpiryDate(value);
      } else if (name === 'cvc') {
        // Use the ref to get the latest card number, avoiding stale closures
        formattedValue = formatCvc(value, valuesRef.current.number);
      }

      setValues((prev) => ({
        ...prev,
        [name]: formattedValue,
      }));

      setErrors((prev) => ({
        ...prev,
        [name]: null,
      }));

      // Reset success state when the user edits a field after a successful payment
      setIsSuccess(false);
    },
    [],
  );

  const handleChange = useCallback(
    (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { name, value } = e.target;
      setFieldValue(name as keyof CardFormValues, value);
    },
    [setFieldValue],
  );

  const handleCvcFocus = useCallback(() => {
    setIsFlipped(true);
  }, []);

  const handleCvcBlur = useCallback(() => {
    setIsFlipped(false);
  }, []);

  const getFieldError = useCallback(
    (name: string, value: string): string | null => {
      const { isValid } = validateFieldCore(name, value, {
        cardNumber: valuesRef.current.number,
      });
      return isValid ? null : getFieldErrorMessage(name);
    },
    [],
  );

  const validateField = useCallback(
    (name: string, value: string): boolean => {
      const error = getFieldError(name, value);
      setErrors((prev) => ({
        ...prev,
        [name]: error,
      }));
      return error === null;
    },
    [getFieldError],
  );

  const handleBlur = useCallback(
    (e: FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
      const { name, value } = e.target;
      // After a successful payment the card-number input holds the masked
      // display value ("•••• •••• •••• 4242"); blurring it must not surface a
      // validation error for a value the user never typed.
      if (name === 'number' && value.includes('•')) {
        return;
      }
      validateField(name, value);
    },
    [validateField],
  );

  const handleSubmit = useCallback(
    async (e?: FormEvent) => {
      if (e) {
        e.preventDefault();
      }

      // Use ref to access latest values, preventing unstable closure over `values` state
      const current = valuesRef.current;

      // Skip re-entrant submits while a tokenize request is in flight
      if (isSubmittingRef.current) return;

      // Standard fields, then the resolved active set, then any optional
      // field the consumer set a value for. The active set is validated even
      // when untouched (its value stays undefined): a preset field rendered
      // as required must block submit, exactly like the vanilla and Angular
      // bindings — otherwise an untouched ZIP/country slips through to
      // tokenization. Defined-but-inactive optional fields keep
      // participating: React's long-standing value-driven contract (the
      // with-directives example renders a postalCode FormField without
      // activating it).
      const definedOptionalKeys = OPTIONAL_FIELD_KEYS.filter(
        (key) => current[key as keyof CardFormValues] !== undefined,
      );
      const fieldsToValidate = Array.from(
        new Set([
          'number',
          'expiry',
          'cvc',
          'name',
          ...activeFields,
          ...definedOptionalKeys,
        ]),
      );

      // Brand digits are captured BEFORE the scrub masks the number.
      const fullNumber = current.number.replace(/\D/g, '');

      isSubmittingRef.current = true;
      await runSubmit(
        {
          adapter: params.adapter,
          onSubmit: params.onSubmit,
          onError: params.onError,
          // The pipeline's own copy (validation summary, payment-failed
          // fallback) honors the same overrides the hook renders with.
          text: params.text,
          // The host await is bounded — a hung onSubmit surfaces as a
          // failed phase instead of stranding the form.
          submitTimeoutMs: params.submitTimeoutMs,
          onPhase: (phase) => {
            if (phase.name === 'tokenizing') {
              setIsTokenizing(true);
              setPaymentError(null);
            } else if (phase.name === 'processing') {
              setIsTokenizing(false);
              setIsProcessing(true);
            } else if (phase.name === 'invalid') {
              setIsTokenizing(false);
              setIsProcessing(false);
              setPaymentError(phase.error.message);
            } else if (phase.name === 'failed') {
              setIsTokenizing(false);
              setIsProcessing(false);
              setPaymentError(
                phase.error.message || text.paymentFailed,
              );
            } else {
              // success — SubmitPhase is exhaustive, so everything that is
              // not tokenizing/processing/invalid/failed lands here.
              setIsProcessing(false);
              setIsSuccess(true);
              setSuccessSummary({
                tokenId: phase.token.id,
                brand: detectCardBrand(fullNumber).toUpperCase(),
                items: buildSuccessSummary(
                  activeFields,
                  (field) => current[field as keyof CardFormValues] || '',
                  params.preset ?? 'none',
                ),
              });
            }
          },
        },
        {
          values: current as CardFormValuesLike,
          buildFields: OPTIONAL_FIELD_KEYS,
          validate: () => {
            const validationErrors: Record<string, string | null> = {};
            let isFormValid = true;
            fieldsToValidate.forEach((field) => {
              const val = current[field as keyof CardFormValues] || '';
              const error = getFieldError(field, val);
              validationErrors[field] = error;
              if (error) {
                isFormValid = false;
              }
            });
            setErrors((prev) => ({ ...prev, ...validationErrors }));
            return isFormValid;
          },
          scrub: () => {
            // Security: clear the CVC and mask the number in state — the
            // dereference the pipeline guarantees runs exactly once, after
            // the host callback settles.
            setValues((prev) => ({
              ...prev,
              number: maskedNumberDisplay(current.number),
              cvc: '',
            }));
          },
        },
      );
      isSubmittingRef.current = false;
    },
    [
      getFieldError,
      activeFields,
      params.adapter,
      params.onSubmit,
      params.onError,
      params.preset,
      text,
    ],
  );

  return {
    values,
    brand,
    errors,
    isTokenizing,
    isProcessing,
    isSuccess,
    successSummary,
    paymentError,
    text,
    isFlipped,
    handleChange,
    setFieldValue,
    handleBlur,
    handleCvcFocus,
    handleCvcBlur,
    handleSubmit,
  };
}

/**
 * Formats a card number being typed into the live input. If the previous
 * value is the post-success masked display ("•••• •••• •••• 4242"), strip the
 * old masked content so re-entering a new number starts clean instead of
 * appending digits onto the stale last-4.
 *
 * The strip only applies while the raw value still contains the mask (the
 * user typed into/after it). If the raw value has no mask at all, the user
 * replaced the whole field, so the new digits must be kept in full — even
 * when they happen to start with the old last-4 (e.g. re-typing a Visa
 * starting with 4242).
 */
function formatNumberForInput(prevValue: string, rawValue: string): string {
  const digits = rawValue.replace(/\D/g, '');
  if (!prevValue.includes('•') || !rawValue.includes('•')) {
    return formatCardNumber(digits);
  }
  const oldLastFour = prevValue.replace(/\D/g, '').slice(-4);
  return formatCardNumber(
    digits.startsWith(oldLastFour) ? digits.slice(oldLastFour.length) : digits,
  );
}
