/**
 * Type-only module: the optional-field name union. Declared apart from
 * domain/card.ts so the lang table can `import type` it without creating
 * any runtime edge from lang into core — the core⇄lang value cycle (core
 * modules adopt message strings from lang; lang types itself against
 * core's field names) stays broken no matter how much copy core adopts.
 * Nothing here emits runtime code.
 */
export type OptionalCardField =
  | 'addressLine1'
  | 'addressLine2'
  | 'city'
  | 'state'
  | 'postalCode'
  | 'country'
  | 'phone'
  | 'email';
