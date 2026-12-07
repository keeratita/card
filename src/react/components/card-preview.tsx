import React, { memo } from 'react';
import { getCardLogoSvg } from '../../core/domain/card-brand-logos';
import { useCardFormText } from '../text-context';
import type { CardBrand } from '../../core/domain/brand';

export interface CreditCardPreviewProps {
  number: string;
  expiry: string;
  cvc: string;
  name: string;
  brand: CardBrand;
  isFlipped: boolean;
  cardLabel?: string;
}

const CreditCardPreviewMemo = memo(function CreditCardPreview({
  number,
  expiry,
  cvc,
  name,
  brand,
  isFlipped,
  cardLabel,
}: CreditCardPreviewProps) {
  const text = useCardFormText();
  return (
    <div className='card-perspective' aria-hidden='true'>
      <div
        className={`card-inner credit-card-element ${isFlipped ? 'flipped' : ''}`}
      >
        {/* Front of Card */}
        <div className='card-front'>
          <div className='card-header'>
            <div className='card-chip' />
            <div className='card-type-label card-gateway-label'>
              {cardLabel}
            </div>
          </div>
          <div className='card-number-display card-num-preview'>
            {number || text.cardNumberPlaceholder}
          </div>
          <div className='card-footer'>
            <div className='card-meta-block'>
              <span className='card-meta-label'>
                {text.cardholder}
              </span>
              <span className='card-meta-value card-holder-preview'>
                {name
                  ? name.toUpperCase()
                  : text.cardholderPreviewFallback}
              </span>
            </div>
            <div className='card-meta-block'>
              <span className='card-meta-label'>
                {text.expires}
              </span>
              <span className='card-meta-value card-expiry-preview'>
                {expiry || text.expiryPlaceholder}
              </span>
            </div>
            {/* Trusted: getCardLogoSvg has an allowlist — only known-safe SVGs pass through */}
            <div
              className='brand-logo card-brand-logo'
              dangerouslySetInnerHTML={{ __html: getCardLogoSvg(brand) }}
            />
          </div>
        </div>

        {/* Back of Card */}
        <div className='card-back'>
          <div className='card-magnetic-strip' />
          <div className='card-signature-area'>
            <span className='card-meta-label'>
              {text.securityCode}
            </span>
            <div className='card-signature-strip'>
              <div className='card-cvc-display card-cvc-preview'>
                {cvc
                  ? '•'.repeat(cvc.length)
                  : text.cvcPlaceholder}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

export const CreditCardPreview = CreditCardPreviewMemo;
