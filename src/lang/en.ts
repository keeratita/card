// Type-only import from a type-only module: lang carries no runtime edge
// into core, so the core⇄lang value cycle stays broken.
import type { OptionalCardField } from '../core/domain/card-fields';

export const OPTIONAL_FIELD_TEXT_EN: Record<
  OptionalCardField,
  { label: string; placeholder: string }
> = {
  addressLine1: {
    label: 'Address',
    placeholder: 'Street address',
  },
  addressLine2: {
    label: 'Apt, Suite',
    placeholder: 'Apt, Suite, Unit (optional)',
  },
  city: {
    label: 'City',
    placeholder: 'City',
  },
  state: {
    label: 'State',
    placeholder: 'State or Province',
  },
  postalCode: {
    label: 'Postal Code',
    placeholder: 'Postal/ZIP Code',
  },
  country: {
    label: 'Country',
    placeholder: 'Country Code (e.g. US, TH)',
  },
  phone: {
    label: 'Phone',
    placeholder: '+668 1234 567',
  },
  email: {
    label: 'Email',
    placeholder: 'name@example.com',
  },
};

export const CARD_FORM_TEXT_EN = {
  submitDefault: 'Pay Now',
  paymentMethod: 'Payment Method',
  cardNumber: 'Card Number',
  cardNumberPlaceholder: '•••• •••• •••• ••••',
  expires: 'Expires',
  expiryPlaceholder: 'MM / YY',
  cvc: 'CVC',
  cvcPlaceholder: '•••',
  cardholder: 'Cardholder',
  cardholderPlaceholder: 'Full Name',
  securityCode: 'Security Code',
  cardholderPreviewFallback: 'CARDHOLDER NAME',
  validationError: 'Please correct the invalid fields above.',
  tokenizing: 'Tokenizing card...',
  processing: 'Processing Payment...',
  paymentSuccess: 'Payment Success!',
  tokenizedSuccessfully: 'Tokenized Successfully',
  paymentFailed: 'Payment processing failed. Please try again.',
  // The host callback outlived the submit pipeline's bounded wait — the
  // token already exists; the failure surfaces so the UI re-enables.
  processingTimeout: 'Payment processing timed out. Please try again.',
  zipCode: 'ZIP Code',
  zipCodePlaceholder: '12345',
  gateway: 'Gateway',
  cardBrand: 'Card Brand',
  tokenId: 'Token ID',
  searchCountries: 'Search countries...',
  searchOptions: 'Search options',
  searchCountriesAria: 'Search countries',
  optionsList: 'Options list',
  countryList: 'Country list',
  optionsFound: (count: number) => `${count} options found`,
  countriesFound: (count: number) =>
    `${count} ${count === 1 ? 'country' : 'countries'} found`,
  noCountriesFound: (query: string) =>
    `No countries found matching "${query}"`,
  invalidCardNumber: 'Invalid card number.',
  invalidExpiry: 'Invalid or expired date.',
  invalidCvc: 'Invalid security code.',
  invalidName: 'Enter the cardholder name.',
  invalidEmail: 'Enter a valid email.',
  invalidPhone: 'Enter a valid phone number.',
  invalidPostalCode: 'Enter a valid postal code.',
  invalidCountry: 'Select a country.',
  invalidField: 'This field is required.',
  // Modal chrome (vanilla CardModal): the dialog's accessible name and its
  // close button's label.
  modalCheckoutLabel: 'Credit Card Checkout',
  modalCloseLabel: 'Close checkout modal',
  // Country autocomplete: the trigger/list placeholders.
  selectCountryPlaceholder: 'Select a country...',
  noCountriesFoundPlaceholder: 'No countries found',
  // Generic autocomplete widget defaults (used when a consumer builds a
  // non-country dropdown and passes no placeholders).
  selectPlaceholder: 'Select...',
  searchPlaceholderDefault: 'Search...',
  noResultsPlaceholder: 'No results found',
} as const;

/**
 * Runtime copy for the REST adapters (src/core/adapters) — the security
 * and network messages they throw, and the per-gateway fallbacks for a
 * failed vault response. One message system: every user-facing string the
 * adapters produce lives here, so no adapter can drift on wording.
 */
export const ADAPTER_TEXT_EN = {
  httpsRequired:
    'SECURITY: Payment operations require HTTPS. Please access the site over a secure connection.',
  requestTimeout: 'Request timed out.',
  networkFailed: 'Network connection failed.',
  stripeTokenizationFailed: 'Tokenization failed via Stripe API.',
  omiseTokenizationFailed: 'Tokenization failed via Omise API.',
} as const;
