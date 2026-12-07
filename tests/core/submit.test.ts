import { describe, it, expect, vi, afterEach } from 'vitest';
import { runSubmit, maskedNumberDisplay } from '../../src/core/form/submit';
import type { PaymentGateway, Token } from '../../src/core/domain/card';
import { ApiValidationError } from '../../src/core/adapters/base';
import { CARD_FORM_TEXT_EN } from '../../src/lang/en';

const token: Token = { id: 'tok_1', gateway: 'stripe', raw: {} };

function gateway(impl: () => Promise<Token>): PaymentGateway {
  return { name: 'Stripe', tokenize: vi.fn(impl) };
}

const values = {
  number: '4242424242424242',
  expiry: '12 / 30',
  cvc: '123',
  name: 'Jane Doe',
  postalCode: '10001',
};

describe('submit pipeline', () => {
  it('runs the happy sequence in order: validate, tokenize, host, scrub, success', async () => {
    const order: string[] = [];
    const outcome = await runSubmit(
      {
        adapter: gateway(async () => token),
        onSubmit: async () => {
          order.push('host');
        },
        onPhase: (phase) => order.push(phase.name),
      },
      {
        values,
        buildFields: ['postalCode'],
        validate: () => {
          order.push('validate');
          return true;
        },
        scrub: () => order.push('scrub'),
      },
    );
    expect(outcome).toEqual({ name: 'success', token });
    expect(order).toEqual([
      'validate',
      'tokenizing',
      'processing',
      'host',
      'scrub',
      'success',
    ]);
  });

  it('builds the card through the requested field set', async () => {
    const tokenize = vi.fn(async () => token);
    await runSubmit(
      { adapter: { name: 'Stripe', tokenize } },
      {
        values,
        buildFields: ['postalCode'],
        validate: () => true,
        scrub: () => {},
      },
    );
    expect(tokenize).toHaveBeenCalledWith(
      expect.objectContaining({
        number: '4242424242424242',
        expMonth: '12',
        expYear: '30',
        cvc: '123',
        name: 'Jane Doe',
        postalCode: '10001',
      }),
    );
  });

  it('blocks the gate on validation failure with the typed error', async () => {
    const tokenize = vi.fn(async () => token);
    const onError = vi.fn();
    const outcome = await runSubmit(
      { adapter: { name: 'Stripe', tokenize }, onError },
      { values, buildFields: [], validate: () => false, scrub: () => {} },
    );
    expect(outcome.name).toBe('invalid');
    expect(tokenize).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledTimes(1);
    const err = onError.mock.calls[0][0] as ApiValidationError;
    expect(err).toBeInstanceOf(ApiValidationError);
    expect(err.code).toBe('validation_error');
    expect(err.message).toBe(CARD_FORM_TEXT_EN.validationError);
  });

  it('runs without onError/onPhase handlers (they are optional)', async () => {
    const outcome = await runSubmit(
      { adapter: gateway(async () => token) },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );
    expect(outcome.name).toBe('success');
  });

  it('classifies a tokenize rejection as failed without scrubbing', async () => {
    const boom = new Error('vault unreachable');
    const onError = vi.fn();
    const scrub = vi.fn();
    const outcome = await runSubmit(
      { adapter: gateway(async () => { throw boom; }), onError },
      { values, buildFields: [], validate: () => true, scrub },
    );
    expect(outcome).toEqual({ name: 'failed', error: boom });
    expect(onError).toHaveBeenCalledWith(boom);
    expect(scrub).not.toHaveBeenCalled();
  });

  it('wraps a non-Error tokenize rejection with the payment-failed copy, keeping the cause', async () => {
    const onError = vi.fn();
    const outcome = await runSubmit(
      { adapter: gateway(async () => { throw 'string failure'; }), onError },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );
    expect(outcome.name).toBe('failed');
    const error = (outcome as { error: Error }).error;
    // The UI gets the generic copy (a raw rejection value can be internal
    // junk); the value itself stays reachable on `cause`.
    expect(error.message).toBe(CARD_FORM_TEXT_EN.paymentFailed);
    expect(error.cause).toBe('string failure');
  });

  it('classifies a host rejection as failed after tokenizing, without scrubbing', async () => {
    const boom = new Error('backend down');
    const onError = vi.fn();
    const scrub = vi.fn();
    const outcome = await runSubmit(
      {
        adapter: gateway(async () => token),
        onSubmit: async () => {
          throw boom;
        },
        onError,
      },
      { values, buildFields: [], validate: () => true, scrub },
    );
    expect(outcome).toEqual({ name: 'failed', error: boom });
    expect(onError).toHaveBeenCalledWith(boom);
    expect(scrub).not.toHaveBeenCalled();
  });

  it('wraps a non-Error host rejection with the payment-failed copy', async () => {
    const outcome = await runSubmit(
      {
        adapter: gateway(async () => token),
        // eslint-disable-next-line @typescript-eslint/no-throw-literal
        onSubmit: (() => { throw 'backend exploded'; }) as never,
      },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );
    expect(outcome.name).toBe('failed');
    const error = (outcome as { error: Error }).error;
    expect(error.message).toBe(CARD_FORM_TEXT_EN.paymentFailed);
    expect(error.cause).toBe('backend exploded');
  });

  it('does not hang when the host returns a plain value', async () => {
    const outcome = await runSubmit(
      {
        adapter: gateway(async () => token),
        onSubmit: (() => 42) as unknown as (data: { token: Token }) => void,
      },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );
    expect(outcome.name).toBe('success');
  });

  it('honors additive text overrides for the pipeline copy', async () => {
    // The validation summary carries the override…
    const invalid = await runSubmit(
      {
        adapter: gateway(async () => token),
        text: { validationError: 'Bitte korrigieren.' },
      },
      { values, buildFields: [], validate: () => false, scrub: () => {} },
    );
    expect((invalid as { error: Error }).error.message).toBe(
      'Bitte korrigieren.',
    );

    // …and so does the payment-failed fallback for a non-Error rejection.
    const failed = await runSubmit(
      {
        adapter: gateway(async () => {
          throw 'x';
        }),
        text: { paymentFailed: 'Zahlung fehlgeschlagen.' },
      },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );
    expect((failed as { error: Error }).error.message).toBe(
      'Zahlung fehlgeschlagen.',
    );
  });

  it('awaits a thenable host result before scrubbing', async () => {
    const order: string[] = [];
    await runSubmit(
      {
        adapter: gateway(async () => token),
        onSubmit: () =>
          new Promise<void>((resolve) =>
            setTimeout(() => {
              order.push('host-settled');
              resolve();
            }, 0),
          ),
      },
      {
        values,
        buildFields: [],
        validate: () => true,
        scrub: () => order.push('scrub'),
      },
    );
    expect(order.indexOf('host-settled')).toBeLessThan(
      order.indexOf('scrub'),
    );
  });
});

