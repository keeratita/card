import { Card, OptionalCardField, Token } from '../domain/card';
import {
  ApiValidationError,
  PaymentGatewayError,
  toFormUrlEncoded,
  enforceHttps,
  fetchJsonWithTimeout,
  normalizeNetworkError,
} from './base';
import { validateCardFieldsStrict } from './validate-card';
import { normalizeText } from '../security';
import { cleanDigits } from '../formatters/card-formatter';
import { PACKAGE_VERSION } from '../constants';

/**
 * The shared REST tokenization runner: one implementation of the
 * vault-call shape (HTTPS gate → client-side validation → gateway
 * pre-flight → form-encoded payload → single-timeout fetch → taxonomy
 * error mapping) so every gateway adapter is a config table instead of a
 * hand-rolled copy. Adapters keep only what is genuinely theirs: key
 * validation, the payload key map, auth, and gateway-specific checks.
 */

/** A Card field a payload key map can read: the five core fields plus
 *  every optional field (the Card type declares exactly this union). */
export type RestCardField =
  | 'number'
  | 'expMonth'
  | 'expYear'
  | 'cvc'
  | 'name'
  | OptionalCardField;

export interface RestFieldSpec {
  /** The payload key, e.g. `card[exp_month]`. */
  key: string;
  /** The Card field to read. */
  field: RestCardField;
  /** Required fields are always sent; optional fields are skipped when
   *  unset, so a bare card never leaks empty optional params. */
  required: boolean;
  /** Value transform (digit cleaning, text normalization, case folding). */
  transform: (value: string) => string;
}

export interface RestTokenizeConfig<TBody = Record<string, unknown>> {
  /** The `gateway` discriminator on the returned Token — typed from Token
   *  itself, so a new gateway widens both together. */
  gateway: Token['gateway'];
  endpoint: string;
  /** Authorization header value for the publishable key. */
  auth: (publicKey: string) => string;
  /** The payload key map, in wire order. */
  fields: readonly RestFieldSpec[];
  /** Gateway-specific checks that run before any network call. */
  preflight?: (card: Card) => void;
  /** Where the error message/code live in a failed response body. */
  error: {
    message: (body: TBody) => string | undefined;
    code: (body: TBody) => string | undefined;
  };
  /** Copy for a failed response that carries no message of its own. */
  fallbackMessage: string;
}

/** Digits-only transform clamped to the gateway's field length. */
export function digitField(maxLength: number): (value: string) => string {
  return (value) => cleanDigits(value).slice(0, maxLength);
}

/** Free-text transform: sanitize, trim, optional case folding, clamp. */
export function textField(
  maxLength: number,
  transform?: (value: string) => string,
): (value: string) => string {
  return (value) => normalizeText(value, maxLength, transform);
}

export async function restTokenize<TBody extends { id?: string }>(
  card: Card,
  config: RestTokenizeConfig<TBody>,
  publicKey: string,
): Promise<Token> {
  enforceHttps();

  // Client-side gate before any network call: the raw PAN must not leave
  // the browser for a card that was never valid.
  validateCardFieldsStrict(card);
  config.preflight?.(card);

  const payload: Record<string, string> = {};
  for (const spec of config.fields) {
    const value = card[spec.field] ?? '';
    if (!spec.required && !value) continue;
    payload[spec.key] = spec.transform(value);
  }

  try {
    const { response, data } = await fetchJsonWithTimeout<TBody>(
      config.endpoint,
      {
        method: 'POST',
        headers: {
          Authorization: config.auth(publicKey),
          'Content-Type': 'application/x-www-form-urlencoded',
          'User-Agent': `@keeratita/card/${PACKAGE_VERSION}`,
        },
        body: toFormUrlEncoded(payload),
      },
    );

    if (!response.ok) {
      throw new ApiValidationError(
        config.error.message(data) || config.fallbackMessage,
        config.error.code(data) || 'tokenization_failed',
        data,
        response.status,
      );
    }

    return {
      id: data.id || '',
      gateway: config.gateway,
      raw: data,
    };
  } catch (error) {
    if (error instanceof PaymentGatewayError) throw error;
    // normalizeNetworkError already returns the taxonomy error (with the
    // timeout vs connection-failure distinction) — rethrow it as-is.
    throw normalizeNetworkError(error);
  }
}
