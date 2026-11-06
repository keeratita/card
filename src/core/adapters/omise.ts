import { Card, PaymentGateway, Token } from '../domain/card';
import {
  ApiValidationError,
  NetworkError,
  PaymentGatewayError,
  toFormUrlEncoded,
  enforceHttps,
  fetchJsonWithTimeout,
  normalizeNetworkError,
} from './base';
import { normalizeText } from '../security';
import { cleanDigits, toFourDigitYear } from '../formatters/card-formatter';
import { validateCardFieldsStrict } from './validate-card';
import { validateEmail, validatePhone } from '../domain/validation';
import {
  MAX_CVC_LENGTH,
  MAX_NAME_LENGTH,
  MAX_ADDRESS_LINE_LENGTH,
  MAX_CITY_LENGTH,
  MAX_STATE_LENGTH,
  MAX_POSTAL_CODE_LENGTH,
  MAX_COUNTRY_LENGTH,
  MAX_PHONE_LENGTH,
  MAX_EMAIL_LENGTH,
  PACKAGE_VERSION,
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

function buildOmisePayload(
  card: Card,
  publicKey: string,
): { body: string; auth: string } {
  const payload: Record<string, string> = {
    'card[number]': cleanDigits(card.number),
    'card[expiration_month]': cleanDigits(card.expMonth).slice(0, 2),
    'card[expiration_year]': toFourDigitYear(card.expYear),
    'card[security_code]': cleanDigits(card.cvc).slice(0, MAX_CVC_LENGTH),
    'card[name]': normalizeText(card.name, MAX_NAME_LENGTH),
  };

  if (card.addressLine1)
    payload['card[street1]'] = normalizeText(
      card.addressLine1,
      MAX_ADDRESS_LINE_LENGTH,
    );
  if (card.addressLine2)
    payload['card[street2]'] = normalizeText(
      card.addressLine2,
      MAX_ADDRESS_LINE_LENGTH,
    );
  if (card.city)
    payload['card[city]'] = normalizeText(card.city, MAX_CITY_LENGTH);
  if (card.state)
    payload['card[state]'] = normalizeText(card.state, MAX_STATE_LENGTH);
  if (card.postalCode)
    payload['card[postal_code]'] = normalizeText(
      card.postalCode,
      MAX_POSTAL_CODE_LENGTH,
    );
  if (card.country)
    payload['card[country]'] = normalizeText(
      card.country,
      MAX_COUNTRY_LENGTH,
      (v) => v.toUpperCase(),
    );
  if (card.phone)
    payload['card[phone_number]'] = normalizeText(card.phone, MAX_PHONE_LENGTH);
  if (card.email)
    payload['card[email]'] = normalizeText(
      card.email,
      MAX_EMAIL_LENGTH,
      (v) => v.toLowerCase(),
    );

  // HTTP Basic with the public key as username and an empty password —
  // exactly the docs' `curl -u $OMISE_PUBLIC_KEY:` form (docs.omise.co/api/
  // tokens); the Token API accepts public-key auth only. Verified 2026-11.
  const credential = publicKey + ':';
  return {
    body: toFormUrlEncoded(payload),
    auth: 'Basic ' + base64Encode(credential),
  };
}

export class OmiseAdapter implements PaymentGateway {
  public readonly name = 'Omise';
  private readonly publicKey: string;

  constructor(options: OmiseAdapterOptions) {
    if (!options.publicKey) {
      throw new Error('Omise public key is required.');
    }
    if (options.publicKey.startsWith('skey_')) {
      throw new Error(
        'Omise secret keys (skey_) must never be exposed in the browser. Provide a public key (pkey_).',
      );
    }
    this.publicKey = options.publicKey;
  }

  async tokenize(card: Card): Promise<Token> {
    enforceHttps();
    validateCardFieldsStrict(card);

    if (card.email && !validateEmail(card.email)) {
      throw new ApiValidationError(
        'Invalid email address.',
        'invalid_email',
        // Never attach the card object here: it holds the raw PAN and CVC.
        { email: card.email },
      );
    }
    if (card.phone && !validatePhone(card.phone)) {
      throw new ApiValidationError(
        'Invalid phone number.',
        'invalid_phone',
        // Never attach the card object here: it holds the raw PAN and CVC.
        { phone: card.phone },
      );
    }

    const { body, auth } = buildOmisePayload(card, this.publicKey);

    try {
      const { response, data } = await fetchJsonWithTimeout<{
        id?: string;
        message?: string;
        code?: string;
      }>('https://vault.omise.co/tokens', {
        method: 'POST',
        headers: {
          Authorization: auth,
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': `@keeratita/card/${PACKAGE_VERSION}`,
        },
        body,
      });

      if (!response.ok) {
        throw new ApiValidationError(
          data.message || 'Tokenization failed via Omise API.',
          data.code || 'tokenization_failed',
          data,
        );
      }

      return {
        id: data.id || '',
        gateway: 'omise',
        raw: data,
      };
    } catch (error) {
      if (error instanceof PaymentGatewayError) throw error;
      throw new NetworkError(normalizeNetworkError(error).message, error);
    }
  }
}
