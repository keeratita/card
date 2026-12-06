import { CardFormOptions, OptionalCardField } from '../core/domain/card';
import {
  FIELD_METADATA,
  getFieldDisplayText,
  resolveActiveFields,
  ALWAYS_OPTIONAL_FIELDS,
} from '../core/domain/optional-fields';
import { getCardLogoSvg } from '../core/domain/card-brand-logos';
import { resolveCardFormText, type CardFormText } from '../lang/text';
import { detectCardBrand, getExpectedCvcLength } from '../core/domain/brand';
import {
  formatCardNumber,
  reformatExpiryDate,
  formatCvc,
} from '../core/formatters/card-formatter';
import {
  validateField,
  getFieldErrorMessage,
  getCardNumberMaxLength,
  restoreCaret,
  buildSuccessSummary,
} from '../core/form';
import type { CardFieldName, CardFormValuesLike } from '../core/form';
import {
  runSubmit,
  maskedNumberDisplay,
} from '../core/form/submit';
import {
  prefersReducedMotion,
  reducedMotionScrollOptions,
} from './reduced-motion';
import { escapeHtml } from '../core/security';
import { MAX_EXPIRY_DISPLAY_LENGTH } from '../core/constants';
import { CountryAutocomplete } from './components/country-autocomplete';

/** Maps DOM field ids (`card-number`) to core `CardFieldName`s (`number`). */
const CORE_FIELD_NAMES = new Map<string, CardFieldName>([
  ['card-number', 'number'],
  ['card-expiry', 'expiry'],
  ['card-cvc', 'cvc'],
  ['card-name', 'name'],
]);

function toCoreFieldName(fieldId: string): string {
  // The safety guarantee lives in the typed Map above (mistyped values are
  // compile errors); the fallback is an arbitrary DOM id, so the return is
  // plain string.
  return CORE_FIELD_NAMES.get(fieldId) ?? fieldId;
}

export class CardForm {
  private readonly element: HTMLElement;
  private readonly options: CardFormOptions;
  /** The resolved text surface (shipped copy + additive overrides) —
   *  every string the form renders reads from here. */
  private readonly text: CardFormText;
  private readonly activeFields: OptionalCardField[];
  private formEl!: HTMLFormElement;
  private countryAutocomplete: CountryAutocomplete | null = null;
  // True while a tokenize request is in flight. The public getter below
  // exposes it (the modal guards dismissals with it); the field is internal.
  private submitInFlight = false;

  /**
   * True while a tokenize request is in flight. The modal uses this to
   * ignore dismissals mid-payment — the request would keep running
   * invisibly and the token may vault anyway (duplicate risk on retry).
   */
  public get isSubmitting(): boolean {
    return this.submitInFlight;
  }
  private listeners: Array<{ el: EventTarget | null; event: string; handler: EventListenerOrEventListenerObject | null }> = [];

  constructor(container: HTMLElement | string, options: CardFormOptions) {
    if (typeof container === 'string') {
      const el = document.querySelector(container);
      if (!el) {
        throw new Error(
          `Container element not found for selector: ${container}`,
        );
      }
      this.element = el as HTMLElement;
    } else {
      this.element = container;
    }

    // Resolve the text surface before anything renders from it.
    this.text = resolveCardFormText(options.text);

    this.options = {
      preset: 'none',
      submitButtonText: this.text.submitDefault,
      ...options,
    };

    if (!this.options.submitButtonText) {
      this.options.submitButtonText = this.text.submitDefault;
    }

    this.activeFields = resolveActiveFields(
      this.options.preset || 'none',
      this.options.fields || [],
    );

    this.render();
  }

