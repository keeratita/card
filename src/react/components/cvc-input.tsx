import type { ChangeEvent, FocusEvent } from 'react';
import { useCardFormText } from '../text-context';
import { CVC_LENGTH_DEFAULT } from '../../core/constants';
import { FieldErrorIcon, FieldErrorText } from './field-error';

export interface CvcInputProps {
  value: string;
  error: string | null;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  onBlur: (e: FocusEvent<HTMLInputElement>) => void;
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

  const handleBlur = (e: FocusEvent<HTMLInputElement>) => {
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
      <FieldErrorIcon />
      <FieldErrorText id={`${id}-error`} message={error} />
    </div>
  );
}