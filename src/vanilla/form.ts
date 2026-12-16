import {
  CardFormOptions,
  OptionalCardField,
  Token,
} from '../core/domain/card';
import {
  FIELD_METADATA,
  getFieldDisplayText,
  resolveActiveFields,
  ALWAYS_OPTIONAL_FIELDS,
} from '../core/domain/optional-fields';
import { getCardLogoSvg } from '../core/domain/card-brand-logos';
import { resolveCardFormText, type CardFormText } from '../lang/text';
import { detectCardBrand, getExpectedCvcLength, type CardBrand } from '../core/domain/brand';
import {
  validateField,
  getFieldErrorMessage,
  buildSuccessSummary,
} from '../core/form';
import type { CardFormValuesLike } from '../core/form';
import {
  runSubmit,
  maskedNumberDisplay,
} from '../core/form/submit';
import {
  applyCardNumberFormatting,
  applyExpiryFormatting,
  applyCvcFormatting,
} from '../shared/input-mutation';
import {
  prefersReducedMotion,
  reducedMotionScrollOptions,
} from '../shared/reduced-motion';
import { resolveContainer } from '../shared/dom';
import { escapeHtml } from '../core/security';
import { CountryAutocomplete } from './components/country-autocomplete';
import {
  FIELD_ERROR_ICON,
  buildFormHtml,
  buildPreviewHtml,
  buildStatusPanelHtml,
} from './form-fragments';

/** The country field's token — the one optional field whose row renders an
 *  autocomplete widget (with a hidden value input) instead of a plain
 *  `.card-<field>-input`. Single source for every special-case branch. */
const COUNTRY_FIELD = 'country';

/** The DOM nodes a submit phase writes to, queried once per submit so the
 *  phase methods mutate the same nodes the inline onPhase callback used to
 *  close over. */
interface SubmitPhaseDom {
  errorMsg: HTMLElement | null;
  submitBtn: HTMLButtonElement;
  spinner: HTMLElement;
  btnText: HTMLElement;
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
  // Cached preview/logo element refs — queried once after render, because
  // the per-keystroke handlers must not re-query the document. The form's
  // own template emits every one of them, so bindEvents assigns them all;
  // post-construction DOM surgery only detaches them (writes to a detached
  // node are harmless). The logo write is additionally skipped while the
  // detected brand is unchanged (typing the fifth digit re-detects the same
  // brand on every keystroke).
  private numPreviewEl!: HTMLElement;
  private expiryPreviewEl!: HTMLElement;
  private cvcPreviewEl!: HTMLElement;
  private holderPreviewEl!: HTMLElement;
  private logoContainerEl!: HTMLElement;
  private lastLogoBrand: CardBrand | null = null;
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
    this.element = resolveContainer(container);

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
${buildPreviewHtml(this.text, safeCardLabelText)}

${buildFormHtml(this.text, safeSubmitButtonText)}

${buildStatusPanelHtml(this.text)}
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
    const row = document.createElement('div');
    row.className = `ios-input-row row-${fieldKey}`;

    /* istanbul ignore next -- the constructor normalizes preset ('none' default) */
    const { label, placeholder } = getFieldDisplayText(
      fieldKey,
      this.options.preset || 'none',
    );
    const safeLabelText = escapeHtml(label);

    if (fieldKey === COUNTRY_FIELD) {
      return this.createCountryRow(row, fieldKey, safeLabelText, placeholder);
    }