  private render(): void {
    this.element.innerHTML = '';

    const containerWrapper = document.createElement('div');
    containerWrapper.className = 'kg-card-container';

    const cardLabelText =
      this.options.cardLabel || this.options.adapter.name.toUpperCase();
    const safeCardLabelText = escapeHtml(cardLabelText);
    /* istanbul ignore next -- the constructor normalizes submitButtonText to a non-empty string */
    const safeSubmitButtonText = escapeHtml(
      this.options.submitButtonText || this.text.submitDefault,
    );

    containerWrapper.innerHTML = `
      <div class="card-perspective" aria-hidden="true">
        <div class="card-inner credit-card-element">
          <div class="card-front">
            <div class="card-header">
              <div class="card-chip"></div>
                <div class="card-type-label card-gateway-label">${safeCardLabelText}</div>
            </div>
            <div class="card-number-display card-num-preview">${escapeHtml(this.text.cardNumberPlaceholder)}</div>
            <div class="card-footer">
              <div class="card-meta-block">
                <span class="card-meta-label">${escapeHtml(this.text.cardholder)}</span>
                <span class="card-meta-value card-holder-preview">${escapeHtml(this.text.cardholderPreviewFallback)}</span>
              </div>
              <div class="card-meta-block">
                <span class="card-meta-label">${escapeHtml(this.text.expires)}</span>
                <span class="card-meta-value card-expiry-preview">${escapeHtml(this.text.expiryPlaceholder)}</span>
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
              <span class="card-meta-label">${escapeHtml(this.text.securityCode)}</span>
              <div class="card-signature-strip">
                <div class="card-cvc-display card-cvc-preview">${escapeHtml(this.text.cvcPlaceholder)}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Form Inputs Group -->
      <div>
        <h3 class="form-section-header">${escapeHtml(this.text.paymentMethod)}</h3>
        <form class="payment-form-el" novalidate aria-label="Credit card payment form">
          <div class="ios-grouped-list">
            <!-- Card Number Row -->
            <div class="ios-input-row row-number">
              <label class="ios-label" for="card-number">${escapeHtml(this.text.cardNumber)}</label>
              <input
                type="text"
                id="card-number"
                class="ios-input card-number-input"
                placeholder="${escapeHtml(this.text.cardNumberPlaceholder)}"
                inputmode="numeric"
                autocomplete="cc-number"
                required
                aria-required="true"
                aria-invalid="false"
                aria-describedby="card-number-error"
              >
              <span class="field-error" id="card-number-error"></span>
            </div>

            <!-- Expiry & CVC row wrapper -->
            <div class="ios-input-row-half">
              <div class="ios-input-row row-expiry">
                <label class="ios-label" for="card-expiry">${escapeHtml(this.text.expires)}</label>
                <input
                  type="text"
                  id="card-expiry"
                  class="ios-input card-expiry-input"
                  placeholder="${escapeHtml(this.text.expiryPlaceholder)}"
                  inputmode="numeric"
                  autocomplete="cc-exp"
                  required
                  aria-required="true"
                  aria-invalid="false"
                  aria-describedby="card-expiry-error"
                >
                <span class="field-error" id="card-expiry-error"></span>
              </div>

              <div class="ios-input-row row-cvc">
                <label class="ios-label" for="card-cvc">${escapeHtml(this.text.cvc)}</label>
                <input
                  type="password"
                  id="card-cvc"
                  class="ios-input card-cvc-input"
                  placeholder="${escapeHtml(this.text.cvcPlaceholder)}"
                  inputmode="numeric"
                  maxlength="4"
                  autocomplete="cc-csc"
                  required
                  aria-required="true"
                  aria-invalid="false"
                  aria-describedby="card-cvc-error"
                >
                <span class="field-error" id="card-cvc-error"></span>
              </div>
            </div>

            <!-- Anchor point for optional fields. Cardholder Name is last in list. -->
            <div class="ios-input-row row-name">
              <label class="ios-label" for="card-name">${escapeHtml(this.text.cardholder)}</label>
              <input
                type="text"
                id="card-name"
                class="ios-input card-name-input"
                placeholder="${escapeHtml(this.text.cardholderPlaceholder)}"
                autocomplete="cc-name"
                required
                aria-required="true"
                aria-invalid="false"
                aria-describedby="card-name-error"
              >
              <span class="field-error" id="card-name-error"></span>
            </div>
          </div>

          <div class="error-text validation-error-msg" id="form-error-msg" role="alert" aria-live="assertive">${escapeHtml(this.text.validationError)}</div>

          <button type="submit" class="pay-btn submit-btn card-form-submit">
            <div class="spinner btn-spinner"></div>
            <span class="btn-text">${safeSubmitButtonText}</span>
          </button>
        </form>
      </div>

      <!-- Success tokenized status -->
      <div class="status-panel token-status" role="status" tabindex="-1">
        <div class="status-title">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          ${escapeHtml(this.text.tokenizedSuccessfully)}
        </div>
        <div class="status-detail token-detail"></div>
      </div>
    `;

    this.element.appendChild(containerWrapper);
    this.formEl = containerWrapper.querySelector(
      '.payment-form-el',
    ) as HTMLFormElement;

    // Inject optional fields dynamically before the Cardholder Name row
    const groupedList = containerWrapper.querySelector(
      '.ios-grouped-list',
    ) as HTMLElement;
    const cardholderRow = containerWrapper.querySelector(
      '.row-name',
    ) as HTMLElement;

    this.activeFields.forEach((field) => {
      const row = this.createDynamicRow(field);
      groupedList.insertBefore(row, cardholderRow);
    });

    this.bindEvents();
  }

