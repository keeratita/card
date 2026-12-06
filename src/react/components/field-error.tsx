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
 */
export function FieldErrorText({ id, message }: Readonly<FieldErrorTextProps>) {
  if (!message) return null;
  return (
    <span id={id} className="field-error">
      {message}
    </span>
  );
}
