// RB-11 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01) regression tests for /used-tractors.
// The machine's model identity is in conflict (RK754-A against RX754-A) and its specifications are unverified, so the page
// must carry neutral wording and no specification values until supplier documentation or the identification plate settles it.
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
const PROD = { "import.meta.env.VITE_DEPLOY_ENV": '"production"' }
const PREVIEW = { "import.meta.env.VITE_DEPLOY_ENV": '"preview"' }

// Conflicting model identities, in any spacing or case (RK 754-A, rx754a, ...).
const MODEL_ID = /r[kx][\s_-]?754/i
// Specification wording that used to be hard-coded on this page and has no verified source.
const SPEC_WORDS = [/\b75\s?hp\b/i, /12F\s?\+\s?12R/i, /3,?200\s?kg/i, /4000\s?[×x]\s?1800/i, /2200\s?mm/i, /540\s?\/\s?1000/i, /\b400\s?mm\b/i,
  /Class II/i, /wheelbase/i, /PTO/i, /horse\s?power/i, /number of gears/i, /four-cylinder/i, /fuel[- ]efficient/i, /hydraulic/i, /ground clearance/i, /high torque/i]

for (const [mode, define] of [["production", PROD], ["preview", PREVIEW]]) {
  test(`/used-tractors (${mode}): neutral wording, no model identifier, no specification values`, async () => {
    const { default: Page } = await bundle("src/pages/UsedTractors.tsx", `used-page-${mode}`, define)
    const html = render(Page)
    assert.match(html, /<h1[^>]*>\s*Slightly Used Zoomlion Tractor with Plough\s*<\/h1>/)
    assert.doesNotMatch(html, MODEL_ID, "a model identifier is visible")
    for (const re of SPEC_WORDS) assert.doesNotMatch(html, re, `unverified specification wording ${re} is visible`)
    assert.match(html, /being confirmed from supplier documentation/)
    assert.doesNotMatch(html, /<table/i, "no specification table")
    // Alt text is neutral, and every image has one.
    const alts = [...html.matchAll(/<img[^>]*\balt="([^"]*)"/g)].map((m) => m[1]).filter((a) => /tractor|r[kx]/i.test(a))
    assert.ok(alts.length >= 10, `expected hero + 9 gallery photos with alt text, found ${alts.length}`)
    for (const a of alts) assert.match(a, /Slightly used Zoomlion tractor with plough/, `unexpected alt text: ${a}`)
  })
}

test("/used-tractors keeps its route, photographs and commercial enquiry pathways", async () => {
  // Rendered in preview mode so the WhatsApp control is present whether or not the contact claims are verified yet;
  // the verified production contact rendering is covered by claims-registry.test.mjs.
  const { default: Page } = await bundle("src/pages/UsedTractors.tsx", "used-page-paths", PREVIEW)
  const html = render(Page)
  assert.ok((html.match(/Request a Quote/g) || []).length >= 2, "quote buttons remain")
  assert.ok(/href="https:\/\/wa\.me\/\d+"/.test(html), "WhatsApp pathway remains")
  const route = fs.readFileSync(path.join(ROOT, "src/routeTable.tsx"), "utf8")
  assert.match(route, /path: "\/used-tractors", page: UsedTractors/)
  for (let i = 1; i <= 9; i++) assert.ok(fs.existsSync(path.join(ROOT, `public/lovable-uploads/used/used-tractor-${i}.jpeg`)), `photo ${i} missing`)
})

test("SEO title, description and structured data describe the neutral listing and carry no model identifier", async () => {
  const seo = await bundle("src/seo/routes.ts", "used-seo-routes", PROD)
  const meta = seo.STATIC_ROUTES.find((r) => r.path === "/used-tractors")
  assert.equal(meta.title, "Slightly Used Zoomlion Tractor with Plough for Sale")
  assert.match(meta.description, /slightly used Zoomlion tractor with plough/i)
  assert.doesNotMatch(JSON.stringify(meta), MODEL_ID)
  assert.equal(meta.indexable, true)
  for (const re of SPEC_WORDS) assert.doesNotMatch(meta.title + " " + meta.description, re)
  const sd = await bundle("src/seo/structured-data.ts", "used-seo-sd", PROD)
  assert.doesNotMatch(JSON.stringify(sd.structuredDataFor(meta)), MODEL_ID)
})

test("no public source file, public asset name or generated key carries a conflicting model identifier", () => {
  const offenders = []
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (["node_modules", "dist", "_img", ".cache"].includes(e.name)) continue
      const f = path.join(d, e.name)
      if (MODEL_ID.test(e.name)) offenders.push(`file name: ${path.relative(ROOT, f)}`)
      if (e.isDirectory()) { walk(f); continue }
      if (/\.(tsx?|jsx?|json|html|css|xml|txt|webmanifest)$/.test(e.name) && e.name !== "used-tractor.test.mjs") {
        const t = fs.readFileSync(f, "utf8")
        if (MODEL_ID.test(t)) offenders.push(`content: ${path.relative(ROOT, f)}`)
      }
    }
  }
  walk(path.join(ROOT, "src")); walk(path.join(ROOT, "public")); walk(path.join(ROOT, "scripts"))
  assert.deepEqual(offenders, [])
})

test("specification gate: the used tractor has no specifications, and a value added without VERIFIED status is withheld in production", async () => {
  const { usedTractor } = await bundle("src/data/used-tractor.ts", "used-data", PROD)
  assert.equal(usedTractor.keySpecs, undefined); assert.equal(usedTractor.specTable, undefined); assert.equal(usedTractor.advantages, undefined)
  const sv = await bundle("src/data/spec-verification.ts", "used-spec-gate", PROD)
  assert.equal(sv.SPEC_STATUS["used-tractor"], undefined, "no status may be recorded without a documented source")
  const draft = { slug: "used-tractor", keySpecs: [{ label: "Horse Power", value: "unverified" }], specTable: { headers: ["Specification", "Value"], rows: [["Weight", "unverified"]] } }
  const shown = sv.shownSpecs(draft, true)
  assert.deepEqual(shown.keySpecs, []); assert.equal(shown.specTable, null); assert.equal(shown.withheld, true)
  // Previews show unverified values for owner review (existing gate behaviour), so the page itself carries none in source:
  assert.equal(sv.shownSpecs({ slug: "used-tractor" }, false).keySpecs.length, 0)
})