  private createDynamicRow(fieldKey: OptionalCardField): HTMLElement {
    const meta = FIELD_METADATA[fieldKey];
    const row = document.createElement('div');
    row.className = `ios-input-row row-${fieldKey}`;

    /* istanbul ignore next -- the constructor normalizes preset ('none' default) */
    const { label, placeholder } = getFieldDisplayText(
      fieldKey,
      this.options.preset || 'none',
    );
    const safeLabelText = escapeHtml(label);

    if (fieldKey === 'country') {
      const container = document.createElement('div');
      container.className = 'country-autocomplete-container';
      container.id = `card-${fieldKey}-container`;

      const hiddenInput = document.createElement('input');
      hiddenInput.type = 'hidden';
      hiddenInput.className = 'country-value-input';
      hiddenInput.name = 'card-country';
      hiddenInput.required = true;

      // Set innerHTML first, then append children — otherwise the innerHTML
      // assignment wipes out any previously appended nodes.
      row.innerHTML = `
        <label class="ios-label" for="card-${fieldKey}">${safeLabelText}</label>
        <span class="field-error" id="card-${fieldKey}-error"></span>
      `;
      row.appendChild(hiddenInput);
      row.appendChild(container);

      this.countryAutocomplete = new CountryAutocomplete({
        container: container,
        placeholder: placeholder,
        searchPlaceholder: this.text.searchCountries,
        // Additive copy overrides flow through to the dropdown's own
        // strings (aria-labels, result-count announcements).
        text: this.options.text,
        onSelect: (countryCode: string, _country) => {
          hiddenInput.value = countryCode;
          row.classList.remove('invalid');
          // Selecting a country resolves its error state immediately.
          const visibleInput = container.querySelector<HTMLInputElement>(
            '.autocomplete-input',
          );
          visibleInput?.setAttribute('aria-invalid', 'false');
          const errorEl = row.querySelector<HTMLElement>(
            '#card-country-error',
          );
          if (errorEl) errorEl.textContent = '';
        }
      });

      // Associate the visible autocomplete input with the label's `for`
      // attribute, and with the error region every other field gets — the
      // hidden value input cannot carry aria state because it is invisible.
      const autocompleteInput = container.querySelector(
        '.autocomplete-input',
      ) as HTMLInputElement | null;
      /* istanbul ignore else -- the widget was just built into this container */
      if (autocompleteInput) {
        autocompleteInput.id = `card-${fieldKey}`;
        autocompleteInput.setAttribute(
          'aria-describedby',
          `card-${fieldKey}-error`,
        );
        autocompleteInput.setAttribute('aria-invalid', 'false');
        // The hidden value input carries `required` for native validation;
        // the visible control is what screen readers need to hear it on.
        autocompleteInput.setAttribute('aria-required', 'true');
      }

      return row;
    }

    const safePlaceholderText = escapeHtml(placeholder);

    // Always-optional fields (today only addressLine2) must not carry the
    // required attribute — mirrors the React and Angular bindings.
    const isAlwaysOptional = ALWAYS_OPTIONAL_FIELDS.has(fieldKey);
    const requiredAttr = isAlwaysOptional ? '' : 'required ';
    const ariaRequiredAttr = isAlwaysOptional ? 'false' : 'true';

    row.innerHTML = `
      <label class="ios-label" for="card-${fieldKey}">${safeLabelText}</label>
      <input
        type="${meta.type}"
        id="card-${fieldKey}"
        class="ios-input card-${fieldKey}-input"
        placeholder="${safePlaceholderText}"
        autocomplete="${meta.autocomplete}"
        ${requiredAttr}
        aria-required="${ariaRequiredAttr}"
        aria-invalid="false"
        aria-describedby="card-${fieldKey}-error"
      >
      <span class="field-error" id="card-${fieldKey}-error"></span>
    `;
    return row;
  }

