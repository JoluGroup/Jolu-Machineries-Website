// M2-CLAIMS-01 regression tests (node:test). Run: npm test
// The registry must be the only source of contact details, unsupported claims must never render, and only verified
// claims may reach metadata/structured data.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"
import { build } from "esbuild"
import React from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { MemoryRouter } from "react-router-dom"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

async function bundle(entry, name, extraDefine = {}) {
  const cache = path.join(ROOT, "node_modules/.cache")
  fs.mkdirSync(cache, { recursive: true })
  const outfile = path.join(cache, `${name}.mjs`)
  await build({
    entryPoints: [path.join(ROOT, entry)], outfile, bundle: true, format: "esm", platform: "node", jsx: "automatic",
    external: ["react", "react-dom", "react-dom/server", "react-router-dom", "react/jsx-runtime"],
    alias: { "@": path.join(ROOT, "src") }, mainFields: ["module", "main"], conditions: ["module", "import"],
    loader: { ".png": "dataurl", ".jpg": "dataurl", ".jpeg": "dataurl", ".webp": "dataurl", ".svg": "dataurl", ".json": "json", ".css": "empty" },
    define: { "import.meta.env.BASE_URL": '"/"', "import.meta.env.DEV": "false", "import.meta.env.VITE_API_BASE": '""', ...extraDefine }, logLevel: "silent",
  })
  return import(pathToFileURL(outfile).href + "?t=" + Date.now())
}

const render = (Comp) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Comp)))
const reg = await bundle("src/config/business.ts", "claims-registry")

// Wording that must never reach customers (or the client bundle) while its claim is unsupported. Case-insensitive.
const FORBIDDEN = [
  "facebook.com/search", "leading distributors", "premier dealer", "trusted partner", "trusted dealer",
  "Trusted Agricultural Partner", "global leader in agricultural technology", "Genuine OEM", "Genuine Spare Parts",
  "genuine spare parts", "authentic Zoomlion", "In Stock", "Low Stock", "Best Seller", "New Arrival", " reviews)",
  "Faith Yegon", "Geoffrey Bosire", "John Ouma", "FILE_ID_",
]
const forbiddenIn = (text) => FORBIDDEN.filter((f) => text.toLowerCase().includes(f.toLowerCase()))

test("every claim has an id, owner item C1-C20, a valid status and a recorded source", () => {
  assert.ok(reg.ALL_CLAIMS.length >= 25)
  const ids = new Set()
  for (const c of reg.ALL_CLAIMS) {
    assert.ok(c.id && !ids.has(c.id), `duplicate or missing id ${c.id}`); ids.add(c.id)
    assert.match(c.ownerItem, /^C(20|1[0-9]|[1-9])(\/C(20|1[0-9]|[1-9]))?$/, c.id)
    assert.ok(["verified", "pending", "unsupported"].includes(c.status), c.id)
    assert.ok(c.source && c.source.length > 3, `${c.id} has no source`)
  }
  // Every owner item C1-C19 is represented.
  const items = new Set(reg.ALL_CLAIMS.flatMap((c) => c.ownerItem.split("/")))
  for (let i = 1; i <= 19; i++) assert.ok(items.has(`C${i}`), `C${i} missing from registry`)
})

test("only owner-approved claims are verified (M2-INTEG-02 brand; M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01 business information)", () => {
  assert.deepEqual(reg.ALL_CLAIMS.filter((c) => c.status === "verified").map((c) => c.id).sort(), [
    "identity.legalName", "identity.displayName",
    "phone.primary", "phone.secondary", "phone.afterSales", "email.general",
    "location.nairobi", "location.nakuru", "location.migori", "location.hours",
    "social.instagram", "social.tiktok", "social.facebook", "service.247", "stats.homepage",
  ].sort())
  assert.equal(reg.identity.displayName.value, "JOLU MACHINERIES")
  assert.match(reg.identity.displayName.source, /Owner directive M2-INTEG-02/)
  assert.equal(reg.identity.legalName.value, "Jolu Agricultural & Construction Machineries")
  // Every owner-approved claim records the approval it rests on.
  for (const c of reg.ALL_CLAIMS.filter((c) => c.status === "verified" && c.id !== "identity.displayName" && c.id !== "stats.homepage")) assert.match(c.source, /Owner approval 2026-12-13/, c.id)
  assert.match(reg.stats.homepage.source, /Owner confirmation 2026-12-22/)
  // Not approved by the owner: stay pending or withheld.
  assert.equal(reg.identity.groupName.status, "pending")
  assert.equal(reg.emails.gmail.status, "unsupported")
  assert.equal(reg.emails.group.status, "unsupported")
})

