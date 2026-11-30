// M2-ACCESSIBILITY-HARDEN-01 (H7a-e, H6): automated regression checks.
// Rendered checks use server-side rendering (markup only, no browser). Interaction behaviour that needs a real
// browser (Escape, focus restoration, screen-reader output) is NOT covered here and remains manual verification.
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
const read = (p) => fs.readFileSync(path.join(ROOT, p), "utf8")

async function bundle(entry, name) {
  const cache = path.join(ROOT, "node_modules/.cache")
  fs.mkdirSync(cache, { recursive: true })
  const outfile = path.join(cache, `${name}.mjs`)
  await build({
    entryPoints: [path.join(ROOT, entry)], outfile, bundle: true, format: "esm", platform: "node", jsx: "automatic",
    external: ["react", "react-dom", "react-dom/server", "react-router-dom", "react/jsx-runtime"],
    alias: { "@": path.join(ROOT, "src") }, mainFields: ["module", "main"], conditions: ["module", "import"],
    loader: { ".png": "dataurl", ".jpg": "dataurl", ".jpeg": "dataurl", ".webp": "dataurl", ".svg": "dataurl", ".json": "json", ".css": "empty" },
    define: { "import.meta.env.BASE_URL": '"/"', "import.meta.env.DEV": "false", "import.meta.env.VITE_API_BASE": '""' }, logLevel: "silent",
  })
  return import(pathToFileURL(outfile).href + "?t=" + Date.now())
}
const render = (Comp) => renderToStaticMarkup(React.createElement(MemoryRouter, null, React.createElement(Comp)))
const ids = (html) => [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])
const forTargets = (html) => [...html.matchAll(/<label[^>]*\sfor="([^"]+)"/g)].map((m) => m[1])
const count = (html, re) => (html.match(re) || []).length

const PAGES = [
  ["src/pages/GetQuote.tsx", "a11y-getquote"],
  ["src/pages/ScheduleVisit.tsx", "a11y-schedule"],
  ["src/pages/UsedTractors.tsx", "a11y-used"],
  ["src/pages/NotFound.tsx", "a11y-notfound"],
  ["src/pages/Team.tsx", "a11y-team"],
  ["src/pages/SpareParts.tsx", "a11y-spare"],
]

for (const [entry, name] of PAGES) {
  test(`${entry}: exactly one main landmark, targeted by the skip link, with unique ids (H7c, H7e)`, async () => {
    const mod = await bundle(entry, name)
    const html = render(mod.default)
    assert.equal(count(html, /<main[\s>]/g), 1, "exactly one <main>")
    assert.match(html, /<main[^>]*\sid="main-content"/)
    const all = ids(html)
    assert.equal(new Set(all).size, all.length, "ids are unique")
    if (!name.includes("notfound")) assert.match(html, /<a href="#main-content"[^>]*>Skip to main content<\/a>/)
  })
}

for (const [entry, name] of [["src/pages/GetQuote.tsx", "a11y-getquote"], ["src/pages/ScheduleVisit.tsx", "a11y-schedule"]]) {
  test(`${entry}: every label points at one existing control (H7b)`, async () => {
    const html = render((await bundle(entry, name)).default)
    const targets = forTargets(html)
    const labels = count(html, /<label[\s>]/g)
    assert.equal(targets.length, labels, "every label has htmlFor")
    const all = ids(html)
    for (const t of targets) assert.equal(all.filter((i) => i === t).length, 1, `label target ${t} exists exactly once`)
  })
}

test("ContactSection and QuoteDrawer: every label has a htmlFor and a matching id in source (H7b)", () => {
  for (const [file, prefix] of [["src/components/ContactSection.tsx", "contact"], ["src/components/QuoteDrawer.tsx", "quote-drawer"]]) {
    const src = read(file)
    assert.ok(src.includes(`const ID = "${prefix}"`), `${file} id prefix`)
    assert.equal(count(src, /<label\b(?![^>]*htmlFor)/g), 0, `${file}: no label without htmlFor`)
    for (const m of src.matchAll(/htmlFor=\{`\$\{ID\}-(\w+)`\}/g)) {
      assert.ok(src.includes("id={`${ID}-" + m[1] + "`}"), `${file}: control id for ${m[1]}`)
    }
  }
  const sched = read("src/pages/ScheduleVisit.tsx")
  assert.equal(count(sched, /<label\b(?![^>]*htmlFor)/g), 0)
})

test("Header: mobile menu is a non-modal disclosure with aria-expanded, Escape and focus return (H7a)", async () => {
  const src = read("src/components/Header.tsx")
  assert.match(src, /aria-expanded=\{isMenuOpen\}/)
  assert.match(src, /aria-controls=\{isMenuOpen \? "mobile-menu"/)
  assert.match(src, /id="mobile-menu"/)
  assert.match(src, /e\.key !== "Escape"/)
  assert.match(src, /menuButtonRef\.current\?\.focus\(\)/)
  assert.doesNotMatch(src, /focus-trap|FocusScope/i, "disclosure must not trap focus")
  const html = render((await bundle("src/components/Header.tsx", "a11y-header")).default)
  assert.match(html, /aria-expanded="false"/)
  assert.doesNotMatch(html, /id="mobile-menu"/, "menu panel is not rendered while closed")
  assert.match(html, /<a href="#main-content"/)
})

test("Team modal uses the Radix Dialog primitive with a named close control and keyboard-operable cards (H7d)", async () => {
  const src = read("src/pages/Team.tsx")
  assert.match(src, /from "@\/components\/ui\/dialog"/)
  assert.match(src, /<DialogTitle/)
  assert.doesNotMatch(src, /fixed inset-0/, "hand-built overlay removed")
  const dialog = read("src/components/ui/dialog.tsx")
  assert.match(dialog, /<span className="sr-only">Close<\/span>/, "primitive close button has an accessible name")
  const html = render((await bundle("src/pages/Team.tsx", "a11y-team")).default)
  assert.ok(count(html, /role="button" tabindex="0" aria-label="View profile: /g) >= 1)
  assert.doesNotMatch(html, /role="dialog"/, "no dialog in the DOM while closed")
})

test("H6: products controls row can shrink on narrow screens", () => {
  const src = read("src/components/ProductsSection.tsx")
  assert.match(src, /className="pl-10 w-full sm:w-64"/)
  assert.doesNotMatch(src, /className="pl-10 w-64"/)
})

test("Team modal returns focus to the opening card on close (H7d, source-level)", () => {
  const src = read("src/pages/Team.tsx")
  assert.match(src, /openerRef\.current = document\.activeElement/, "opener recorded on open")
  assert.match(src, /onCloseAutoFocus=\{\(e\) => \{ e\.preventDefault\(\); openerRef\.current\?\.focus\(\); \}\}/, "focus returned on close")
  assert.doesNotMatch(src, /setSelectedMember=\{setSelectedMember\}/, "cards open through openMember")
})
