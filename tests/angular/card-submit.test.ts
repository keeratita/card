import { describe, it, expect, vi, afterEach } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import {
  CardSubmit,
  CARD_SUBMIT_CONFIG,
  CardSubmitConfig,
  CardSubmitValues,
} from '../../src/angular/card-submit';
import type { PaymentGateway, Token } from '../../src/core/domain/card';
import { ApiValidationError } from '../../src/core/adapters/base';

getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(),
);

const TOKEN: Token = { id: 'tok_1', gateway: 'stripe', raw: {} };

const VALID: CardSubmitValues = {
  number: '4242424242424242',
  expiry: '12 / 30',
  cvc: '123',
  name: 'John Doe',
};

/** Form-shaped values: createCardFormGroup builds every optional control,
 *  reporting unset ones as null. */
const FORM_SHAPED: CardSubmitValues = {
  ...VALID,
  addressLine1: null,
  addressLine2: null,
  city: null,
  state: null,
  postalCode: null,
  country: null,
  email: null,
  phone: null,
};

function createService(config: Partial<CardSubmitConfig> = {}): CardSubmit {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({
    providers: [
      {
        provide: CARD_SUBMIT_CONFIG,
        useValue: {
          adapter: {
            name: 'Stripe',
            tokenize: async () => TOKEN,
          } as PaymentGateway,
          ...config,
        },
      },
      CardSubmit,
    ],
  });
  return TestBed.inject(CardSubmit);
}

