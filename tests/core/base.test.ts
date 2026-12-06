import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  toFormUrlEncoded,
  enforceHttps,
  fetchWithTimeout,
  fetchJsonWithTimeout,
  normalizeNetworkError,
  PaymentGatewayError,
  NetworkError,
  ApiValidationError
} from '../../src/core/adapters/base';

describe('Adapter Base Utilities', () => {
  describe('toFormUrlEncoded', () => {
    it('should encode keys and values for x-www-form-urlencoded payloads', () => {
      const encoded = toFormUrlEncoded({
        'card[name]': 'John Doe',
        amount: 1000,
        note: 'A&B'
      });

      expect(encoded).toContain('card%5Bname%5D=John%20Doe');
      expect(encoded).toContain('amount=1000');
      expect(encoded).toContain('note=A%26B');
    });

    it('should exclude undefined values from payload', () => {
      const encoded = toFormUrlEncoded({
        keep: 'yes',
        drop: undefined
      });

      const params = new URLSearchParams(encoded);
      expect(params.get('keep')).toBe('yes');
      expect(params.has('drop')).toBe(false);
    });
  });

  describe('enforceHttps', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it('should throw a typed https_required error on plain-http origins outside the loopback allow-list', () => {
      // jsdom's default location is http://localhost, which enforceHttps
      // exempts — without this stub the guard never fires in tests.
      vi.stubGlobal('location', { protocol: 'http:', hostname: 'evil.example' });
      let thrown: unknown;
      try {
        enforceHttps();
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toBeInstanceOf(PaymentGatewayError);
      expect((thrown as PaymentGatewayError).code).toBe('https_required');
      expect((thrown as Error).message).toMatch(/require HTTPS/);
    });

    it.each([
      ['http://localhost', 'http:', 'localhost'],
      ['http://127.0.0.1', 'http:', '127.0.0.1'],
      ['https://checkout.example', 'https:', 'checkout.example'],
    ])('should allow %s', (_label, protocol, hostname) => {
      vi.stubGlobal('location', { protocol, hostname });
      expect(() => enforceHttps()).not.toThrow();
    });

    it('should be a no-op outside a browser environment (no window)', () => {
      vi.stubGlobal('window', undefined);
      expect(() => enforceHttps()).not.toThrow();
    });
  });

  describe('PaymentGatewayError hierarchy', () => {
    it('should construct base errors with message, code, and raw payload', () => {
      const error = new PaymentGatewayError('Gateway failed', 'gateway_error', { detail: 'x' });

      expect(error.name).toBe('PaymentGatewayError');
      expect(error.message).toBe('Gateway failed');
      expect(error.code).toBe('gateway_error');
      expect(error.raw).toEqual({ detail: 'x' });
    });

    it('should construct NetworkError with fixed code', () => {
      const error = new NetworkError('offline');

      expect(error.name).toBe('NetworkError');
      expect(error.code).toBe('network_error');
    });

    it('should default ApiValidationError code when omitted', () => {
      const error = new ApiValidationError('invalid request');

      expect(error.name).toBe('ApiValidationError');
      expect(error.code).toBe('validation_error');
    });

    it('should carry the HTTP status when provided', () => {
      const error = new PaymentGatewayError(
        'Gateway failed',
        'gateway_error',
        undefined,
        502,
      );

      expect(error.status).toBe(502);
    });

    it('should construct a NetworkError with a custom code', () => {
      const error = new NetworkError('Request timed out.', undefined, 'request_timeout');

      expect(error.name).toBe('NetworkError');
      expect(error.code).toBe('request_timeout');
    });
  });
});

