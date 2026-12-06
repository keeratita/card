/**
 * CardSubmit Service Example - Angular
 *
 * The gateway and host callbacks ride in through CARD_SUBMIT_CONFIG; the
 * injected CardSubmit service owns the submit sequence (validate → build →
 * tokenize → await host → report) and exposes it as signals. The form stays
 * a plain createCardFormGroup form — the service composes with it, it does
 * not replace it.
 */

import { Component, computed, inject, OnDestroy } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import {
  createCardFormGroup,
  disposeCardFormGroup,
  formatCardNumber,
  formatExpiry,
  CardSubmit,
  CARD_SUBMIT_CONFIG,
} from '@keeratita/card/angular';
import type { Token } from '@keeratita/card';
import { stripeAdapter } from '../shared/adapters';

@Component({
  selector: 'app-card-submit-demo',
  standalone: true,
  imports: [ReactiveFormsModule],
  providers: [
    {
      provide: CARD_SUBMIT_CONFIG,
      useValue: {
        adapter: stripeAdapter,
        onSubmit: async ({ token }: { token: Token }) => {
          // Log only the token id: demos are copy-pasted into production,
          // and the raw vault response carries cardholder PII.
          console.log('Token vaulted:', token.id);
        },
      },
    },
    CardSubmit,
  ],
  styles: [
    `
      .container {
        max-width: 600px;
        margin: 0 auto;
      }
      h2 {
        font-size: 28px;
        font-weight: 600;
        color: #ffffff;
        margin: 0 0 8px 0;
      }
      .subtitle {
        color: rgba(255, 255, 255, 0.55);
        margin: 0 0 24px 0;
        font-size: 15px;
      }
      .success-msg {
        padding: 16px;
        background-color: rgba(48, 209, 88, 0.1);
        border-radius: 8px;
        margin-bottom: 20px;
        border: 1px solid rgba(48, 209, 88, 0.25);
        color: #30d158;
      }
      .error-msg {
        padding: 16px;
        background-color: rgba(255, 69, 58, 0.1);
        border-radius: 8px;
        margin-bottom: 20px;
        border: 1px solid rgba(255, 69, 58, 0.25);
        color: #ff453a;
      }
      .state-row {
        margin-top: 16px;
        font-size: 13px;
        color: rgba(255, 255, 255, 0.55);
        font-family: 'SF Mono', Monaco, Consolas, monospace;
      }
      form {
        display: flex;
        flex-direction: column;
      }
      .form-group {
        margin-bottom: 16px;
      }
      label {
        display: block;
        margin-bottom: 8px;
        font-weight: 500;
        color: rgba(255, 255, 255, 0.55);
        font-size: 14px;
      }
      input {
        width: 100%;
        padding: 12px 14px;
        border-radius: 8px;
        border: 1.5px solid rgba(255, 255, 255, 0.1);
        font-size: 15px;
        transition: all 0.15s ease;
        box-sizing: border-box;
        background-color: rgba(255, 255, 255, 0.05);
        color: #ffffff;
        font-family: inherit;
      }
      input:focus {
        outline: none;
        border-color: #0a84ff;
        box-shadow: 0 0 0 3px rgba(10, 132, 255, 0.12);
      }
      input.invalid {
        border-color: #ff453a;
        background-color: rgba(255, 69, 58, 0.08);
      }
      input::placeholder {
        color: rgba(255, 255, 255, 0.2);
      }
      .input-grid {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 16px;
        margin-bottom: 16px;
      }
      .submit-btn {
        width: 100%;
        padding: 16px 20px;
        background-color: #0a84ff;
        color: white;
        border: none;
        border-radius: 9999px;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
        box-shadow: 0 8px 20px rgba(10, 132, 255, 0.35);
      }
      .submit-btn:hover:not(:disabled) {
        opacity: 0.95;
        box-shadow: 0 10px 24px rgba(10, 132, 255, 0.45);
        transform: translateY(-1px);
      }
      .submit-btn:disabled {
        background-color: rgba(255, 255, 255, 0.05);
        color: rgba(255, 255, 255, 0.55);
        box-shadow: none;
        cursor: not-allowed;
        transform: none;
      }
      .code-section {
        margin-top: 32px;
        padding: 20px;
        background-color: rgba(255, 255, 255, 0.03);
        border-radius: 12px;
        overflow-x: auto;
        border: 1px solid rgba(255, 255, 255, 0.08);
      }
      .code-section h4 {
        color: #ffffff;
        margin: 0 0 12px 0;
        font-size: 14px;
        font-weight: 600;
      }
      .code-section pre {
        color: rgba(255, 255, 255, 0.7);
        font-size: 12px;
        margin: 0;
        line-height: 1.6;
        font-family: 'SF Mono', Monaco, Consolas, monospace;
      }
    `,
  ],
  template: `
    <div class="container">
      <h2>CardSubmit Service</h2>
      <p class="subtitle">
        The gateway and host callbacks ride in through
        <code>CARD_SUBMIT_CONFIG</code>; the injected service owns the whole
        submit sequence and exposes it as signals. The form below is a plain
        <code>createCardFormGroup</code> form — the service composes with it.
      </p>

      @if (submit.token(); as token) {
        <div class="success-msg">
          <strong>✓ Token vaulted:</strong> {{ token.id }}
        </div>
      }

      @if (submit.error(); as error) {
        <div class="error-msg"><strong>⚠</strong> {{ error.message }}</div>
      }

      <form [formGroup]="form" (ngSubmit)="onSubmit()">
        <div class="form-group">
          <label>Card Number</label>
          <input
            type="text"
            formControlName="number"
            placeholder="4242 4242 4242 4242"
            (input)="onNumberInput($event)"
            [class.invalid]="isFieldInvalid('number')"
          />
        </div>

        <div class="input-grid">
          <div class="form-group">
            <label>Expiry Date</label>
            <input
              type="text"
              formControlName="expiry"
              placeholder="MM/YY"
              (input)="onExpiryInput($event)"
              [class.invalid]="isFieldInvalid('expiry')"
            />
          </div>
          <div class="form-group">
            <label>CVC</label>
            <input
              type="text"
              formControlName="cvc"
              placeholder="123"
              [class.invalid]="isFieldInvalid('cvc')"
            />
          </div>
        </div>

        <div class="form-group">
          <label>Cardholder Name</label>
          <input
            type="text"
            formControlName="name"
            placeholder="John Doe"
            [class.invalid]="isFieldInvalid('name')"
          />
        </div>

        <button type="submit" class="submit-btn" [disabled]="submit.isSubmitting()">
          {{ submitLabel() }}
        </button>
      </form>

      <div class="state-row">service state: {{ submit.state() }}</div>

      <div class="code-section">
        <h4>Code Example — the whole submit path</h4>
        <pre>{{ codeExample }}</pre>
      </div>
    </div>
  `,
})
export class CardSubmitDemoComponent implements OnDestroy {
  readonly submit = inject(CardSubmit);

