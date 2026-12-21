#!/usr/bin/env node
// M2-SEO-01 verification (CI: `npm run verify:seo` after `npm run build`).
//  1. The CI build itself is non-production: every page must be noindex, robots.txt must disallow all, no sitemap.
//  2. A production variant is prerendered into a temp dir and checked: unique self-canonicals on the www host, unique
//     titles/descriptions, valid sitemap covering exactly the indexable routes, meaningful initial HTML with one <h1>,
//     parseable JSON-LD of allowed types without offers/prices/ratings, no unsupported claims, crawler policy, 404.
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { buildSitemap, prerender } from "./prerender.mjs"

// C1 identity, read from the claims registry source so this gate follows the owner's decision rather than a hard-coded verdict.
const registrySrc = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../src/config/business.ts"), "utf8")
const claimOf = (id) => { const m = registrySrc.match(new RegExp(`id: "${id.replace(".", "\\.")}"[^\\n]*?status: "(\\w+)", value: "([^"]*)"`)); return m ? { status: m[1], value: m[2] } : null }
const displayNameClaim = claimOf("identity.displayName")
const legalNameClaim = claimOf("identity.legalName")
if (!displayNameClaim) throw new Error("verify-seo: could not read identity.displayName from the claims registry")

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DIST = path.join(ROOT, "dist")
const ORIGIN = "https://www.jolumachineries.com"
const errors = []
const fail = (m) => errors.push(m)

// Unsupported claims withheld by M2-CLAIMS-01 must never reach crawlable HTML/metadata.
const FORBIDDEN = ["facebook.com/search", "leading distributors", "premier dealer", "trusted partner", "trusted dealer",
  "global leader in agricultural technology", "Genuine OEM", "Genuine Spare Parts", "authentic Zoomlion", "In Stock",
  "Low Stock", "Faith Yegon", "Geoffrey Bosire", "John Ouma"]
// Unverified specifications/superlatives (registry C16) must not appear in <title>, meta tags or JSON-LD.
const META_FORBIDDEN = [/\b\d+\s?hp\b/i, /World's top/i, /\bsuperior\b/i, /European standards/i, /\boutstanding\b/i, /\d+\s?(kg\/s|L)\b/, /Jolu Group/]
const FORBIDDEN_LD_KEYS = ["offers", "price", "priceCurrency", "availability", "aggregateRating", "review", "brand"]
const ALLOWED_TYPES = new Set(["Organization", "WebSite", "BreadcrumbList", "ListItem", "Product", "ItemList", "Article", "FAQPage", "Question", "Answer", "ImageObject", "Place", "PostalAddress", "OpeningHoursSpecification"])
// Routes owned by another lane that do not yet render an <h1> (reported, not failed).
const H1_EXCEPTIONS = new Set()

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]))
const htmlFiles = (d) => walk(d).filter((f) => f.endsWith(".html"))
const routeOf = (dir, f) => { const r = "/" + path.relative(dir, f).replace(/\\/g, "/").replace(/\.html$/, ""); return r === "/index" ? "/" : r }
const attr = (html, re) => (html.match(re) || [])[1]
const headOf = (html) => html.slice(0, html.indexOf("</head>"))
const bodyOf = (html) => { const i = html.indexOf('<div id="root">'); return i < 0 ? "" : html.slice(i) }
const text = (html) => html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]*>/g, " ").replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ").trim()

// ---------------------------------------------------------------- 1. CI (non-production) build
if (!fs.existsSync(DIST)) fail("dist/ missing: run npm run build first")
else {
  const files = htmlFiles(DIST)
  if (files.length < 30) fail(`expected >= 30 prerendered pages in dist, found ${files.length}`)
  for (const f of files) if (!/<meta name="robots" content="noindex, nofollow"/.test(headOf(fs.readFileSync(f, "utf8")))) fail(`preview build: ${path.relative(DIST, f)} is indexable`)
  const robots = fs.existsSync(path.join(DIST, "robots.txt")) ? fs.readFileSync(path.join(DIST, "robots.txt"), "utf8") : ""
  if (!/User-agent: \*\nDisallow: \/\n/.test(robots) || /Sitemap:/.test(robots)) fail("preview build: robots.txt must be 'User-agent: * / Disallow: /' without a sitemap")
  if (fs.existsSync(path.join(DIST, "sitemap.xml"))) fail("preview build: sitemap.xml must not be published")
}

