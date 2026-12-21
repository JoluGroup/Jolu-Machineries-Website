// M2-CLAIMS-01: single source of truth for business identity and commercial claims.
//
// Status rules (enforced by tests/claims-registry.test.mjs):
//   verified    - confirmed by the owner. May appear in visible content, metadata and structured data.
//   pending     - an existing value awaiting owner confirmation. Shown in preview/development builds so the content
//                 can be reviewed, but NEVER in a production build (M2-CLAIMS-02: strict mode is forced when
//                 VITE_DEPLOY_ENV=production, derived from Vercel's VERCEL_ENV) and never in metadata or structured data.
//                 VITE_CLAIMS_STRICT=true forces the same behaviour anywhere (e.g. to preview production output).
//   unsupported - not substantiated (or demonstrably wrong). Never rendered anywhere; components use neutral fallbacks.
//
// Nothing here was invented: values are either owner-approved (source "Owner approval 2026-12-13") or copied from the site as it
// stood at b4dc32d and left pending. Withheld alternatives (e.g. emails.gmail) stay as unsupported claims. Unsupported claims carry an empty value: the withheld wording is not shipped in the client bundle. `ownerItem` refers to the
// consolidated owner-verification table (C1-C19).

export type ClaimStatus = "verified" | "pending" | "unsupported"

export interface Claim<T> {
  readonly id: string
  readonly ownerItem: string
  readonly status: ClaimStatus
  readonly value: T
  /** Where the value was found (file and line at b4dc32d). */
  readonly source: string
  readonly note?: string
}

export interface Phone { readonly e164: string; readonly display: string; readonly whatsapp?: string }
export interface Location {
  readonly name: string
  readonly label: string
  readonly address: string
  /** City or town for structured data (PostalAddress.addressLocality). */
  readonly locality: string
  /** County, only where the owner named it (PostalAddress.addressRegion). */
  readonly region?: string
}
/** One run of consecutive days with the same office hours. `opens`/`closes` are 24-hour "HH:MM"; absent means closed. */
export interface OpeningRule { readonly label: string; readonly days: readonly string[]; readonly opens?: string; readonly closes?: string; readonly display: string }
export interface Testimonial { readonly name: string; readonly role: string; readonly location: string; readonly comment: string; readonly rating: number }
export interface Stat { readonly target: number; readonly label: string; readonly suffix?: string }

const claim = <T,>(c: Claim<T>): Claim<T> => Object.freeze(c)

/** Deployment environment baked in at build time ("production" | "preview" | "" for local/CI). */
export const DEPLOY_ENV: string = (() => {
  try { return String(import.meta.env.VITE_DEPLOY_ENV ?? "") } catch { return "" }
})()

/** Pending claims are hidden in production builds, always; and anywhere VITE_CLAIMS_STRICT=true. */
export const STRICT: boolean = (() => {
  let forced = false
  try { forced = String(import.meta.env.VITE_CLAIMS_STRICT) === "true" } catch { forced = false }
  return forced || DEPLOY_ENV === "production"
})()

/** Value for visible customer-facing content: verified always; pending unless strict; unsupported never. */
export function visible<T>(c: Claim<T>): T | undefined {
  if (c.status === "verified") return c.value
  if (c.status === "pending" && !STRICT) return c.value
  return undefined
}

/** Value for <meta>, Open Graph, JSON-LD and AEO/GEO entity output: verified only. */
export function forStructuredData<T>(c: Claim<T>): T | undefined {
  return c.status === "verified" ? c.value : undefined
}

// ---------------------------------------------------------------- identity (C1)
export const identity = {
  legalName: claim({ id: "identity.legalName", ownerItem: "C1", status: "verified", value: "Jolu Agricultural & Construction Machineries", source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "Registered legal name, owner-approved. Public brand is displayName." }),
  // Public-facing brand directed by the owner in M2-INTEG-02 §7 ("The proposed public-facing brand is JOLU MACHINERIES").
  // Used for <title> suffix, og:site_name and Organization/WebSite JSON-LD. The legal name is owner-approved (verified).
  displayName: claim({ id: "identity.displayName", ownerItem: "C1", status: "verified", value: "JOLU MACHINERIES", source: "Owner directive M2-INTEG-02 §7", note: "Owner-directed public brand." }),
  groupName: claim({ id: "identity.groupName", ownerItem: "C1", status: "pending", value: "Jolu Group", source: "NakuruLaunch.tsx, Mud4Fun.tsx" }),
} as const

