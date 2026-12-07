import type { ChangeEvent, FocusEvent } from 'react';
import { useCardFormText } from '../text-context';
import { MAX_EXPIRY_DISPLAY_LENGTH } from '../../core/constants';
import { FieldErrorIcon, FieldErrorText } from './field-error';

export interface ExpiryInputProps {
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

export function ExpiryInput({
  value,
  error,
  onChange,
  onBlur,
  placeholder,
  label,
  id = 'card-expiry',
  className = '',
  showErrorBorder = true,
}: Readonly<ExpiryInputProps>) {
  const text = useCardFormText();
  const hasError = !!error && showErrorBorder;

  return (
    <div className={`ios-input-row row-expiry ${hasError ? 'invalid' : ''} ${className}`}>
      <label htmlFor={id} className="ios-label">
        {label ?? text.expires}
      </label>
      <input
        id={id}
        name="expiry"
        type="text"
        className="ios-input"
        placeholder={placeholder ?? text.expiryPlaceholder}
        value={value}
        onChange={onChange}
        onBlur={onBlur}
        inputMode="numeric"
        autoComplete="cc-exp"
        required
        maxLength={MAX_EXPIRY_DISPLAY_LENGTH}
        aria-invalid={hasError}
        aria-describedby={error ? `${id}-error` : undefined}
      />
      <FieldErrorIcon />
      <FieldErrorText id={`${id}-error`} message={error} />
    </div>
  );
}