import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { CardForm } from '../../src/vanilla/form';
import type {
  CardFormOptions,
  PaymentGateway,
  Token,
} from '../../src/core/domain/card';
import { ApiValidationError } from '../../src/core/adapters/base';

/* Direct tests for CardForm's private seams: createCountryRow (the
   country branch of createDynamicRow), the per-phase submit methods, and
   the field-handler table. The private seams are driven through the
   public surface — constructor + submit events — exactly like the
   consumer sees them. */

describe('Vanilla CardForm — extracted seams', () => {
  let adapter: PaymentGateway;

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

  function makeForm(options: Partial<CardFormOptions> = {}): CardForm {
    return new CardForm('#card-form-container', { adapter, ...options });
  }

  function setInput(selector: string, value: string): HTMLInputElement {
    const el = document.querySelector<HTMLInputElement>(
      `#card-form-container ${selector}`,
    )!;
    el.value = value;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return el;
  }

  function fire(el: EventTarget, type: string): void {
    el.dispatchEvent(new Event(type, { bubbles: false }));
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

  const innerText = (sel: string) =>
    (document.querySelector(sel) as (HTMLElement & { innerText?: string }) | null)
      ?.innerText;

  describe('createCountryRow', () => {
    it('builds the widget row: label, error region, hidden value input, autocomplete', () => {
      makeForm({ fields: ['country'] });

      const row = document.querySelector('.ios-input-row.row-country')!;
      expect(row).not.toBeNull();
      expect(row.querySelector('label')?.getAttribute('for')).toBe('card-country');
      expect(row.querySelector('label')?.textContent).toBe('Country');
      expect(row.querySelector('.field-error-icon')).not.toBeNull();
      expect(row.querySelector('#card-country-error')).not.toBeNull();

      const hidden = row.querySelector<HTMLInputElement>('.country-value-input')!;
      expect(hidden.type).toBe('hidden');
      expect(hidden.name).toBe('card-country');
      expect(hidden.required).toBe(true);

      const container = row.querySelector(
        '#card-country-container.country-autocomplete-container',
      )!;
      expect(container).not.toBeNull();

      // The visible control carries the aria state the hidden input cannot.
      const visible = container.querySelector<HTMLInputElement>(
        '.autocomplete-input',
      )!;
      expect(visible.id).toBe('card-country');
      expect(visible.getAttribute('aria-describedby')).toBe('card-country-error');
      expect(visible.getAttribute('aria-invalid')).toBe('false');
      expect(visible.getAttribute('aria-required')).toBe('true');
    });

    it('selection writes the code into the hidden input and clears the error state', () => {
      makeForm({ fields: ['country'] });
      const visible = document.querySelector<HTMLInputElement>(
        '.country-autocomplete-container .autocomplete-input',
      )!;
      const hidden = document.querySelector<HTMLInputElement>(
        '.country-value-input',
      )!;
      const errorEl = document.querySelector('#card-country-error')!;

      // Surface the error state first (the table's blur wiring).
      hidden.value = 'X';
      fire(visible, 'blur');
      expect(errorEl.textContent).not.toBe('');
      expect(
        hidden.closest('.ios-input-row')!.classList.contains('invalid'),
      ).toBe(true);

      visible.dispatchEvent(new Event('focus', { bubbles: false }));
      visible.value = 'Thail';
      visible.dispatchEvent(new Event('input', { bubbles: true }));
      const thai = [
        ...document.querySelectorAll<HTMLElement>('.autocomplete-result'),
      ].find((r) => r.textContent?.includes('Thailand'))!;
      thai.dispatchEvent(new MouseEvent('click', { bubbles: true }));

      expect(hidden.value).toBe('TH');
      expect(errorEl.textContent).toBe('');
      expect(
        hidden.closest('.ios-input-row')!.classList.contains('invalid'),
      ).toBe(false);
      expect(visible.getAttribute('aria-invalid')).toBe('false');
    });

    it('the country entry carries blur only — focusing it does not unflip the card', () => {
      makeForm({ fields: ['country'] });
      const card = document.querySelector('.credit-card-element')!;
      const cvc = document.querySelector<HTMLInputElement>('.card-cvc-input')!;
      const visible = document.querySelector<HTMLInputElement>(
        '.country-autocomplete-container .autocomplete-input',
      )!;

      fire(cvc, 'focus');
      expect(card.classList.contains('flipped')).toBe(true);
      // The country entry has no focus handler, so focusing its visible
      // input leaves the card flipped.
      fire(visible, 'focus');
      expect(card.classList.contains('flipped')).toBe(true);
    });
  });

  describe('submit phase methods', () => {
    it('tokenizing shows the busy state; success completes the panel', async () => {
      let resolveTokenize!: (token: Token) => void;
      makeForm({
        adapter: {
          name: 'Stripe',
          tokenize: () =>
            new Promise<Token>((resolve) => {
              resolveTokenize = resolve;
            }),
        },
      });
      fillValidCard();
      submit();

      // runSubmit applies the tokenizing phase synchronously up to the
      // tokenize await — the busy state is already on the form.
      const formEl = document.querySelector('form')!;
      expect(formEl.getAttribute('aria-busy')).toBe('true');
      const submitBtn = document.querySelector(
        '.submit-btn',
      ) as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(true);
      expect(
        (document.querySelector('.btn-spinner') as HTMLElement).style.display,
      ).toBe('block');
      expect(innerText('.btn-text')).toBe('Tokenizing card...');
      // The error region stays hidden while busy.
      expect(
        (document.querySelector('.validation-error-msg') as HTMLElement)
          .style.display,
      ).toBe('none');

      resolveTokenize({ id: 'tok_9', gateway: 'stripe', raw: {} });
      await settle();

      expect(formEl.getAttribute('aria-busy')).toBe('false');
      expect(submitBtn.classList.contains('success')).toBe(true);
      expect(
        (document.querySelector('.btn-text') as HTMLElement).innerHTML,
      ).toContain('Payment Success!');
      // Every input and button is disabled on success.
      for (const el of document.querySelectorAll('input, button')) {
        expect(el.getAttribute('disabled')).toBe('true');
      }
      const panel = document.querySelector('.token-status') as HTMLElement;
      expect(panel.style.display).toBe('flex');
      expect(document.activeElement).toBe(panel);
      const detail = document.querySelector('.token-detail')!;
      expect(detail.innerHTML).toContain('tok_9');
      expect(detail.innerHTML).toContain('Stripe');
      expect(detail.innerHTML).toContain('VISA');
    });

    it('processing swaps the button copy while the host callback runs', async () => {
      let releaseHost!: () => void;
      makeForm({
        onSubmit: () =>
          new Promise<void>((resolve) => {
            releaseHost = resolve;
          }),
      });
      fillValidCard();
      submit();
      await settle();

      // Tokenize resolved (async adapter) and the host callback is pending.
      expect(innerText('.btn-text')).toBe('Processing Payment...');
      expect(
        document.querySelector('form')!.getAttribute('aria-busy'),
      ).toBe('true');

      releaseHost();
      await settle();

      expect(
        (document.querySelector('.btn-text') as HTMLElement).innerHTML,
      ).toContain('Payment Success!');
    });

    it('invalid restores the button, shows the summary, and focuses the first invalid field', async () => {
      const onError = vi.fn();
      makeForm({ onError });
      submit();
      await settle();

      const errorMsg = document.querySelector(
        '.validation-error-msg',
      ) as (HTMLElement & { innerText?: string }) | null;
      expect(errorMsg?.innerText).toBe(
        'Please correct the invalid fields above.',
      );
      expect((errorMsg as HTMLElement).style.display).toBe('block');
      const submitBtn = document.querySelector(
        '.submit-btn',
      ) as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(false);
      expect(
        (document.querySelector('.btn-spinner') as HTMLElement).style.display,
      ).toBe('none');
      expect(innerText('.btn-text')).toBe('Pay Now');
      // Focus lands on the first field marked invalid (document order:
      // the number row comes first in the form).
      expect(document.activeElement).toBe(
        document.querySelector('#card-number'),
      );
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0][0]).toBeInstanceOf(ApiValidationError);
    });

    it('failed surfaces the error and shakes the grouped list', async () => {
      const originalAnimate = Element.prototype.animate;
      let shakeTarget: Element | null = null;
      const animateSpy = vi.fn(function (this: Element) {
        shakeTarget = this;
        return {};
      });
      Element.prototype.animate =
        animateSpy as unknown as typeof Element.prototype.animate;

      try {
        makeForm({
          adapter: {
            name: 'Stripe',
            tokenize: async () => {
              throw new Error('card declined');
            },
          },
        });
        fillValidCard();
        submit();
        await settle();

        const errorMsg = document.querySelector(
          '.validation-error-msg',
        ) as (HTMLElement & { innerText?: string }) | null;
        expect(errorMsg?.innerText).toBe('card declined');
        expect((errorMsg as HTMLElement).style.display).toBe('block');
        const submitBtn = document.querySelector(
          '.submit-btn',
        ) as HTMLButtonElement;
        expect(submitBtn.disabled).toBe(false);
        expect(innerText('.btn-text')).toBe('Pay Now');

        // Behavioral contract only: the shake runs once on the grouped list
        // (no reduced-motion preference in this harness). Exact frames,
        // amplitude, duration, and easing are decorative — pinning them fails
        // on any design tweak without a behavior regression. What must hold:
        // the animation starts and ends at rest, and the displacement
        // alternates sign — a shake, not a directional slide.
        expect(animateSpy).toHaveBeenCalledTimes(1);
        expect(shakeTarget).toBe(document.querySelector('.ios-grouped-list'));
        const [frames] = animateSpy.mock.calls[0] as unknown as [
          Array<{ transform?: string }>,
        ];
        const displacements = frames.map((frame) => {
          const match = frame.transform?.match(/(-?\d+(?:\.\d+)?)px/);
          if (!match) {
            throw new Error(
              `shake frame carries no px displacement: ${frame.transform}`,
            );
          }
          return Number(match[1]);
        });
        expect(displacements[0]).toBe(0);
        expect(displacements[displacements.length - 1]).toBe(0);
        const moving = displacements.filter((d) => d !== 0);
        expect(moving.length).toBeGreaterThan(1);
        for (let i = 1; i < moving.length; i++) {
          // Sign alternation: each excursion crosses back over zero.
          expect(Math.sign(moving[i])).toBe(-Math.sign(moving[i - 1]));
        }
      } finally {
        Element.prototype.animate = originalAnimate;
      }
    });

    it('the invalid phase tolerates a missing form-level error node', async () => {
      const onError = vi.fn();
      makeForm({ onError });
      document.querySelector('.validation-error-msg')?.remove();
      submit();
      await settle();

      // The summary cannot render, but the typed error still reaches the
      // consumer and the button is restored.
      expect(onError).toHaveBeenCalledTimes(1);
      expect(onError.mock.calls[0][0]).toBeInstanceOf(ApiValidationError);
      const submitBtn = document.querySelector(
        '.submit-btn',
      ) as HTMLButtonElement;
      expect(submitBtn.disabled).toBe(false);
    });
  });

  describe('field-handler table', () => {
    it('wires blur validation for all four static fields', () => {
      makeForm();
      for (const selector of [
        '.card-number-input',
        '.card-expiry-input',
        '.card-cvc-input',
        '.card-name-input',
      ]) {
        const input = document.querySelector<HTMLInputElement>(selector)!;
        input.value = '';
        fire(input, 'blur');
        expect(
          input.closest('.ios-input-row')!.classList.contains('invalid'),
        ).toBe(true);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(
          input
            .closest('.ios-input-row')!
            .querySelector('.field-error')
            ?.textContent,
        ).not.toBe('');
      }
    });

    it('unflips the card on non-CVC focus (static fields)', () => {
      makeForm();
      const card = document.querySelector('.credit-card-element')!;
      const cvc = document.querySelector<HTMLInputElement>('.card-cvc-input')!;
      const expiry = document.querySelector<HTMLInputElement>(
        '.card-expiry-input',
      )!;
      const name = document.querySelector<HTMLInputElement>('.card-name-input')!;

      // CVC flips on focus; any other field's focus unflips.
      fire(cvc, 'focus');
      expect(card.classList.contains('flipped')).toBe(true);
      fire(expiry, 'focus');
      expect(card.classList.contains('flipped')).toBe(false);

      fire(cvc, 'focus');
      expect(card.classList.contains('flipped')).toBe(true);
      fire(name, 'focus');
      expect(card.classList.contains('flipped')).toBe(false);
    });

    it('wires optional fields: input clears invalid, blur validates, focus unflips', () => {
      makeForm({ fields: ['email'] });
      const email = document.querySelector<HTMLInputElement>(
        '.card-email-input',
      )!;
      const card = document.querySelector('.credit-card-element')!;
      const cvc = document.querySelector<HTMLInputElement>('.card-cvc-input')!;

      // Typing clears the row's invalid state.
      email.closest('.ios-input-row')!.classList.add('invalid');
      email.value = 'typing@example.com';
      fire(email, 'input');
      expect(
        email.closest('.ios-input-row')!.classList.contains('invalid'),
      ).toBe(false);

      email.value = 'not-an-email';
      fire(email, 'blur');
      expect(
        email.closest('.ios-input-row')!.classList.contains('invalid'),
      ).toBe(true);
      expect(document.querySelector('#card-email-error')?.textContent).not.toBe(
        '',
      );

      // Focus unflips the card (the table's onFocus entry).
      fire(cvc, 'focus');
      expect(card.classList.contains('flipped')).toBe(true);
      fire(email, 'focus');
      expect(card.classList.contains('flipped')).toBe(false);
    });
  });
});
