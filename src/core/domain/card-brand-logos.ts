// Allowed card brands for XSS prevention
const ALLOWED_BRANDS = new Set(['visa', 'mastercard', 'amex', 'jcb', 'discover', 'diners']);

const BRAND_LOGO_SVGS: Record<string, string> = {
  // Official Visa Inc. wordmark (2021–present), the path data from
  // https://upload.wikimedia.org/wikipedia/commons/5/5c/Visa_Inc._logo_%282021%E2%80%93present%29.svg
  // rendered as the standard white badge + brand-blue (#1434cb) wordmark,
  // scaled 0.02 from the source 1000×324.68 box into the shared 24×24 tile.
  visa: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="3" fill="#fff"/><g transform="translate(2 8.75) scale(0.02)"><path fill="#1434cb" d="m651.19.5c-70.93,0-134.32,36.77-134.32,104.69,0,77.9,112.42,83.28,112.42,122.42,0,16.48-18.88,31.23-51.14,31.23-45.77,0-79.98-20.61-79.98-20.61l-14.64,68.55s39.41,17.41,91.73,17.41c77.55,0,138.58-38.57,138.58-107.66,0-82.32-112.89-87.54-112.89-123.86,0-12.91,15.5-27.05,47.66-27.05,36.29,0,65.89,14.99,65.89,14.99l14.33-66.2S696.61.5,651.18.5h0ZM2.22,5.5L.5,15.49s29.84,5.46,56.72,16.36c34.61,12.49,37.07,19.77,42.9,42.35l63.51,244.83h85.14L379.93,5.5h-84.94l-84.28,213.17-34.39-180.7c-3.15-20.68-19.13-32.48-38.68-32.48,0,0-135.41,0-135.41,0Zm411.87,0l-66.63,313.53h81L494.85,5.5h-80.76Zm451.76,0c-19.53,0-29.88,10.46-37.47,28.73l-118.67,284.8h84.94l16.43-47.47h103.48l9.99,47.47h74.95L934.12,5.5h-68.27Zm11.05,84.71l25.18,117.65h-67.45l42.28-117.65h0Z"/></g></svg>`,
  mastercard: `<svg viewBox="0 0 24 24"><circle cx="9" cy="12" r="6" fill="#ff453a" opacity="0.95"/><circle cx="15" cy="12" r="6" fill="#ff9f0a" opacity="0.95"/></svg>`,
  amex: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="3" fill="#0a84ff"/><path fill="#fff" d="M4 17h1.6l.8-2.3h2.3l.8 2.3H11l-2.7-7H7.7L4 17zm3.6-4.2.7-2.1.7 2.1H7.6zm5 4.2h1.5v-4.1l1.8 4.1h1.3l1.8-4.1v4.1h1.5v-7h-1.8l-2.1 4.8-2.1-4.8h-1.8v7z"/></svg>`,
  jcb: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="3" fill="#0b4e9f"/><path fill="#ff453a" d="M4 7h16v10H4z"/><path fill="#fff" d="M7 15h1.5v-4.1l1.8 4.1h1.3l1.8-4.1v4.1H15v-7h-1.8l-2.1 4.8-2.1-4.8H7v7z"/></svg>`,
  discover: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="3" fill="#1a1a1a"/><text x="12" y="16" font-size="5" text-anchor="middle" fill="#ff6000" font-family="Arial, sans-serif" font-weight="bold">discover</text></svg>`,
  diners: `<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="3" fill="#003087"/><text x="12" y="14" font-size="3.5" text-anchor="middle" fill="#fff" font-family="Arial, sans-serif" font-weight="bold" letter-spacing="0.5">Diners Club</text></svg>`,
};

const DEFAULT_CARD_LOGO_SVG = `<svg viewBox="0 0 24 24"><path fill="#8e8e93" d="M12,2C6.48,2,2,6.48,2,12s4.48,10,10,10s10-4.48,10-10S17.52,2,12,2z M12,20c-4.41,0-8-3.59-8-8 s3.59-8,8-8s8,3.59,8,8S16.41,20,12,20z"/><path fill="#2c2c2e" d="M7,9h10v1H7V9z M7,11h7v1H7V11z"/></svg>`;

export function getCardLogoSvg(brand: string): string {
  // Validate brand against allowlist to prevent XSS
  if (typeof brand !== 'string' || !ALLOWED_BRANDS.has(brand)) {
    return DEFAULT_CARD_LOGO_SVG;
  }
  return BRAND_LOGO_SVGS[brand];
}