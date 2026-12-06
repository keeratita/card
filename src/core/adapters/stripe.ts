import { Card, PaymentGateway, Token } from '../domain/card';
import {
  ApiValidationError,
  PaymentGatewayError,
  toFormUrlEncoded,
  enforceHttps,
  fetchJsonWithTimeout,
  normalizeNetworkError,
} from './base';
import { normalizeText } from '../security';
import { cleanDigits, toFourDigitYear } from '../formatters/card-formatter';
import { validateCardFieldsStrict } from './validate-card';
import {
  MAX_CARD_NUMBER_LENGTH,
  MAX_CVC_LENGTH,
  MAX_NAME_LENGTH,
  MAX_ADDRESS_LINE_LENGTH,
  MAX_CITY_LENGTH,
  MAX_STATE_LENGTH,
  MAX_POSTAL_CODE_LENGTH,
  MAX_COUNTRY_LENGTH,
  PACKAGE_VERSION,
} from '../constants';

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

  async tokenize(card: Card): Promise<Token> {
    enforceHttps();

    validateCardFieldsStrict(card);

    const cleanNumber = cleanDigits(card.number).slice(0, MAX_CARD_NUMBER_LENGTH);

    const payload: Record<string, string> = {
      'card[number]': cleanNumber,
      'card[exp_month]': cleanDigits(card.expMonth).slice(0, 2),
      'card[exp_year]': toFourDigitYear(card.expYear),
      'card[cvc]': cleanDigits(card.cvc).slice(0, MAX_CVC_LENGTH),
      'card[name]': normalizeText(card.name, MAX_NAME_LENGTH),
    };

    if (card.addressLine1)
      payload['card[address_line1]'] = normalizeText(card.addressLine1, MAX_ADDRESS_LINE_LENGTH);
    if (card.addressLine2)
      payload['card[address_line2]'] = normalizeText(card.addressLine2, MAX_ADDRESS_LINE_LENGTH);
    if (card.city)
      payload['card[address_city]'] = normalizeText(card.city, MAX_CITY_LENGTH);
    if (card.state)
      payload['card[address_state]'] = normalizeText(card.state, MAX_STATE_LENGTH);
    if (card.postalCode)
      payload['card[address_zip]'] = normalizeText(card.postalCode, MAX_POSTAL_CODE_LENGTH);
    if (card.country)
      payload['card[address_country]'] = normalizeText(card.country, MAX_COUNTRY_LENGTH, (v) => v.toUpperCase());

    try {
      const { response, data } = await fetchJsonWithTimeout<{
        id?: string;
        error?: {
          message?: string;
          code?: string;
        };
      }>('https://api.stripe.com/v1/tokens', {
        method: 'POST',
        headers: {
          // Stripe authenticates /v1/tokens with the API key in the
          // Authorization header. The docs' canonical form is HTTP Basic
          // (`-u pk_…:` — key as username, empty password) with Bearer as
          // the documented equivalent for cross-origin (browser) requests —
          // Stripe's own "no API key provided" error even instructs
          // `Authorization: Bearer <key>`. Verified against
          // docs.stripe.com/api/authentication: a publishable key parses
          // under both schemes (2026-11).
          Authorization: `Bearer ${this.publicKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': `@keeratita/card/${PACKAGE_VERSION}`,
        },
        body: toFormUrlEncoded(payload),
      });

      if (!response.ok) {
        throw new ApiValidationError(
          data.error?.message || 'Tokenization failed via Stripe API.',
          data.error?.code || 'tokenization_failed',
          data,
          response.status,
        );
      }

      return {
        id: data.id || '',
        gateway: 'stripe',
        raw: data,
      };
    } catch (error) {
      if (error instanceof PaymentGatewayError) throw error;
      // normalizeNetworkError already returns the taxonomy error (with the
      // timeout vs connection-failure distinction) — rethrow it as-is.
      throw normalizeNetworkError(error);
    }
  }
}