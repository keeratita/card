import { ADAPTER_TEXT_EN } from '../../lang/en';

export function enforceHttps(): void {
  if (typeof window === 'undefined' || !window.location) return;
  const { protocol, hostname } = window.location;
  if (
    protocol === 'http:' &&
    hostname !== 'localhost' &&
    hostname !== '127.0.0.1'
  ) {
    throw new PaymentGatewayError(
      ADAPTER_TEXT_EN.httpsRequired,
      'https_required',
    );
  }
}

export function toFormUrlEncoded(
  data: Record<string, string | number | undefined>,
): string {
  return Object.entries(data)
    .filter(([_, value]) => value !== undefined)
    .map(
      ([key, value]) =>
        `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`,
    )
    .join('&');
}

export const DEFAULT_TIMEOUT_MS = 30_000;

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Fetches a URL and parses the JSON body under a single timeout.
 * Unlike `fetchWithTimeout`, the abort timer stays armed until the body is
 * consumed, so a stalled response body cannot hang the caller indefinitely.
 *
 * A non-JSON body on an error response (502 HTML from a proxy/WAF, a
 * rate-limit text page) must not erase the status: the parse failure is
 * swallowed and an empty payload returned so the caller classifies by
 * `response.ok`/`response.status`. On a 2xx the parse error stays meaningful
 * and is rethrown (callers map it into the network-error taxonomy).
 */
export async function fetchJsonWithTimeout<T = unknown>(
  url: string,
  init: RequestInit,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<{ response: Response; data: T }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    try {
      const data = (await response.json()) as T;
      return { response, data };
    } catch (parseError) {
      if (response.ok) throw parseError;
      return { response, data: {} as T };
    }
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Normalizes any thrown value into the gateway error taxonomy. Timeouts get
 * their own code — the request may have reached the vault (retry semantics
 * differ from a connection failure that never left the browser) — and the
 * original error is preserved as both `cause` and `raw`.
 */
export function normalizeNetworkError(error: unknown): NetworkError {
  // DOMException inherits from Error in modern browsers, so the AbortError
  // check must come first or timeouts would surface as generic network errors.
  if (error instanceof DOMException && error.name === 'AbortError') {
    return new NetworkError(
      ADAPTER_TEXT_EN.requestTimeout,
      error,
      'request_timeout',
      undefined,
      {
        cause: error,
      },
    );
  }
  if (error instanceof Error) {
    return new NetworkError(
      error.message,
      error,
      undefined,
      undefined,
      { cause: error },
    );
  }
  return new NetworkError(
    ADAPTER_TEXT_EN.networkFailed,
    error,
    undefined,
    undefined,
    {
      cause: error,
    },
  );
}
export class PaymentGatewayError extends Error {
  constructor(
    message: string,
    public readonly code?: string,
    public readonly raw?: unknown,
    /** HTTP status of the gateway response, when the failure came from one. */
    public readonly status?: number,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'PaymentGatewayError';
  }
}
export class NetworkError extends PaymentGatewayError {
  constructor(
    message: string,
    raw?: unknown,
    code?: string,
    status?: number,
    options?: ErrorOptions,
  ) {
    super(message, code || 'network_error', raw, status, options);
    this.name = 'NetworkError';
  }
}
export class ApiValidationError extends PaymentGatewayError {
  constructor(
    message: string,
    code?: string,
    raw?: unknown,
    status?: number,
    options?: ErrorOptions,
  ) {
    super(message, code || 'validation_error', raw, status, options);
    this.name = 'ApiValidationError';
  }
}
