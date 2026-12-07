export { useCardForm } from './useCardForm';
export type {
  CardFormValues,
  UseCardFormParams,
  CardFormSuccessSummary,
} from './useCardForm';

// Main components (backward compatible)
export { CardForm, CreditCardPreview } from './components';
export type { CardFormProps, CreditCardPreviewProps } from './components';

// Extracted reusable form field components
export { CardNumberInput } from './components/card-number-input';
export type { CardNumberInputProps } from './components/card-number-input';

export { ExpiryInput } from './components/expiry-input';
export type { ExpiryInputProps } from './components/expiry-input';

export { CvcInput } from './components/cvc-input';
export type { CvcInputProps } from './components/cvc-input';

export { SubmitButton } from './components/submit-button';
export type { SubmitButtonProps } from './components/submit-button';

export { FormFieldsGroup } from './components/form-fields-group';
export type { FormFieldsGroupProps } from './components/form-fields-group';

export { CountryAutocomplete } from './country-autocomplete';
export type { CountryAutocompleteProps } from './country-autocomplete';

export { FormField } from './form-field';
export type { FormFieldProps } from './form-field';

// Text surface: the resolved copy rides down through this context. Custom
// compositions that mix library components can provide their own resolved
// text (resolveCardFormText from the root entry) at any level; components
// outside any provider read the shipped defaults.
export { CardFormTextContext, useCardFormText } from './text-context';