test("visible(): verified and pending shown, unsupported never; forStructuredData(): verified only", () => {
  const mk = (status) => ({ id: "x", ownerItem: "C1", status, value: "v", source: "test" })
  assert.equal(reg.visible(mk("verified")), "v")
  assert.equal(reg.visible(mk("pending")), "v")
  assert.equal(reg.visible(mk("unsupported")), undefined)
  assert.equal(reg.forStructuredData(mk("verified")), "v")
  assert.equal(reg.forStructuredData(mk("pending")), undefined)
  assert.equal(reg.forStructuredData(mk("unsupported")), undefined)
  // Only verified claims are eligible for structured data.
  for (const c of reg.ALL_CLAIMS.filter((c) => c.status !== "verified")) assert.equal(reg.forStructuredData(c), undefined, c.id)
})

test("strict mode (VITE_CLAIMS_STRICT=true) hides pending claims from visible content too", async () => {
  const strict = await bundle("src/config/business.ts", "claims-registry-strict", { "import.meta.env.VITE_CLAIMS_STRICT": '"true"' })
  assert.equal(strict.STRICT, true)
  assert.equal(strict.visible(strict.stats.experience), undefined, "a pending claim is hidden in strict mode")
  assert.equal(strict.visible(strict.stats.homepage)?.length, 3, "the owner-verified hero figures are shown in strict mode")
  assert.equal(strict.visible(strict.phones.primary)?.e164, "+254705038679", "a verified claim is still shown in strict mode")
    assert.equal(reg.STRICT, false)
})

test("owner decisions resolved the earlier conflicts: one Migori office, one public email, unapproved values withheld", () => {
  assert.equal(reg.locations.migori.value.address, "Near KENGAS")
  assert.equal(reg.emails.general.value, "info@jolumachineries.com")
  assert.equal(reg.emails.gmail.value, "")
  assert.equal(reg.emails.group.value, "")
  assert.equal("nakuruKfa" in reg.locations, false, "the KFA Building location is removed from Machineries")
  assert.equal("migoriFloating" in reg.locations, false)
  assert.equal("contactSummary" in reg.locations, false)
  assert.equal(reg.social.facebook.value, "https://www.facebook.com/jolumachineries/")
  assert.equal(reg.testimonials.status, "unsupported")
  assert.equal(reg.spareParts.stockBadges.status, "unsupported")
  assert.equal(reg.manufacturer.relationship.status, "unsupported")
  assert.deepEqual(reg.stats.homepage.value.map((s) => s.target), [500, 5, 480])
  assert.equal(reg.stats.homepage.status, "verified", "owner confirmed the hero figures on 2026-12-22")
  assert.equal(reg.stats.experience.status, "pending", "the 5+ Years wording (C11) was not part of that confirmation")
})

test("no phone number, email address, wa.me or tel: literal exists outside the registry", () => {
  const files = []
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(tsx?|jsx?)$/.test(e.name)) files.push(f) } }
  walk(path.join(ROOT, "src"))
  const offenders = []
  for (const f of files) {
    const rel = path.relative(ROOT, f)
    if (rel === path.join("src", "config", "business.ts")) continue
    const src = fs.readFileSync(f, "utf8")
    const hits = [
      ...src.matchAll(/(\+?254|\b0)[ -]?7\d{2}[ -]?\d{3}[ -]?\d{3}/g),
      ...src.matchAll(/[A-Za-z0-9._%+-]+@(?!example\.)[a-z0-9-]+\.[a-z.]{2,}/g),
      ...src.matchAll(/wa\.me\/\d+|tel:\+?\d+/g),
    ].map((m) => m[0])
    if (hits.length) offenders.push(`${rel}: ${[...new Set(hits)].join(", ")}`)
  }
  assert.deepEqual(offenders, [])
})