  private on(
    el: EventTarget | null,
    event: string,
    handler: EventListener,
  ): void {
    /* istanbul ignore else -- every call site passes an element the template just created */
    if (el) {
      el.addEventListener(event, handler);
      this.listeners.push({ el, event, handler });
    }
  }

  private bindEvents(): void {
    const numInput = this.formEl.querySelector(
      '.card-number-input',
    ) as HTMLInputElement;
    const expInput = this.formEl.querySelector(
      '.card-expiry-input',
    ) as HTMLInputElement;
    const cvcInput = this.formEl.querySelector(
      '.card-cvc-input',
    ) as HTMLInputElement;
    const nameInput = this.formEl.querySelector(
      '.card-name-input',
    ) as HTMLInputElement;
    const cardInner = this.element.querySelector(
      '.credit-card-element',
    ) as HTMLElement;

    this.on(numInput, 'input', (e) => {
      const target = e.target as HTMLInputElement;
      const selectionStart = target.selectionStart;
      const val = target.value;
      const formatted = formatCardNumber(val);
      target.value = formatted;
      restoreCaret(target, val, formatted, selectionStart);

      const brand = detectCardBrand(val);
      target.maxLength = getCardNumberMaxLength(val);

      const numPreview = this.element.querySelector(
        '.card-num-preview',
      ) as HTMLElement;
      if (numPreview) {
        numPreview.innerText =
          formatted || this.text.cardNumberPlaceholder;
      }

      const logoContainer = this.element.querySelector(
        '.card-brand-logo',
      ) as HTMLElement;
      if (logoContainer) {
        logoContainer.innerHTML = getCardLogoSvg(brand);
      }

      // Keep the CVC bound brand-aware (Amex 4, everyone else 3) — the
      // static template attribute used to advertise a 4th digit that Visa
      // validation rejects on blur.
      cvcInput.maxLength = getExpectedCvcLength(brand);

      target.closest('.ios-input-row')?.classList.remove('invalid');
    });

    this.on(expInput, 'input', (e) => {
      const target = e.target as HTMLInputElement;
      // Normalizes four-digit-year shapes (autofill/paste) before display
      // formatting — plain formatExpiry would truncate "12/2026" to "12 / 20".
      const formatted = reformatExpiryDate(target.value);
      target.value = formatted;
      target.maxLength = MAX_EXPIRY_DISPLAY_LENGTH;

      const expPreview = this.element.querySelector(
        '.card-expiry-preview',
      ) as HTMLElement;
      if (expPreview) {
        expPreview.innerText = formatted || this.text.expiryPlaceholder;
      }

      target.closest('.ios-input-row')?.classList.remove('invalid');
    });

    // Brand-aware CVC bound from the first keystroke: an empty number
    // detects as unknown → the 3-digit default (React parity: FormFieldsGroup
    // passes getExpectedCvcLength(brand) as maxLength). The number handler
    // below retightens it as the brand resolves.
    cvcInput.maxLength = getExpectedCvcLength('unknown');

    this.on(cvcInput, 'input', (e) => {
      const target = e.target as HTMLInputElement;
      const formatted = formatCvc(target.value, numInput.value);
      target.value = formatted;

      const cvcPreview = this.element.querySelector(
        '.card-cvc-preview',
      ) as HTMLElement;
      if (cvcPreview) {
        cvcPreview.innerText =
          '•'.repeat(formatted.length) || this.text.cvcPlaceholder;
      }

      target.closest('.ios-input-row')?.classList.remove('invalid');
    });

    this.on(nameInput, 'input', (e) => {
      const target = e.target as HTMLInputElement;
      const preview = this.element.querySelector(
        '.card-holder-preview',
      ) as HTMLElement;
      if (preview) {
        preview.innerText =
          target.value.toUpperCase() ||
          this.text.cardholderPreviewFallback;
      }
      target.closest('.ios-input-row')?.classList.remove('invalid');
    });

    this.on(cvcInput, 'focus', () => {
      cardInner.classList.add('flipped');
    });
    this.on(cvcInput, 'blur', () => {
      cardInner.classList.remove('flipped');
    });

    // Focusing any other field unflips the card.
    const removeFlip = () => cardInner.classList.remove('flipped');
    this.on(numInput, 'focus', removeFlip);
    this.on(expInput, 'focus', removeFlip);
    this.on(nameInput, 'focus', removeFlip);

    this.on(numInput, 'blur', () => this.validateField('card-number'));
    this.on(expInput, 'blur', () => this.validateField('card-expiry'));
    this.on(cvcInput, 'blur', () => this.validateField('card-cvc'));
    this.on(nameInput, 'blur', () => this.validateField('card-name'));

    // One pass over the optional fields wires the shared behaviors: typing
    // clears the row's invalid state, focusing any field unflips the card,
    // and blur runs the field's validation.
    this.activeFields.forEach((field) => {
      const input = this.formEl.querySelector<HTMLInputElement>(
        `.card-${field}-input`,
      );
      if (input) {
        this.on(input, 'input', () => {
          input.closest('.ios-input-row')?.classList.remove('invalid');
        });
        this.on(input, 'focus', removeFlip);
        this.on(input, 'blur', () => this.validateField(field));
        return;
      }
      // The country row renders an autocomplete widget, not a
      // `.card-<field>-input`; without this the country field would be
      // the only one that never validates on blur (the hidden value
      // input never receives focus/blur events).
      /* istanbul ignore else -- non-country optional fields always expose their .card-<field>-input */
      if (field === 'country') {
        const countryInput = this.formEl.querySelector<HTMLInputElement>(
          '.country-autocomplete-container .autocomplete-input',
        );
        this.on(countryInput, 'blur', () => this.validateField('country'));
      }
    });

    this.on(this.formEl, 'submit', (e) => {
      e.preventDefault();
      this.handleSubmit();
    });
  }