// ---------------------------------------------------------------- contact (C2-C6)
export const phones = {
  primary: claim<Phone>({ id: "phone.primary", ownerItem: "C2", status: "verified", value: { e164: "+254705038679", display: "+254 705 038 679", whatsapp: "254705038679" }, source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "Primary telephone and the WhatsApp number." }),
  secondary: claim<Phone>({ id: "phone.secondary", ownerItem: "C3", status: "verified", value: { e164: "+254743682700", display: "+254 743 682 700" }, source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "General secondary contact. Not a WhatsApp number: the owner approved WhatsApp for the primary number only." }),
  afterSales: claim<Phone>({ id: "phone.afterSales", ownerItem: "C4", status: "verified", value: { e164: "+254721700393", display: "+254 721 700 393" }, source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "After-sales telephone." }),
} as const

export const emails = {
  general: claim({ id: "email.general", ownerItem: "C5", status: "verified", value: "info@jolumachineries.com", source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "The public enquiry email. The only public email address." }),
  gmail: claim({ id: "email.gmail", ownerItem: "C6", status: "unsupported", value: "", source: "News.tsx (mailto together with the general address)", note: "Not approved by the owner; withheld. Pages use the enquiry email instead." }),
  group: claim({ id: "email.group", ownerItem: "C6", status: "unsupported", value: "", source: "Mud4Fun.tsx", note: "Not approved by the owner; withheld. Pages use the enquiry email instead." }),
} as const

