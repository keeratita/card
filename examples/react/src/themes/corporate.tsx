/**
 * Corporate Theme Example
 *
 * This example demonstrates an enterprise-style payment form with security indicators.
 */

import { useState } from 'react';
import { Token } from '@keeratita/card';
import { stripeAdapter } from '../shared/adapters';
import { useCardForm } from '@keeratita/card/react';
import { PaymentFormFields } from '../shared/payment-form-fields';

export function CorporateCardForm() {
  const [token, setToken] = useState<Token | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (data: { token: Token }) => {
    // Log only the token id: demos are copy-pasted into production, and the
    // raw vault response carries cardholder PII (name, expiry, last4).
    console.log('Token successfully vaulted:', data.token.id);
    setToken(data.token);
  };

  const handleError = (err: Error) => {
    console.error('Payment error:', err);
    setError(err.message);
  };

  const {
    values,
    brand,
    isFlipped,
    errors,
    paymentError,
    handleChange,
    handleBlur,
    handleCvcFocus,
    handleCvcBlur,
    handleSubmit: onFormSubmit,
  } = useCardForm({
    adapter: stripeAdapter,
    onSubmit: handleSubmit,
    onError: handleError,
  });

  const inputStyle = (name: string): React.CSSProperties => {
    const hasError = !!errors[name as keyof typeof errors];
    return {
      width: '100%',
      padding: '11px 12px',
      // Explicit light fill: the shell sets `color-scheme: dark`, and the UA
      // would otherwise paint unstyled inputs with dark form-control colors.
      backgroundColor: '#f9fafb',
      color: '#111827',
      border: `1px solid ${hasError ? '#ef4444' : '#d1d5db'}`,
      borderRadius: '8px',
      fontSize: '14px',
      fontFamily: "'SF Mono', Monaco, Consolas, monospace",
      boxSizing: 'border-box',
    };
  };

  const labelStyle: React.CSSProperties = {
    color: '#374151',
    fontWeight: 500,
  };

  return (
    <div style={{
      backgroundColor: '#ffffff',
      border: '1px solid #e5e7eb',
      borderRadius: '12px',
      maxWidth: '480px',
      margin: '0 auto',
      overflow: 'hidden',
      boxShadow: '0 10px 30px rgba(2, 6, 23, 0.35)'
    }}>
      {/* Corporate header band */}
      <div style={{
        backgroundColor: '#1e3a8a',
        backgroundImage:
          'linear-gradient(135deg, #1e3a8a 0%, #1e40af 55%, #1d4ed8 100%)',
        padding: '18px 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{
            width: '36px',
            height: '36px',
            borderRadius: '10px',
            backgroundColor: 'rgba(255, 255, 255, 0.12)',
            border: '1px solid rgba(255, 255, 255, 0.22)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '17px'
          }}>
            💳
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 600, color: '#ffffff' }}>
              Secure Payment
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '12px', color: 'rgba(255, 255, 255, 0.72)' }}>
              Enterprise-grade encrypted transaction
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {brand && brand !== 'unknown' && (
            <span style={{
              fontSize: '11px',
              fontWeight: 600,
              color: '#ffffff',
              backgroundColor: 'rgba(255, 255, 255, 0.16)',
              border: '1px solid rgba(255, 255, 255, 0.24)',
              padding: '3px 10px',
              borderRadius: '999px',
              textTransform: 'uppercase',
              letterSpacing: '0.06em'
            }}>
              {brand}
            </span>
          )}
          <span style={{
            fontSize: '11px',
            fontWeight: 600,
            color: '#6ee7b7',
            display: 'flex',
            alignItems: 'center',
            gap: '4px'
          }}>
            🔒 Secure
          </span>
        </div>
      </div>

      {/* Form Body */}
      <div style={{ padding: '24px' }}>
        {token && (
          <div style={{
            padding: '12px 16px',
            backgroundColor: '#ecfdf5',
            borderRadius: '6px',
            marginBottom: '16px',
            border: '1px solid #a7f3d0',
            fontSize: '13px',
            color: '#065f46'
          }}>
            ✓ Payment successful — Token: {token.id}
          </div>
        )}

        {error && (
          <div style={{
            padding: '12px 16px',
            backgroundColor: '#fef2f2',
            borderRadius: '6px',
            marginBottom: '16px',
            border: '1px solid #fecaca',
            fontSize: '13px',
            color: '#991b1b'
          }}>
            ⚠ {error}
          </div>
        )}

        {paymentError && (
          <div style={{
            padding: '8px 12px',
            backgroundColor: '#fef2f2',
            borderRadius: '4px',
            marginBottom: '12px',
            fontSize: '13px',
            color: '#991b1b'
          }}>
            {paymentError}
          </div>
        )}

        <PaymentFormFields
          values={values}
          errors={errors}
          handleChange={handleChange}
          handleBlur={handleBlur}
          handleCvcFocus={handleCvcFocus}
          handleCvcBlur={handleCvcBlur}
          handleSubmit={onFormSubmit}
          inputStyle={inputStyle}
          labelStyle={labelStyle}
          submitLabel="Pay Securely"
          submitStyle={{
            backgroundColor: '#1d4ed8',
            letterSpacing: '0.02em',
          }}
          showSecurityBadge
        />
      </div>
    </div>
  );
}

export default CorporateCardForm;