test("<AboutSection> renders no testimonials, no superlative manufacturer wording and no OEM claims", async () => {
  const { default: About } = await bundle("src/components/AboutSection.tsx", "claims-about")
  const html = render(About)
  assert.deepEqual(forbiddenIn(html), [], "AboutSection")
  assert.ok(html.includes("supplies Zoomlion tractors, harvesters and farm implements"), "neutral description present")
  assert.ok(html.includes("5+ Years Experience"), "experience card still rendered from the registry")
  assert.ok(html.includes("24/7 Customer Support"), "verified 24/7 customer support card shown")
  assert.ok(!/<svg[^>]*text-yellow-400/.test(html), "no star ratings rendered")
})

test("<Footer> renders registry contacts, no Facebook search link and the neutral description", async () => {
  const { default: Footer } = await bundle("src/components/Footer.tsx", "claims-footer")
  const html = render(Footer)
  assert.deepEqual(forbiddenIn(html), [], "Footer")
  for (const s of ["+254 705 038 679", "info@jolumachineries.com", "+254 721 700 393", "Rongo/Migori — Office", "Near KENGAS", "Nairobi — Head Office", "Thome, Nairobi", "Nakuru — Showroom", "opposite Nakuru Athletics Club, next to Evans Hospital", "+254 743 682 700", "tel:+254705038679", "https://wa.me/254705038679", "instagram.com/jolu_machineries", "tiktok.com/@jolumachineries", "facebook.com/jolumachineries"]) assert.ok(html.includes(s), `Footer lost ${s}`)
  for (const s of ["Quickfill", "KFA Building", "Near KENGAS Rongo"]) assert.ok(!html.includes(s), `Footer still shows ${s}`)
  assert.ok(html.includes(reg.manufacturer.neutralDescription))
  assert.ok(!/href="(undefined|)"/.test(html), "no empty or undefined hrefs")
})

test("<SparePartsSection> shows 'Ask for availability' instead of hard-coded stock levels", async () => {
  const { default: Parts } = await bundle("src/components/SparePartsSection.tsx", "claims-parts")
  const html = render(Parts)
  assert.deepEqual(forbiddenIn(html), [], "SparePartsSection")
  assert.ok((html.match(/Ask for availability/g) || []).length >= 1)
})

test("<FloatingContact> and <Header> keep their previously published values via the registry", async () => {
  const { default: Header } = await bundle("src/components/Header.tsx", "claims-header")
  const h = render(Header)
  assert.ok(h.replace(/<[^>]+>/g, "").includes("+254 705 038 679 | +254 743 682 700"), "header phone line in international format")
  assert.ok(h.includes("info@jolumachineries.com"))
  const src = fs.readFileSync(path.join(ROOT, "src/components/FloatingContact.tsx"), "utf8")
  assert.match(src, /visibleOffices\(\)/, "floating contact lists the registry offices")
  assert.match(src, /waHref\(visible\(phones\.primary\)\)/)
})

test("no unsupported wording anywhere in client source shipped to the browser (src/**, excluding comments)", () => {
  const files = []
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(tsx?|jsx?|json)$/.test(e.name)) files.push(f) } }
  walk(path.join(ROOT, "src"))
  const offenders = []
  for (const f of files) {
    const code = fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1")
    const hits = forbiddenIn(code)
    if (hits.length) offenders.push(`${path.relative(ROOT, f)}: ${hits.join(", ")}`)
  }
  assert.deepEqual(offenders, [])
  // Unsupported claims carry no value, so withheld wording cannot be bundled through the registry.
  for (const c of reg.ALL_CLAIMS.filter((c) => c.status === "unsupported")) {
    assert.ok(c.value === "" || (Array.isArray(c.value) && c.value.length === 0), `${c.id} still carries a value`)
  }
})

