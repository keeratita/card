import React from 'react';
import { useCardFormText } from '../text-context';

export interface SubmitButtonProps {
  isSubmitting?: boolean;
  isSuccess?: boolean;
  tokenizing?: boolean;
  disabled?: boolean;
  text?: string;
  className?: string;
  style?: React.CSSProperties;
}

export function SubmitButton({
  isSubmitting,
  isSuccess,
  tokenizing,
  disabled,
  text,
  className = '',
  style,
}: Readonly<SubmitButtonProps>) {
  // The button's own copy (success/tokenizing/processing/resting labels)
  // comes from the text surface in effect; the `text` prop overrides it.
  const formText = useCardFormText();
  let buttonContent: React.ReactNode;

  if (isSuccess) {
    buttonContent = (
      <>
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
        >
          <polyline points="20 6 9 17 4 12" />
        </svg>
        {formText.paymentSuccess}
      </>
    );
  } else if (tokenizing) {
    buttonContent = text || formText.tokenizing;
  } else if (isSubmitting) {
    buttonContent = text || formText.processing;
  } else {
    buttonContent = text || formText.submitDefault;
  }

  return (
    <button
      type="submit"
      className={`pay-btn submit-btn ${isSuccess ? 'success' : ''} ${className}`}
      disabled={isSubmitting || isSuccess || disabled}
      style={style}
    >
      {isSubmitting && <div className="spinner btn-spinner" />}
      <span className="btn-text">{buttonContent}</span>
    </button>
  );
}
