/**
 * Real-@angular/forms coverage for updateCardFormGroup / disposeCardFormGroup
 * and the number→CVC cross-validation subscription. (The sibling
 * form-group.test.ts mocks @angular/forms, so validator *semantics* —
 * required, brand-aware CVC length, resetValues — can only be pinned
 * against the real implementations, which needs its own module graph.)
 */
import { describe, it, expect, vi } from 'vitest';
import {
  createCardFormGroup,
  updateCardFormGroup,
  disposeCardFormGroup,
} from '../../src/angular/form-group';

describe('Angular FormGroup helpers — real controls', () => {
  const VALID_VISA = '4242424242424242';
  const VALID_AMEX = '378282246310005';

  describe('updateCardFormGroup', () => {
    it('turns email into a required, format-checked field and back', () => {
      const group = createCardFormGroup({ preset: 'none' });
      expect(group.controls.email.valid).toBe(true); // empty is fine

      updateCardFormGroup(group, { fields: ['email'] });
      expect(group.controls.email.invalid).toBe(true); // required now
      expect(group.controls.email.hasError('required')).toBe(true);

      group.controls.email.setValue('nope');
      expect(group.controls.email.invalid).toBe(true);
      expect(group.controls.email.hasError('emailInvalid') || group.controls.email.hasError('email')).toBe(true);

      group.controls.email.setValue('jane@example.com');
      expect(group.controls.email.valid).toBe(true);

      updateCardFormGroup(group, { fields: [] });
      expect(group.controls.email.valid).toBe(true); // validators cleared
    });

    it('never makes always-optional fields required', () => {
      const group = createCardFormGroup({ preset: 'none' });
      updateCardFormGroup(group, { fields: ['addressLine2'] });
      expect(group.controls.addressLine2.valid).toBe(true); // empty OK
    });

    it('applies the postal-code format validator on top of required', () => {
      const group = createCardFormGroup({ preset: 'none' });
      updateCardFormGroup(group, { fields: ['postalCode'] });
      expect(group.controls.postalCode.invalid).toBe(true); // required

      group.controls.postalCode.setValue('12');
      expect(group.controls.postalCode.invalid).toBe(true); // too short

      group.controls.postalCode.setValue('10001');
      expect(group.controls.postalCode.valid).toBe(true);
    });

    it('resetValues wipes the optional fields it re-validates', () => {
      const group = createCardFormGroup({ preset: 'none' });
      updateCardFormGroup(group, { fields: ['email'] });
      group.controls.email.setValue('stale@example.com');

      updateCardFormGroup(group, { fields: ['email'], resetValues: true });
      expect(group.controls.email.value).toBe('');
    });
  });

  describe('number → CVC cross-validation subscription', () => {
    it('re-checks the CVC length when the brand changes', () => {
      const group = createCardFormGroup({ preset: 'none' });
      group.controls.number.setValue(VALID_VISA);
      group.controls.cvc.setValue('123');
      expect(group.controls.cvc.valid).toBe(true); // Visa: 3 digits

      group.controls.number.setValue(VALID_AMEX); // valueChanges → re-validate
      expect(group.controls.cvc.invalid).toBe(true); // Amex wants 4

      group.controls.cvc.setValue('1234');
      expect(group.controls.cvc.valid).toBe(true);

      group.controls.number.setValue(VALID_VISA);
      expect(group.controls.cvc.invalid).toBe(true); // 4 now too many
    });

    it('propagates the CVC flip to the group status', () => {
      const group = createCardFormGroup({ preset: 'none' });
      group.controls.number.setValue(VALID_VISA);
      group.controls.expiry.setValue('1230');
      group.controls.cvc.setValue('123');
      group.controls.name.setValue('Jane Doe');
      expect(group.valid).toBe(true);

      group.controls.number.setValue(VALID_AMEX); // '123' is now the wrong length

      expect(group.controls.cvc.invalid).toBe(true);
      // Pins the contract: the group status follows the CVC flip. The
      // subscription propagates explicitly (emitEvent:false, not onlySelf)
      // so the group never depends on setValue's emit/propagate ordering —
      // robust across the Angular >=21 peer range. (On 22.2 the group stays
      // correct even with onlySelf, because number's own propagation
      // re-aggregates after the flip — this test guards the older range.)
      expect(group.valid).toBe(false);
    });

    it('disposeCardFormGroup stops the subscription', () => {
      const group = createCardFormGroup({ preset: 'none' });
      group.controls.number.setValue(VALID_VISA);
      group.controls.cvc.setValue('123');

      const spy = vi.spyOn(group.controls.cvc, 'updateValueAndValidity');
      group.controls.number.setValue(VALID_AMEX);
      expect(spy).toHaveBeenCalled();

      disposeCardFormGroup(group);
      spy.mockClear();
      group.controls.number.setValue(VALID_VISA);
      expect(spy).not.toHaveBeenCalled();
    });
  });
});

describe('updateCardFormGroup — defaulted config (coverage)', () => {
  it('applies the no-optional-field default when called with no config', () => {
    const group = createCardFormGroup({ preset: 'none' });
    updateCardFormGroup(group, { fields: ['email'] });
    expect(group.controls.email.invalid).toBe(true); // required from update

    updateCardFormGroup(group); // config defaults to {}
    expect(group.controls.email.valid).toBe(true); // required removed
  });
});

describe('updateCardFormGroup — format-free optional fields (coverage)', () => {
  it('applies only the required validator to fields without a format check', () => {
    const group = createCardFormGroup({ preset: 'none' });
    updateCardFormGroup(group, { fields: ['city'] });

    expect(group.controls.city.invalid).toBe(true); // required
    group.controls.city.setValue('  Anytown  ');
    expect(group.controls.city.valid).toBe(true); // no format validator ran
  });
});