test("<Hero>, <ProductsSection> and <News> render no unsupported claims (ratings, reviews, sales badges, trusted/genuine wording)", async () => {
  for (const [entry, name] of [["src/components/Hero.tsx", "claims-hero"], ["src/components/ProductsSection.tsx", "claims-products"], ["src/pages/News.tsx", "claims-news"]]) {
    const { default: Comp } = await bundle(entry, name)
    const html = render(Comp)
    assert.deepEqual(forbiddenIn(html), [], entry)
    assert.ok(!/text-yellow-400/.test(html), `${entry}: no star ratings`)
  }
})

test("strict mode degrades gracefully: no undefined or empty links, no empty contact rows", async () => {
  const strict = { "import.meta.env.VITE_CLAIMS_STRICT": '"true"' }
  for (const [entry, name] of [
    ["src/components/Header.tsx", "strict-header"], ["src/components/Footer.tsx", "strict-footer"], ["src/components/Hero.tsx", "strict-hero"],
    ["src/components/FloatingContact.tsx", "strict-floating"], ["src/components/ContactSection.tsx", "strict-contact"], ["src/pages/Careers.tsx", "strict-careers"],
    ["src/pages/News.tsx", "strict-news"], ["src/pages/Mud4Fun.tsx", "strict-mud4fun"], ["src/pages/NakuruLaunch.tsx", "strict-nakuru"],
    ["src/pages/ProductDetail.tsx", "strict-product"], ["src/pages/UsedTractors.tsx", "strict-used"],
  ]) {
    const { default: Comp } = await bundle(entry, name, strict)
    const html = render(Comp)
    assert.doesNotMatch(html, /href="(undefined|null|)[?"]/, `${entry}: undefined/empty href`)
    assert.doesNotMatch(html, /(mailto|tel):(undefined)?[?"]|wa\.me\/undefined/, `${entry}: empty contact link`)
    assert.doesNotMatch(html, /<a(?=[\s>])(?![^>]*\shref=)[^>]*>/, `${entry}: anchor without href`)
    for (const s of ["within 24 hours", "KFA Building", "Quickfill", "jolumachineries@gmail.com", "info@jolugroup.com"]) assert.ok(!html.includes(s), `${entry}: pending or withheld ${s} shown in strict mode`)
  }
})

test("default (non-strict) links are byte-identical to the previously published ones", async () => {
  const { default: Hero } = await bundle("src/components/Hero.tsx", "links-hero")
  assert.ok(render(Hero).includes('href="https://wa.me/254705038679?text=Hello%20Jolu%20Machineries%2C%20I%20would%20like%20to%20inquire%20about%20your%20machinery%20fleet."'))
  assert.equal(reg.mailHref(reg.emails.general.value, "Application for Director - Operations & Head of Operations"),
    "mailto:info@jolumachineries.com?subject=Application%20for%20Director%20-%20Operations%20%26%20Head%20of%20Operations")
  assert.equal(reg.mailHref([reg.emails.general.value, reg.visible(reg.emails.gmail)], " Inquiry - Jolu Machineries"),
    "mailto:info@jolumachineries.com?subject=%20Inquiry%20-%20Jolu%20Machineries", "the unapproved Gmail address is dropped from the News mailto")
  assert.equal(reg.mailHref([undefined, undefined]), undefined)
  assert.equal(reg.waHref(undefined, "x"), undefined)
})

test("M2-CLAIMS-02: production builds hide every pending claim (prerender and client bundle share VITE_DEPLOY_ENV)", async () => {
  const prod = { "import.meta.env.VITE_DEPLOY_ENV": '"production"' }
  const regProd = await bundle("src/config/business.ts", "claims-registry-prod", prod)
  assert.equal(regProd.DEPLOY_ENV, "production")
  assert.equal(regProd.STRICT, true, "strict is forced in production, with no opt-out")
  for (const c of regProd.ALL_CLAIMS.filter((c) => c.status === "pending")) assert.equal(regProd.visible(c), undefined, c.id)
  assert.equal(regProd.visible(regProd.identity.displayName), "JOLU MACHINERIES", "verified brand still shown")
  for (const c of regProd.ALL_CLAIMS.filter((c) => c.status === "verified")) assert.notEqual(regProd.visible(c), undefined, `${c.id} verified but hidden in production`)
  const regPreview = await bundle("src/config/business.ts", "claims-registry-preview", { "import.meta.env.VITE_DEPLOY_ENV": '"preview"' })
  assert.equal(regPreview.STRICT, false, "previews show pending values for owner review")
  for (const [entry, name] of [["src/components/Footer.tsx", "prod-footer"], ["src/components/Header.tsx", "prod-header"], ["src/components/Hero.tsx", "prod-hero"], ["src/components/AboutSection.tsx", "prod-about"], ["src/pages/KTNInterview.tsx", "prod-ktn"], ["src/pages/News.tsx", "prod-news"], ["src/components/ContactSection.tsx", "prod-contact"]]) {
    const { default: Comp } = await bundle(entry, name, prod)
    const html = render(Comp)
    for (const s of ["24/7 Support", "within 24 hours", "feature on KTN", "Richard Nyango", "Faith Cherotich", "Equity Bank Representative", "Key Client Testimonial", "Head Office – Thome", "Thome, Nairobi, Kenya", "KFA Building", "Quickfill", "jolumachineries@gmail.com", "info@jolugroup.com", "Near KENGAS Rongo"]) assert.ok(!html.includes(s), `${entry}: pending "${s}" visible in production`)
    assert.doesNotMatch(html, /href="(undefined|null|)[?"]/, `${entry}: broken link in production`)
  }
  const src = fs.readFileSync(path.join(ROOT, "vite.config.ts"), "utf8") + fs.readFileSync(path.join(ROOT, "scripts/prerender.mjs"), "utf8")
  assert.match(src, /if \(process\.env\.VERCEL_ENV === "production"\) process\.env\.VITE_DEPLOY_ENV = "production"/, "Vercel production always builds strict")
  assert.match(src, /process\.env\.VITE_DEPLOY_ENV = process\.env\.VERCEL_ENV/)
  assert.match(src, /env\.VITE_DEPLOY_ENV = deployEnv/)
})