// ---------------------------------------------------------------- 2. production variant
// Distinctive strings of pending/withheld registry claims (C6, C9-C12, C13, C19). Owner-verified contact details (C1-C5, C7, C8)
// are intentionally NOT listed: they must appear in production (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01). C16 product specifications and the C1 group
// name in event text are owner decisions recorded in the M2-INTEG-02 report and are deliberately not listed here.
const PENDING_IN_PRODUCTION = ["Head Office – Thome", "Thome, Nairobi, Kenya", "KFA Building", "Quickfill", "Tractors Sold", "Happy Customers", "within 24 hours", "feature on KTN", "KTN feature", "Richard Nyango", "Faith Cherotich", "Key Client Testimonial", "jolumachineries@gmail.com", "info@jolugroup.com", "Years Experience", "Equity Bank Representative", "Britam Insurance Representative", "24/7 Support"]
const REQUIRED_ON_HOME = ["\"telephone\":\"+254705038679\"", "\"email\":\"info@jolumachineries.com\"", "Jolu Agricultural \u0026 Construction Machineries", "instagram.com/jolu_machineries", "tiktok.com/@jolumachineries", "facebook.com/jolumachineries", "West Road", "Near KENGAS"]
const out = fs.mkdtempSync(path.join(os.tmpdir(), "seo-prod-"))
const { routes } = await prerender({ outDir: out, envOverride: "production" })
const pages = htmlFiles(out).filter((f) => !f.endsWith("404.html"))
const seen = { canonical: new Map(), title: new Map(), description: new Map() }
const indexableUrls = []
for (const f of pages) {
  const route = routeOf(out, f)
  const html = fs.readFileSync(f, "utf8"); const head = headOf(html); const body = bodyOf(html)
  const canonical = attr(head, /<link rel="canonical" href="([^"]+)"/)
  const title = attr(head, /<title>([^<]*)<\/title>/)
  const description = attr(head, /<meta name="description" content="([^"]*)"/)
  const robots = attr(head, /<meta name="robots" content="([^"]*)"/)
  const expected = route === "/" ? `${ORIGIN}/` : `${ORIGIN}${route}`
  if (canonical !== expected) fail(`${route}: canonical ${canonical} != ${expected}`)
  if (attr(head, /<meta property="og:url" content="([^"]+)"/) !== expected) fail(`${route}: og:url mismatch`)
  for (const [k, v] of [["canonical", canonical], ["title", title], ["description", description]]) {
    if (!v) { fail(`${route}: missing ${k}`); continue }
    if (seen[k].has(v)) fail(`${route}: duplicate ${k} shared with ${seen[k].get(v)}`); else seen[k].set(v, route)
  }
  if (description && (description.length < 50 || description.length > 300)) fail(`${route}: description length ${description.length}`)
  for (const tag of ["og:title", "og:description", "og:image", "og:type"]) if (!new RegExp(`property="${tag}" content="[^"]+"`).test(head)) fail(`${route}: missing ${tag}`)
  if (!/name="twitter:card" content="summary_large_image"/.test(head)) fail(`${route}: missing twitter:card`)
  if (/content="[^"]*@\/assets/.test(head)) fail(`${route}: build-time image key leaked into metadata`)
  // M2-INTEG-02: pending contact, location, statistic, testimonial and KTN claims must not reach production HTML.
  for (const s of PENDING_IN_PRODUCTION) if (html.includes(s)) fail(`${route}: pending claim text "${s}" in production HTML`)
  // RB-04: the approved business facts must be present, from the registry, in the production home page structured data.
  if (route === "/") for (const s of REQUIRED_ON_HOME) if (!html.includes(s)) fail(`/: approved business fact missing from production HTML: ${s}`)
  const noindexExpected = route === "/quote" || route === "/schedule"
  if (noindexExpected && robots !== "noindex, follow") fail(`${route}: expected noindex, follow (got ${robots})`)
  if (!noindexExpected && robots) fail(`${route}: production page must be indexable (robots=${robots})`)
  if (!noindexExpected) indexableUrls.push(expected)
  const h1 = (body.match(/<h1[\s>]/g) || []).length
  if (h1 !== 1 && !(h1 === 0 && H1_EXCEPTIONS.has(route))) fail(`${route}: ${h1} <h1> elements`)
  if (h1 === 0 && H1_EXCEPTIONS.has(route)) console.warn(`verify-seo: ${route} has no <h1> (owned by another lane; reported)`)
  if (text(body).length < 300) fail(`${route}: initial HTML has only ${text(body).length} characters of text`)
  const imgsNoAlt = (body.match(/<img(?![^>]*\balt=)[^>]*>/g) || []).length
  if (imgsNoAlt) fail(`${route}: ${imgsNoAlt} <img> without alt`)
  for (const s of FORBIDDEN) if (html.includes(s)) fail(`${route}: unsupported claim "${s}" present`)
  const headPart = html.slice(0, html.indexOf("</head>"))
  const metaText = [...headPart.matchAll(/<title>([^<]*)<\/title>|<meta [^>]*content="([^"]*)"|<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1] || m[2] || m[3] || "").join(" \n ")
  for (const re of META_FORBIDDEN) if (re.test(metaText)) fail(`${route}: metadata/JSON-LD contains unverified wording ${re}`)
  for (const f of html.match(/<form\b[^>]*>/g) || []) if (!/onsubmit="return false"/.test(f) || !/method="post"/.test(f)) fail(`${route}: prerendered <form> can submit natively: ${f.slice(0, 80)}`)
  for (const m of head.matchAll(/<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    let j; try { j = JSON.parse(m[1]) } catch (e) { fail(`${route}: JSON-LD does not parse: ${e.message}`); continue }
    const walkLd = (o) => {
      if (Array.isArray(o)) return o.forEach(walkLd)
      if (o && typeof o === "object") {
        if (o["@type"] && !ALLOWED_TYPES.has(o["@type"])) fail(`${route}: JSON-LD type ${o["@type"]} not allowed`)
        for (const k of Object.keys(o)) { if (FORBIDDEN_LD_KEYS.includes(k)) fail(`${route}: JSON-LD contains "${k}"`); walkLd(o[k]) }
      }
    }
    walkLd(j)
    if (j["@type"] === "Organization" || j["@type"] === "WebSite") {
      if (displayNameClaim.status !== "verified") fail(`${route}: ${j["@type"]} emitted while identity (C1) is unverified`)
      else if (j.name !== displayNameClaim.value) fail(`${route}: ${j["@type"]} name ${JSON.stringify(j.name)} is not the verified display name`)
      if ("legalName" in j && legalNameClaim?.status !== "verified") fail(`${route}: ${j["@type"]} carries legalName while it is unverified (C1)`)
      if (route !== "/") fail(`${route}: ${j["@type"]} belongs on the home page only`)
      if (j["@type"] === "Organization") {
        const ld = JSON.stringify(j)
        if (/24\/7|24 hours|00:00/.test(ld)) fail(`${route}: Organization JSON-LD must not carry 24/7 or 24-hour wording (support is not office hours)`)
        if (/postalCode|"geo"|latitude|longitude/.test(ld)) fail(`${route}: Organization JSON-LD carries postal code or coordinates that the owner did not approve`)
      }
    }
  }
  if (route.startsWith("/products/") && !/"@type":"Product"/.test(head)) fail(`${route}: Product JSON-LD missing`)
  if (route !== "/" && !/"@type":"BreadcrumbList"/.test(head)) fail(`${route}: BreadcrumbList missing`)
}
if (routes.length !== pages.length) fail(`prerendered ${pages.length} pages but registry has ${routes.length} routes`)
if (routes.filter((r) => r.startsWith("/products/")).length !== 18) fail("expected 18 product pages")

