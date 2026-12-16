// Home of the deprecated raw-HTML helper, split out of components.ts so that
// module carries only CountrySelectComponent. Part of the public ./angular
// surface via index.ts; components.ts re-exports it for existing deep
// imports of that module.
import { CardFormPreset, OptionalCardField } from '../core/domain/card';
import {
  FIELD_METADATA,
  getFieldDisplayText,
  ALWAYS_OPTIONAL_FIELDS,
} from '../core/domain/optional-fields';
import { COUNTRIES } from '../data/countries';
import { escapeHtml } from '../core/security';

/**
 * Render optional fields as HTML strings.
 * @deprecated Prefer using the Angular directives/components over raw HTML
 * injection; they escape values and integrate with reactive forms.
 */
export function renderOptionalFieldHtml(
  field: OptionalCardField,
  preset: CardFormPreset,
  controlName: string,
  value: string = '',
  invalid: boolean = false,
): string {
  const meta = FIELD_METADATA[field];
  if (!meta) return '';

  const { label, placeholder } = getFieldDisplayText(field, preset);
  const invalidClass = invalid ? ' invalid' : '';

  if (field === 'country') {
    const options = COUNTRIES
      .map((c) => `<option value="${escapeHtml(c.code)}" ${c.code === value ? 'selected' : ''}>${escapeHtml(c.emoji)} ${escapeHtml(c.name)}</option>`)
      .join('\n        ');

    return `<div class="ios-input-row row-${escapeHtml(field)}${invalidClass}">
      <label class="ios-label" for="${escapeHtml(controlName)}">${escapeHtml(label)}</label>
      <select id="${escapeHtml(controlName)}" name="${escapeHtml(controlName)}" class="ios-input card-country-input" autocomplete="country" required>
        <option value="" disabled>${escapeHtml(placeholder)}</option>
        ${options}
      </select>
    </div>`;
  }

  const required = ALWAYS_OPTIONAL_FIELDS.has(field) ? '' : 'required';

  return `<div class="ios-input-row row-${escapeHtml(field)}${invalidClass}">
    <label class="ios-label" for="${escapeHtml(controlName)}">${escapeHtml(label)}</label>
    <input type="${escapeHtml(meta.type)}" id="${escapeHtml(controlName)}" name="${escapeHtml(controlName)}" class="ios-input" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(value)}" autocomplete="${escapeHtml(meta.autocomplete)}" ${required} />
  </div>`;
}