test("KTN wording is registry-governed and neutral: no 'exclusive', shown only while the claim is visible", async () => {
  const src = fs.readFileSync(path.join(ROOT, "src/pages/KTNInterview.tsx"), "utf8")
  assert.doesNotMatch(src, /exclusive/i)
  assert.match(src, /visible\(media\.ktnFeature\)/)
  assert.doesNotMatch(reg.media.ktnFeature.value, /exclusive/i)
  const { default: Ktn } = await bundle("src/pages/KTNInterview.tsx", "preview-ktn", { "import.meta.env.VITE_DEPLOY_ENV": '"preview"' })
  assert.ok(render(Ktn).includes("Watch our feature on KTN"))
})

test("M2-CLAIMS-FINAL-01 / M2-PRIVACY-HARDEN-01: newsletter offers stay unsupported and the footer renders no newsletter invitation", async () => {
  assert.equal(reg.marketing.newsletterOffers.status, "unsupported")
  const { default: Footer } = await bundle("src/components/Footer.tsx", "footer-offers-preview", { "import.meta.env.VITE_DEPLOY_ENV": '"preview"' })
  const html = render(Footer)
  assert.ok(!/exclusive offers/i.test(html), "no offers promised while unsupported, even in previews")
  assert.ok(!/newsletter|subscribe|stay updated|farming tips|type="email"/i.test(html), "no newsletter invitation or email field while collection is disabled")
  assert.ok(/Follow Us/.test(html), "social links heading remains")
})

// ---------------------------------------------------------------- M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01 (RB-04)
const PROD = { "import.meta.env.VITE_DEPLOY_ENV": '"production"' }

