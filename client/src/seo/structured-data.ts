// M2-SEO-01 / M2-AEO-GEO-01: JSON-LD builders. Rules:
//  - Only facts visible on the page or verified in the claims registry (forStructuredData) are emitted.
//  - Product: name, description, image, url ONLY. Never brand, offers, price, availability, rating, review or specs
//    (prices are unpublished, stock is unverified and specifications await manufacturer confirmation - C16-C18).
//  - Organization / WebSite are emitted only while the display name (C1) is verified; legalName only once it is verified too.
//  - Organization contact data (telephone, email, sameAs, office Places with opening hours) comes ONLY from verified registry
//    claims through forStructuredData(). Address parts are exactly the owner-approved text: no postal codes, street numbers or
//    coordinates are ever invented. Office opening hours are not customer-support availability: the 24/7 support claim is never
//    emitted as opening hours.
//  - FAQPage only from questions that are visibly rendered on the page (none today).
//  - Valid schema.org markup does not guarantee any rich result.
import manifest from "@/generated/image-manifest.json"
import { emails, forStructuredData, identity, locations, officeLocations, officeTitle, phones, social } from "@/config/business"
import { resolveImage, type ImageManifest } from "@/lib/image-utils"
import { absoluteUrl, canonicalUrl, DEFAULT_OG_IMAGE, SITE_ORIGIN } from "./site"
import type { RouteMeta } from "./routes"

export const ALLOWED_TYPES = ["Organization", "WebSite", "BreadcrumbList", "ListItem", "Product", "ItemList", "Article", "FAQPage", "Question", "Answer", "ImageObject", "Place", "PostalAddress", "OpeningHoursSpecification"] as const

type Json = Record<string, unknown>

/** Absolute URL for an image key (an "@/assets" key or a public "lovable-uploads" path), using the generated WebP variant if any. */
export function imageUrl(src?: string): string {
  if (!src) return absoluteUrl(DEFAULT_OG_IMAGE)
  const resolved = resolveImage(manifest as ImageManifest, src, "/")
  if (resolved) return absoluteUrl(resolved.src)
  if (src.startsWith("@/")) return absoluteUrl(DEFAULT_OG_IMAGE) // never leak build-time keys
  return absoluteUrl(src)
}

export function breadcrumbList(r: RouteMeta): Json | null {
  if (r.breadcrumbs.length < 2) return null
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: r.breadcrumbs.map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, item: canonicalUrl(b.path) })),
  }
}

export function itemList(items: readonly RouteMeta[]): Json {
  return {
    "@context": "https://schema.org", "@type": "ItemList",
    itemListElement: items.map((r, i) => ({ "@type": "ListItem", position: i + 1, name: r.title, url: canonicalUrl(r.path) })),
  }
}

export function product(r: RouteMeta): Json | null {
  const p = r.product
  if (!p) return null
  return {
    "@context": "https://schema.org", "@type": "Product",
    name: p.name,
    // No description: product copy carries unverified specifications/superlatives (registry C16 pending).
    image: imageUrl(p.image),
    url: canonicalUrl(r.path),
  }
}

export function article(r: RouteMeta): Json | null {
  if (!r.article) return null
  const a: Json = {
    "@context": "https://schema.org", "@type": "Article",
    headline: r.article.headline, description: r.description, image: imageUrl(r.image), mainEntityOfPage: canonicalUrl(r.path),
  }
  if (r.article.datePublished) a.datePublished = r.article.datePublished
  return a
}

export function faqPage(r: RouteMeta): Json | null {
  if (!r.questions || r.questions.length === 0) return null
  return {
    "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: r.questions.map((q) => ({ "@type": "Question", name: q.question, acceptedAnswer: { "@type": "Answer", text: q.answer } })),
  }
}

/** Organization + WebSite, only when the display name is owner-verified (C1). */
export function siteEntities(): Json[] {
  const name = forStructuredData(identity.displayName)
  if (!name) return []
  const legalName = forStructuredData(identity.legalName)
  const org: Json = { "@context": "https://schema.org", "@type": "Organization", name, url: `${SITE_ORIGIN}/`, logo: absoluteUrl("/lovable-uploads/jolu-machinery-logo.jpg") }
  if (legalName) org.legalName = legalName
  const telephone = forStructuredData(phones.primary)?.e164
  if (telephone) org.telephone = telephone
  const email = forStructuredData(emails.general)
  if (email) org.email = email
  const sameAs = [social.facebook, social.instagram, social.tiktok].map((c) => forStructuredData(c)).filter((u): u is string => Boolean(u))
  if (sameAs.length) org.sameAs = sameAs
  const hours = (forStructuredData(locations.hours) ?? []).filter((r) => r.opens && r.closes)
  const places = officeLocations.flatMap((c) => {
    const l = forStructuredData(c)
    if (!l) return []
    const address: Json = { "@type": "PostalAddress", streetAddress: l.address, addressLocality: l.locality, addressCountry: "KE" }
    if (l.region) address.addressRegion = l.region
    const place: Json = { "@type": "Place", name: officeTitle(l), address }
    if (hours.length) place.openingHoursSpecification = hours.map((r) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: [...r.days], opens: r.opens, closes: r.closes }))
    return [place]
  })
  if (places.length) org.location = places
  return [org, { "@context": "https://schema.org", "@type": "WebSite", name, url: `${SITE_ORIGIN}/` }]
}

export function structuredDataFor(r: RouteMeta, listing: readonly RouteMeta[] = []): Json[] {
  const out: (Json | null)[] = []
  if (r.kind === "home") out.push(...siteEntities())
  out.push(breadcrumbList(r))
  if (r.kind === "listing") out.push(itemList(listing))
  if (r.kind === "product") out.push(product(r))
  if (r.kind === "article") out.push(article(r))
  out.push(faqPage(r))
  return out.filter((x): x is Json => x !== null)
}
