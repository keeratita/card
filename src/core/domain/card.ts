import { Token } from './token';
export type { Token };

// The field-name union lives in its own type-only module so the lang
// table can import it without a runtime edge from lang into core.
import type { OptionalCardField } from './card-fields';
export type { OptionalCardField } from './card-fields';
import type { CardFormTextOverrides } from '../../lang/text';

export interface Card {
  number: string;
  expMonth: string; // MM format (e.g. "12")
  expYear: string; // YY or YYYY format (e.g. "28" or "2028")
  cvc: string; // CVC/CVV code
  name: string; // Cardholder name
  // Billing details
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  country?: string; // 2-letter ISO country code
  phone?: string;
  email?: string;
}

export type CardFormPreset = 'none' | 'us' | 'billing' | 'contact';

export interface PaymentGateway {
  name: string; // "Stripe" or "Omise"
  tokenize(card: Card): Promise<Token>;
}

export interface CardFormOptions {
  adapter: PaymentGateway;
  preset?: CardFormPreset;
  fields?: OptionalCardField[];
  cardLabel?: string;
  submitButtonText?: string;
  /** Additive copy overrides — any subset of the shipped text surface,
   *  merged over the defaults for everything the form renders. */
  text?: CardFormTextOverrides;
  /** How long the host `onSubmit` may run before the form treats it as
   *  failed and re-enables (default 60s). A hung backend must not park
   *  the form in its processing state forever. */
  submitTimeoutMs?: number;
  onSubmit?: (data: { token: Token }) => Promise<void> | void;
  onError?: (error: Error) => void;
}
