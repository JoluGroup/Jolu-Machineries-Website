// M2-FRONTEND-PRODUCTION-RELEASE-01: frontend-only release mode. No enquiry request may be sent, no form may be offered,
// no success message may appear, and the approved direct channels carry the product context. The API implementation and its
// production validation are unchanged when the flag is off.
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
    define: { "import.meta.env.BASE_URL": '"/"', "import.meta.env.DEV": "false", ...extraDefine }, logLevel: "silent",
  })
  return import(pathToFileURL(outfile).href + "?t=" + Date.now())
}
const render = (Comp, props) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Comp, props)))
const FO = { "import.meta.env.VITE_DEPLOY_ENV": '"production"', "import.meta.env.VITE_FRONTEND_ONLY": '"true"', "import.meta.env.VITE_API_BASE": '"https://api.example.test"' }
const LIVE = { "import.meta.env.VITE_DEPLOY_ENV": '"production"', "import.meta.env.VITE_API_BASE": '"https://api.example.test"' }

test("the flag is parsed strictly and the release configuration enables it without an API origin", () => {
  const env = fs.readFileSync(path.join(ROOT, ".env.production"), "utf8")
  assert.match(env, /^VITE_FRONTEND_ONLY=true$/m)
  assert.doesNotMatch(env, /VITE_API_BASE/)
})

test("frontend-only: API_BASE is null even when an API origin is configured, and send() performs no request", async () => {
  const api = await bundle("src/lib/api.ts", "fo-api", FO)
  assert.equal(api.API_BASE, null)
  let called = 0
  const outcome = await api.send("/api/quotes", { name: "x" }, { fetchImpl: async () => { called++; return new Response("{}") } })
  assert.equal(outcome.kind, "misconfigured")
  assert.equal(called, 0, "no request may leave the browser in frontend-only mode")
  for (const m of ["contact", "quote", "schedule", "subscribe"]) assert.equal((await api.api[m]({}, { fetchImpl: async () => { called++; return new Response("{}") } })).kind, "misconfigured")
  assert.equal(called, 0)
})

test("flag off: the API client still honours a valid origin (backend activation is unchanged)", async () => {
  const api = await bundle("src/lib/api.ts", "fo-api-live", LIVE)
  assert.equal(api.API_BASE, "https://api.example.test")
})

test("build guard: frontend-only production builds need no API origin; without the flag production still fails closed", async () => {
  const g = await bundle("src/lib/api-base-guard.ts", "fo-guard")
  assert.deepEqual(g.checkApiBaseForBuild(undefined, "production", true), { ok: true, fatal: false })
  assert.equal(g.checkApiBaseForBuild(undefined, "production", false).fatal, true)
  assert.equal(g.checkApiBaseForBuild(undefined, "production").fatal, true)
  assert.equal(g.checkApiBaseForBuild("https://api.example.test", "production", true).fatal, false)
  const rm = await bundle("src/lib/release-mode.ts", "fo-mode")
  assert.deepEqual(["true", " TRUE ", "1", "", undefined, "false", "yes"].map(rm.isFrontendOnly), [true, true, false, false, false, false, false])
})

