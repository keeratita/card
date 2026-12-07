import React, { useEffect, useRef } from 'react';
import {
  CardFormPreset,
  OptionalCardField,
  PaymentGateway,
  Token,
} from '../../core/domain/card';
import type { CardFormTextOverrides } from '../../lang/text';
import { reducedMotionScrollOptions } from '../../vanilla/reduced-motion';
import { useCardForm, CardFormValues } from '../useCardForm';
import { CardFormTextContext } from '../text-context';
import { CreditCardPreview } from './card-preview';
import { FormFieldsGroup } from './form-fields-group';
import { SubmitButton } from './submit-button';

export interface CardFormProps {
  adapter: PaymentGateway;
  preset?: CardFormPreset;
  fields?: OptionalCardField[];
  cardLabel?: string;
  submitButtonText?: string;
  /** Additive copy overrides — any subset of the shipped text surface,
   *  merged over the defaults for the whole subtree (provided through
   *  CardFormTextContext) and the submit pipeline's own copy. */
  text?: CardFormTextOverrides;
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
  initialValues?: Partial<CardFormValues>;
}

export function CardForm({
  adapter,
  preset = 'none',
  fields = [],
  cardLabel,
  submitButtonText,
  text,
  onSubmit,
  onError,
  initialValues,
}: Readonly<CardFormProps>) {
  const {
    values,
    brand,
    errors,
    isTokenizing,
    isProcessing,
    isSuccess,
    successSummary,
    paymentError,
    text: formText,
    isFlipped,
    handleChange,
    setFieldValue,
    handleBlur,
    handleCvcFocus,
    handleCvcBlur,
    handleSubmit,
  } = useCardForm({
    adapter,
    preset,
    fields,
    text,
    onSubmit,
    onError,
    initialValues,
  });

  const cardLabelText = cardLabel || adapter.name.toUpperCase();
  // The button's resting label: the explicit prop wins, then the (possibly
  // overridden) shipped default.
  const buttonLabel = submitButtonText ?? formText.submitDefault;

  const formRef = useRef<HTMLFormElement>(null);
  const successPanelRef = useRef<HTMLDivElement>(null);

  // Move focus to the first invalid field when the submit gate fails: the
  // error banner alone leaves keyboard/AT users tabbing back through the
  // form to locate it. A gateway error on an otherwise-clean form finds no
  // marked field and leaves focus untouched.
  useEffect(() => {
    if (!paymentError) return;
    const firstInvalid = formRef.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    firstInvalid?.focus();
  }, [paymentError]);

  // Hand focus to the success panel: the submit button is disabled now, so
  // without this the completion is unannounced and focus falls to <body>.
  // role="status" (polite) lets AT read the outcome.
  useEffect(() => {
    const panel = successPanelRef.current;
    if (!panel) return;
    panel.focus();
    panel.scrollIntoView(
      reducedMotionScrollOptions({ behavior: 'smooth', block: 'nearest' }),
    );
  }, [isSuccess, successSummary]);

  return (
    // The resolved text surface rides down to every library component in
    // the subtree; standalone components outside any provider read the
    // shipped defaults from the context's default value.
    <CardFormTextContext.Provider value={formText}>
      <div className='kg-card-container'>
        {/* 3D Card Preview */}
        <CreditCardPreview
          number={values.number}
          expiry={values.expiry}
          cvc={values.cvc}
          name={values.name}
          brand={brand}
          isFlipped={isFlipped}
          cardLabel={cardLabelText}
        />

        {/* Form Fields */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className='payment-form-el'
          noValidate
          aria-busy={isTokenizing || isProcessing}
        >
          <div>
            <FormFieldsGroup
              values={values}
              errors={errors}
              brand={brand}
              preset={preset}
              optionalFields={fields}
              handleChange={handleChange}
              setFieldValue={setFieldValue}
              handleBlur={handleBlur}
              handleCvcFocus={handleCvcFocus}
              handleCvcBlur={handleCvcBlur}
              headerLabel={formText.paymentMethod}
            />

            {/* Error Messages */}
            {(paymentError || errors.number || errors.expiry || errors.cvc || errors.name) && (
              <div
                className='error-text validation-error-msg'
                role='alert'
                aria-live='assertive'
              >
                {paymentError || formText.validationError}
              </div>
            )}

            {/* Submit Button */}
            <SubmitButton
              isSubmitting={isTokenizing || isProcessing}
              tokenizing={isTokenizing}
              isSuccess={isSuccess}
              text={!isTokenizing && !isProcessing ? buttonLabel : undefined}
              className="card-form-submit"
            />
          </div>
        </form>

        {/* Success tokenized status — same panel the vanilla binding renders
            (token id, brand, masked optional fields); the stylesheet hides
            .status-panel by default, so the mounted panel opts back in. */}
        {isSuccess && successSummary && (
          <div
            ref={successPanelRef}
            className="status-panel token-status"
            role="status"
            tabIndex={-1}
            style={{ display: 'flex' }}
          >
            <div className="status-title">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
              >
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              {formText.tokenizedSuccessfully}
            </div>
            <div className="status-detail token-detail">
              <p>
                <strong>{formText.gateway}:</strong> {adapter.name}
              </p>
              <p>
                <strong>{formText.cardBrand}:</strong>{' '}
                {successSummary.brand}
              </p>
              <p>
                <strong>{formText.tokenId}:</strong>{' '}
                <code>{successSummary.tokenId}</code>
              </p>
              {successSummary.items.map((item) => (
                <p key={item.label}>
                  <strong>{item.label}:</strong> {item.value}
                </p>
              ))}
            </div>
          </div>
        )}
      </div>
    </CardFormTextContext.Provider>
  );
}
