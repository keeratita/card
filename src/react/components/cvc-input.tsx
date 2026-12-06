import React from 'react';
import { useCardFormText } from '../text-context';
import { CVC_LENGTH_DEFAULT } from '../../core/constants';
import { FieldErrorText } from './field-error';

export interface CvcInputProps {
  value: string;
  error: string | null;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: React.FocusEvent<HTMLInputElement>) => void;
  onFocus: () => void;
  handleCvcBlur?: () => void;
  maxLength?: number;
  label?: string;
  id?: string;
  className?: string;
  showErrorBorder?: boolean;
}

export function CvcInput({
  value,
  error,
  onChange,
  onBlur,
  onFocus,
  handleCvcBlur,
  maxLength = CVC_LENGTH_DEFAULT,
  label,
  id = 'card-cvc',
  className = '',
  showErrorBorder = true,
}: Readonly<CvcInputProps>) {
  const text = useCardFormText();
  const hasError = !!error && showErrorBorder;

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    if (handleCvcBlur) {
      handleCvcBlur();
    }
    onBlur(e);
  };

  return (
    <div className={`ios-input-row row-cvc ${hasError ? 'invalid' : ''} ${className}`}>
      <label htmlFor={id} className="ios-label">
        {label ?? text.cvc}
      </label>
      <input
        id={id}
        name="cvc"
        type="password"
        className="ios-input"
        placeholder={text.cvcPlaceholder}
        value={value}
        onChange={onChange}
        onBlur={handleBlur}
        onFocus={onFocus}
        inputMode="numeric"
        autoComplete="cc-csc"
        required
        maxLength={maxLength}
        aria-invalid={hasError}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <FieldErrorText id={`${id}-error`} message={error} />
    </div>
  );
}