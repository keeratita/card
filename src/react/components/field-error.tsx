import React from 'react';

export interface FieldErrorTextProps {
  /** Element id; the associated input references it via aria-describedby. */
  id: string;
  message?: string | null;
}

/**
 * Inline validation message for a form row. Renders nothing when there is
 * no error. Deliberately NOT role="alert": library rows pair these spans
 * with an assertive summary region, and firing every per-field alert at
 * once gets dropped by screen readers — the summary announces the failure,
 * while aria-invalid + aria-describedby on the input carry the association.
 *
 * Visually this span is the row's error TOOLTIP (styles.scss scopes it to
 * .ios-input-row): a glass panel that appears on icon hover or row focus.
 * It stays in the render tree at opacity 0 so aria-describedby still reads
 * it — display/visibility would remove it from the accessibility tree.
 */
export function FieldErrorText({ id, message }: Readonly<FieldErrorTextProps>) {
  if (!message) return null;
  return (
    <span id={id} className="field-error">
      {message}
    </span>
  );
}

/**
 * The warning icon half of the icon + tooltip validation pattern — the
 * visual signal only (aria-hidden); the message lives in FieldErrorText
 * and the input carries aria-invalid + aria-describedby. CSS reserves its
 * space via visibility, so its appearance never shifts the row. Emitted
 * BEFORE FieldErrorText so the CSS hover trigger (general sibling) works.
 */
export function FieldErrorIcon() {
  return (
    <span className="field-error-icon" aria-hidden="true">
      <svg viewBox="0 0 20 20" fill="none" focusable="false">
        <circle cx="10" cy="10" r="8.4" stroke="currentColor" strokeWidth="1.7" />
        <rect x="9.15" y="5.1" width="1.7" height="5.6" rx="0.85" fill="currentColor" />
        <circle cx="10" cy="13.9" r="1.15" fill="currentColor" />
      </svg>
    </span>
  );
}