describe('host await bound', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('surfaces a hung host callback as a failed phase after the timeout', async () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    const scrub = vi.fn();
    const promise = runSubmit(
      {
        adapter: gateway(async () => token),
        // Never settles — the hung-host case.
        onSubmit: () => new Promise<void>(() => {}),
        onError,
        submitTimeoutMs: 50,
      },
      { values, buildFields: [], validate: () => true, scrub },
    );

    await vi.advanceTimersByTimeAsync(60);
    const outcome = await promise;

    expect(outcome.name).toBe('failed');
    const error = (outcome as { error: Error }).error;
    expect(error.message).toBe(CARD_FORM_TEXT_EN.processingTimeout);
    expect(onError).toHaveBeenCalledWith(error);
    // The scrub is skipped on failure — a retry still has the card data.
    expect(scrub).not.toHaveBeenCalled();
  });

  it('uses the 60s default when no timeout is configured', async () => {
    vi.useFakeTimers();
    const onError = vi.fn();
    const promise = runSubmit(
      {
        adapter: gateway(async () => token),
        onSubmit: () => new Promise<void>(() => {}),
        onError,
      },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );

    await vi.advanceTimersByTimeAsync(59_000);
    expect(onError).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2_000);
    await promise;
    expect(onError).toHaveBeenCalledTimes(1);
    expect((onError.mock.calls[0][0] as Error).message).toBe(
      CARD_FORM_TEXT_EN.processingTimeout,
    );
  });

  it('leaves no dangling timer when the host settles first', async () => {
    vi.useFakeTimers();
    const promise = runSubmit(
      {
        adapter: gateway(async () => token),
        onSubmit: async () => {},
      },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );

    await vi.advanceTimersByTimeAsync(0);
    await promise;
    // The race's finally cleared the armed timeout.
    expect(vi.getTimerCount()).toBe(0);
  });

  it('honors the text override for the timeout copy', async () => {
    vi.useFakeTimers();
    const promise = runSubmit(
      {
        adapter: gateway(async () => token),
        onSubmit: () => new Promise<void>(() => {}),
        text: { processingTimeout: 'Zeitüberschreitung.' },
        submitTimeoutMs: 10,
      },
      { values, buildFields: [], validate: () => true, scrub: () => {} },
    );

    await vi.advanceTimersByTimeAsync(20);
    const outcome = await promise;
    expect((outcome as { error: Error }).error.message).toBe(
      'Zeitüberschreitung.',
    );
  });
});

describe('maskedNumberDisplay', () => {
  it('masks everything but the last four digits', () => {
    expect(maskedNumberDisplay('4242424242424242')).toBe('•••• •••• •••• 4242');
    expect(maskedNumberDisplay('4242 4242 4242 4242')).toBe(
      '•••• •••• •••• 4242',
    );
  });

  it('renders the empty-mask form for a number without digits', () => {
    expect(maskedNumberDisplay('')).toBe('•••• •••• •••• ');
  });
});
