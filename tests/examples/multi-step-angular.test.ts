/**
 * UI regression suite for the Angular multi-step checkout's payment step
 * (examples/angular/src/components/multi-step-checkout.component.ts),
 * pinning the per-field invalid styling added to match the React demo:
 *
 * - the red-border state (ng-invalid + ng-touched) appears exactly on the
 *   failing fields — on blur, and for every failing field on a submit
 *   attempt — and disappears once the field is fixed
 * - the message under each field is the shared core copy (identical to
 *   what the React binding's hook renders for the same failure)
 * - the design doesn't crack: error spans live inside their own field's
 *   .form-group (rows never shift siblings), render only when needed
 *   (valid forms add zero extra nodes), announce via role=alert, and the
 *   stylesheet rules that carry the red treatment are still present.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { TestBed, ComponentFixture, getTestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { MultiStepCheckoutComponent } from '../../examples/angular/src/components/multi-step-checkout.component';
import { getFieldErrorMessage } from '../../src/core/form';

getTestBed().initTestEnvironment(
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting(),
);

/** Shipped copy (src/lang/en.ts) — pinned literally so lang drift fails here. */
const CARD_COPY = {
  number: 'Invalid card number.',
  expiry: 'Invalid or expired date.',
  cvc: 'Invalid security code.',
  name: 'Enter the cardholder name.',
} as const;

type PaymentField = keyof typeof CARD_COPY;

