import { Card, PaymentGateway, Token } from '../domain/card';
import { ApiValidationError } from './base';
import {
  restTokenize,
  digitField,
  textField,
  type RestFieldSpec,
  type RestTokenizeConfig,
} from './rest-tokenize';
import { validateEmail, validatePhone } from '../domain/validation';
import { toFourDigitYear } from '../formatters/card-formatter';
import { CARD_FORM_TEXT_EN, ADAPTER_TEXT_EN } from '../../lang/en';
import {
  MAX_CARD_NUMBER_LENGTH,
  MAX_CVC_LENGTH,
  MAX_NAME_LENGTH,
  MAX_ADDRESS_LINE_LENGTH,
  MAX_CITY_LENGTH,
  MAX_STATE_LENGTH,
  MAX_POSTAL_CODE_LENGTH,
  MAX_COUNTRY_LENGTH,
  MAX_PHONE_LENGTH,
  MAX_EMAIL_LENGTH,
} from '../constants';

export interface OmiseAdapterOptions {
  publicKey: string;
}

function base64Encode(str: string): string {
  if (typeof btoa !== 'undefined') {
    return btoa(str);
  }
  throw new Error(
    'Base64 encoding not supported in this environment. Please use a browser environment.',
  );
}

interface OmiseTokenBody {
  id?: string;
  message?: string;
  code?: string;
}

/** Omise validates contact fields server-side; checking them here first
 *  keeps a malformed email/phone from costing a vault round-trip. Attach
 *  the field name only — never the card object (it holds the raw PAN and
 *  CVC), and never the value itself: cardholder contact details are PII
 *  that consumers must not leak into logging sinks via err.raw. */
function omisePreflight(card: Card): void {
  if (card.email && !validateEmail(card.email)) {
    throw new ApiValidationError(
      CARD_FORM_TEXT_EN.invalidEmail,
      'invalid_email',
      { field: 'email' },
    );
  }
  if (card.phone && !validatePhone(card.phone)) {
    throw new ApiValidationError(
      CARD_FORM_TEXT_EN.invalidPhone,
      'invalid_phone',
      { field: 'phone' },
    );
  }
}

/** The payload key map. Unlike Stripe, Omise's token card object also
 *  carries contact fields (phone/email). */
const OMISE_FIELDS: readonly RestFieldSpec[] = [
  {
    key: 'card[number]',
    field: 'number',
    required: true,
    transform: digitField(MAX_CARD_NUMBER_LENGTH),
  },
  {
    key: 'card[expiration_month]',
    field: 'expMonth',
    required: true,
    transform: digitField(2),
  },
  {
    key: 'card[expiration_year]',
    field: 'expYear',
    required: true,
    transform: toFourDigitYear,
  },
  {
    key: 'card[security_code]',
    field: 'cvc',
    required: true,
    transform: digitField(MAX_CVC_LENGTH),
  },
  {
    key: 'card[name]',
    field: 'name',
    required: true,
    transform: textField(MAX_NAME_LENGTH),
  },
  {
    key: 'card[street1]',
    field: 'addressLine1',
    required: false,
    transform: textField(MAX_ADDRESS_LINE_LENGTH),
  },
  {
    key: 'card[street2]',
    field: 'addressLine2',
    required: false,
    transform: textField(MAX_ADDRESS_LINE_LENGTH),
  },
  {
    key: 'card[city]',
    field: 'city',
    required: false,
    transform: textField(MAX_CITY_LENGTH),
  },
  {
    key: 'card[state]',
    field: 'state',
    required: false,
    transform: textField(MAX_STATE_LENGTH),
  },
  {
    key: 'card[postal_code]',
    field: 'postalCode',
    required: false,
    transform: textField(MAX_POSTAL_CODE_LENGTH),
  },
  {
    key: 'card[country]',
    field: 'country',
    required: false,
    transform: textField(MAX_COUNTRY_LENGTH, (v) => v.toUpperCase()),
  },
  {
    key: 'card[phone_number]',
    field: 'phone',
    required: false,
    transform: textField(MAX_PHONE_LENGTH),
  },
  {
    key: 'card[email]',
    field: 'email',
    required: false,
    transform: textField(MAX_EMAIL_LENGTH, (v) => v.toLowerCase()),
  },
];

const OMISE_CONFIG: RestTokenizeConfig<OmiseTokenBody> = {
  gateway: 'omise',
  endpoint: 'https://vault.omise.co/tokens',
  // HTTP Basic with the public key as username and an empty password —
  // exactly the docs' `curl -u $OMISE_PUBLIC_KEY:` form (docs.omise.co/api/
  // tokens); the Token API accepts public-key auth only. Verified 2026-11.
  auth: (publicKey) => 'Basic ' + base64Encode(publicKey + ':'),
  fields: OMISE_FIELDS,
  preflight: omisePreflight,
  fallbackMessage: ADAPTER_TEXT_EN.omiseTokenizationFailed,
  error: {
    message: (body) => body.message,
    code: (body) => body.code,
  },
};

export class OmiseAdapter implements PaymentGateway {
  public readonly name = 'Omise';
  private readonly publicKey: string;

  constructor(options: OmiseAdapterOptions) {
    if (!options.publicKey) {
      throw new Error('Omise public key is required.');
    }
    // Allowlist, mirroring StripeAdapter: only public keys (pkey_) may reach
    // the browser; secret keys (skey_) must never ship to a client.
    if (!/^pkey_(test|live)_/.test(options.publicKey)) {
      throw new Error(
        'Omise public key required (pkey_test_ or pkey_live_). Secret keys (skey_) must never be exposed in the browser.',
      );
    }
    this.publicKey = options.publicKey;
  }

  tokenize(card: Card): Promise<Token> {
    return restTokenize(card, OMISE_CONFIG, this.publicKey);
  }
}
