import { getCardLogoSvg } from '../core/domain/card-brand-logos';
import { escapeHtml } from '../core/security';
import type { CardFormText } from '../lang/text';

/* Warning icon for a row's error state — the visual half of the icon +
   tooltip validation pattern (styles.scss: .field-error-icon). Purely
   decorative (aria-hidden): the input carries aria-invalid +
   aria-describedby to the error span, and the span doubles as the glass
   tooltip. Emitted BEFORE the span so the CSS general-sibling hover
   trigger works; row-country reorders it visually after the trigger. */
export const FIELD_ERROR_ICON =
  '<span class="field-error-icon" aria-hidden="true">' +
    '<svg viewBox="0 0 20 20" fill="none" focusable="false">' +
    '<circle cx="10" cy="10" r="8.4" stroke="currentColor" stroke-width="1.7"/>' +
    '<rect x="9.15" y="5.1" width="1.7" height="5.6" rx="0.85" fill="currentColor"/>' +
    '<circle cx="10" cy="13.9" r="1.15" fill="currentColor"/>' +
    '</svg>' +
    '</span>';

/* The template blocks of CardForm's initial render, split into pure
   string-builders so the markup is unit-testable without a DOM. Each
   builder reproduces its block of the original template literal byte for
   byte (indentation included); render() concatenates them with the same
   separators, so the rendered HTML is unchanged. Every interpolated
   string is escaped here (the security boundary: all copy reaches the
   DOM through escapeHtml). */

/** The 3D card preview: front (gateway label, number/holder/expiry
 *  previews, brand logo slot) and back (CVC preview). `safeCardLabelText`
 *  arrives pre-escaped — render() resolves it from the options. */
export function buildPreviewHtml(
  text: CardFormText,
  safeCardLabelText: string,
): string {
  return `      <div class="card-perspective" aria-hidden="true">
        <div class="card-inner credit-card-element">
          <div class="card-front">
            <div class="card-header">
              <div class="card-chip"></div>
                <div class="card-type-label card-gateway-label">${safeCardLabelText}</div>
            </div>
            <div class="card-number-display card-num-preview">${escapeHtml(text.cardNumberPlaceholder)}</div>
            <div class="card-footer">
              <div class="card-meta-block">
                <span class="card-meta-label">${escapeHtml(text.cardholder)}</span>
                <span class="card-meta-value card-holder-preview">${escapeHtml(text.cardholderPreviewFallback)}</span>
              </div>
              <div class="card-meta-block">
                <span class="card-meta-label">${escapeHtml(text.expires)}</span>
                <span class="card-meta-value card-expiry-preview">${escapeHtml(text.expiryPlaceholder)}</span>
              </div>
              <div class="brand-logo card-brand-logo">
                ${getCardLogoSvg('')}
              </div>
            </div>
          </div>

          <!-- Back of Card -->
          <div class="card-back">
            <div class="card-magnetic-strip"></div>
            <div class="card-signature-area">
              <span class="card-meta-label">${escapeHtml(text.securityCode)}</span>
              <div class="card-signature-strip">
                <div class="card-cvc-display card-cvc-preview">${escapeHtml(text.cvcPlaceholder)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>`;
}

/** The form inputs group: section header, the four static rows (number,
 *  expiry, CVC, name — each with its error icon + error span), the
 *  form-level error region, and the submit button (spinner + text).
 *  `safeSubmitButtonText` arrives pre-escaped — render() resolves it from
 *  the options. */
export function buildFormHtml(
  text: CardFormText,
  safeSubmitButtonText: string,
): string {
  return `      <!-- Form Inputs Group -->
      <div>
        <h3 class="form-section-header">${escapeHtml(text.paymentMethod)}</h3>
        <form class="payment-form-el" novalidate aria-label="Credit card payment form">
          <div class="ios-grouped-list">
            <!-- Card Number Row -->
            <div class="ios-input-row row-number">
              <label class="ios-label" for="card-number">${escapeHtml(text.cardNumber)}</label>
              <input
                type="text"
                id="card-number"
                class="ios-input card-number-input"
                placeholder="${escapeHtml(text.cardNumberPlaceholder)}"
                inputmode="numeric"
                autocomplete="cc-number"
                required
                aria-required="true"
                aria-invalid="false"
                aria-describedby="card-number-error"
              >
              ${FIELD_ERROR_ICON}
              <span class="field-error" id="card-number-error"></span>
            </div>

            <!-- Expiry & CVC row wrapper -->
            <div class="ios-input-row-half">
              <div class="ios-input-row row-expiry">
                <label class="ios-label" for="card-expiry">${escapeHtml(text.expires)}</label>
                <input
                  type="text"
                  id="card-expiry"
                  class="ios-input card-expiry-input"
                  placeholder="${escapeHtml(text.expiryPlaceholder)}"
                  inputmode="numeric"
                  autocomplete="cc-exp"
                  required
                  aria-required="true"
                  aria-invalid="false"
                  aria-describedby="card-expiry-error"
                >
                ${FIELD_ERROR_ICON}
                <span class="field-error" id="card-expiry-error"></span>
              </div>

              <div class="ios-input-row row-cvc">
                <label class="ios-label" for="card-cvc">${escapeHtml(text.cvc)}</label>
                <input
                  type="password"
                  id="card-cvc"
                  class="ios-input card-cvc-input"
                  placeholder="${escapeHtml(text.cvcPlaceholder)}"
                  inputmode="numeric"
                  maxlength="4"
                  autocomplete="cc-csc"
                  required
                  aria-required="true"
                  aria-invalid="false"
                  aria-describedby="card-cvc-error"
                >
                ${FIELD_ERROR_ICON}
                <span class="field-error" id="card-cvc-error"></span>
              </div>
            </div>

            <!-- Anchor point for optional fields. Cardholder Name is last in list. -->
            <div class="ios-input-row row-name">
              <label class="ios-label" for="card-name">${escapeHtml(text.cardholder)}</label>
              <input
                type="text"
                id="card-name"
                class="ios-input card-name-input"
                placeholder="${escapeHtml(text.cardholderPlaceholder)}"
                autocomplete="cc-name"
                required
                aria-required="true"
                aria-invalid="false"
                aria-describedby="card-name-error"
              >
              ${FIELD_ERROR_ICON}
              <span class="field-error" id="card-name-error"></span>
            </div>
          </div>

          <div class="error-text validation-error-msg" id="form-error-msg" role="alert" aria-live="assertive">${escapeHtml(text.validationError)}</div>

          <button type="submit" class="pay-btn submit-btn card-form-submit">
            <div class="spinner btn-spinner"></div>
            <span class="btn-text">${safeSubmitButtonText}</span>
          </button>
        </form>
      </div>`;
}

/** The success status panel: the live-region title (check icon +
 *  tokenized copy) and the empty detail slot the success phase fills. */
export function buildStatusPanelHtml(text: CardFormText): string {
  return `      <!-- Success tokenized status -->
      <div class="status-panel token-status" role="status" tabindex="-1">
        <div class="status-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          ${escapeHtml(text.tokenizedSuccessfully)}
        </div>
        <div class="status-detail token-detail"></div>
      </div>`;
}