describe('Angular Examples - Multi-step checkout payment validation UI', () => {
  let fixture: ComponentFixture<MultiStepCheckoutComponent>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [MultiStepCheckoutComponent],
    });
    fixture = TestBed.createComponent(MultiStepCheckoutComponent);
    fixture.detectChanges();
  });

  afterEach(() => {
    TestBed.resetTestingModule();
  });

  function click(text: string): void {
    const button = [
      ...fixture.nativeElement.querySelectorAll('button'),
    ].find((b) => b.textContent?.trim() === text) as HTMLButtonElement;
    expect(button, `no button labelled "${text}"`).toBeDefined();
    button.click();
    fixture.detectChanges();
  }

  function inputFor(name: string): HTMLInputElement {
    const el = fixture.nativeElement.querySelector(
      `[formControlName="${name}"]`,
    ) as HTMLInputElement;
    expect(el, `no control bound to "${name}"`).toBeDefined();
    return el;
  }

  function type(name: string, value: string): void {
    const el = inputFor(name);
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  }

  function blur(name: string): void {
    inputFor(name).dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  function typeAndBlur(name: string, value: string): void {
    type(name, value);
    blur(name);
  }

  function hasClass(name: string, cls: string): boolean {
    return inputFor(name).classList.contains(cls);
  }

  function errorSpanFor(name: PaymentField): HTMLElement | null {
    return inputFor(name).closest('.form-group')?.querySelector('.field-error') ?? null;
  }

  function errorTextFor(name: PaymentField): string | null {
    return errorSpanFor(name)?.textContent?.trim() ?? null;
  }

  /** cart → shipping (valid) → payment, the documented happy path. */
  function toPaymentStep(): void {
    click('Continue to Shipping');
    type('name', 'Jane Doe'); // shipping form controls
    type('email', 'jane@example.com');
    click('Continue to Payment');
    // Now on the payment step: the only [formControlName="name"] is the cardholder.
  }

  it('renders a fresh payment step with zero error nodes (no layout residue)', () => {
    toPaymentStep();
    expect(
      fixture.nativeElement.querySelectorAll('.field-error').length,
    ).toBe(0);
    for (const field of ['number', 'expiry', 'cvc', 'name'] as PaymentField[]) {
      // Empty required controls carry ng-invalid from the start — that is
      // exactly why the styling is gated on ng-touched: an untouched,
      // never-edited form must show no red borders and no error lines.
      expect(hasClass(field, 'ng-touched'), `${field} untouched`).toBe(false);
      expect(errorSpanFor(field), `${field} quiet`).toBeNull();
    }
  });

  it('flags the blurred invalid card number with the red-border classes and shared copy', () => {
    toPaymentStep();
    typeAndBlur('number', '1234');

    expect(hasClass('number', 'ng-invalid')).toBe(true);
    expect(hasClass('number', 'ng-touched')).toBe(true);
    expect(errorTextFor('number')).toBe(CARD_COPY.number);
    expect(errorTextFor('number')).toBe(getFieldErrorMessage('number'));
    // Untouched siblings stay quiet — only the failing field cracks red.
    expect(errorSpanFor('expiry')).toBeNull();
    expect(errorSpanFor('cvc')).toBeNull();
    expect(errorSpanFor('name')).toBeNull();
  });

  it('stays silent while the user types (untouched fields are never flagged)', () => {
    toPaymentStep();
    type('number', '1234'); // no blur yet
    expect(errorSpanFor('number')).toBeNull();
    expect(hasClass('number', 'ng-untouched')).toBe(true);
  });

  it('clears the red state and the message once the field is fixed', () => {
    toPaymentStep();
    typeAndBlur('number', '1234');
    expect(errorTextFor('number')).toBe(CARD_COPY.number);

    typeAndBlur('number', '4242 4242 4242 4242');
    expect(errorSpanFor('number')).toBeNull();
    expect(hasClass('number', 'ng-invalid')).toBe(false);
    expect(hasClass('number', 'ng-valid')).toBe(true);
  });

  it('surfaces every failing field plus the banner on an empty submit attempt', () => {
    toPaymentStep();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    for (const field of Object.keys(CARD_COPY) as PaymentField[]) {
      expect(hasClass(field, 'ng-invalid'), `${field} invalid`).toBe(true);
      expect(hasClass(field, 'ng-touched'), `${field} touched`).toBe(true);
      expect(errorTextFor(field), `${field} copy`).toBe(CARD_COPY[field]);
    }

    const banner = fixture.nativeElement.querySelector('.payment-error');
    expect(banner?.textContent?.trim()).toBe(
      'Please correct the invalid fields above.',
    );
    expect(banner?.getAttribute('role')).toBe('alert');
  });

  it('drops an individual error when only that field becomes valid after submit', () => {
    toPaymentStep();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(errorSpanFor('number')).not.toBeNull();

    typeAndBlur('number', '4242 4242 4242 4242');
    expect(errorSpanFor('number')).toBeNull();
    // The others remain flagged — the fix is scoped to the repaired field.
    expect(errorTextFor('expiry')).toBe(CARD_COPY.expiry);
    expect(errorTextFor('cvc')).toBe(CARD_COPY.cvc);
    expect(errorTextFor('name')).toBe(CARD_COPY.name);
  });

  it('keeps each error message inside its own form-group row (no layout bleed)', () => {
    toPaymentStep();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const groups: Record<string, Element | null> = {};
    for (const field of Object.keys(CARD_COPY) as PaymentField[]) {
      const input = inputFor(field);
      const span = errorSpanFor(field);
      expect(span, `${field} error rendered`).not.toBeNull();
      expect(span!.closest('.form-group')).toBe(input.closest('.form-group'));
      groups[field] = input.closest('.form-group');
    }
    // The expiry/cvc side-by-side grid cells are distinct groups, so one
    // error line can never reflow the other column.
    expect(groups.expiry).not.toBe(groups.cvc);
  });

  it('announces each error line to assistive tech (role=alert)', () => {
    toPaymentStep();
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const spans = fixture.nativeElement.querySelectorAll('.field-error');
    expect(spans.length).toBe(4);
    for (const span of spans) {
      expect(span.getAttribute('role')).toBe('alert');
    }
  });

  it('ships the stylesheet rules the red-border design depends on', () => {
    const styles: string[] = (
      MultiStepCheckoutComponent as unknown as {
        ɵcmp: { styles: string[] };
      }
    ).ɵcmp.styles;
    const css = styles.join('\n');

    // The exact React-demo treatment: #ff453a border, light-red fill,
    // red focus ring, and the 12px red error line. Removing any of these
    // silently reverts the payment step to "banner-only" — this guards it.
    // JIT keeps the [_ngcontent-%COMP%] placeholder in the raw styles, so
    // the selector may carry an attribute segment between the classes and
    // the rule body — allow an optional [...] in every pattern.
    expect(css).toMatch(
      /\.form-input\.ng-invalid\.ng-touched(?:\[[^\]]*\])?\s*\{[^}]*border-color:\s*#ff453a/,
    );
    expect(css).toMatch(
      /\.form-input\.ng-invalid\.ng-touched(?:\[[^\]]*\])?\s*\{[^}]*background-color:\s*rgba\(255,\s*69,\s*58/,
    );
    // The scoped-attribute placeholder can sit between the classes and the
    // pseudo-class (…ng-touched[_ngcontent-%COMP%]:focus), so accept any
    // sequence of [...] segments and :focus before the rule body.
    expect(css).toMatch(
      /\.form-input\.ng-invalid\.ng-touched(?:\[[^\]]*\]|:focus)+\s*\{[^}]*border-color:\s*#ff453a/,
    );
    expect(css).toMatch(
      /\.field-error(?:\[[^\]]*\])?\s*\{[^}]*color:\s*#ff453a/,
    );
  });

  it('uses the shared core copy so all bindings announce identically', () => {
    for (const field of Object.keys(CARD_COPY) as PaymentField[]) {
      expect(getFieldErrorMessage(field)).toBe(CARD_COPY[field]);
    }
  });

  /** Stub the vault network layer; resolves a token id for any POST. */
  function stubVault(tokenId: string): ReturnType<typeof vi.fn> {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ id: tokenId }),
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  async function payValidCard(): Promise<void> {
    type('number', '4242424242424242');
    type('expiry', '12/30');
    type('cvc', '123');
    type('name', 'Jane Doe');
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    fixture.detectChanges();
  }

  it('completes a Stripe payment and confirms with the vault token id', async () => {
    const fetchMock = stubVault('tok_stripe_ui');
    toPaymentStep();
    await payValidCard();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('api.stripe.com');
    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Order Confirmed!');
    expect(text).toContain('tok_stripe_ui');
    vi.unstubAllGlobals();
  });

  it('routes the payment through Omise when the gateway is switched', async () => {
    const fetchMock = stubVault('tok_omise_ui');
    toPaymentStep();
    click('Omise');
    expect(
      (
        [...fixture.nativeElement.querySelectorAll('.gateway-btn')].find(
          (b) => b.textContent?.trim() === 'Omise',
        ) as HTMLElement
      ).classList.contains('active'),
    ).toBe(true);

    await payValidCard();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0][0])).toContain('vault.omise.co');
    expect(fixture.nativeElement.textContent).toContain('tok_omise_ui');
    vi.unstubAllGlobals();
  });

  it('returns to shipping with the entered values intact', () => {
    toPaymentStep();
    click('← Back to Shipping');

    expect(inputFor('email').value).toBe('jane@example.com');
    expect(inputFor('name').value).toBe('Jane Doe');
  });
});