// ---------------------------------------------------------------- locations and hours (C7)
export const locations = {
  nairobi: claim<Location>({ id: "location.nairobi", ownerItem: "C7", status: "verified", value: { name: "Nairobi", label: "Head Office", address: "Thome, Nairobi", locality: "Nairobi" }, source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)" }),
  nakuru: claim<Location>({ id: "location.nakuru", ownerItem: "C7", status: "verified", value: { name: "Nakuru", label: "Showroom", address: "West Road, opposite Nakuru Athletics Club, next to Evans Hospital", locality: "Nakuru" }, source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)" }),
  migori: claim<Location>({ id: "location.migori", ownerItem: "C7", status: "verified", value: { name: "Rongo/Migori", label: "Office", address: "Near KENGAS", locality: "Rongo", region: "Migori" }, source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "Replaces the two conflicting earlier addresses (footer and floating control)." }),
  /** Office hours (physical offices and showrooms). 24/7 customer support is a separate claim (service.support247) and is never office hours. */
  hours: claim<readonly OpeningRule[]>({ id: "location.hours", ownerItem: "C7", status: "verified", value: [
    { label: "Mon–Fri", days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"], opens: "09:00", closes: "18:00", display: "Mon–Fri: 9:00 AM – 6:00 PM" },
    { label: "Sat", days: ["Saturday"], opens: "09:00", closes: "13:00", display: "Sat: 9:00 AM – 1:00 PM" },
    { label: "Sun", days: ["Sunday"], display: "Sun: Closed" },
  ], source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "Office opening hours only." }),
} as const

// ---------------------------------------------------------------- social profiles (C8)
export const social = {
  instagram: claim({ id: "social.instagram", ownerItem: "C8", status: "verified", value: "https://www.instagram.com/jolu_machineries/", source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)" }),
  tiktok: claim({ id: "social.tiktok", ownerItem: "C8", status: "verified", value: "https://www.tiktok.com/@jolumachineries", source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)" }),
  facebook: claim({ id: "social.facebook", ownerItem: "C8", status: "verified", value: "https://www.facebook.com/jolumachineries/", source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)" }),
} as const

// ---------------------------------------------------------------- commercial claims (C9-C19)
export const manufacturer = {
  relationship: claim({ id: "manufacturer.relationship", ownerItem: "C9", status: "unsupported", value: "", source: "AboutSection:76/102/121, Footer:110, Hero slide 2 title, index.html meta descriptions", note: "Superlative distributor/dealer/partner wording withheld; neutral wording used until the agreed relationship wording is approved." }),
  partnership: claim({ id: "manufacturer.partnership", ownerItem: "C9", status: "unsupported", value: "", source: "AboutSection story paragraph 2 (partnership wording)" }),
  /** Neutral, factual description used while the relationship wording is unapproved (the catalogue lists Zoomlion machinery). */
  neutralDescription: "Zoomlion tractors, harvesters and farm implements for Kenyan farmers.",
} as const

export const stats = {
  homepage: claim<readonly Stat[]>({ id: "stats.homepage", ownerItem: "C10", status: "verified", value: [{ target: 500, label: "Tractors Sold" }, { target: 5, label: "Years Experience" }, { target: 480, label: "Happy Customers" }], source: "Owner confirmation 2026-12-22 (chat): the three homepage figures are true", note: "Covers the hero counters only. The separate \"5+ Years\" wording (C11) is not covered and stays pending." }),
  experience: claim({ id: "stats.experience", ownerItem: "C11", status: "pending", value: "5+ Years", source: "AboutSection:20/102, Footer:111" }),
} as const

export const testimonials = claim<readonly Testimonial[]>({
  id: "testimonials", ownerItem: "C12", status: "unsupported",
  value: [], // The three named testimonials (with 5-star ratings) at AboutSection:58-90 are withheld; authenticity and consent unconfirmed.
  source: "AboutSection:58-90", note: "Withheld. Re-add only real testimonials with recorded consent, status 'verified'.",
})

/** Named customer testimonials on the News page (with video links). Shown as today; owner to confirm consent. */
export const newsTestimonials = claim<readonly string[]>({ id: "testimonials.news", ownerItem: "C12", status: "pending", value: ["Richard Nyango", "Faith Cherotich"], source: "News.tsx customer testimonial videos (Richard Nyango, Faith Cherotich) and attributed partner/client quotes (Equity Bank, Britam, key client)", note: "Gated with visible(): shown in previews, hidden in production until recorded consent is confirmed." })

/** Product star ratings and review counts on the homepage catalogue: removed (no source). */
export const productRatings = claim({ id: "products.ratings", ownerItem: "C12", status: "unsupported", value: "", source: "ProductsSection.tsx (hard-coded ratings and review counts on 19 products, removed)" })
/** Sales/stock badges on the homepage catalogue: removed. Descriptive badges (e.g. 'Durable') remain as product copy. */
export const productSalesBadges = claim({ id: "products.salesBadges", ownerItem: "C10/C14", status: "unsupported", value: "", source: "ProductsSection.tsx (best-seller and new-arrival badges, removed)" })

export const service = {
  certifiedTechnicians: claim({ id: "service.certified", ownerItem: "C13", status: "pending", value: "Certified technicians and agricultural specialists at your service", source: "AboutSection:28" }),
  afterSales: claim({ id: "service.afterSales", ownerItem: "C13", status: "pending", value: "Complete after-sales support including maintenance and repairs", source: "AboutSection:34" }),
  nationwideDelivery: claim({ id: "service.delivery", ownerItem: "C13", status: "pending", value: "Reliable delivery and installation services across Kenya", source: "AboutSection:44" }),
  support247: claim({ id: "service.247", ownerItem: "C13", status: "verified", value: "Round-the-clock customer support for all your agricultural needs", source: "Owner approval 2026-12-13 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01)", note: "Customer support availability only. Never office or showroom opening hours (see location.hours)." }),
  genuineParts: claim({ id: "service.genuineParts", ownerItem: "C13/C14", status: "unsupported", value: "", source: "AboutSection:38-40, SparePartsSection:224-230, Hero slide 2 description", note: "Genuine/OEM/authentic-parts wording withheld; neutral wording until confirmed." }),
} as const

export const spareParts = {
  stockBadges: claim({ id: "spareParts.stock", ownerItem: "C14", status: "unsupported", value: "", source: "SparePartsSection:27-176 (static per-part stock levels, removed)", note: "Static data cannot reflect live inventory. Replaced by 'Ask for availability'." }),
  availabilityFallback: "Ask for availability",
} as const

export const responseTime = claim({ id: "sla.response", ownerItem: "C15", status: "pending", value: "We'll get back to you within 24 hours.", source: "GetQuote:35, QuoteDrawer:89, ContactSection:50" })

export const productSpecs = claim({ id: "products.specs", ownerItem: "C16", status: "pending", value: "keySpecs/specTable for 18 products in data/products.ts", source: "client/src/data/products.ts", note: "Per-specification statuses in data/spec-verification.ts (M2-PRODUCT-VERIFY-01): production shows only manufacturer-verified or configuration-dependent values; never in structured data." })

export const warranty = claim({ id: "warranty", ownerItem: "C17", status: "unsupported", value: "", source: "none found", note: "No warranty claims exist; none may be added without verified terms." })

export const prices = claim({ id: "prices", ownerItem: "C18", status: "unsupported", value: "", source: "none published (SparePartsSection has an unused price field)", note: "Keep unpublished; never emit Offer/price in structured data." })

export const media = {
  // Owner directive: neutral feature wording ("exclusive" dropped), shown only once the feature itself is verified.
  ktnFeature: claim({ id: "media.ktnFeature", ownerItem: "C19", status: "pending", value: "Watch our feature on KTN, where we shared insights about modern agricultural solutions for farmers in Kenya.", source: "KTNInterview:43 (previously 'exclusive feature')" }),
} as const

// ---------------------------------------------------------------- marketing positioning (M2-CLAIMS-FINAL-01)
// Owner guidance M2-FINAL-03 §5: "Premium" and "Quality Equipment Since Day One" are permissible brand positioning and are
// not registry claims. "Expert Team" is a factual claim: its card shows only with service.certifiedTechnicians (C13).
// "Exclusive offers" may be promised only while genuine offers exist.
export const marketing = {
  newsletterOffers: claim({ id: "marketing.newsletterOffers", ownerItem: "C20", status: "unsupported", value: "", source: "Footer newsletter copy (previously promised exclusive offers)", note: "Withheld until a genuine subscriber offer programme exists; then re-add the wording with status verified." }),
} as const

/** Ordered office list: the single place that decides which offices exist and in which order they are shown. */
export const officeLocations: readonly Claim<Location>[] = [locations.nairobi, locations.nakuru, locations.migori]
/** "Nairobi — Head Office" style title for an office. */
export const officeTitle = (l: Location) => `${l.name} — ${l.label}`
/** Visible offices (verified always; pending only outside strict mode). */
export const visibleOffices = (): Location[] => officeLocations.map((c) => visible(c)).filter((l): l is Location => Boolean(l))

/** Every claim, for tests and the owner-verification report. */
export const ALL_CLAIMS: readonly Claim<unknown>[] = [
  ...Object.values(identity), ...Object.values(phones), ...Object.values(emails), ...Object.values(locations),
  ...Object.values(social), manufacturer.relationship, manufacturer.partnership, ...Object.values(stats), testimonials,
  newsTestimonials, productRatings, productSalesBadges,
  ...Object.values(service), spareParts.stockBadges, responseTime, productSpecs, warranty, prices, ...Object.values(media),
  ...Object.values(marketing),
]

/** helpers for links built from phone claims */
export const telHref = (p?: Phone) => (p ? `tel:${p.e164}` : undefined)
export const waHref = (p?: Phone, text?: string) =>
  p && p.whatsapp ? `https://wa.me/${p.whatsapp}${text ? `?text=${encodeURIComponent(text)}` : ""}` : undefined
/** mailto: for the visible addresses (undefined when none), with an optional subject. */
export const mailHref = (addresses: string | undefined | (string | undefined)[], subject?: string) => {
  const list = (Array.isArray(addresses) ? addresses : [addresses]).filter(Boolean)
  if (!list.length) return undefined
  return `mailto:${list.join(",")}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`
}
