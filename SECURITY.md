# Security Policy

## Supported versions

| Version | Supported |
| --- | --- |
| 4.x | Yes |
| < 4.x | No |

## Scope

`@keeratita/card` collects raw card data (PAN, CVC) in the browser and
tokenizes it directly against Stripe and Omise — card data never transits a
server operated by this project. Reports that affect the library's handling
of card data are especially welcome:

- **Card-data lifecycle**: formatting, masking (`maskSensitiveValue`),
  sanitization (`sanitizeInput`, `escapeHtml`), and post-submit cleanup.
- **XSS surface**: any user-supplied value that reaches the DOM —
  formatters, country autocomplete, optional-field rendering, and the
  deprecated string-HTML helper (`renderOptionalFieldHtml`).
- **Adapters**: tokenization requests to `api.stripe.com` /
  `vault.omise.co` — key handling, HTTPS enforcement, timeout/abort
  behavior, and the error taxonomy.
- **Demos/examples**: a demo misconfiguration that could cause real card
  data to be sent somewhere unintended is in scope (the shipped demo keys
  are test keys only).

Out of scope: vulnerabilities in Stripe's or Omise's services (report
those to them directly), and consumer applications that misuse the library
despite the documented contract.

## Reporting a vulnerability

Report privately — not through public issues:

1. **Preferred:** GitHub private vulnerability reporting —
   <https://github.com/keeratita/card/security/advisories/new>
2. **Fallback:** email keerati.tansawatcharoen@gmail.com with details and a
   minimal reproduction.

Please include the affected versions, the attack vector, and the impact —
especially if you can demonstrate card data leaving the browser
unexpectedly. Expect an acknowledgement within a few days; confirmed fixes
ship as a patched release plus a security advisory. Reporters are credited
unless they prefer to stay anonymous.
