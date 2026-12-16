import { describe, it, expect } from 'vitest';
import {
  FIELD_ERROR_ICON,
  buildFormHtml,
  buildPreviewHtml,
  buildStatusPanelHtml,
} from '../../src/vanilla/form-fragments';
import { getCardLogoSvg } from '../../src/core/domain/card-brand-logos';
import { resolveCardFormText } from '../../src/lang/text';

/* Direct tests for the extracted template builders — pure string
   functions, no DOM: CardForm's render() concatenates exactly these
   blocks, so asserting on their output pins the rendered markup. */

const text = resolveCardFormText();

describe('form-fragments — buildPreviewHtml', () => {
  it('renders the 3D preview chrome (front + back)', () => {
    const html = buildPreviewHtml(text, 'Stripe');

    expect(html).toContain('<div class="card-perspective" aria-hidden="true">');
    expect(html).toContain('<div class="card-inner credit-card-element">');
    expect(html).toContain('<div class="card-front">');
    expect(html).toContain('<div class="card-back">');
    expect(html).toContain('<div class="card-magnetic-strip"></div>');
    expect(html).toContain('<!-- Back of Card -->');
  });

  it('places the pre-escaped gateway label and the shipped preview copy', () => {
    const html = buildPreviewHtml(text, 'Stripe');

    expect(html).toContain('card-type-label card-gateway-label">Stripe<');
    expect(html).toContain(
      `card-number-display card-num-preview">${text.cardNumberPlaceholder}<`,
    );
    expect(html).toContain(
      `card-meta-value card-holder-preview">${text.cardholderPreviewFallback}<`,
    );
    expect(html).toContain(
      `card-meta-value card-expiry-preview">${text.expiryPlaceholder}<`,
    );
    expect(html).toContain(
      `card-cvc-display card-cvc-preview">${text.cvcPlaceholder}<`,
    );
    expect(html).toContain(
      `<span class="card-meta-label">${text.cardholder}</span>`,
    );
    expect(html).toContain(
      `<span class="card-meta-label">${text.securityCode}</span>`,
    );
  });

  it('emits the empty-brand logo placeholder', () => {
    const html = buildPreviewHtml(text, 'Stripe');

    expect(html).toContain(getCardLogoSvg(''));
    expect(html).toContain('<div class="brand-logo card-brand-logo">');
  });

  it('escapes hostile copy — the security boundary of the preview', () => {
    const hostile = resolveCardFormText({
      cardholder: '<img src=x onerror=alert(1)>',
      cardNumberPlaceholder: '"><script>alert(2)</script>',
    });
    const html = buildPreviewHtml(hostile, 'Stripe');

    expect(html).toContain(
      '&lt;img src=x onerror=alert(1)&gt;',
    );
    expect(html).toContain(
      '&quot;&gt;&lt;script&gt;alert(2)&lt;/script&gt;',
    );
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script>');
  });
});

describe('form-fragments — buildFormHtml', () => {
  it('renders the form with its four static rows', () => {
    const html = buildFormHtml(text, 'Pay Now');

    expect(html).toContain('<!-- Form Inputs Group -->');
    expect(html).toContain(
      '<form class="payment-form-el" novalidate aria-label="Credit card payment form">',
    );
    expect(html).toContain('<h3 class="form-section-header">Payment Method</h3>');

    for (const [id, inputClass, label] of [
      ['card-number', 'card-number-input', text.cardNumber],
      ['card-expiry', 'card-expiry-input', text.expires],
      ['card-cvc', 'card-cvc-input', text.cvc],
      ['card-name', 'card-name-input', text.cardholder],
    ] as const) {
      expect(html).toContain(`<label class="ios-label" for="${id}">${label}</label>`);
      expect(html).toContain(`id="${id}"`);
      expect(html).toContain(`class="ios-input ${inputClass}"`);
      expect(html).toContain(`aria-describedby="${id}-error"`);
      expect(html).toContain(`<span class="field-error" id="${id}-error"></span>`);
    }
    // The CVC input is the masked one.
    expect(html).toContain('type="password"');
    expect(html).toContain('maxlength="4"');
  });

  it('emits the error icon before every error span', () => {
    const html = buildFormHtml(text, 'Pay Now');

    const iconCount = html.split('field-error-icon').length - 1;
    expect(iconCount).toBe(4);
    for (const id of ['card-number', 'card-expiry', 'card-cvc', 'card-name']) {
      expect(html.indexOf(FIELD_ERROR_ICON)).toBeLessThan(
        html.indexOf(`id="${id}-error"`),
      );
    }
  });

  it('renders the live-region error message and the submit button', () => {
    const html = buildFormHtml(text, 'Pay Now');

    expect(html).toContain(
      '<div class="error-text validation-error-msg" id="form-error-msg" role="alert" aria-live="assertive">',
    );
    expect(html).toContain(text.validationError);
    expect(html).toContain(
      '<button type="submit" class="pay-btn submit-btn card-form-submit">',
    );
    expect(html).toContain('<div class="spinner btn-spinner"></div>');
    // The button copy arrives pre-escaped from render() and is embedded
    // verbatim.
    expect(html).toContain('<span class="btn-text">Pay Now</span>');
  });

  it('escapes hostile copy — the security boundary of the form', () => {
    const hostile = resolveCardFormText({
      validationError: '<script>alert(1)</script>',
      cardNumber: '"><b>bold</b>',
    });
    const html = buildFormHtml(hostile, '<em>Pay</em>');

    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&quot;&gt;&lt;b&gt;bold&lt;/b&gt;');
    // The pre-escaped parameter is embedded as given (caller owns it).
    expect(html).toContain('<span class="btn-text"><em>Pay</em></span>');
  });
});

describe('form-fragments — buildStatusPanelHtml', () => {
  it('renders the live-region status panel with an empty detail slot', () => {
    const html = buildStatusPanelHtml(text);

    expect(html).toContain('<!-- Success tokenized status -->');
    expect(html).toContain(
      '<div class="status-panel token-status" role="status" tabindex="-1">',
    );
    expect(html).toContain('<div class="status-title">');
    expect(html).toContain('<polyline points="20 6 9 17 4 12"></polyline>');
    expect(html).toContain(text.tokenizedSuccessfully);
    expect(html).toContain('<div class="status-detail token-detail"></div>');
  });

  it('escapes hostile copy — the security boundary of the panel', () => {
    const hostile = resolveCardFormText({
      tokenizedSuccessfully: '<img src=x onerror=alert(1)>',
    });
    const html = buildStatusPanelHtml(hostile);

    expect(html).toContain('&lt;img src=x onerror=alert(1)&gt;');
    expect(html).not.toContain('<img');
  });
});

describe('form-fragments — FIELD_ERROR_ICON', () => {
  it('is the decorative warning icon (aria-hidden, emitted before the span)', () => {
    expect(FIELD_ERROR_ICON).toContain(
      '<span class="field-error-icon" aria-hidden="true">',
    );
    expect(FIELD_ERROR_ICON).toContain('<svg viewBox="0 0 20 20"');
    expect(FIELD_ERROR_ICON).not.toContain('role=');
  });
});