test("RB-04 production rendering: every owner-approved contact, office, hours and social value reaches production, consistently", async () => {
  for (const [entry, name] of [["src/components/Footer.tsx", "rb04-footer"], ["src/components/Header.tsx", "rb04-header"], ["src/components/ContactSection.tsx", "rb04-contact"], ["src/components/FloatingContact.tsx", "rb04-floating"], ["src/components/AboutSection.tsx", "rb04-about"]]) {
    const { default: Comp } = await bundle(entry, name, PROD)
    const html = render(Comp)
    assert.doesNotMatch(html, /href="(undefined|null|)[?"]/, `${entry}: broken link`)
    // No local-format, outdated or unapproved variants anywhere.
    for (const s of ["0705 038 679", "0743 682 700", "0721 700 393", "Quickfill", "KFA Building", "Near KENGAS Rongo", "Main Office", "jolumachineries@gmail.com", "info@jolugroup.com"]) assert.ok(!html.includes(s), `${entry}: unapproved or outdated "${s}" in production`)
  }
  const { default: Footer } = await bundle("src/components/Footer.tsx", "rb04-footer2", PROD)
  const f = render(Footer)
  for (const s of ["+254 705 038 679", "+254 743 682 700", "+254 721 700 393", "info@jolumachineries.com", "Nairobi — Head Office", "Nakuru — Showroom", "Rongo/Migori — Office"]) assert.ok(f.includes(s), `production footer lacks ${s}`)
  const { default: Contact } = await bundle("src/components/ContactSection.tsx", "rb04-contact2", PROD)
  const c = render(Contact)
  assert.ok(c.includes("Office Hours") && c.includes("Mon–Fri: 9:00 AM – 6:00 PM") && c.includes("Sat: 9:00 AM – 1:00 PM") && c.includes("Sun: Closed"))
  assert.ok(!c.includes("Business Hours"))
  assert.equal((c.match(/24\/7 Customer Support/g) || []).length, 1, "24/7 support is shown once, as its own card")
  assert.ok(!/<ul[^>]*>(?:(?!<\/ul>).)*<div/s.test(c), "no <div> is nested directly inside a <ul> in the contact section")
  assert.ok(!/<iframe/.test(c) && !/Show map/.test(c), "no map is rendered until its destination is verified")
  assert.ok(!c.includes("wa.me/254743682700"), "WhatsApp uses the approved primary number only")
})

test("RB-04 office hours and 24/7 support are distinct claims: hours never say 24/7, the support claim carries no hours", () => {
  const hours = reg.locations.hours.value
  assert.equal(hours.length, 3)
  for (const r of hours) assert.doesNotMatch(JSON.stringify(r), /24\/7|24 hours|round-the-clock/i)
  assert.deepEqual(hours.filter((r) => r.opens).map((r) => [r.label, r.opens, r.closes]), [["Mon–Fri", "09:00", "18:00"], ["Sat", "09:00", "13:00"]])
  assert.equal(hours.find((r) => r.label === "Sun").opens, undefined)
  assert.match(reg.service.support247.value, /customer support/i)
  assert.equal(reg.service.support247.status, "verified")
})

test("RB-04 public contact links are well formed and come from the registry", () => {
  const p = reg.phones
  for (const c of [p.primary, p.secondary, p.afterSales]) {
    assert.match(c.value.e164, /^\+2547\d{8}$/)
    assert.match(c.value.display, /^\+254 7\d{2} \d{3} \d{3}$/)
    assert.equal(c.value.display.replace(/\s/g, ""), c.value.e164)
    assert.equal(reg.telHref(c.value), `tel:${c.value.e164}`)
  }
  assert.equal(reg.waHref(p.primary.value), "https://wa.me/254705038679")
  assert.equal(reg.waHref(p.secondary.value), undefined, "WhatsApp is the primary number only")
  assert.equal(reg.waHref(p.afterSales.value), undefined)
  assert.equal(reg.mailHref(reg.emails.general.value), "mailto:info@jolumachineries.com")
  for (const [c, host] of [[reg.social.instagram, "www.instagram.com"], [reg.social.tiktok, "www.tiktok.com"], [reg.social.facebook, "www.facebook.com"]]) {
    const u = new URL(c.value)
    assert.equal(u.protocol, "https:"); assert.equal(u.hostname, host); assert.equal(c.status, "verified")
  }
})