describe('Angular CardSubmit service', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('completes the happy path: signals track success and the token', async () => {
    const tokenize = vi.fn(async () => TOKEN);
    const onSubmit = vi.fn(async () => {});
    const service = createService({
      adapter: { name: 'Stripe', tokenize },
      onSubmit,
    });

    const outcome = await service.submit(VALID);

    expect(outcome).toEqual({ name: 'success', token: TOKEN });
    expect(service.state()).toBe('success');
    expect(service.isSuccess()).toBe(true);
    expect(service.isSubmitting()).toBe(false);
    expect(service.token()).toEqual(TOKEN);
    expect(service.error()).toBeNull();
    expect(onSubmit).toHaveBeenCalledWith({ token: TOKEN });
  });

  it('builds the card with every non-empty optional field (value-driven)', async () => {
    const tokenize = vi.fn(async () => TOKEN);
    const service = createService({
      adapter: { name: 'Stripe', tokenize },
    });

    await service.submit({ ...VALID, email: 'jane@example.com', postalCode: null });

    expect(tokenize).toHaveBeenCalledWith(
      expect.objectContaining({
        number: '4242424242424242',
        expMonth: '12',
        expYear: '30',
        cvc: '123',
        name: 'John Doe',
        email: 'jane@example.com',
      }),
    );
    // The null optional control must not leak into the payload.
    expect(tokenize.mock.calls[0][0]).not.toHaveProperty('postalCode');
  });

  it('accepts form-shaped values with null optional controls', async () => {
    const service = createService();
    const outcome = await service.submit(FORM_SHAPED);
    expect(outcome.name).toBe('success');
  });

  it('rejects an empty form (null core controls) before tokenizing', async () => {
    const tokenize = vi.fn(async () => TOKEN);
    const service = createService({ adapter: { name: 'Stripe', tokenize } });

    const outcome = await service.submit({
      number: null,
      expiry: null,
      cvc: null,
      name: null,
    });

    expect(outcome.name).toBe('invalid');
    expect(tokenize).not.toHaveBeenCalled();
    expect(service.state()).toBe('error');
  });

  it('blocks the gate on an invalid card number with the typed error', async () => {
    const tokenize = vi.fn(async () => TOKEN);
    const onError = vi.fn();
    const service = createService({
      adapter: { name: 'Stripe', tokenize },
      onError,
    });

    const outcome = await service.submit({ ...VALID, number: '1234' });

    expect(outcome.name).toBe('invalid');
    expect(tokenize).not.toHaveBeenCalled();
    expect(service.state()).toBe('error');
    expect(service.isSuccess()).toBe(false);
    const error = service.error();
    expect(error).toBeInstanceOf(ApiValidationError);
    expect((error as ApiValidationError).code).toBe('validation_error');
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it('requires active preset fields (empty required optional blocks submit)', async () => {
    const tokenize = vi.fn(async () => TOKEN);
    const service = createService({
      adapter: { name: 'Stripe', tokenize },
      preset: 'us',
    });

    const outcome = await service.submit({ ...VALID, postalCode: '' });

    expect(outcome.name).toBe('invalid');
    expect(tokenize).not.toHaveBeenCalled();
  });

  it('structurally validates inactive optional fields that hold a value', async () => {
    const tokenize = vi.fn(async () => TOKEN);
    const service = createService({ adapter: { name: 'Stripe', tokenize } });

    const outcome = await service.submit({ ...VALID, email: 'not-an-email' });

    expect(outcome.name).toBe('invalid');
    expect(tokenize).not.toHaveBeenCalled();
  });

  it('honors text overrides for the pipeline copy', async () => {
    const service = createService({
      text: { validationError: 'Bitte korrigieren.' },
    });

    const outcome = await service.submit({ ...VALID, number: '1234' });

    expect(outcome.name).toBe('invalid');
    expect(service.error()?.message).toBe('Bitte korrigieren.');
  });

  it('surfaces tokenize failures through the error signal', async () => {
    const tokenize = vi.fn(async () => {
      throw new Error('Card declined.');
    });
    const service = createService({ adapter: { name: 'Stripe', tokenize } });

    const outcome = await service.submit(VALID);

    expect(outcome.name).toBe('failed');
    expect(service.state()).toBe('error');
    expect(service.error()?.message).toBe('Card declined.');
    expect(service.token()).toBeNull();
    expect(service.isSuccess()).toBe(false);
  });

  it('surfaces host rejections through the error signal', async () => {
    const service = createService({
      adapter: { name: 'Stripe', tokenize: async () => TOKEN },
      onSubmit: async () => {
        throw new Error('backend down');
      },
    });

    const outcome = await service.submit(VALID);

    expect(outcome.name).toBe('failed');
    expect(service.state()).toBe('error');
    expect(service.error()?.message).toBe('backend down');
  });

  it('exposes isSubmitting while tokenizing', async () => {
    let resolveTokenize!: (token: Token) => void;
    const tokenize = vi.fn(
      () =>
        new Promise<Token>((resolve) => {
          resolveTokenize = resolve;
        }),
    );
    const service = createService({ adapter: { name: 'Stripe', tokenize } });

    const promise = service.submit(VALID);

    // The gate ran synchronously; the tokenize phase is in flight.
    expect(service.state()).toBe('tokenizing');
    expect(service.isSubmitting()).toBe(true);

    resolveTokenize(TOKEN);
    const outcome = await promise;
    expect(outcome.name).toBe('success');
    expect(service.isSubmitting()).toBe(false);
  });

  it('exposes isSubmitting while the host callback runs', async () => {
    let resolveTokenize!: (token: Token) => void;
    let resolveHost!: () => void;
    const tokenize = vi.fn(
      () =>
        new Promise<Token>((resolve) => {
          resolveTokenize = resolve;
        }),
    );
    const onSubmit = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveHost = resolve;
        }),
    );
    const service = createService({
      adapter: { name: 'Stripe', tokenize },
      onSubmit,
    });

    const promise = service.submit(VALID);
    resolveTokenize(TOKEN);
    // Let the tokenize continuation run so the host phase is entered.
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(service.state()).toBe('processing');
    expect(service.isSubmitting()).toBe(true);

    resolveHost();
    const outcome = await promise;
    expect(outcome.name).toBe('success');
  });

  it('shares the in-flight run across concurrent submits', async () => {
    const tokenize = vi.fn(async () => TOKEN);
    const service = createService({ adapter: { name: 'Stripe', tokenize } });

    const [first, second] = await Promise.all([
      service.submit(VALID),
      service.submit(VALID),
    ]);

    expect(tokenize).toHaveBeenCalledTimes(1);
    expect(first).toEqual(second);
  });

  it('releases the guard after a failed run so a retry can proceed', async () => {
    const tokenize = vi
      .fn()
      .mockRejectedValueOnce(new Error('declined'))
      .mockResolvedValueOnce(TOKEN);
    const service = createService({ adapter: { name: 'Stripe', tokenize } });

    const first = await service.submit(VALID);
    expect(first.name).toBe('failed');

    const second = await service.submit(VALID);
    expect(second.name).toBe('success');
    expect(tokenize).toHaveBeenCalledTimes(2);
  });
});
