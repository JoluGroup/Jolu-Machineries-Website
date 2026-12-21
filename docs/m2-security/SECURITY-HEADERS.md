# M2-SECURITY-HARDEN-01 (F1): browser security headers

Status: **configured in `client/vercel.json`, not verified on a deployment.** Nothing here has been served by Vercel or
evaluated by a browser. `client/tests/security-headers.test.mjs` checks only what the file declares.

## Deployed config path
- Vercel project `prj_EgfinKrlkqqOZecLUN9AqQsp1NH2` (framework `vite`; Vercel MCP read-only lookup). The API does not return
  the Root Directory. `client/vercel.json` is taken to apply because its cache rule was owner-verified live in M2-R03
  (RELEASE-GATE.md); confirm Root Directory = `client` in the dashboard.
- The file uses `routes` only (Vercel does not allow `routes` mixed with `headers`/`rewrites`). Headers are therefore a
  first route with no `handle` phase, `continue: true`, so they apply to every response including the prerendered 404.
  It never sets Cache-Control, so the existing `hit`-phase immutable rule and 404 behaviour are unchanged.

## Header set
| Header | Value | Why |
|---|---|---|
| X-Content-Type-Options | `nosniff` | Blocks MIME sniffing. Static assets already carry correct types. |
| Referrer-Policy | `strict-origin-when-cross-origin` | Matches the policy already set on the embeds. |
| X-Frame-Options | `DENY` | No legitimate framing of the site. Enforced; also expressed as CSP `frame-ancestors 'none'`. |
| Permissions-Policy | `camera=(), geolocation=(), microphone=(), payment=(), usb=()` | The site uses none of these. accelerometer/gyroscope are deliberately NOT denied: the YouTube embed's `allow=` lists them and a top-level deny would block that delegation. |
| Strict-Transport-Security | `max-age=15552000` (180 days) | No `includeSubDomains`, no `preload`: other subdomains (mail, any future host) are not reviewed. Vercel already serves HSTS on custom domains; this value is a floor and may be overridden by the platform. Preload and subdomain coverage need an explicit owner domain review. |
| Content-Security-Policy-Report-Only | see below | **Report-only**; not enforced. |

## CSP (report-only), derived from source
```
default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self';
connect-src 'self' https://jolu-machineries-api.onrender.com;
frame-src https://www.youtube-nocookie.com https://www.google.com https://drive.google.com;
object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'; manifest-src 'self'
```
Source basis:
- **Scripts:** one external Vite module script; prerendered pages add only `application/ld+json` blocks (data blocks, not
  executed, so not governed by `script-src`). No inline executable script, no eval. `script-src 'self'` only.
- **Styles:** React `style` attributes, Radix/sonner injected styles and `ui/chart.tsx` (`dangerouslySetInnerHTML` style tag)
  need `'unsafe-inline'`. Narrowing needs nonces or hashes (deferred).
- **Fonts/images:** no external fonts or remote images found in `src`/`index.html`; images are same-origin `/_img` and `/lovable-uploads`.
- **connect-src:** the API origin is baked at build time from `VITE_API_BASE` (`src/lib/api.ts`, `vite.config.ts` guard) and
  cannot be read from a static `vercel.json`. The intended Render origin is hard-coded here; **if `VITE_API_BASE` differs,
  the CSP must change with it** (RB-05 acceptance item).
- **frame-src:** YouTube (`youtube-nocookie`, click-to-load), Google Maps embeds (click-to-load), and `drive.google.com`
  (News page video dialog frames Drive `/view` URLs; Google may refuse framing of `/view`; behaviour unverified).
- **GA4:** consent-gated and disabled. `googletagmanager.com` is intentionally absent; enabling analytics later requires a
  CSP change reviewed with the consent work (test asserts absence).
- **Preview isolation:** the same file applies to preview deployments; previews use the same API origin, so no extra origin
  is allowed. Vercel preview SSO protection is separate and unchanged.

## Why report-only, and the remaining release gate
An enforcing CSP could silently break embeds, the quote form or consented analytics, and there is no browser/runtime in this
batch to confirm. Staged validation (owner-authorized, later): (1) deploy to a preview; (2) `curl -sI` the preview URL and
confirm every header is present on `/`, a product page, `/404`, and a hashed `/_img/*` asset (and that the immutable
Cache-Control is still only on `/_img`); (3) in a browser open Home, Products, a product page, Contact (maps), a video, News
(Drive dialog), submit the quote form against staging, and read the console for CSP report-only violations; (4) fix the policy
for any legitimate violation; (5) switch the header name to `Content-Security-Policy` in a separate reviewed change.
Report-only without a `report-uri`/`report-to` endpoint yields console messages only; no collector is configured.
**Gate: no claim of CSP enforcement or deployed header presence until steps 2-3 are evidenced.**