describe('fetchWithTimeout', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('passes the abort signal through and resolves the response', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    const response = await fetchWithTimeout('https://vault.test/tokens', {
      method: 'POST',
    });

    expect(response.ok).toBe(true);
    const [, init] = fetchMock.mock.calls[0];
    expect((init as RequestInit).signal).toBeInstanceOf(AbortSignal);
    expect((init as RequestInit).method).toBe('POST');
  });

  it('aborts the in-flight request once the timeout elapses', async () => {
    vi.useFakeTimers();
    // A fetch that never settles on its own — only the abort signal can end it.
    vi.stubGlobal(
      'fetch',
      (_url: unknown, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () =>
            reject(new DOMException('The operation was aborted.', 'AbortError')),
          );
        }),
    );

    const pending = fetchWithTimeout('https://vault.test/tokens', {}, 1000);
    const rejection = pending.catch((err: unknown) => err);
    await vi.advanceTimersByTimeAsync(1001);

    const error = (await rejection) as DOMException;
    expect(error.name).toBe('AbortError');
  });

  it('clears the timer on success so the process is not held open', async () => {
    vi.useFakeTimers();
    const clearSpy = vi.spyOn(globalThis, 'clearTimeout');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true }));

    await fetchWithTimeout('https://vault.test/tokens', {}, 5000);

    expect(clearSpy).toHaveBeenCalled();
    clearSpy.mockRestore();
  });
});

describe('normalizeNetworkError', () => {
  it('maps AbortError to a request_timeout NetworkError, keeping the cause', () => {
    const abort = new DOMException('aborted', 'AbortError');
    const normalized = normalizeNetworkError(abort);
    expect(normalized).toBeInstanceOf(NetworkError);
    expect(normalized.message).toBe('Request timed out.');
    expect(normalized.code).toBe('request_timeout');
    expect(normalized.cause).toBe(abort);
    expect(normalized.raw).toBe(abort);
  });

  it('wraps real Errors in a NetworkError, preserving message and cause', () => {
    const boom = new Error('boom');
    const normalized = normalizeNetworkError(boom);
    expect(normalized).toBeInstanceOf(NetworkError);
    expect(normalized.message).toBe('boom');
    expect(normalized.code).toBe('network_error');
    expect(normalized.cause).toBe(boom);
  });

  it('wraps non-Error rejections with the network message and cause', () => {
    const normalized = normalizeNetworkError('string failure');
    expect(normalized).toBeInstanceOf(NetworkError);
    expect(normalized.message).toBe('Network connection failed.');
    expect(normalized.cause).toBe('string failure');
    expect(normalized).toBeInstanceOf(Error);
  });
});

describe('fetchJsonWithTimeout', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('returns the response with an empty payload when an error body is not JSON', async () => {
    // A 502 HTML page from a proxy/WAF must classify by status, not surface
    // JSON-parser gibberish as a connectivity failure.
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 502,
        json: () => Promise.reject(new SyntaxError('Unexpected token <')),
      }),
    );

    const { response, data } = await fetchJsonWithTimeout('https://vault.test/tokens', {});

    expect(response.status).toBe(502);
    expect(data).toEqual({});
  });

  it('rethrows the parse failure on a 2xx body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: () => Promise.reject(new SyntaxError('Unexpected token <')),
      }),
    );

    await expect(fetchJsonWithTimeout('https://vault.test/tokens', {})).rejects.toThrow(
      SyntaxError,
    );
  });

  it('keeps the abort timer armed while the body is consumed', async () => {
    vi.useFakeTimers();
    // fetch resolves, but the body stalls; only the abort can end it — this
    // proves the documented "timer stays armed through body consumption".
    vi.stubGlobal(
      'fetch',
      vi.fn((_url: unknown, init: RequestInit) => {
        const signal = init.signal as AbortSignal;
        return Promise.resolve({
          ok: true,
          json: () =>
            new Promise((_resolve, reject) =>
              signal.addEventListener('abort', () =>
                reject(new DOMException('The operation was aborted.', 'AbortError')),
              ),
            ),
        });
      }),
    );

    const pending = fetchJsonWithTimeout('https://vault.test/tokens', {});
    const rejection = pending.catch((err: unknown) => err);
    await vi.advanceTimersByTimeAsync(30_000);

    const error = (await rejection) as DOMException;
    expect(error.name).toBe('AbortError');
  });
});
