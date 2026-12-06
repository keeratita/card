# Angular Integration Guide

This document provides comprehensive guidance on integrating the @keeratita/card library with Angular applications using reactive forms and directives.

> **Requirements**: Angular `>= 21` (the Angular entry point uses signal-based
> APIs — `input()`/`output()`/`computed()` — the `@if`/`@for` control flow,
> `inject()` DI, and standalone components/directives). The library ships
> components/directives with an explicit `standalone: true` so consumer AOT
> builds can resolve them regardless of how the app compiles.
> Tested against the latest stable Angular release.

## Table of Contents

1. [Styling](#styling)
2. [Reactive Forms Integration](#reactive-forms-integration)
3. [Manual Form Configuration](#manual-form-configuration)
4. [Input Masking Directives](#input-masking-directives)
5. [Validator Functions](#validator-functions)
6. [Complete Example](#complete-example)
7. [Country Selection Component](#country-selection-component)
8. [Re-exported Utilities](#re-exported-utilities)
9. [Best Practices](#best-practices)

## Styling

`CountrySelectComponent` carries its own inline styles, but the rest of the
form chrome (`form-field`, optional-field markup, success panel) is styled by
the shared stylesheet. `angular.json`'s `styles` takes file paths rather than
package subpaths, so the deep path is the supported form here; bundler `import`
statements (React guide, vanilla demos) should use the
`@keeratita/card/vanilla/styles.css` subpath instead. Add it to your build in
`angular.json`:

```json
{
  "projects": {
    "your-app": {
      "architect": {
        "build": {
          "options": {
            "styles": [
              "node_modules/@keeratita/card/dist/vanilla/styles.css",
              "src/styles.scss"
            ]
          }
        }
      }
    }
  }
}
```

Then override any class in `src/styles.scss` to match your design system.

---

## Reactive Forms Integration

The easiest way to integrate with Angular reactive forms is to use the `createCardFormGroup` helper function which automatically creates a properly configured form group with all required validators.

### Basic Usage

```typescript
import { Component } from '@angular/core';
import { FormGroup } from '@angular/forms';
import { createCardFormGroup } from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent {
  checkoutForm: FormGroup;

  constructor() {
    // Automatically compiles controls for number, expiry, cvc, name,
    // and postalCode + country (via 'us' preset) with correct validators.
    this.checkoutForm = createCardFormGroup({ preset: 'us' });
  }
}
```

### Available Presets

- `'none'`: Default core layout (Card Number, Expiry, CVC, Cardholder Name)
- `'us'`: Core fields + Postal Code (ZIP Code visual mapping) and Country
- `'billing'`: Core fields + Address Line 1, City, State, Postal Code, Country
- `'contact'`: Core fields + Email, Phone

> All fields activated by a preset or listed in `fields` are required (except
> `addressLine2`): the HTML renderer, `createCardFormGroup`, and the
> `kgCard*` masking directives all enforce the same rule.

### Cleanup (`disposeCardFormGroup`)

`createCardFormGroup` subscribes to the card-number control so the CVC length
constraint revalidates reactively when the brand changes (Amex vs standard).
Release that subscription when the form group is no longer needed — e.g. on
component destroy — with `disposeCardFormGroup`:

```typescript
import { Component, DestroyRef, inject } from '@angular/core';
import {
  createCardFormGroup,
  disposeCardFormGroup,
} from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent {
  private readonly destroyRef = inject(DestroyRef);
  checkoutForm: FormGroup;

  constructor() {
    this.checkoutForm = createCardFormGroup({ preset: 'us' });
    this.destroyRef.onDestroy(() => disposeCardFormGroup(this.checkoutForm));
  }
}
```

This prevents a per-form-subscription leak if the form group outlives the
component (e.g. forms created in a loop or re-created on route change).

## Manual Form Configuration

For more control, you can manually configure form fields using individual validator functions.

```typescript
import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import {
  creditCardValidator,
  expiryValidator,
  cvcValidator,
} from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  templateUrl: './checkout.component.html',
})
export class CheckoutComponent {
  private readonly fb = inject(FormBuilder);

  checkoutForm: FormGroup;

  constructor() {
    this.checkoutForm = this.fb.group({
      cardNumber: ['', [Validators.required, creditCardValidator()]],
      expiry: ['', [Validators.required, expiryValidator()]],
      cvc: ['', [Validators.required, cvcValidator('cardNumber')]], // cross-validates against cardNumber control
    });
  }
}
```

## Input Masking Directives

The package provides standalone input masking directives for real-time formatting:

```typescript
import { Component } from '@angular/core';
import {
  CardNumberDirective,
  CardExpiryDirective,
  CardCvcDirective,
} from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  imports: [CardNumberDirective, CardExpiryDirective, CardCvcDirective],
  template: `
    <!-- Card Number formatting -->
    <input type="text" kgCardNumber placeholder="•••• •••• •••• ••••" />

    <!-- Expiry date formatting (MM / YY) -->
    <input type="text" kgCardExpiry placeholder="MM/YY" />

    <!-- CVC formatting dynamically restricted based on card brand -->
    <input
      type="password"
      kgCardCvc
      [cardNumber]="cardNumber"
      placeholder="•••"
    />
  `,
})
export class CheckoutComponent {
  cardNumber = '';
}
```

### Directive Properties

#### `cardNumber`

- **Type**: signal-based `input()` (`InputSignal<string>`; bind with
  `[cardNumber]="..."` — programmatic reads return the signal itself)
- **Description**: Used for cross-validation of CVC against card number to ensure proper length validation

## Validator Functions & Error Keys

The Angular package exports validators backed by the shared core validation table. **Every core-backed validator emits two keys**: the legacy Angular key and the core `errorCode` — the stable cross-binding identifier (the same code vanilla and React surface). Branch on `errorCode` where you can; the legacy keys are kept for compatibility. Access via `form.get('field')?.errors?.['key']`:

| Validator | Legacy Key | Core `errorCode` | Returns When |
|-----------|-----------|------------------|--------------|
| `creditCardValidator()` | `creditCard` | `invalidCardNumber` | The (non-empty) number fails Luhn/length — it fires as soon as typing begins, not only at 13+ digits; empty values are skipped (`required` owns presence) |
| `expiryValidator()` | `expiryInvalid` | `invalidExpiry` | Expiry is unparseable or expired (MMYY and MM/YYYY accepted — `parseExpiry` owns the rule in every binding) |
| `cvcValidator()` | `cvcInvalid` | `invalidCvc` | CVC length doesn't match the card brand (3 digits, or 4 for Amex) |
| `cardholderNameValidator()` | `cardholderNameInvalid` | `invalidName` | Name is empty after sanitizing (no first + last name requirement) |
| `emailValidator()` | `emailInvalid` | `invalidEmail` | Invalid email format |
| `phoneValidator()` | `phoneInvalid` | `invalidPhone` | Phone number too short (need 8+ digits) |
| `postalCodeValidator()` | `postalCodeInvalid` | `invalidPostalCode` | Postal code too short (need 4+ chars) |
| `countryValidator()` | `countryInvalid` | `invalidCountry` | Not a valid 2-3 letter ISO code |

Note the one asymmetry: the card-number legacy key is `creditCard` (not `creditCardInvalid`) — kept for backward compatibility; prefer `invalidCardNumber`.

Example:

```typescript
// Check the stable core key
const errors = this.checkoutForm.get('cardNumber')?.errors;
if (errors?.['invalidCardNumber']) {
  console.log('Card number failed Luhn check');
}
```

The Angular package exports 8 validator functions for use with Angular reactive forms. Usage:

### `creditCardValidator()`

Validates that the credit card number passes Luhn's algorithm.

```typescript
cardNumber: ['', [Validators.required, creditCardValidator()]];
```

### `expiryValidator()`

Validates that the card expiry date is in MM/YY format and is in the future.

```typescript
expiry: ['', [Validators.required, expiryValidator()]];
```

### `cvcValidator(cardNumberControlPath?)`

Validates that the CVC security code matches the required length (3 or 4 digits depending on brand).

Can optionally cross-validate using another form control for card number.

```typescript
// Without cross-validation
cvc: ['', [Validators.required, cvcValidator()]];

// With cross-validation against card number
cvc: ['', [Validators.required, cvcValidator('cardNumber')]];
```

### `cardholderNameValidator()`

Validates that the cardholder name is non-empty after sanitizing (the library
does not require a separate first and last name).

```typescript
cardholderName: ['', [Validators.required, cardholderNameValidator()]];
```

### `emailValidator()`

Validates email formatting.

```typescript
email: ['', [Validators.required, emailValidator()]];
```

### `phoneValidator()`

Validates phone formatting.

```typescript
phone: ['', [Validators.required, phoneValidator()]];
```

### `postalCodeValidator()`

Validates postal code formatting.

```typescript
postalCode: ['', [Validators.required, postalCodeValidator()]];
```

### `countryValidator()`

Validates ISO country code formatting.

```typescript
country: ['', [Validators.required, countryValidator()]];
```

## Complete Example

Here's a complete working example combining all components. Note that the Angular entry ships validators, directives, and components — **not** the adapters: tokenization uses the root entry (`StripeAdapter`/`OmiseAdapter` from `@keeratita/card`), as shown below. For gateway requirements and caveats (Stripe account enablement, Omise token expiry), see the README's *Gateway requirements & caveats*.

```typescript
import { Component, inject } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ReactiveFormsModule } from '@angular/forms';
import { StripeAdapter } from '@keeratita/card';
import {
  CardNumberDirective,
  CardExpiryDirective,
  CardCvcDirective,
  creditCardValidator,
  expiryValidator,
  cvcValidator,
  cardholderNameValidator,
  emailValidator,
  phoneValidator,
  postalCodeValidator,
  countryValidator,
} from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  imports: [ReactiveFormsModule, CardNumberDirective, CardExpiryDirective, CardCvcDirective],
  template: `
    <form [formGroup]="checkoutForm" (ngSubmit)="onSubmit()">
      <div class="form-row">
        <input
          type="text"
          formControlName="cardNumber"
          placeholder="•••• •••• •••• ••••"
          kgCardNumber
        />
        @if (checkoutForm.get('cardNumber')?.invalid && checkoutForm.get('cardNumber')?.touched) {
          <div class="error">Invalid card number</div>
        }
      </div>

      <div class="form-row">
        <input
          type="text"
          formControlName="expiry"
          placeholder="MM/YY"
          kgCardExpiry
        />
        @if (checkoutForm.get('expiry')?.invalid && checkoutForm.get('expiry')?.touched) {
          <div class="error">Invalid expiry date</div>
        }
      </div>

      <div class="form-row">
        <input
          type="password"
          formControlName="cvc"
          placeholder="•••"
          kgCardCvc
          [cardNumber]="checkoutForm.get('cardNumber')?.value"
        />
        @if (checkoutForm.get('cvc')?.invalid && checkoutForm.get('cvc')?.touched) {
          <div class="error">Invalid CVC</div>
        }
      </div>

      <div class="form-row">
        <input
          type="text"
          formControlName="cardholderName"
          placeholder="Cardholder Name"
        />
        @if (checkoutForm.get('cardholderName')?.invalid && checkoutForm.get('cardholderName')?.touched) {
          <div class="error">Invalid cardholder name</div>
        }
      </div>

      <div class="form-row">
        <input type="email" formControlName="email" placeholder="Email" />
        @if (checkoutForm.get('email')?.invalid && checkoutForm.get('email')?.touched) {
          <div class="error">Invalid email</div>
        }
      </div>

      <button type="submit" [disabled]="checkoutForm.invalid">Pay Now</button>
    </form>
  `,
  styles: [
    `
      .form-row {
        margin-bottom: 1rem;
      }

      .error {
        color: red;
        font-size: 0.875rem;
      }
    `,
  ],
})
export class CheckoutComponent {
  private readonly fb = inject(FormBuilder);
  private readonly stripeAdapter = new StripeAdapter({
    publicKey: 'pk_test_your_stripe_key',
  });

  checkoutForm: FormGroup;

  constructor() {
    // Create a form with all required fields and validators
    this.checkoutForm = this.fb.group({
      cardNumber: ['', [Validators.required, creditCardValidator()]],
      expiry: ['', [Validators.required, expiryValidator()]],
      cvc: ['', [Validators.required, cvcValidator('cardNumber')]],
      cardholderName: ['', [Validators.required, cardholderNameValidator()]],
      email: ['', [Validators.required, emailValidator()]],
      phone: ['', [Validators.required, phoneValidator()]],
      postalCode: ['', [Validators.required, postalCodeValidator()]],
      country: ['', [Validators.required, countryValidator()]],
    });
  }

  async onSubmit(): Promise<void> {
    if (!this.checkoutForm.valid) {
      // Mark all fields as touched to show validation errors
      this.markFormGroupTouched(this.checkoutForm);
      return;
    }

    const v = this.checkoutForm.value;
    // The kgCardExpiry directive keeps the display format ("12 / 30") —
    // parse it back into month/year instead of slicing.
    const [expMonth, expYear] = (v.expiry ?? '').split(' / ');

    try {
      // Tokenize directly against the vault, then forward ONLY the token id
      // to your backend — never the raw form values (they hold PAN and CVC).
      const token = await this.stripeAdapter.tokenize({
        number: v.cardNumber ?? '',
        expMonth: expMonth ?? '',
        expYear: expYear ?? '',
        cvc: v.cvc ?? '',
        name: v.cardholderName ?? '',
        email: v.email ?? undefined,
        phone: v.phone ?? undefined,
        postalCode: v.postalCode ?? undefined,
        country: v.country ?? undefined,
      });
      await fetch('/api/charge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tokenId: token.id }),
      });
    } catch (err) {
      // err.code / err.status classify the failure — see the React guide's
      // Error Classes section and the README's gateway caveats.
      console.error('Tokenization failed:', (err as Error).message);
    }
  }

  private markFormGroupTouched(formGroup: FormGroup): void {
    Object.keys(formGroup.controls).forEach((key) => {
      const control = formGroup.get(key);
      control?.markAsTouched();
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      }
    });
  }
}
```

## Country Selection Component

The package exports `CountrySelectComponent` — a standalone, searchable country dropdown with flag emojis:

```typescript
import { Component } from '@angular/core';
import { CountrySelectComponent } from '@keeratita/card/angular';

@Component({
  selector: 'app-checkout',
  imports: [CountrySelectComponent],
  template: `
    <kg-country-select
      controlName="shipCountry"
      [value]="selectedCountry"
      preset="billing"
      (countrySelected)="onCountryChange($event)">
    </kg-country-select>
  `,
})
export class CheckoutComponent {
  selectedCountry = 'US';

  onCountryChange(countryCode: string) {
    console.log('Selected country:', countryCode);
  }
}
```

**Component Inputs:**
| Input | Type | Default | Description |
|-------|------|---------|-------------|
| `controlName` | `string` | `'country'` | Name/ID for the form control |
| `value` | `string` | `''` | Currently selected country code |
| `preset` | `CardFormPreset` (string) | `'none'` | Preset affecting label/placeholder text |
| `invalid` | `boolean` | `false` | Shows invalid border styling |
| `required` | `boolean` | `true` | Marks the field as required |

**Outputs:**
- `countrySelected` — Emits the selected ISO country code as a plain `string` (recommended)
- `countryChange` — *Deprecated* — Emits `{ name: string, value: string }` where `name` is the form control name; kept for backward compatibility. Prefer `countrySelected`.

**Behavior:**

- **Filtering**: matches country names (starts-with results first, then
  contains) and ISO codes **exactly** — typing `t` surfaces Thailand by name
  but never Chad (`TD`). The same rule applies in the React and vanilla
  bindings.
- **Keyboard**: ↑/↓ (or Enter/Space) open the list from a collapsed trigger,
  arrows then move the highlight wrapping at both ends, Enter selects, Escape
  closes and returns focus to the trigger, and typing a printable key while
  collapsed opens the list with that key applied as the filter.
- **Viewport aware**: the list is clamped to the space below the trigger and
  keeps a usable minimum height; it recomputes on window resize.
- **Accessibility**: combobox/listbox semantics with `aria-activedescendant`,
  `aria-setsize`/`aria-posinset` on the rows, a live region announcing the
  filtered result count, and a no-results message.

> **Constraint — ancestor overflow:** the dropdown is positioned absolutely
> inside `<kg-country-select>`. An ancestor with `overflow: hidden` (or a
> scroll container) will clip it, and the component cannot escape that because
> it has no portal. Render the control in an unclipped container, or give the
> clipping ancestor enough height.

## Re-exported Utilities

The Angular entry point also re-exports these utilities for convenience when importing from `@keeratita/card/angular`:

- `COUNTRIES` — Array of country objects
- `Country` type
- `formatCardNumber` — Format card number with spacing
- `formatExpiry` — Format expiry date (MMYY → MM / YY)

## Best Practices

1. **Always use validators**: Apply appropriate validators to all card-related form controls
2. **Cross-validation**: Use `cvcValidator('cardNumber')` for proper CVC validation
3. **Real-time formatting**: Utilize the provided directives for automatic input formatting
4. **Proper error handling**: Display validation errors appropriately to users
5. **Accessibility**: Ensure proper labeling and ARIA attributes for screen readers
6. **Security**: Never log or store sensitive card data in your application
