import { describe, it, expect } from 'vitest';
import { renderOptionalFieldHtml } from '../../src/angular/optional-field-html';
import { renderOptionalFieldHtml as fromComponents } from '../../src/angular/components';
import * as angularEntry from '../../src/angular';
import { COUNTRIES } from '../../src/data/countries';

describe('Angular optional-field-html - renderOptionalFieldHtml', () => {
  describe('Country field rendering', () => {
    it('renders the country field as a select with one escaped option per country', () => {
      const html = renderOptionalFieldHtml('country', 'billing', 'country', 'TH');

      expect(html).toContain(
        '<select id="country" name="country" class="ios-input card-country-input" autocomplete="country" required>',
      );
      expect(html).toContain('<option value="" disabled>');
      expect(html).toContain('<option value="TH" selected>');
      expect(html.match(/ selected>/g)).toHaveLength(1);
      expect(html.match(/<option/g)).toHaveLength(COUNTRIES.length + 1);
    });

    it('selects no option when the value is empty (the default)', () => {
      const html = renderOptionalFieldHtml('country', 'billing', 'country');

      expect(html).not.toContain(' selected>');
      expect(html.match(/<option/g)).toHaveLength(COUNTRIES.length + 1);
    });
  });

  describe('Generic input rendering', () => {
    it('renders the input with its metadata type/autocomplete, placeholder, value, and required', () => {
      const html = renderOptionalFieldHtml(
        'email',
        'contact',
        'email',
        'jane@example.com',
      );

      expect(html).toContain('class="ios-input-row row-email"');
      expect(html).toContain('type="email"');
      expect(html).toContain('autocomplete="email"');
      expect(html).toContain('placeholder=');
      expect(html).toContain('value="jane@example.com"');
      expect(html).toContain('required');
    });

    it('omits the required attribute for always-optional fields', () => {
      const html = renderOptionalFieldHtml(
        'addressLine2',
        'billing',
        'addressLine2',
      );

      expect(html).not.toContain('required');
    });
  });

  describe('Invalid state', () => {
    it('adds the invalid class to the row for both the select and the input', () => {
      expect(renderOptionalFieldHtml('email', 'contact', 'email', '', true)).toContain(
        'class="ios-input-row row-email invalid"',
      );
      expect(
        renderOptionalFieldHtml('country', 'billing', 'country', '', true),
      ).toContain('class="ios-input-row row-country invalid"');
    });
  });

  describe('Edge cases', () => {
    it('escapes HTML special characters in the control name and value', () => {
      const html = renderOptionalFieldHtml(
        'email',
        'contact',
        'name"onload="x',
        '<script>&\'',
      );

      expect(html).toContain('for="name&quot;onload=&quot;x"');
      expect(html).toContain('value="&lt;script&gt;&amp;&#39;"');
    });

    it('returns an empty string for an unknown field key', () => {
      const html = renderOptionalFieldHtml(
        'notAField' as unknown as Parameters<typeof renderOptionalFieldHtml>[0],
        'none',
        'notAField',
      );

      expect(html).toBe('');
    });
  });
});

describe('Angular optional-field-html - public surface after the split', () => {
  it('reaches the ./angular entry as the same single declaration', () => {
    // The entry star-exports both optional-field-html and components (the
    // latter re-exports the function); both paths must resolve to the very
    // same binding — no duplicate, no lost export.
    expect(angularEntry.renderOptionalFieldHtml).toBe(renderOptionalFieldHtml);
    expect(fromComponents).toBe(renderOptionalFieldHtml);
  });

  it('still exports CountrySelectComponent from the entry alongside it', () => {
    expect(angularEntry.CountrySelectComponent).toBeDefined();
  });
});
