import { Card, PaymentGateway, Token } from '../domain/card';
import {
  restTokenize,
  digitField,
  textField,
  type RestFieldSpec,
  type RestTokenizeConfig,
} from './rest-tokenize';
import { toFourDigitYear } from '../formatters/card-formatter';
import {
  MAX_CARD_NUMBER_LENGTH,
  MAX_CVC_LENGTH,
  MAX_NAME_LENGTH,
  MAX_ADDRESS_LINE_LENGTH,
  MAX_CITY_LENGTH,
  MAX_STATE_LENGTH,
  MAX_POSTAL_CODE_LENGTH,
  MAX_COUNTRY_LENGTH,
} from '../constants';
import { ADAPTER_TEXT_EN } from '../../lang/en';

export interface StripeAdapterOptions {
  /**
   * The Stripe API key.
   *
   * Note: When calling the Stripe Tokens API directly from the browser,
   * you use a public key (`pk_test_...` or `pk_live_...`). Never
   * expose your secret API key (`sk_...`) in client-side code.
   */
  publicKey: string;
}

interface StripeTokenBody {
  id?: string;
  error?: {
    message?: string;
    code?: string;
  };
}

/** The payload key map. Stripe's token card object carries billing
 *  address fields but no contact fields — phone/email are Omise-only, and
 *  adding them here would make the vault reject the request. */
const STRIPE_FIELDS: readonly RestFieldSpec[] = [
  {
    key: 'card[number]',
    field: 'number',
    required: true,
    transform: digitField(MAX_CARD_NUMBER_LENGTH),
  },
  {
    key: 'card[exp_month]',
    field: 'expMonth',
    required: true,
    transform: digitField(2),
  },
  {
    key: 'card[exp_year]',
    field: 'expYear',
    required: true,
    transform: toFourDigitYear,
  },
  {
    key: 'card[cvc]',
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
    key: 'card[address_line1]',
    field: 'addressLine1',
    required: false,
    transform: textField(MAX_ADDRESS_LINE_LENGTH),
  },
  {
    key: 'card[address_line2]',
    field: 'addressLine2',
    required: false,
    transform: textField(MAX_ADDRESS_LINE_LENGTH),
  },
  {
    key: 'card[address_city]',
    field: 'city',
    required: false,
    transform: textField(MAX_CITY_LENGTH),
  },
  {
    key: 'card[address_state]',
    field: 'state',
    required: false,
    transform: textField(MAX_STATE_LENGTH),
  },
  {
    key: 'card[address_zip]',
    field: 'postalCode',
    required: false,
    transform: textField(MAX_POSTAL_CODE_LENGTH),
  },
  {
    key: 'card[address_country]',
    field: 'country',
    required: false,
    transform: textField(MAX_COUNTRY_LENGTH, (v) => v.toUpperCase()),
  },
];

const STRIPE_CONFIG: RestTokenizeConfig<StripeTokenBody> = {
  gateway: 'stripe',
  endpoint: 'https://api.stripe.com/v1/tokens',
  // Stripe authenticates /v1/tokens with the API key in the Authorization
  // header. The docs' canonical form is HTTP Basic (`-u pk_…:` — key as
  // username, empty password) with Bearer as the documented equivalent for
  // cross-origin (browser) requests — Stripe's own "no API key provided"
  // error even instructs `Authorization: Bearer <key>`. Verified against
  // docs.stripe.com/api/authentication: a publishable key parses under both
  // schemes (2026-11).
  auth: (publicKey) => `Bearer ${publicKey}`,
  fields: STRIPE_FIELDS,
  fallbackMessage: ADAPTER_TEXT_EN.stripeTokenizationFailed,
  error: {
    message: (body) => body.error?.message,
    code: (body) => body.error?.code,
  },
};

export class StripeAdapter implements PaymentGateway {
  public readonly name = 'Stripe';
  private readonly publicKey: string;

  constructor(options: StripeAdapterOptions) {
    if (!options.publicKey) {
      throw new Error('Stripe public key is required.');
    }
    // Allowlist, not denylist: only publishable keys may reach the browser.
    // An sk_-only denylist misses Stripe restricted keys (rk_test_/rk_live_),
    // which are secrets that must never ship to a client.
    if (!/^pk_(test|live)_/.test(options.publicKey)) {
      throw new Error(
        'Stripe publishable key required (pk_test_ or pk_live_). Secret (sk_) and restricted (rk_) keys must never be exposed in the browser.',
      );
    }
    this.publicKey = options.publicKey;
  }

  tokenize(card: Card): Promise<Token> {
    return restTokenize(card, STRIPE_CONFIG, this.publicKey);
  }
}
