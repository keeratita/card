import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CardForm } from '../../src/vanilla/form';
import type { CardFormOptions, PaymentGateway, Token } from '../../src/core/domain/card';
import { ApiValidationError } from '../../src/core/adapters/base';

describe('Vanilla CardForm', () => {
  let mockAdapter: PaymentGateway;

  beforeEach(() => {
    mockAdapter = {
      name: 'Stripe',
      tokenize: async () => ({ id: 'tok_1', gateway: 'stripe', raw: {} })
    };

    // Setup DOM
    document.body.innerHTML = '<div id="card-form-container"></div>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('Constructor', () => {
    it('should create CardForm with string selector', () => {
      expect(() => {
        new CardForm('#card-form-container', { adapter: mockAdapter });
      }).not.toThrow();
    });

    it('should create CardForm with HTMLElement', () => {
      const container = document.getElementById('card-form-container')!;
      expect(() => {
        new CardForm(container, { adapter: mockAdapter });
      }).not.toThrow();
    });

    it('should throw error when string selector not found', () => {
      expect(() => {
        new CardForm('#non-existent-selector', { adapter: mockAdapter });
      }).toThrow('Container element not found');
    });

    it('should initialize with default preset', () => {
      const form = new CardForm('#card-form-container', { adapter: mockAdapter });
      expect(form).toBeDefined();
    });

    it('should initialize with custom submitButtonText', () => {
      const options: CardFormOptions = {
        adapter: mockAdapter,
        submitButtonText: 'Pay Now'
      };
      const form = new CardForm('#card-form-container', options);
      expect(form).toBeDefined();
    });

    it('renders the additive text overrides across the form', () => {
      new CardForm('#card-form-container', {
        adapter: mockAdapter,
        text: {
          submitDefault: 'Jetzt zahlen',
          cardNumber: 'Kartennummer',
          paymentMethod: 'Zahlungsart',
        },
      });

      expect(
        document.querySelector('.submit-btn .btn-text')?.textContent?.trim(),
      ).toBe('Jetzt zahlen');
      expect(
        document.querySelector('label[for="card-number"]')?.textContent,
      ).toBe('Kartennummer');
      expect(
        document.querySelector('.form-section-header')?.textContent,
      ).toBe('Zahlungsart');
      // Entries without an override keep the shipped copy.
      expect(
        document.querySelector('label[for="card-expiry"]')?.textContent,
      ).toBe('Expires');
    });

    it('the invalid-summary copy honors the text override', async () => {
      new CardForm('#card-form-container', {
        adapter: mockAdapter,
        text: { validationError: 'Bitte Eingaben prüfen.' },
      });

      // An empty form fails the gate; the summary renders the override.
      document
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      await new Promise((r) => setTimeout(r, 0));

      expect(
        document.querySelector('.validation-error-msg')?.textContent,
      ).toBe('Bitte Eingaben prüfen.');
    });

    it('should initialize with custom cardLabel', () => {
      const options: CardFormOptions = {
        adapter: mockAdapter,
        cardLabel: 'Custom Payment Gateway'
      };
      const form = new CardForm('#card-form-container', options);
      expect(form).toBeDefined();
    });

    it('should initialize with preset', () => {
      const options: CardFormOptions = {
        adapter: mockAdapter,
        preset: 'billing'
      };
      const form = new CardForm('#card-form-container', options);
      expect(form).toBeDefined();
    });

    it('should initialize with fields', () => {
      const options: CardFormOptions = {
        adapter: mockAdapter,
        fields: ['phone', 'email']
      };
      const form = new CardForm('#card-form-container', options);
      expect(form).toBeDefined();
    });
  });

  describe('Rendered HTML', () => {
    it('should render card container wrapper', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const container = document.querySelector('.kg-card-container');
      expect(container).toBeDefined();
    });

    it('should render card perspective', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const perspective = document.querySelector('.card-perspective');
      expect(perspective).toBeDefined();
    });

    it('should render card inner element', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardInner = document.querySelector('.card-inner');
      expect(cardInner).toBeDefined();
    });

    it('should render card front', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardFront = document.querySelector('.card-front');
      expect(cardFront).toBeDefined();
    });

    it('should render card back', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardBack = document.querySelector('.card-back');
      expect(cardBack).toBeDefined();
    });

    it('should render card chip', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardChip = document.querySelector('.card-chip');
      expect(cardChip).toBeDefined();
    });

    it('should render card number display', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardNumberDisplay = document.querySelector('.card-number-display');
      expect(cardNumberDisplay).toBeDefined();
    });

    it('should render card footer', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardFooter = document.querySelector('.card-footer');
      expect(cardFooter).toBeDefined();
    });

    it('should render card brand logo container', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardBrandLogo = document.querySelector('.card-brand-logo');
      expect(cardBrandLogo).toBeDefined();
    });

    it('should render card magnetic strip on back', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const magneticStrip = document.querySelector('.card-magnetic-strip');
      expect(magneticStrip).toBeDefined();
    });

    it('should render card signature area', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const signatureArea = document.querySelector('.card-signature-area');
      expect(signatureArea).toBeDefined();
    });

    it('should render card CVC display', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cvcDisplay = document.querySelector('.card-cvc-display');
      expect(cvcDisplay).toBeDefined();
    });

    it('should render payment form', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const form = document.querySelector('.payment-form-el');
      expect(form).toBeDefined();
    });

    it('should render card number input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const numberInput = document.querySelector('.card-number-input');
      expect(numberInput).toBeDefined();
    });

    it('should render card expiry input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const expiryInput = document.querySelector('.card-expiry-input');
      expect(expiryInput).toBeDefined();
    });

    it('should render card CVC input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cvcInput = document.querySelector('.card-cvc-input');
      expect(cvcInput).toBeDefined();
    });

    it('should render card name input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const nameInput = document.querySelector('.card-name-input');
      expect(nameInput).toBeDefined();
    });

    it('should render submit button', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const submitBtn = document.querySelector('.submit-btn');
      expect(submitBtn).toBeDefined();
    });

    it('should render spinner', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const spinner = document.querySelector('.btn-spinner');
      expect(spinner).toBeDefined();
    });

    it('should render validation error message', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const errorMsg = document.querySelector('.validation-error-msg');
      expect(errorMsg).toBeDefined();
    });

    it('should render status panel', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const statusPanel = document.querySelector('.status-panel');
      expect(statusPanel).toBeDefined();
    });
  });

  describe('Input attributes', () => {
    it('should have correct autocomplete attribute on number input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const numberInput = document.querySelector('.card-number-input') as HTMLInputElement;
      expect(numberInput.autocomplete).toBe('cc-number');
    });

    it('should have correct autocomplete attribute on expiry input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const expiryInput = document.querySelector('.card-expiry-input') as HTMLInputElement;
      expect(expiryInput.autocomplete).toBe('cc-exp');
    });

    it('should have correct autocomplete attribute on CVC input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cvcInput = document.querySelector('.card-cvc-input') as HTMLInputElement;
      expect(cvcInput.autocomplete).toBe('cc-csc');
    });

    it('should have correct autocomplete attribute on name input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const nameInput = document.querySelector('.card-name-input') as HTMLInputElement;
      expect(nameInput.autocomplete).toBe('cc-name');
    });

    it('should have inputmode numeric on number input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const numberInput = document.querySelector('.card-number-input') as HTMLInputElement;
      expect(numberInput.inputMode).toBe('numeric');
    });

    it('should have inputmode numeric on expiry input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const expiryInput = document.querySelector('.card-expiry-input') as HTMLInputElement;
      expect(expiryInput.inputMode).toBe('numeric');
    });

    it('should have inputmode numeric on CVC input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cvcInput = document.querySelector('.card-cvc-input') as HTMLInputElement;
      expect(cvcInput.inputMode).toBe('numeric');
    });

    it('should have required attribute on number input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const numberInput = document.querySelector('.card-number-input') as HTMLInputElement;
      expect(numberInput.required).toBe(true);
    });

    it('should have required attribute on expiry input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const expiryInput = document.querySelector('.card-expiry-input') as HTMLInputElement;
      expect(expiryInput.required).toBe(true);
    });

    it('should have required attribute on CVC input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cvcInput = document.querySelector('.card-cvc-input') as HTMLInputElement;
      expect(cvcInput.required).toBe(true);
    });

    it('should have required attribute on name input', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const nameInput = document.querySelector('.card-name-input') as HTMLInputElement;
      expect(nameInput.required).toBe(true);
    });

    it('should not require addressLine2', () => {
      new CardForm('#card-form-container', {
        adapter: mockAdapter,
        fields: ['addressLine2'],
      });

      const input = document.querySelector('.card-addressLine2-input') as HTMLInputElement;
      expect(input).not.toBeNull();
      expect(input.required).toBe(false);
      expect(input.getAttribute('aria-required')).toBe('false');
    });

    it('binds the CVC maxlength brand-aware (3 by default, 4 for Amex)', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });

      const cvcInput = document.querySelector('.card-cvc-input') as HTMLInputElement;
      // Unknown brand (empty number): the 3-digit default — React parity via
      // getExpectedCvcLength('unknown'). The old static maxlength="4"
      // advertised a 4th digit Visa validation rejects on blur.
      expect(cvcInput.maxLength).toBe(3);

      // Amex resolves the bound to 4 when the number is typed.
      const numInput = document.querySelector('.card-number-input') as HTMLInputElement;
      numInput.value = '378282246310005';
      numInput.dispatchEvent(new Event('input', { bubbles: true }));
      expect(cvcInput.maxLength).toBe(4);
    });
  });

  describe('Optional fields with preset', () => {
    it('should render postalCode field with us preset', () => {
      new CardForm('#card-form-container', { 
        adapter: mockAdapter,
        preset: 'us'
      });
      
      const postalCodeInput = document.querySelector('.card-postalCode-input');
      expect(postalCodeInput).not.toBeNull();
    });

    it('should render billing address fields with billing preset', () => {
      new CardForm('#card-form-container', { 
        adapter: mockAdapter,
        preset: 'billing'
      });
      
      // querySelector returns null (never undefined), so toBeDefined()
      // proves nothing — assert the elements actually exist. The country row
      // renders a hidden value input (`.country-value-input`), not a
      // `.card-country-input`.
      expect(document.querySelector('.card-addressLine1-input')).not.toBeNull();
      expect(document.querySelector('.card-city-input')).not.toBeNull();
      expect(document.querySelector('.card-state-input')).not.toBeNull();
      expect(document.querySelector('.card-postalCode-input')).not.toBeNull();
      expect(document.querySelector('.country-value-input')).not.toBeNull();
    });

    it('validates the country field when the visible autocomplete input blurs', () => {
      new CardForm('#card-form-container', {
        adapter: mockAdapter,
        fields: ['country'],
      });

      const hidden = document.querySelector(
        '.country-value-input',
      ) as HTMLInputElement;
      const visible = document.querySelector(
        '.country-autocomplete-container .autocomplete-input',
      ) as HTMLInputElement;
      expect(hidden).not.toBeNull();
      expect(visible).not.toBeNull();

      // One character is not a valid ISO code; blur must surface the error
      // even though the hidden input never receives focus itself.
      hidden.value = 'X';
      visible.dispatchEvent(new Event('blur'));

      expect(document.querySelector('#card-country-error')?.textContent).toBeTruthy();
      expect(
        hidden.closest('.ios-input-row')?.classList.contains('invalid'),
      ).toBe(true);
      expect(visible.getAttribute('aria-invalid')).toBe('true');
    });

    it('should render contact fields with contact preset', () => {
      new CardForm('#card-form-container', { 
        adapter: mockAdapter,
        preset: 'contact'
      });
      
      expect(document.querySelector('.card-phone-input')).toBeDefined();
      expect(document.querySelector('.card-email-input')).toBeDefined();
    });
  });

  describe('Custom submit button text', () => {
    it('should use custom submit button text', () => {
      new CardForm('#card-form-container', { 
        adapter: mockAdapter,
        submitButtonText: 'Complete Purchase'
      });
      
      const submitBtn = document.querySelector('.submit-btn') as HTMLButtonElement;
      expect(submitBtn.textContent).toContain('Complete Purchase');
    });

    it('should use default submit button text when not provided', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const submitBtn = document.querySelector('.submit-btn') as HTMLButtonElement;
      expect(submitBtn.textContent).toContain('Pay Now');
    });
  });

  describe('Custom card label', () => {
    it('should use custom card label', () => {
      new CardForm('#card-form-container', { 
        adapter: mockAdapter,
        cardLabel: 'PayPal'
      });
      
      const cardLabel = document.querySelector('.card-gateway-label');
      expect(cardLabel?.textContent).toBe('PayPal');
    });

    it('should use adapter name as card label when not provided', () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      
      const cardLabel = document.querySelector('.card-gateway-label');
      expect(cardLabel?.textContent).toBe('STRIPE');
    });
  });

  describe('Submit lifecycle', () => {
    function fillForm(formEl: HTMLFormElement): void {
      const numInput = formEl.querySelector('.card-number-input') as HTMLInputElement;
      const expInput = formEl.querySelector('.card-expiry-input') as HTMLInputElement;
      const cvcInput = formEl.querySelector('.card-cvc-input') as HTMLInputElement;
      const nameInput = formEl.querySelector('.card-name-input') as HTMLInputElement;
      numInput.value = '4242 4242 4242 4242';
      expInput.value = '12 / 30';
      cvcInput.value = '123';
      nameInput.value = 'John Doe';
    }

    function submit(formEl: HTMLFormElement): void {
      formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }

    it('should ignore re-entrant submits while tokenizing', async () => {
      let resolveTokenize!: (token: Token) => void;
      const tokenize = vi.fn(
        () =>
          new Promise<Token>((resolve) => {
            resolveTokenize = resolve;
          }),
      );
      new CardForm('#card-form-container', {
        adapter: { name: 'Stripe', tokenize },
      });
      const formEl = document.querySelector(
        '.payment-form-el',
      ) as HTMLFormElement;
      fillForm(formEl);

      submit(formEl);
      submit(formEl);

      // The guard is set synchronously, so the second submit never reaches
      // the adapter
      expect(tokenize).toHaveBeenCalledTimes(1);

      resolveTokenize({ id: 'tok_1', gateway: 'stripe', raw: {} });
      await new Promise((r) => setTimeout(r, 0));
    });

    it('should clear the CVC input after a successful tokenization', async () => {
      new CardForm('#card-form-container', { adapter: mockAdapter });
      const formEl = document.querySelector(
        '.payment-form-el',
      ) as HTMLFormElement;
      fillForm(formEl);

      submit(formEl);
      await new Promise((r) => setTimeout(r, 0));

      const cvcInput = formEl.querySelector('.card-cvc-input') as HTMLInputElement;
      const numInput = formEl.querySelector('.card-number-input') as HTMLInputElement;
      expect(cvcInput.value).toBe('');
      expect(numInput.value).toContain('4242');
      expect(numInput.value).toContain('••••');
    });
  });

  describe('Inline field error messages', () => {
    it('renders the inline error for an invalid optional field (email)', () => {
      new CardForm('#card-form-container', {
        adapter: mockAdapter,
        fields: ['email'],
      });
      const formEl = document.querySelector(
        '.payment-form-el',
      ) as HTMLFormElement;

      const numInput = formEl.querySelector('.card-number-input') as HTMLInputElement;
      const expInput = formEl.querySelector('.card-expiry-input') as HTMLInputElement;
      const cvcInput = formEl.querySelector('.card-cvc-input') as HTMLInputElement;
      const nameInput = formEl.querySelector('.card-name-input') as HTMLInputElement;
      const emailInput = formEl.querySelector('.card-email-input') as HTMLInputElement;
      numInput.value = '4242 4242 4242 4242';
      expInput.value = '12 / 30';
      cvcInput.value = '123';
      nameInput.value = 'John Doe';
      emailInput.value = 'not-an-email';

      formEl.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );

      // The optional-field error span must be populated (was never matched
      // when the lookup used `#<fieldId>-error` instead of `#card-<fieldId>-error`)
      const errorEl = document.getElementById('card-email-error');
      expect(errorEl).not.toBeNull();
      expect(errorEl?.textContent).toContain('email');

      // And the row must be flagged invalid
      expect(emailInput.closest('.ios-input-row')?.classList.contains('invalid')).toBe(
        true,
      );
    });

    it('keeps the inline error empty once the optional field is valid', () => {
      new CardForm('#card-form-container', {
        adapter: mockAdapter,
        fields: ['email'],
      });
      const formEl = document.querySelector(
        '.payment-form-el',
      ) as HTMLFormElement;
      const emailInput = formEl.querySelector('.card-email-input') as HTMLInputElement;
      emailInput.value = 'a@b.com';

      formEl.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );

      const errorEl = document.getElementById('card-email-error');
      expect(errorEl?.textContent).toBe('');
    });

    it('emits the validation icon before the error span in every row', () => {
      new CardForm('#card-form-container', {
        adapter: mockAdapter,
        fields: ['email', 'country'],
      });

      const rows = document.querySelectorAll('.ios-input-row');
      expect(rows.length).toBeGreaterThan(0);
      rows.forEach((row) => {
        const icon = row.querySelector('.field-error-icon');
        const span = row.querySelector('.field-error');
        expect(icon).not.toBeNull();
        expect(span).not.toBeNull();
        // The icon must come before the span in DOM order: the CSS hover
        // trigger is a general-sibling selector.
        expect(
          icon!.compareDocumentPosition(span!) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
      });
    });
  });
});
describe('Vanilla CardForm — input handlers (coverage)', () => {
  let adapter: PaymentGateway;

  function setInput(selector: string, value: string): HTMLInputElement {
    const el = document.querySelector<HTMLInputElement>(
      `#card-form-container ${selector}`,
    )!;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el;
  }

  function fire(el: Element, type: string): void {
    el.dispatchEvent(new Event(type, { bubbles: false }));
  }

  beforeEach(() => {
    adapter = {
      name: 'Stripe',
      tokenize: async () => ({ id: 'tok_1', gateway: 'stripe', raw: {} }),
    };
    document.body.innerHTML = '<div id="card-form-container"></div>';
  });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('formats the number, mirrors the preview, and swaps the brand logo', () => {
    new CardForm('#card-form-container', { adapter });
    const input = setInput('.card-number-input', '4242424242424242');
    expect(input.value).toBe('4242 4242 4242 4242');

    const row = input.closest('.ios-input-row')!;
    row.classList.add('invalid');
    setInput('.card-number-input', '4242 4242 4242 4241');
    expect(row.classList.contains('invalid')).toBe(false);

    // jsdom has no innerText, so the handler's assignment lands on an
    // expando property — read that instead of textContent.
    const numPreview = document.querySelector('.card-num-preview') as
      | (HTMLElement & { innerText?: string })
      | null;
    expect(numPreview?.innerText).toContain('4242');
    expect(document.querySelector('.card-brand-logo')?.innerHTML).toContain(
      'svg',
    );
  });

  it('skips the logo rewrite while the detected brand is unchanged', () => {
    new CardForm('#card-form-container', { adapter });
    setInput('.card-number-input', '4242');

    const logo = document.querySelector('.card-brand-logo')!;
    expect(logo.innerHTML).toContain('svg');

    // Simulate external tampering with the logo content, then type another
    // digit: the brand is still visa, so the handler must not rewrite —
    // the tampered content survives (the perf guard is observable).
    logo.innerHTML = 'tampered';
    setInput('.card-number-input', '4242 4');
    expect(logo.innerHTML).toBe('tampered');

    // A brand change rewrites: amex digits swap the logo back.
    setInput('.card-number-input', '34');
    expect(logo.innerHTML).toContain('svg');
    expect(logo.innerHTML).not.toBe('tampered');
  });

  it('formats expiry and mirrors the dotted CVC preview', () => {
    new CardForm('#card-form-container', { adapter });
    expect(setInput('.card-expiry-input', '1228').value).toBe('12 / 28');
    const expPreview = document.querySelector('.card-expiry-preview') as
      | (HTMLElement & { innerText?: string })
      | null;
    expect(expPreview?.innerText).toContain('12');

    setInput('.card-number-input', '4242 4242 4242 4242');
    const cvc = setInput('.card-cvc-input', '123');
    expect(cvc.value).toBe('123');
    const cvcPreview = document.querySelector('.card-cvc-preview') as
      | (HTMLElement & { innerText?: string })
      | null;
    expect(cvcPreview?.innerText).toBe('•••');
  });

  it('normalizes a pasted four-digit-year expiry on input', () => {
    new CardForm('#card-form-container', { adapter });
    // The autofill/paste shape must survive as "12 / 25" — the old path
    // truncated "122025" to "12 / 20", corrupting the year.
    expect(setInput('.card-expiry-input', '12/2025').value).toBe('12 / 25');
  });

  it('focuses the first invalid field when submit fails validation', async () => {
    new CardForm('#card-form-container', { adapter });
    document.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    // The summary alone leaves keyboard/AT users tabbing back through the
    // form to locate the failing field.
    expect(document.activeElement).toBe(
      document.querySelector('.card-number-input'),
    );
  });

  it('marks the form aria-busy during tokenization and clears it after', async () => {
    let resolveTokenize!: (token: Token) => void;
    const slowAdapter: PaymentGateway = {
      name: 'Stripe',
      tokenize: () => new Promise((resolve) => { resolveTokenize = resolve; }),
    };
    new CardForm('#card-form-container', { adapter: slowAdapter });
    setInput('.card-number-input', '4242 4242 4242 4242');
    setInput('.card-expiry-input', '12 / 30');
    setInput('.card-cvc-input', '123');
    setInput('.card-name-input', 'Jane Doe');
    const formEl = document.querySelector('form')!;
    formEl.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(formEl.getAttribute('aria-busy')).toBe('true');

    resolveTokenize({ id: 'tok_1', gateway: 'stripe', raw: {} });
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(formEl.getAttribute('aria-busy')).toBe('false');
  });

  it('announces and focuses the success panel after tokenization', async () => {
    new CardForm('#card-form-container', { adapter });
    setInput('.card-number-input', '4242 4242 4242 4242');
    setInput('.card-expiry-input', '12 / 30');
    setInput('.card-cvc-input', '123');
    setInput('.card-name-input', 'Jane Doe');
    document.querySelector('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await new Promise((resolve) => setTimeout(resolve, 0));

    // The submit button is disabled on success, so without focus + a live
    // region the completion is unannounced (focus would fall to <body>).
    const panel = document.querySelector('.token-status') as HTMLElement;
    expect(panel.getAttribute('role')).toBe('status');
    expect(document.activeElement).toBe(panel);
  });

  it('gates script-driven motion under prefers-reduced-motion', async () => {
    // CSS cannot gate script-driven animation: the WAAPI failure shake and
    // the smooth scrolls must check the media query themselves.
    const originalAnimate = Element.prototype.animate;
    const originalScroll = Element.prototype.scrollIntoView;
    const animateSpy = vi.fn(() => ({}));
    const scrollSpy = vi.fn();
    Element.prototype.animate =
      animateSpy as unknown as typeof Element.prototype.animate;
    Element.prototype.scrollIntoView = scrollSpy;
    vi.stubGlobal(
      'matchMedia',
      vi.fn((query: string) => ({
        matches: query.includes('reduce'),
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      })),
    );

    try {
      const fill = () => {
        setInput('.card-number-input', '4242 4242 4242 4242');
        setInput('.card-expiry-input', '12 / 30');
        setInput('.card-cvc-input', '123');
        setInput('.card-name-input', 'Jane Doe');
        document
          .querySelector('form')!
          .dispatchEvent(
            new Event('submit', { bubbles: true, cancelable: true }),
          );
      };

      // Failure path: the shake must not run.
      document.body.innerHTML = '<div id="card-form-container"></div>';
      new CardForm('#card-form-container', {
        adapter: {
          name: 'Stripe',
          tokenize: async () => {
            throw new Error('gateway down');
          },
        },
      });
      fill();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(animateSpy).not.toHaveBeenCalled();

      // Success path: the smooth scroll degrades to instant.
      document.body.innerHTML = '<div id="card-form-container"></div>';
      new CardForm('#card-form-container', { adapter });
      fill();
      await new Promise((resolve) => setTimeout(resolve, 0));
      expect(scrollSpy).toHaveBeenCalledWith({
        behavior: 'auto',
        block: 'nearest',
      });
    } finally {
      Element.prototype.animate = originalAnimate;
      Element.prototype.scrollIntoView = originalScroll;
      vi.unstubAllGlobals();
    }
  });

  it('uppercases the holder preview', () => {
    new CardForm('#card-form-container', { adapter });
    setInput('.card-name-input', 'jane doe');
    const holderPreview = document.querySelector('.card-holder-preview') as
      | (HTMLElement & { innerText?: string })
      | null;
    expect(holderPreview?.innerText).toBe('JANE DOE');
  });

  it('flips the card on CVC focus and unflips on blur or other focus', () => {
    new CardForm('#card-form-container', { adapter });
    const card = document.querySelector('.credit-card-element')!;
    const cvc = document.querySelector<HTMLInputElement>('.card-cvc-input')!;
    const number = document.querySelector<HTMLInputElement>(
      '.card-number-input',
    )!;

    fire(cvc, 'focus');
    expect(card.classList.contains('flipped')).toBe(true);

    fire(cvc, 'blur');
    expect(card.classList.contains('flipped')).toBe(false);

    fire(cvc, 'focus');
    expect(card.classList.contains('flipped')).toBe(true);
    fire(number, 'focus');
    expect(card.classList.contains('flipped')).toBe(false);
  });

  it('validates a field on blur, marking the row and error text', () => {
    new CardForm('#card-form-container', { adapter });
    const input = setInput('.card-number-input', '1234');
    fire(input, 'blur');
    expect(input.closest('.ios-input-row')!.classList.contains('invalid')).toBe(
      true,
    );
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(
      document.querySelector('#card-number-error')?.textContent,
    ).not.toBe('');
  });

  it('wires optional fields: typing clears invalid, blur validates', () => {
    new CardForm('#card-form-container', { adapter, fields: ['email'] });
    const email = document.querySelector<HTMLInputElement>(
      '.card-email-input',
    )!;
    email.closest('.ios-input-row')!.classList.add('invalid');
    email.value = 'typing@example.com';
    email.dispatchEvent(new Event('input', { bubbles: true }));
    expect(email.closest('.ios-input-row')!.classList.contains('invalid')).toBe(
      false,
    );

    email.value = 'not-an-email';
    fire(email, 'blur');
    expect(email.closest('.ios-input-row')!.classList.contains('invalid')).toBe(
      true,
    );
  });

  it('clears the country error when a country is selected from the dropdown', () => {
    new CardForm('#card-form-container', { adapter, fields: ['country'] });
    const visible = document.querySelector<HTMLInputElement>(
      '.country-autocomplete-container .autocomplete-input',
    )!;
    const hidden = document.querySelector<HTMLInputElement>(
      '.country-value-input',
    )!;
    const errorEl = document.querySelector('#card-country-error')!;
    errorEl.textContent = 'boom';
    visible.closest('.ios-input-row')!.classList.add('invalid');

    visible.dispatchEvent(new Event('focus', { bubbles: false }));
    visible.value = 'Thail';
    visible.dispatchEvent(new Event('input', { bubbles: true }));
    const thai = [...document.querySelectorAll<HTMLElement>('.autocomplete-result')].find(
      (r) => r.textContent?.includes('Thailand'),
    );
    expect(thai).toBeDefined();
    thai!.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(hidden.value).toBe('TH');
    expect(errorEl.textContent).toBe('');
    expect(visible.closest('.ios-input-row')!.classList.contains('invalid')).toBe(
      false,
    );
    expect(visible.getAttribute('aria-invalid')).toBe('false');
  });

  it('fires onError with a typed validation error for client-side validation failures on submit', async () => {
    const onError = vi.fn();
    new CardForm('#card-form-container', { adapter, onError });
    const formEl = document.querySelector('form')!;
    formEl.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    // The documented onError contract covers client-side validation failures
    // as well as gateway failures — delivered as a typed error (code
    // validation_error) so consumers can branch programmatically.
    expect(onError).toHaveBeenCalledTimes(1);
    const error = onError.mock.calls[0][0] as ApiValidationError;
    expect(error).toBeInstanceOf(ApiValidationError);
    expect(error.message).toBe('Please correct the invalid fields above.');
    expect(error.code).toBe('validation_error');
  });

  it('renders the masked success summary for optional fields after tokenizing', async () => {
    new CardForm('#card-form-container', { adapter, fields: ['email'] });
    setInput('.card-number-input', '4242 4242 4242 4242');
    setInput('.card-expiry-input', '12 / 30');
    setInput('.card-cvc-input', '123');
    setInput('.card-name-input', 'Jane Doe');
    const email = document.querySelector<HTMLInputElement>('.card-email-input')!;
    email.value = 'jane@example.com';

    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    const detail = document.querySelector('.token-detail');
    expect(detail?.innerHTML).toContain('j***@***.com');
    expect(detail?.innerHTML).not.toContain('jane@example.com');
  });

  it('falls back to the default submit label when submitButtonText is empty', () => {
    new CardForm('#card-form-container', { adapter, submitButtonText: '' });
    expect(document.querySelector('.btn-text')?.textContent).toContain('Pay');
  });

  it('destroy() tears down the country autocomplete without throwing', () => {
    const form = new CardForm('#card-form-container', {
      adapter,
      fields: ['country'],
    });
    expect(() => form.destroy()).not.toThrow();
    expect(document.querySelector('#card-form-container')?.innerHTML).toBe('');
  });
});

describe('Vanilla CardForm — branch chasers (coverage)', () => {
  function makeForm(options: Partial<CardFormOptions> = {}): CardForm {
    document.body.innerHTML = '<div id="card-form-container"></div>';
    return new CardForm('#card-form-container', {
      adapter: {
        name: 'Stripe',
        tokenize: async () => ({ id: 'tok_1', gateway: 'stripe', raw: {} }),
      },
      ...options,
    });
  }

  function fillValidCard(): void {
    const set = (sel: string, v: string) => {
      const el = document.querySelector<HTMLInputElement>(
        `#card-form-container ${sel}`,
      )!;
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    set('.card-number-input', '4242 4242 4242 4242');
    set('.card-expiry-input', '12 / 30');
    set('.card-cvc-input', '123');
    set('.card-name-input', 'Jane Doe');
  }

  it('defaults preset and label when callers pass explicit undefined', () => {
    // `{ ...defaults, ...options }` with explicit undefined must still land
    // on the shipped defaults via the `||` fallbacks.
    const form = makeForm({
      preset: undefined as unknown as CardFormOptions['preset'],
      submitButtonText: undefined as unknown as string,
    });
    expect(form).toBeDefined();
    expect(document.querySelector('.btn-text')?.textContent).toContain('Pay');
  });

  it('falls back to preview placeholders when the input formats to empty', () => {
    makeForm();
    const fire = (sel: string, v: string) => {
      const el = document.querySelector<HTMLInputElement>(
        `#card-form-container ${sel}`,
      )!;
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      return el;
    };
    const read = (sel: string) =>
      (document.querySelector(sel) as (HTMLElement & { innerText?: string }) | null)
        ?.innerText;

    fire('.card-number-input', 'abc');
    expect(read('.card-num-preview')).toBe('•••• •••• •••• ••••');

    fire('.card-expiry-input', 'ab');
    expect(read('.card-expiry-preview')).toContain('MM');

    fire('.card-cvc-input', 'ab');
    // '•'.repeat(0) is '' → falls through to the cvcPlaceholder copy.
    expect(read('.card-cvc-preview')).toBe('•••');

    fire('.card-name-input', '');
    expect(read('.card-holder-preview')).toContain('CARDHOLDER');
  });

  it('validateField on a detached input returns true instead of throwing', () => {
    const form = makeForm({ fields: ['country'] }) as CardForm & {
      validateField(id: string): boolean;
    };
    const country = document.querySelector<HTMLInputElement>(
      '.country-value-input',
    )!;
    country.remove(); // input vanishes from the form subtree
    expect(form.validateField('country')).toBe(true); // line 527 path
  });

  it('labels the gateway card brand UNKNOWN for a brandless number', async () => {
    makeForm();
    const num = document.querySelector<HTMLInputElement>(
      '.card-number-input',
    )!;
    num.value = '9999999999999995'; // Luhn-valid, matches no brand table row
    num.dispatchEvent(new Event('input', { bubbles: true }));
    const set = (sel: string, v: string) => {
      const el = document.querySelector<HTMLInputElement>(
        `#card-form-container ${sel}`,
      )!;
      el.value = v;
      el.dispatchEvent(new Event('input', { bubbles: true }));
    };
    set('.card-expiry-input', '12 / 30');
    set('.card-cvc-input', '123');
    set('.card-name-input', 'Jane Doe');

    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));

    expect(document.querySelector('.token-detail')?.innerHTML).toContain(
      'UNKNOWN',
    );
  });

  it('renders an empty always-optional field in the success summary', async () => {
    makeForm({ fields: ['addressLine2'] });
    fillValidCard();
    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));

    // addressLine2 stays empty → the `?.value || ''` fallback + mask('') → '—'
    expect(document.querySelector('.token-detail')?.innerHTML).toContain('—');
  });

  it('shows the error message when tokenization rejects with an Error', async () => {
    makeForm({
      adapter: {
        name: 'Stripe',
        tokenize: async () => {
          throw new Error('card declined');
        },
      },
    });
    fillValidCard();
    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));

    const msg = document.querySelector('.validation-error-msg') as
      | (HTMLElement & { innerText?: string })
      | null;
    expect(msg?.innerText).toBe('card declined');
  });

  it('falls back to the paymentFailed copy for non-Error rejections', async () => {
    const onError = vi.fn();
    makeForm({
      onError,
      adapter: {
        name: 'Stripe',
        // eslint-disable-next-line @typescript-eslint/no-throw-literal
        tokenize: () => Promise.reject('gateway exploded'),
      },
    });
    fillValidCard();
    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));

    expect(onError).toHaveBeenCalled();
    const msg = document.querySelector('.validation-error-msg') as
      | (HTMLElement & { innerText?: string })
      | null;
    // The pipeline wraps non-Error rejections with the paymentFailed copy
    // (the raw rejection value stays reachable on err.cause).
    expect(msg?.innerText).toBe('Payment processing failed. Please try again.');
  });

  it('falls back to the paymentFailed copy for an empty-message Error', async () => {
    const onError = vi.fn();
    makeForm({
      onError,
      adapter: {
        name: 'Stripe',
        tokenize: () => Promise.reject(new Error('')),
      },
    });
    fillValidCard();
    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await new Promise((r) => setTimeout(r, 0));

    expect(onError).toHaveBeenCalled();
    const msg = document.querySelector('.validation-error-msg') as
      | (HTMLElement & { innerText?: string })
      | null;
    expect(msg?.innerText).toBe('Payment processing failed. Please try again.');
  });
});

