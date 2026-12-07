import type { ChangeEvent, FocusEvent } from 'react';
import { CardFormPreset, OptionalCardField } from '../../core/domain/card';
import { getExpectedCvcLength } from '../../core/domain/brand';
import type { CardBrand } from '../../core/domain/brand';
import {
  FIELD_METADATA,
  getFieldDisplayText,
  resolveActiveFields,
  ALWAYS_OPTIONAL_FIELDS,
} from '../../core/domain/optional-fields';
import { useCardFormText } from '../text-context';
import { CountryAutocomplete } from '../country-autocomplete';
import { FieldErrorIcon, FieldErrorText } from './field-error';
import { CardFormValues } from '../useCardForm';
import { CardNumberInput } from './card-number-input';
import { ExpiryInput } from './expiry-input';
import { CvcInput } from './cvc-input';

export interface FormFieldsGroupProps {
  values: CardFormValues;
  errors: Record<string, string | null>;
  brand: CardBrand;
  preset: CardFormPreset;
  optionalFields: OptionalCardField[];
  handleChange: (e: ChangeEvent<HTMLInputElement | HTMLSelectElement>) => void;
  setFieldValue: (name: keyof CardFormValues, value: string) => void;
  handleBlur: (e: FocusEvent<HTMLInputElement | HTMLSelectElement>) => void;
  handleCvcFocus: () => void;
  handleCvcBlur?: () => void;
  className?: string;
  headerLabel?: string;
}

export function FormFieldsGroup({
  values,
  errors,
  brand,
  preset,
  optionalFields,
  handleChange,
  setFieldValue,
  handleBlur,
  handleCvcFocus,
  handleCvcBlur,
  className = '',
  headerLabel,
}: Readonly<FormFieldsGroupProps>) {
  const text = useCardFormText();
  const activeFields = resolveActiveFields(preset, optionalFields);

  return (
    <div className={`payment-form-section ${className}`}>
      {headerLabel && (
        <h3 className="form-section-header">{headerLabel}</h3>
      )}
      <div className="ios-grouped-list">
        {/* Card Number */}
        <CardNumberInput
          value={values.number}
          error={errors.number}
          onChange={handleChange}
          onBlur={handleBlur}
        />

        {/* Expiry & CVC side by side */}
        <div className="ios-input-row-half">
          <ExpiryInput
            value={values.expiry}
            error={errors.expiry}
            onChange={handleChange}
            onBlur={handleBlur}
          />
          <CvcInput
            value={values.cvc}
            error={errors.cvc}
            onChange={handleChange}
            onBlur={handleBlur}
            onFocus={handleCvcFocus}
            handleCvcBlur={handleCvcBlur}
            maxLength={getExpectedCvcLength(brand)}
          />
        </div>

        {/* Optional Fields */}
        {activeFields.map((field) => {
          const meta = FIELD_METADATA[field];
          if (!meta) return null;

          const { label, placeholder } = getFieldDisplayText(field, preset);

          if (field === 'country') {
            return (
              <div
                key={field}
                className={`ios-input-row row-${field} ${errors[field] ? 'invalid' : ''}`}
              >
                <label className="ios-label" htmlFor={`card-${field}`}>
                  {label}
                </label>
                <div className="country-autocomplete-container">
                  <CountryAutocomplete
                    id={`card-${field}`}
                    value={values[field as keyof typeof values] as string}
                    onChange={(countryCode) => {
                      setFieldValue('country', countryCode);
                    }}
                    placeholder={placeholder}
                    searchPlaceholder={text.searchCountries}
                    className=""
                    invalid={!!errors[field]}
                    describedBy={`card-${field}-error`}
                  />
                </div>
                <FieldErrorIcon />
                <FieldErrorText id={`card-${field}-error`} message={errors[field]} />
              </div>
            );
          }

          return (
            <div
              key={field}
              className={`ios-input-row row-${field} ${errors[field] ? 'invalid' : ''}`}
            >
              <label className="ios-label" htmlFor={`card-${field}`}>
                {label}
              </label>
              <input
                type={meta.type}
                id={`card-${field}`}
                name={field}
                className="ios-input"
                placeholder={placeholder}
                value={values[field as keyof typeof values] || ''}
                onChange={handleChange}
                onBlur={handleBlur}
                autoComplete={meta.autocomplete}
                required={!ALWAYS_OPTIONAL_FIELDS.has(field)}
                aria-invalid={!!errors[field]}
                aria-describedby={errors[field] ? `card-${field}-error` : undefined}
              />
              <FieldErrorIcon />
              <FieldErrorText id={`card-${field}-error`} message={errors[field]} />
            </div>
          );
        })}

        {/* Cardholder Name */}
        <div className={`ios-input-row row-name ${errors.name ? 'invalid' : ''}`}>
          <label className="ios-label" htmlFor="card-name">
            {text.cardholder}
          </label>
          <input
            type="text"
            id="card-name"
            name="name"
            className="ios-input card-name-input"
            placeholder={text.cardholderPlaceholder}
            value={values.name}
            onChange={handleChange}
            onBlur={handleBlur}
            autoComplete="cc-name"
            required
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? 'card-name-error' : undefined}
          />
          <FieldErrorIcon />
          <FieldErrorText id="card-name-error" message={errors.name} />
        </div>
      </div>
    </div>
  );
}