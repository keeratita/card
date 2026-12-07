import type { ChangeEvent, FocusEvent } from 'react';
import { useCardFormText } from '../text-context';
import { getCardNumberMaxLength } from '../../core/form';
import { FieldErrorIcon, FieldErrorText } from './field-error';

export interface CardNumberInputProps {
  value: string;
  error: string | null;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: FocusEvent<HTMLInputElement>) => void;
  placeholder?: string;
  label?: string;
  id?: string;
  className?: string;
  showErrorBorder?: boolean;
}

export function CardNumberInput({
  value,
  error,
  onChange,
  onBlur,
  placeholder,
  label,
  id = 'card-number',
  className = '',
  showErrorBorder = true,
}: Readonly<CardNumberInputProps>) {
  const text = useCardFormText();
  const hasError = !!error && showErrorBorder;

  return (
    <div className={`ios-input-row row-number ${hasError ? 'invalid' : ''} ${className}`}>
      <label htmlFor={id} className="ios-label">
        {label ?? text.cardNumber}
      </label>
      <input
        id={id}
        name="number"
        type="text"
        className="ios-input card-number-input"
        placeholder={placeholder ?? text.cardNumberPlaceholder}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        inputMode="numeric"
        autoComplete="cc-number"
        required
        maxLength={getCardNumberMaxLength(value)}
        aria-invalid={hasError}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <FieldErrorIcon />
      <FieldErrorText id={`${id}-error`} message={error} />
    </div>
  );
}