  // A plain createCardFormGroup form — the service reads its value and
  // never owns it.
  readonly form = createCardFormGroup();

  ngOnDestroy(): void {
    // The form group keeps a CVC cross-validation subscription alive until
    // disposed; the app destroys this component on every view switch.
    disposeCardFormGroup(this.form);
  }

  readonly submitLabel = computed(() => {
    switch (this.submit.state()) {
      case 'validating':
        return 'Validating…';
      case 'tokenizing':
        return 'Tokenizing…';
      case 'processing':
        return 'Processing…';
      default:
        return 'Pay Now';
    }
  });

  get codeExample(): string {
    return `// 1. Provide the gateway + host callbacks (any injector level)
providers: [
  {
    provide: CARD_SUBMIT_CONFIG,
    useValue: {
      adapter: stripeAdapter,
      onSubmit: async ({ token }) => {
        await myBackend.charge(token.id);
      },
    },
  },
  CardSubmit,
]

// 2. Inject the service and submit any form's values
readonly submit = inject(CardSubmit);
readonly form = createCardFormGroup();

async onSubmit() {
  if (this.form.invalid) {
    this.form.markAllAsTouched();
    return;
  }
  const outcome = await this.submit.submit(this.form.value);
  if (outcome.name === 'success') {
    // The service reads values; it never owns them — clearing the
    // PAN/CVC after a successful vault is the caller's job.
    this.form.reset();
  }
}

// 3. Drive the UI from the signals
// submit.state()  → 'idle' | 'validating' | 'tokenizing' | 'processing'
//                 | 'success' | 'error'
// submit.isSubmitting() / submit.isSuccess() / submit.token() / submit.error()`;
  }

  isFieldInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && control.touched;
  }

  onNumberInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatCardNumber(input.value);
  }

  onExpiryInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    input.value = formatExpiry(input.value);
  }

  async onSubmit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const outcome = await this.submit.submit(this.form.value);
    if (outcome.name === 'success') {
      this.form.reset();
    }
  }
}