  /**
   * The input that backs a field for validation: the hidden value input for
   * the country autocomplete, otherwise the `.card-<field>-input` the markup
   * emits for every other row (`card-number` renders `.card-number-input`,
   * so the field id already carries the `card-` prefix there).
   */
  private getInput(fieldId: string): HTMLInputElement | null {
    if (fieldId === 'country') {
      return this.formEl.querySelector<HTMLInputElement>(
        '.country-value-input',
      );
    }
    const className = fieldId.startsWith('card-')
      ? fieldId
      : `card-${fieldId}`;
    return this.formEl.querySelector<HTMLInputElement>(`.${className}-input`);
  }

  private validateField(fieldId: string): boolean {
    const el = this.getInput(fieldId);

    if (!el) return true;
    const row = el.closest('.ios-input-row');
    const val = el.value;

    const fieldName = toCoreFieldName(fieldId);
    const numInput = this.formEl.querySelector(
      '.card-number-input',
    ) as HTMLInputElement;
    const { isValid } = validateField(fieldName, val, {
      cardNumber: numInput?.value,
    });

    if (row) {
      row.classList.toggle('invalid', !isValid);
    }
    el.setAttribute('aria-invalid', String(!isValid));
    // The country row's error must also surface on the visible autocomplete
    // input (the validated element above is the hidden value input).
    if (fieldId === 'country') {
      const countryInput = this.formEl.querySelector<HTMLInputElement>(
        '.country-autocomplete-container .autocomplete-input',
      );
      countryInput?.setAttribute('aria-invalid', String(!isValid));
    }

    // The markup always emits `card-<base>-error` (e.g. `card-email-error`);
    // map the internal fieldId (`card-number`, or a bare optional field name
    // like `email`) to that id via the core field name.
    const errorEl = this.formEl.querySelector(
      `#card-${fieldName}-error`,
    ) as HTMLElement | null;
    if (errorEl) {
      errorEl.textContent = isValid ? '' : getFieldErrorMessage(fieldName);
    }

    return isValid;
  }