const sitemap = fs.readFileSync(path.join(out, "sitemap.xml"), "utf8")
if (!/^<\?xml version="1\.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">\n(  <url>\n    <loc>https:\/\/www\.jolumachineries\.com\/[^<&"']*<\/loc>\n  <\/url>\n)+<\/urlset>\n$/.test(sitemap)) fail("sitemap.xml is not well-formed")
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((x) => x[1])
if (new Set(locs).size !== locs.length) fail("sitemap has duplicate URLs")
if (JSON.stringify([...locs].sort()) !== JSON.stringify([...indexableUrls].sort())) fail(`sitemap != indexable pages (sitemap ${locs.length}, indexable ${indexableUrls.length})`)
if (sitemap !== buildSitemap(locs)) fail("sitemap differs from builder output")

const robots = fs.readFileSync(path.join(out, "robots.txt"), "utf8")
for (const [agent, rule] of [["Googlebot", "Allow"], ["Bingbot", "Allow"], ["OAI-SearchBot", "Allow"], ["ChatGPT-User", "Allow"], ["PerplexityBot", "Allow"], ["Claude-SearchBot", "Allow"], ["Claude-User", "Allow"], ["GPTBot", "Disallow"], ["Google-Extended", "Disallow"], ["ClaudeBot", "Disallow"], ["*", "Allow"]]) {
  if (!robots.includes(`User-agent: ${agent}\n${rule}: /\n`)) fail(`robots.txt: expected ${agent} ${rule}`)
}
if (!robots.includes(`Sitemap: ${ORIGIN}/sitemap.xml`)) fail("robots.txt: missing Sitemap line")

const nf = fs.readFileSync(path.join(out, "404.html"), "utf8")
if (!/<meta name="robots" content="noindex/.test(headOf(nf)) || /rel="canonical"/.test(headOf(nf))) fail("404.html must be noindex without canonical")
if (!/404/.test(text(bodyOf(nf)))) fail("404.html does not render the not-found page")

// Frontend-only release (VITE_FRONTEND_ONLY in client/.env.production): no enquiry form may be prerendered, and no success
// wording may appear, because no request can be sent.
if (/^VITE_FRONTEND_ONLY=true$/m.test(fs.existsSync(path.join(ROOT, ".env.production")) ? fs.readFileSync(path.join(ROOT, ".env.production"), "utf8") : "")) {
  for (const f of walk(out)) if (f.endsWith(".html")) {
    const t = fs.readFileSync(f, "utf8")
    if (/<form[\s>]/.test(t)) fail(`${path.relative(out, f)}: enquiry form prerendered in frontend-only mode`)
    if (/Quote request sent|Message sent|Visit request sent/.test(t)) fail(`${path.relative(out, f)}: submission success wording in frontend-only mode`)
  }
}
fs.rmSync(out, { recursive: true, force: true })
if (errors.length) {
  console.error(`verify-seo: ${errors.length} problem(s)`)
  for (const e of errors) console.error(` - ${e}`)
  if (process.env.GITHUB_ACTIONS) for (const e of errors.slice(0, 40)) console.log(`::error title=verify-seo::${e.replace(/%/g, "%25").replace(/\n/g, "%0A")}`)
  process.exit(1)
}
// RB-13: no downloadable document may ship (they carried unverified prices, specifications and addresses).
for (const base of [path.resolve("public"), path.resolve("dist"), out]) {
  if (!fs.existsSync(base)) continue
  for (const f of walk(base)) if (/\.(pdf|docx?|xlsx?|pptx?|csv|zip|rtf)$/i.test(f)) fail(`downloadable document shipped: ${path.relative(process.cwd(), f)}`)
}
console.log(`verify-seo: OK (${pages.length} pages, ${locs.length} sitemap URLs, preview build noindex)`)
