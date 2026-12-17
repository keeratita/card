import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { FormFieldsGroup } from '../../src/react/components/form-fields-group';
import type { CardFormValues } from '../../src/react/useCardForm';
import type { CardFormPreset, OptionalCardField } from '../../src/core/domain/card';

// FormFieldsGroup's `!meta` guard defends against a field that resolves
// active but has no entry in FIELD_METADATA. The shipped registry is total
// over OptionalCardField (and resolveActiveFields filters unknown fields),
// so the guard is unreachable through the public API. Mocking the registry
// with one key removed is the clean way to pin the defensive contract: the
// group still renders, the metadata-less field is skipped.
vi.mock('../../src/core/domain/optional-fields', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../../src/core/domain/optional-fields')
  >();
  const { phone: _phone, ...registry } = actual.FIELD_METADATA;
  return { ...actual, FIELD_METADATA: registry };
});

describe('FormFieldsGroup', () => {
  const baseValues: CardFormValues = {
    number: '',
    expiry: '',
    cvc: '',
    name: '',
  };

  interface RenderOptions {
    preset?: CardFormPreset;
    optionalFields?: OptionalCardField[];
    errors?: Record<string, string | null>;
    values?: Partial<CardFormValues>;
    setFieldValue?: (name: keyof CardFormValues, value: string) => void;
  }

  function renderGroup(options: RenderOptions = {}) {
    const setFieldValue = options.setFieldValue ?? vi.fn();
    const utils = render(
      <FormFieldsGroup
        values={{ ...baseValues, ...options.values }}
        errors={options.errors ?? {}}
        brand="visa"
        preset={options.preset ?? 'none'}
        optionalFields={options.optionalFields ?? []}
        handleChange={vi.fn()}
        setFieldValue={setFieldValue}
        handleBlur={vi.fn()}
        handleCvcFocus={vi.fn()}
      />,
    );
    return { ...utils, setFieldValue };
  }

  it('routes a country selection through setFieldValue', () => {
    const setFieldValue = vi.fn();
    const { container } = renderGroup({
      preset: 'billing',
      setFieldValue,
    });

    // The billing preset resolves the country field: open the widget and
    // pick a row — the wrapper must forward the code as ('country', code).
    const trigger = container.querySelector(
      '.country-autocomplete-input',
    ) as HTMLInputElement;
    fireEvent.click(trigger);
    const row = document.querySelector('[data-code="TH"]') as HTMLElement;
    fireEvent.click(row);

    expect(setFieldValue).toHaveBeenCalledWith('country', 'TH');
  });

  it('marks rows invalid and links error ids when the field has an error', () => {
    const { container } = renderGroup({
      optionalFields: ['email', 'country'],
      errors: {
        country: 'Pick a country',
        email: 'Invalid email',
        name: 'Name is required',
      },
    });

    const countryRow = container.querySelector('.row-country') as HTMLElement;
    expect(countryRow.classList.contains('invalid')).toBe(true);

    const emailInput = container.querySelector(
      '[name="email"]',
    ) as HTMLInputElement;
    const emailRow = emailInput.closest('.ios-input-row') as HTMLElement;
    expect(emailRow.classList.contains('invalid')).toBe(true);
    expect(emailInput.getAttribute('aria-describedby')).toBe(
      'card-email-error',
    );
    expect(emailInput.getAttribute('aria-invalid')).toBe('true');

    const nameRow = container.querySelector('.row-name') as HTMLElement;
    expect(nameRow.classList.contains('invalid')).toBe(true);
    const nameInput = container.querySelector(
      '[name="name"]',
    ) as HTMLInputElement;
    expect(nameInput.getAttribute('aria-describedby')).toBe('card-name-error');
  });

  it('omits the invalid class and error association when there is no error', () => {
    const { container } = renderGroup({
      optionalFields: ['email', 'country'],
    });

    for (const row of container.querySelectorAll('.ios-input-row')) {
      expect(row.classList.contains('invalid')).toBe(false);
    }
    const emailInput = container.querySelector(
      '[name="email"]',
    ) as HTMLInputElement;
    expect(emailInput.hasAttribute('aria-describedby')).toBe(false);
    expect(emailInput.getAttribute('aria-invalid')).toBe('false');
  });

  it('skips an active field whose metadata entry is missing (defensive guard)', () => {
    // This file mocks FIELD_METADATA without `phone` (see the vi.mock note):
    // an active field with no metadata must render nothing without crashing
    // the rest of the group.
    const { container } = renderGroup({
      optionalFields: ['email', 'phone'],
    });

    expect(container.querySelector('[name="email"]')).not.toBeNull();
    expect(container.querySelector('[name="phone"]')).toBeNull();
    // The guard skips one row, not the group: the fixed fields still render.
    expect(screen.getByLabelText(/card number/i)).toBeDefined();
    expect(container.querySelector('[name="name"]')).not.toBeNull();
  });
});