  private async handleSubmit(): Promise<void> {
    // Ignore re-entrant submits (Enter key / double-click) while a tokenize
    // request is in flight, preventing duplicate charges. The guard stays
    // with the binding — it is synchronous and owns the state container;
    // the sequence itself (validate → build → tokenize → await host →
    // scrub → report) is the shared submit pipeline, tested once against
    // fakes instead of through a DOM harness.
    if (this.submitInFlight) return;

    const errorMsg = this.formEl.querySelector(
      '.validation-error-msg',
    ) as HTMLElement | null;
    const submitBtn = this.formEl.querySelector(
      '.submit-btn',
    ) as HTMLButtonElement;
    const spinner = this.formEl.querySelector('.btn-spinner') as HTMLElement;
    const btnText = this.formEl.querySelector('.btn-text') as HTMLElement;

    const values: CardFormValuesLike = {
      number: this.getInput('card-number')?.value ?? '',
      expiry: this.getInput('card-expiry')?.value ?? '',
      cvc: this.getInput('card-cvc')?.value ?? '',
      name: this.getInput('card-name')?.value ?? '',
    };

    this.activeFields.forEach((field) => {
      const input = this.getInput(field);
      if (input) {
        values[field] = input.value;
      }
    });

    // Brand digits are captured BEFORE the scrub masks the field.
    const fullNumber = values.number.replace(/\D/g, '');

    this.submitInFlight = true;
    await runSubmit(
      {
        adapter: this.options.adapter,
        onSubmit: this.options.onSubmit,
        onError: this.options.onError,
        // The pipeline's own copy (validation summary, payment-failed
        // fallback) honors the same overrides the form renders with.
        text: this.options.text,
        onPhase: (phase) => {
          if (phase.name === 'tokenizing') {
            if (errorMsg) {
              errorMsg.style.display = 'none';
            }
            // Screen readers get the busy state; the disabled button alone
            // drops focus silently (React sets aria-busy on the form).
            this.formEl.setAttribute('aria-busy', 'true');
            submitBtn.disabled = true;
            spinner.style.display = 'block';
            btnText.innerText = this.text.tokenizing;
          } else if (phase.name === 'processing') {
            btnText.innerText = this.text.processing;
          } else if (phase.name === 'invalid' || phase.name === 'failed') {
            spinner.style.display = 'none';
            submitBtn.disabled = false;
            /* istanbul ignore next -- the constructor normalizes submitButtonText to a non-empty string */
            btnText.innerText =
              this.options.submitButtonText || this.text.submitDefault;

            if (errorMsg) {
              if (phase.name === 'invalid') {
                // The typed validation_error already fired through onError
                // (documented contract); render the summary and move focus
                // to the first invalid field so keyboard/AT users can
                // locate it without tabbing back through the form.
                errorMsg.innerText = this.text.validationError;
                errorMsg.style.display = 'block';
                /* istanbul ignore next -- a failed submit always marks at least one field via validateField */
                this.formEl
                  .querySelector<HTMLElement>('[aria-invalid="true"]')
                  ?.focus();
              } else {
                errorMsg.innerText =
                  phase.error.message || this.text.paymentFailed;
                errorMsg.style.display = 'block';

                const listEl = this.formEl.querySelector(
                  '.ios-grouped-list',
                ) as HTMLElement;
                if (
                  listEl &&
                  typeof listEl.animate === 'function' &&
                  !prefersReducedMotion()
                ) {
                  listEl.animate(
                    [
                      { transform: 'translateX(0px)' },
                      { transform: 'translateX(-6px)' },
                      { transform: 'translateX(6px)' },
                      { transform: 'translateX(-6px)' },
                      { transform: 'translateX(6px)' },
                      { transform: 'translateX(0px)' },
                    ],
                    {
                      duration: 400,
                      easing: 'ease-in-out',
                    },
                  );
                }
              }
            }
          } else {
            // success — SubmitPhase is exhaustive, so everything that is
            // not tokenizing/processing/invalid/failed lands here.
            spinner.style.display = 'none';
            submitBtn.classList.add('success');
            btnText.innerHTML = `
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
                <polyline points="20 6 9 17 4 12"></polyline>
              </svg>
              ${escapeHtml(this.text.paymentSuccess)}
            `;

            const allInputs = this.formEl.querySelectorAll('input, button');
            allInputs.forEach((el) => {
              el.setAttribute('disabled', 'true');
            });

            const statusPanel = this.element.querySelector(
              '.token-status',
            ) as HTMLElement;
            const tokenDetail = this.element.querySelector(
              '.token-detail',
            ) as HTMLElement;
            if (statusPanel && tokenDetail) {
              statusPanel.style.display = 'flex';

              /* istanbul ignore next -- detectCardBrand only returns non-empty
              literals, so the `|| 'unknown'` guard below is unreachable */
              let detailsHtml = `
                <strong>${escapeHtml(this.text.gateway)}:</strong> ${escapeHtml(this.options.adapter.name)}<br>
                <strong>${escapeHtml(this.text.cardBrand)}:</strong> ${escapeHtml((detectCardBrand(fullNumber) || 'unknown').toUpperCase())}<br>
                <strong>${escapeHtml(this.text.tokenId)}:</strong> <code>${escapeHtml(phase.token.id)}</code>
              `;

              /* istanbul ignore next -- the constructor normalizes preset ('none' default) */
              const summary = buildSuccessSummary(
                this.activeFields,
                (f) => this.getInput(f)?.value || '',
                this.options.preset || 'none',
              );

              summary.forEach((item) => {
                detailsHtml += `<br><strong>${escapeHtml(item.label)}:</strong> ${item.value}`;
              });

              tokenDetail.innerHTML = detailsHtml;
              // Hand focus to the summary: the submit button is disabled
              // above, so without this the completion is unannounced and
              // focus falls to <body>. role="status" (polite) lets AT read
              // the outcome.
              statusPanel.focus();
              statusPanel.scrollIntoView(
                reducedMotionScrollOptions({
                  behavior: 'smooth',
                  block: 'nearest',
                }),
              );
            }
          }
        },
      },
      {
        values,
        buildFields: this.activeFields,
        validate: () => {
          let isFormValid = true;
          if (!this.validateField('card-number')) isFormValid = false;
          if (!this.validateField('card-expiry')) isFormValid = false;
          if (!this.validateField('card-cvc')) isFormValid = false;
          if (!this.validateField('card-name')) isFormValid = false;
          this.activeFields.forEach((field) => {
            if (!this.validateField(field)) isFormValid = false;
          });
          return isFormValid;
        },
        scrub: () => {
          // The security-critical dereference, now owned by one place:
          // mask the number to its last four, clear the CVC.
          const numberInput = this.getInput('card-number');
          if (numberInput) {
            numberInput.value = maskedNumberDisplay(numberInput.value);
            numberInput.setAttribute('readonly', 'true');
          }
          const cvcInput = this.getInput('card-cvc');
          if (cvcInput) cvcInput.value = '';
        },
      },
    );
    this.submitInFlight = false;
    this.formEl.setAttribute('aria-busy', 'false');
  }

  /**
   * Remove all event listeners and clean up the form instance.
   * Call this when the form is no longer needed to prevent memory leaks.
   */
  public destroy(): void {
    for (const { el, event, handler } of this.listeners) {
      el?.removeEventListener(event, handler);
    }
    this.listeners = [];

    if (this.countryAutocomplete) {
      this.countryAutocomplete.destroy();
      this.countryAutocomplete = null;
    }

    this.element.innerHTML = '';
  }
}