for (const [entry, label] of [["src/pages/GetQuote.tsx", "quote page"], ["src/pages/ScheduleVisit.tsx", "schedule page"], ["src/components/ContactSection.tsx", "contact section"]]) {
  test(`frontend-only: the ${label} offers no form, no success wording, and the approved direct channels`, async () => {
    const { default: C } = await bundle(entry, `fo-${path.basename(entry)}`, FO)
    const html = render(C)
    assert.doesNotMatch(html, /<form/i, "no submission form")
    assert.doesNotMatch(html, /<input|<textarea|type="submit"/i)
    assert.doesNotMatch(html, /Quote request sent|Message sent|Thank you|has been received|We have received/i, "no success claim")
    assert.match(html, /Message or call (our team|us)/)
    assert.match(html, /href="https:\/\/wa\.me\/254705038679\?text=/)
    assert.match(html, /href="tel:\+254705038679"/)
    assert.match(html, /href="mailto:info@jolumachineries\.com\?subject=/)
    assert.match(html, /href="tel:\+254743682700"/)
    assert.match(html, /href="tel:\+254721700393"/)
  })
}

test("frontend-only: the direct-enquiry panel carries the product context into WhatsApp and email", async () => {
  const { default: D } = await bundle("src/components/DirectEnquiry.tsx", "fo-direct", FO)
  const html = render(D, { purpose: "request a quote", product: "Zoomlion RK504-A Disc Plough", idPrefix: "t" })
  const wa = decodeURIComponent(html.match(/href="(https:\/\/wa\.me\/254705038679\?text=[^"]+)"/)[1].replaceAll("&amp;", "&"))
  assert.match(wa, /request a quote for: Zoomlion RK504-A Disc Plough/)
  assert.match(html, /mailto:info@jolumachineries\.com\?subject=request%20a%20quote%20-%20Zoomlion%20RK504-A%20Disc%20Plough&amp;body=/)
  assert.ok(!html.includes("wa.me/254743682700"), "WhatsApp uses the primary number only")
})

test("frontend-only: special characters in the product name are encoded, and the title level follows the host page", async () => {
  const { default: D } = await bundle("src/components/DirectEnquiry.tsx", "fo-direct2", FO)
  const html = render(D, { purpose: "request a quote", product: 'A&B +Plough "X"', idPrefix: "t2", headingLevel: 3 })
  const wa = html.match(/href="(https:\/\/wa\.me\/254705038679\?text=[^"]+)"/)[1].replaceAll("&amp;", "&")
  assert.equal(new URL(wa).searchParams.get("text").includes('A&B +Plough "X"'), true)
  assert.match(html, /<h3 id="t2-direct-heading"/)
  assert.match(render(D, { purpose: "x", idPrefix: "t3" }), /<h2 id="t3-direct-heading"/)
})

test("flag off: the forms are still offered (the automated path is preserved for backend activation)", async () => {
  for (const entry of ["src/pages/GetQuote.tsx", "src/pages/ScheduleVisit.tsx", "src/components/ContactSection.tsx"]) {
    const { default: C } = await bundle(entry, `live-${path.basename(entry)}`, LIVE)
    assert.match(render(C), /<form/i, entry)
  }
})

test("the quote drawer swaps its form for the direct-enquiry panel under the flag", () => {
  const s = fs.readFileSync(path.join(ROOT, "src/components/QuoteDrawer.tsx"), "utf8")
  assert.match(s, /FRONTEND_ONLY \? \(\s*<DirectEnquiry purpose="request a quote" product=\{product\?\.name \?\? null\}/)
})

test("no other module calls the backend directly (every request goes through lib/api.ts)", () => {
  const offenders = []
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f) : /\.(tsx?)$/.test(e.name) && f.endsWith(path.join("lib", "api.ts")) === false && /\bfetch\(|XMLHttpRequest|sendBeacon|onrender\.com/.test(fs.readFileSync(f, "utf8")) && offenders.push(path.relative(ROOT, f)) } }
  walk(path.join(ROOT, "src"))
  assert.deepEqual(offenders, [])
})

test("production hero shows the owner-verified figures in one populated container and keeps its actions", async () => {
  const { default: H } = await bundle("src/components/Hero.tsx", "fo-hero", FO)
  const html = render(H)
  for (const l of ["Tractors Sold", "Years Experience", "Happy Customers"]) assert.match(html, new RegExp(l))
  assert.equal((html.match(/backdrop-blur-md rounded-2xl p-3 sm:p-6 border border-primary-glow\/25/g) || []).length, 1, "exactly one stats frame, populated")
  assert.match(html, /Browse Machinery Fleet/)
  assert.match(html, /href="https:\/\/wa\.me\/254705038679/)
})

test("the enquiry panel offers machine categories only and promises no response time or backend status", async () => {
  const { default: D } = await bundle("src/components/DirectEnquiry.tsx", "fo-direct3", FO)
  const html = render(D, { purpose: "request a quote", idPrefix: "t4" })
  assert.doesNotMatch(html, /not available|unavailable|offline|within \d+ hours|guarantee|backend/i)
  assert.match(html, /Verified|Nairobi — Head Office/)
  assert.match(html, /Mon–Fri: 9:00 AM – 6:00 PM/)
})
