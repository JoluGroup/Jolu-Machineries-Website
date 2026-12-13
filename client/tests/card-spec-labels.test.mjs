// M2-SECURITY-HARDEN-01 (F3): gateCardSpecs matches numbers against shown specification VALUES, not labels.
// No leakage is demonstrated in the current catalogue (see docs/m2-security/GATECARDSPECS-CLASSIFICATION.md). This guard
// pins that: every number that survives gating in a homepage card must appear under a shown spec whose label belongs to the
// kind of claim the card makes (power / gearbox / feeding capacity), so a coincidental match with an unrelated or withheld
// spec cannot slip through unnoticed when the card copy or spec statuses change.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"
import { build } from "esbuild"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
async function bundle(entry, name) {
  const cache = path.join(ROOT, "node_modules/.cache"); fs.mkdirSync(cache, { recursive: true })
  const outfile = path.join(cache, `${name}.mjs`)
  await build({
    entryPoints: [path.join(ROOT, entry)], outfile, bundle: true, format: "esm", platform: "node",
    alias: { "@": path.join(ROOT, "src") }, mainFields: ["module", "main"], conditions: ["module", "import"],
    loader: { ".png": "dataurl", ".jpg": "dataurl", ".jpeg": "dataurl", ".webp": "dataurl", ".svg": "dataurl", ".json": "json" },
    define: { "import.meta.env.BASE_URL": '"/"', "import.meta.env.DEV": "false", "import.meta.env.VITE_API_BASE": '""', "import.meta.env.VITE_DEPLOY_ENV": '"production"' }, logLevel: "silent",
  })
  return import(pathToFileURL(outfile).href + "?t=" + Date.now())
}
const specs = await bundle("src/data/spec-verification.ts", "f3-specs")
const { products } = await bundle("src/data/products.ts", "f3-products")

const src = fs.readFileSync(path.join(ROOT, "src/components/ProductsSection.tsx"), "utf8")
const start = src.indexOf("const cardProducts = [")
const end = src.indexOf("\n  ];", start)
assert.ok(start > 0 && end > start, "cardProducts array not found")
const cards = new Function(`return ${src.slice(start + "const cardProducts = ".length, end + 4).replace(/image:\s*\w+,/g, "image: 0,")}`)()

const TOKEN = /\d+\s*[fF]\s*\+\s*\d+\s*[rR]|\d+(?:[.,]\d+)?/g
const NORM = (s) => s.toLowerCase().replace(/[^0-9a-z+]/g, "")
const labelsFor = (p, token) => {
  const s = specs.shownSpecs(p, true)
  const rows = [...s.keySpecs.map((k) => [k.label, k.value]), ...(s.specTable?.rows ?? []).flatMap((r) => r.slice(1).map((v) => [r[0], v]))]
  return rows.filter(([, v]) => (String(v).match(TOKEN) ?? []).map(NORM).includes(NORM(token))).map(([l]) => l)
}
const expected = (field, text, token) => {
  if (/^\d+\s*[fF]\s*\+/.test(token)) return /gear/i
  if (/kg\/s/i.test(text)) return /feeding/i
  if (field === "horsepower" || /\d\s*hp\b|\bhp\b/i.test(text)) return /horse ?power|\bhp\b|output/i
  return null
}

test("gated card numbers sit under shown specs whose labels match the claim (current catalogue)", () => {
  const gated = specs.gateCardSpecs(cards, products, true)
  let checked = 0
  for (const c of gated) {
    const p = products.find((x) => x.slug === c.slug); assert.ok(p, c.slug)
    for (const [field, text] of [["horsepower", c.horsepower], ["capacity", c.capacity], ...c.features.map((f) => ["feature", f])]) {
      if (!text || !/\d/.test(text)) continue
      for (const t of text.match(TOKEN) ?? []) {
        const want = expected(field, text, t)
        assert.ok(want, `${c.slug} ${field}: no label expectation for "${text}" - classify it before shipping`)
        assert.ok(labelsFor(p, t).some((l) => want.test(l)), `${c.slug} ${field} "${text}": ${t} matches only ${JSON.stringify(labelsFor(p, t))}`)
        checked++
      }
    }
  }
  assert.ok(checked >= 10, `expected to check the retained numeric claims, got ${checked}`)
})