    const meta = FIELD_METADATA[fieldKey];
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
      ${FIELD_ERROR_ICON}
      <span class="field-error" id="card-${fieldKey}-error"></span>
    `;
    return row;
  }

  /** The country field's row — the one optional row that renders an
   *  autocomplete widget (with a hidden value input) instead of a plain
   *  input: label + error icon/span, the hidden value input, and the
   *  widget that writes the selected country code into it. */
  private createCountryRow(
    row: HTMLElement,
    fieldKey: OptionalCardField,
    safeLabelText: string,
    placeholder: string,
  ): HTMLElement {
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
      ${FIELD_ERROR_ICON}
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

    // Cache the preview/logo refs once — the input handlers below reuse
    // them on every keystroke instead of re-querying the document. The
    // form's own template emits every one of these selectors.
    this.numPreviewEl = this.element.querySelector(
      '.card-num-preview',
    ) as HTMLElement;
    this.expiryPreviewEl = this.element.querySelector(
      '.card-expiry-preview',
    ) as HTMLElement;
    this.cvcPreviewEl = this.element.querySelector(
      '.card-cvc-preview',
    ) as HTMLElement;
    this.holderPreviewEl = this.element.querySelector(
      '.card-holder-preview',
    ) as HTMLElement;
    this.logoContainerEl = this.element.querySelector(
      '.card-brand-logo',
    ) as HTMLElement;

    this.on(numInput, 'input', (e) => {
      const target = e.target as HTMLInputElement;
      // The shared mutation path: format, guarded write, caret, bound.
      const formatted = applyCardNumberFormatting(target);

      const brand = detectCardBrand(target.value);

      this.numPreviewEl.innerText =
        formatted || this.text.cardNumberPlaceholder;

      if (brand !== this.lastLogoBrand) {
        this.logoContainerEl.innerHTML = getCardLogoSvg(brand);
        this.lastLogoBrand = brand;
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
      // formatting, and enforces the display bound.
      const formatted = applyExpiryFormatting(target);

      this.expiryPreviewEl.innerText =
        formatted || this.text.expiryPlaceholder;

      target.closest('.ios-input-row')?.classList.remove('invalid');
    });

    // Brand-aware CVC bound from the first keystroke: an empty number
    // detects as unknown → the 3-digit default (React parity: FormFieldsGroup
    // passes getExpectedCvcLength(brand) as maxLength). The number handler
    // below retightens it as the brand resolves.
    cvcInput.maxLength = getExpectedCvcLength('unknown');

    this.on(cvcInput, 'input', (e) => {
      const target = e.target as HTMLInputElement;
      const formatted = applyCvcFormatting(target, numInput.value);

      this.cvcPreviewEl.innerText =
        '•'.repeat(formatted.length) || this.text.cvcPlaceholder;

      target.closest('.ios-input-row')?.classList.remove('invalid');
    });

    this.on(nameInput, 'input', (e) => {
      const target = e.target as HTMLInputElement;
      this.holderPreviewEl.innerText =
        target.value.toUpperCase() ||
        this.text.cardholderPreviewFallback;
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

    // The field-handler table: one entry per field carrying the shared
    // focus/blur wiring — blur always validates the field under its core
    // name. `onInput`/`onFocus` are present only where the shared
    // behavior applies: CVC flips the card on focus instead (registered
    // above), so its entry carries neither.
    const fieldHandlers: Array<{
      el: HTMLInputElement | null;
      field: string;
      onInput?: () => void;
      onFocus?: () => void;
    }> = [
      { el: numInput, field: 'number', onFocus: removeFlip },
      { el: expInput, field: 'expiry', onFocus: removeFlip },
      { el: cvcInput, field: 'cvc' },
      { el: nameInput, field: 'name', onFocus: removeFlip },
    ];

    // One pass over the optional fields wires the shared behaviors: typing
    // clears the row's invalid state, focusing any field unflips the card,
    // and blur runs the field's validation.
    this.activeFields.forEach((field) => {
      const input = this.formEl.querySelector<HTMLInputElement>(
        `.card-${field}-input`,
      );
      if (input) {
        fieldHandlers.push({
          el: input,
          field,
          onFocus: removeFlip,
          onInput: () => {
            input.closest('.ios-input-row')?.classList.remove('invalid');
          },
        });
        return;
      }
      // The country row renders an autocomplete widget, not a
      // `.card-<field>-input`; without this the country field would be
      // the only one that never validates on blur (the hidden value
      // input never receives focus/blur events).
      /* istanbul ignore else -- non-country optional fields always expose their .card-<field>-input */
      if (field === COUNTRY_FIELD) {
        const countryInput = this.formEl.querySelector<HTMLInputElement>(
          '.country-autocomplete-container .autocomplete-input',
        );
        fieldHandlers.push({ el: countryInput, field: COUNTRY_FIELD });
      }
    });

    // One iteration registers every entry through on(), so the listeners[]
    // cleanup array owns teardown for the whole table.
    fieldHandlers.forEach(({ el, field, onInput, onFocus }) => {
      if (onInput) this.on(el, 'input', onInput);
      if (onFocus) this.on(el, 'focus', onFocus);
      this.on(el, 'blur', () => this.validateField(field));
    });

    this.on(this.formEl, 'submit', (e) => {
      e.preventDefault();
      this.handleSubmit();
    });
  }

  /**
   * The input that backs a field for validation, keyed by CORE field name
   * (`number`, `postalCode`, …) — the same token the markup derives its
   * `card-<field>-input` classes and `card-<field>-error` ids from. The
   * country field is the exception: its row renders an autocomplete widget,
   * so the validated element is the hidden value input.
   */
  private getInput(fieldName: string): HTMLInputElement | null {
    if (fieldName === COUNTRY_FIELD) {
      return this.formEl.querySelector<HTMLInputElement>(
        '.country-value-input',
      );
    }
    return this.formEl.querySelector<HTMLInputElement>(
      `.card-${fieldName}-input`,
    );
  }

  private validateField(fieldName: string): boolean {
    const el = this.getInput(fieldName);

    if (!el) return true;
    const row = el.closest('.ios-input-row');
    const val = el.value;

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
    if (fieldName === COUNTRY_FIELD) {
      const countryInput = this.formEl.querySelector<HTMLInputElement>(
        '.country-autocomplete-container .autocomplete-input',
      );
      countryInput?.setAttribute('aria-invalid', String(!isValid));
    }

    // The markup emits `card-<field>-error` for every field; the core field
    // name is the token it derives from.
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
    // The phase methods below write these same nodes — queried once per
    // submit, exactly where the inline onPhase callback used to close over
    // them.
    const phaseDom: SubmitPhaseDom = {
      errorMsg,
      submitBtn,
      spinner,
      btnText,
    };

    const values: CardFormValuesLike = {
      number: this.getInput('number')?.value ?? '',
      expiry: this.getInput('expiry')?.value ?? '',
      cvc: this.getInput('cvc')?.value ?? '',
      name: this.getInput('name')?.value ?? '',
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
        // The host await is bounded — a hung onSubmit surfaces as a
        // failed phase instead of stranding the form.
        submitTimeoutMs: this.options.submitTimeoutMs,
        onPhase: (phase) => {
          if (phase.name === 'tokenizing') {
            this.applyTokenizingPhase(phaseDom);
          } else if (phase.name === 'processing') {
            this.applyProcessingPhase(phaseDom);
          } else if (phase.name === 'invalid') {
            this.applyInvalidPhase(phaseDom);
          } else if (phase.name === 'failed') {
            this.applyFailedPhase(phaseDom, phase.error.message);
          } else {
            // success — SubmitPhase is exhaustive, so everything that is
            // not tokenizing/processing/invalid/failed lands here.
            this.applySuccessPhase(phaseDom, fullNumber, phase.token);
          }
        },
      },
      {
        values,
        buildFields: this.activeFields,
        validate: () => {
          let isFormValid = true;
          if (!this.validateField('number')) isFormValid = false;
          if (!this.validateField('expiry')) isFormValid = false;
          if (!this.validateField('cvc')) isFormValid = false;
          if (!this.validateField('name')) isFormValid = false;
          this.activeFields.forEach((field) => {
            if (!this.validateField(field)) isFormValid = false;
          });
          return isFormValid;
        },
        scrub: () => {
          // The security-critical dereference, now owned by one place:
          // mask the number to its last four, clear the CVC.
          const numberInput = this.getInput('number');
          if (numberInput) {
            numberInput.value = maskedNumberDisplay(numberInput.value);
            numberInput.setAttribute('readonly', 'true');
          }
          const cvcInput = this.getInput('cvc');
          if (cvcInput) cvcInput.value = '';
        },
      },
    );
    this.submitInFlight = false;
    this.formEl.setAttribute('aria-busy', 'false');
  }

  /** The tokenizing phase: hide any prior error, mark the form busy, and
   *  put the submit button into its loading state. */
  private applyTokenizingPhase(dom: SubmitPhaseDom): void {
    if (dom.errorMsg) {
      dom.errorMsg.style.display = 'none';
    }
    // Screen readers get the busy state; the disabled button alone
    // drops focus silently (React sets aria-busy on the form).
    this.formEl.setAttribute('aria-busy', 'true');
    dom.submitBtn.disabled = true;
    dom.spinner.style.display = 'block';
    dom.btnText.innerText = this.text.tokenizing;
  }

  /** The processing phase: the host callback is running — swap the button
   *  copy while the busy state stays up. */
  private applyProcessingPhase(dom: SubmitPhaseDom): void {
    dom.btnText.innerText = this.text.processing;
  }

  /** The invalid phase: validation failed — restore the button, render the
   *  summary, and move focus to the first invalid field. */
  private applyInvalidPhase(dom: SubmitPhaseDom): void {
    dom.spinner.style.display = 'none';
    dom.submitBtn.disabled = false;
    /* istanbul ignore next -- the constructor normalizes submitButtonText to a non-empty string */
    dom.btnText.innerText =
      this.options.submitButtonText || this.text.submitDefault;

    if (dom.errorMsg) {
      // The typed validation_error already fired through onError
      // (documented contract); render the summary and move focus
      // to the first invalid field so keyboard/AT users can
      // locate it without tabbing back through the form.
      dom.errorMsg.innerText = this.text.validationError;
      dom.errorMsg.style.display = 'block';
      /* istanbul ignore next -- a failed submit always marks at least one field via validateField */
      this.formEl
        .querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus();
    }
  }

  /** The failed phase: tokenization or the host callback failed — restore
   *  the button, surface the error, and shake the grouped list. */
  private applyFailedPhase(dom: SubmitPhaseDom, errorMessage: string): void {
    dom.spinner.style.display = 'none';
    dom.submitBtn.disabled = false;
    /* istanbul ignore next -- the constructor normalizes submitButtonText to a non-empty string */
    dom.btnText.innerText =
      this.options.submitButtonText || this.text.submitDefault;

    if (dom.errorMsg) {
      dom.errorMsg.innerText = errorMessage || this.text.paymentFailed;
      dom.errorMsg.style.display = 'block';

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

  /** The success phase: disable the form, swap the button to the success
   *  state, and fill + announce the token status panel. `fullNumber` is
   *  the pre-scrub digit capture (brand detection runs on it after the
   *  scrub masks the field); `token` is the vaulted result. */
  private applySuccessPhase(
    dom: SubmitPhaseDom,
    fullNumber: string,
    token: Token,
  ): void {
    dom.spinner.style.display = 'none';
    dom.submitBtn.classList.add('success');
    dom.btnText.innerHTML = `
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
        <strong>${escapeHtml(this.text.tokenId)}:</strong> <code>${escapeHtml(token.id)}</code>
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
