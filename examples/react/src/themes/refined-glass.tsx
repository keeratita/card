/**
 * Refined Glass Theme Example
 *
 * The library's own CardForm — no custom component CSS — restyled by a
 * single class. `.kg-theme-light` overrides the `--kg-*` token set for its
 * subtree, so the same form renders light-glass inside this dark demo
 * shell. `.kg-theme-dark` forces the dark mode; with neither class the
 * form follows `prefers-color-scheme`. See docs/theming.md for the full
 * token reference.
 */
import React from 'react';
import { CardForm } from '@keeratita/card/react';
import { stripeAdapter } from '../shared/adapters';

export function RefinedGlassTheme() {
  return (
    <div style={{ maxWidth: 520, margin: '0 auto' }}>
      <h2
        style={{
          color: '#ffffff',
          fontSize: 28,
          fontWeight: 600,
          margin: '0 0 8px',
        }}
      >
        Refined Glass — themed by one class
      </h2>
      <p
        style={{
          color: 'rgba(255,255,255,0.55)',
          margin: '0 0 24px',
          fontSize: 15,
          lineHeight: 1.5,
        }}
      >
        This is the library&apos;s own <code>CardForm</code> — no custom
        component CSS. The wrapper below carries{' '}
        <code>.kg-theme-light</code>, which overrides the <code>--kg-*</code>{' '}
        token set for its subtree. Remove the class and the form follows the
        OS color scheme.
      </p>

      <div className="kg-theme-light">
        <CardForm
          adapter={stripeAdapter}
          preset="billing"
          onSubmit={({ token }) => {
            // Log only the token id: demos are copy-pasted into production,
            // and the raw vault response carries cardholder PII.
            console.log('Token successfully vaulted:', token.id);
          }}
          onError={(err: Error) => {
            console.error('Payment error:', err);
          }}
        />
      </div>
    </div>
  );
}

export default RefinedGlassTheme;