describe('Vanilla CardForm — tampered DOM & defensive paths (coverage)', () => {
  function makeForm(
    options: Partial<CardFormOptions> = {},
  ): CardForm {
    document.body.innerHTML = '<div id="card-form-container"></div>';
    return new CardForm('#card-form-container', {
      adapter: {
        name: 'Stripe',
        tokenize: async () => ({ id: 'tok_1', gateway: 'stripe', raw: {} }),
      },
      ...options,
    });
  }

  function setInput(selector: string, value: string): HTMLInputElement {
    const el = document.querySelector<HTMLInputElement>(
      `#card-form-container ${selector}`,
    )!;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el;
  }

  function fireBlur(selector: string): void {
    document
      .querySelector(selector)!
      .dispatchEvent(new Event('blur', { bubbles: false }));
  }

  function fillValidCard(): void {
    setInput('.card-number-input', '4242 4242 4242 4242');
    setInput('.card-expiry-input', '12 / 30');
    setInput('.card-cvc-input', '123');
    setInput('.card-name-input', 'Jane Doe');
  }

  function submit(): void {
    document
      .querySelector('form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

  it('binds blur validators to expiry and name too', () => {
    makeForm();
    fireBlur('.card-expiry-input');
    expect(
      document
        .querySelector('.card-expiry-input')!
        .closest('.ios-input-row')!
        .classList.contains('invalid'),
    ).toBe(true);

    fireBlur('.card-name-input');
    expect(
      document
        .querySelector('.card-name-input')!
        .closest('.ios-input-row')!
        .classList.contains('invalid'),
    ).toBe(true);
  });

  it('survives typing when the 3D-preview chrome was removed from the DOM', () => {
    makeForm();
    for (const sel of [
      '.card-num-preview',
      '.card-brand-logo',
      '.card-expiry-preview',
      '.card-cvc-preview',
      '.card-holder-preview',
    ]) {
      document.querySelector(sel)?.remove();
    }
    expect(() => {
      setInput('.card-number-input', '4242 4242 4242 4242');
      setInput('.card-expiry-input', '12 / 30');
      setInput('.card-cvc-input', '123');
      setInput('.card-name-input', 'Jane Doe');
    }).not.toThrow();
    // Inputs still format even with no preview to mirror into.
    expect(document.querySelector<HTMLInputElement>('.card-number-input')!.value)
      .toBe('4242 4242 4242 4242');
  });

  it('country selection works when the field error span was removed', () => {
    makeForm({ fields: ['country'] });
    document.querySelector('#card-country-error')?.remove();

    const visible = document.querySelector<HTMLInputElement>(
      '.country-autocomplete-container .autocomplete-input',
    )!;
    visible.dispatchEvent(new Event('focus', { bubbles: false }));
    visible.value = 'Thail';
    visible.dispatchEvent(new Event('input', { bubbles: true }));
    const thai = [
      ...document.querySelectorAll<HTMLElement>('.autocomplete-result'),
    ].find((r) => r.textContent?.includes('Thailand'))!;
    thai.dispatchEvent(new MouseEvent('click', { bubbles: true }));

    expect(
      document.querySelector<HTMLInputElement>('.country-value-input')!.value,
    ).toBe('TH');
  });

  it('validateField tolerates a missing field-error element', () => {
    makeForm();
    document.querySelector('#card-number-error')?.remove();
    setInput('.card-number-input', '1234');
    expect(() => fireBlur('.card-number-input')).not.toThrow();
    expect(
      document
        .querySelector('.card-number-input')!
        .closest('.ios-input-row')!
        .classList.contains('invalid'),
    ).toBe(true);
  });

  it('invalid submit without the form-level error node still reports a typed error via onError', async () => {
    const onError = vi.fn();
    makeForm({ onError });
    document.querySelector('.validation-error-msg')?.remove();
    submit();
    await settle();
    expect(onError).toHaveBeenCalledTimes(1);
    const error = onError.mock.calls[0][0] as ApiValidationError;
    expect(error).toBeInstanceOf(ApiValidationError);
    expect(error.message).toBe('Please correct the invalid fields above.');
    expect(error.code).toBe('validation_error');
  });

  it('valid submit runs without the form-level error node', async () => {
    const onSubmit = vi.fn();
    makeForm({ onSubmit });
    fillValidCard();
    document.querySelector('.validation-error-msg')?.remove();
    submit();
    await settle();
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('awaits nothing when onSubmit returns a plain value', async () => {
    const onSubmit = vi.fn(() => 42);
    makeForm({ onSubmit });
    fillValidCard();
    submit();
    await settle();
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(document.querySelector('.token-detail')).not.toBeNull();
  });

  it('degrades gracefully when core inputs vanish before submit', async () => {
    // A host page that strips form nodes must not crash the submit path:
    // every `?.value ?? ''` and `if (input)` guard in the flow is exercised.
    makeForm({ fields: ['email'] });
    for (const sel of [
      '.card-number-input',
      '.card-expiry-input',
      '.card-cvc-input',
      '.card-name-input',
      '.card-email-input',
      '.token-status',
      '.token-detail',
      '.validation-error-msg',
    ]) {
      document.querySelector(sel)?.remove();
    }
    expect(() => submit()).not.toThrow();
    await settle();
  });

  it('masks the number without last-four when it is cleared mid-flight', async () => {
    makeForm();
    fillValidCard();
    submit();
    // Same-tick tamper: values were already snapshotted, but the success
    // panel still reads the (now empty) number input.
    (document.querySelector<HTMLInputElement>('.card-number-input')!).value =
      '';
    await settle();
    expect(
      document.querySelector<HTMLInputElement>('.card-number-input')!.value,
    ).toBe('•••• •••• •••• ');
  });

  it('catches non-Error rejections without the form error node', async () => {
    const onError = vi.fn();
    makeForm({
      onError,
      adapter: {
        name: 'Stripe',
        tokenize: () => Promise.reject('gateway exploded'),
      },
    });
    fillValidCard();
    document.querySelector('.validation-error-msg')?.remove();
    submit();
    await settle();
    expect(onError).toHaveBeenCalled();
  });
});