test("RB-04 structured data is generated only from verified claims and matches the registry exactly", async () => {
  const sd = await bundle("src/seo/structured-data.ts", "rb04-structured-data", PROD)
  const [org, site] = sd.siteEntities()
  assert.equal(org["@type"], "Organization"); assert.equal(site["@type"], "WebSite")
  assert.equal(org.name, reg.identity.displayName.value)
  assert.equal(org.legalName, reg.identity.legalName.value)
  assert.equal(org.telephone, reg.phones.primary.value.e164)
  assert.equal(org.email, reg.emails.general.value)
  assert.deepEqual(org.sameAs, [reg.social.facebook.value, reg.social.instagram.value, reg.social.tiktok.value])
  assert.deepEqual(org.location.map((l) => l.name), reg.officeLocations.map((c) => reg.officeTitle(c.value)))
  for (const [i, c] of reg.officeLocations.entries()) {
    const l = org.location[i], v = c.value
    assert.deepEqual(Object.keys(l.address).sort(), ["@type", "addressCountry", "addressLocality", ...(v.region ? ["addressRegion"] : []), "streetAddress"].sort())
    assert.equal(l.address.streetAddress, v.address); assert.equal(l.address.addressLocality, v.locality)
    assert.equal(l.openingHoursSpecification.length, 2)
  }
  const json = JSON.stringify([org, site])
  assert.doesNotMatch(json, /24\/7|24 hours|00:00|round-the-clock|postalCode|"geo"|latitude|longitude|gmail|jolugroup|KFA|Quickfill|254743682700|254721700393/i)
  // The WebSite entity carries no contact data.
  assert.deepEqual(Object.keys(site).sort(), ["@context", "@type", "name", "url"])
  // A pending claim never reaches structured data.
  const withPending = await bundle("src/config/business.ts", "rb04-reg-pending", PROD)
  for (const c of withPending.ALL_CLAIMS.filter((c) => c.status !== "verified")) assert.equal(withPending.forStructuredData(c), undefined, c.id)
})

test("RB-04 the internal test recipient is never in source, tests, generated output or structured data (exact value supplied at run time only)", () => {
  // The recipient is deliberately NOT written anywhere in the repository. To check an exact value, export it for this run:
  //   JOLU_INTERNAL_TEST_RECIPIENT='<address>' npm test
  const secret = process.env.JOLU_INTERNAL_TEST_RECIPIENT
  // Structural guard that needs no secret: the registry has exactly one public email and it is the enquiry address.
  assert.deepEqual(reg.ALL_CLAIMS.filter((c) => c.status !== "unsupported" && /[A-Za-z0-9._%+-]+@[a-z0-9-]+\.[a-z.]{2,}/i.test(JSON.stringify(c.value))).map((c) => c.id), ["email.general"])
  if (!secret) return
  const roots = [path.join(ROOT, "src"), path.join(ROOT, "public"), path.join(ROOT, "tests"), path.join(ROOT, "dist"), path.join(ROOT, "..", "server"), path.join(ROOT, "..", "docs"), path.join(ROOT, "..", ".github")]
  const hits = []
  const walk = (d) => { if (!fs.existsSync(d) || /node_modules|[\\/]\.git$/.test(d)) return; for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== "node_modules") walk(f) } else if (!/\.(png|jpe?g|webp|gif|ico|pdf|woff2?)$/i.test(e.name) && fs.statSync(f).size < 5e6 && fs.readFileSync(f, "utf8").toLowerCase().includes(secret.toLowerCase())) hits.push(path.relative(ROOT, f)) } }
  for (const r of roots) walk(r)
  assert.deepEqual(hits, [], "the internal test recipient was found in the repository or generated output")
})
