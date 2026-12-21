// M2-FRONTEND-PRODUCTION-RELEASE-01: explicit frontend-only release mode.
//
// While the quotation backend is not activated, the site is released with VITE_FRONTEND_ONLY=true (set in the tracked
// client/.env.production, so the mode is visible in review). In this mode:
//   - no enquiry request can be sent: API_BASE is forced to null whatever VITE_API_BASE says (see lib/api.ts);
//   - the quote, contact and schedule forms are replaced by DirectEnquiry (approved telephone, WhatsApp and email channels);
//   - the production build no longer requires VITE_API_BASE (see lib/api-base-guard.ts).
// Activating the backend later means removing the flag and setting a valid VITE_API_BASE; the API client, the forms and the
// existing production API validation are unchanged and apply again as soon as the flag is off.

export function isFrontendOnly(raw: unknown): boolean {
  return typeof raw === "string" && raw.trim().toLowerCase() === "true"
}

function readFlag(): unknown {
  try { return import.meta.env.VITE_FRONTEND_ONLY } catch { return undefined }
}

export const FRONTEND_ONLY: boolean = isFrontendOnly(readFlag())
