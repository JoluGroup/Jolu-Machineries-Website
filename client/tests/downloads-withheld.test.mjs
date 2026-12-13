// RB-13 (M2-FINAL-SECURITY-AND-CONTENT-CLOSURE-01): downloadable documents that carry unverified claims are withheld.
// The former PDFs published price lists, model numbers and technical specifications, a superseded Rongo address, and speech
// statistics, warranty wording, bank lists and a named customer, none of which the claims registry or the specification gate allows.
// The originals are preserved privately; to publish a document again, verify its content and add it deliberately.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const DOC_EXT = /\.(pdf|docx?|xlsx?|pptx?|csv|zip|rtf|odt|ods)$/i

const walk = (dir, out = []) => {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", "dist", "_img", ".cache"].includes(e.name)) continue
    const f = path.join(dir, e.name)
    e.isDirectory() ? walk(f, out) : out.push(f)
  }
  return out
}

test("no downloadable document is served from public/", () => {
  const found = walk(path.join(ROOT, "public")).filter((f) => DOC_EXT.test(f)).map((f) => path.relative(ROOT, f))
  assert.deepEqual(found, [])
  assert.ok(!fs.existsSync(path.join(ROOT, "public/lovable-uploads/docs")) || walk(path.join(ROOT, "public/lovable-uploads/docs")).length === 0)
})

test("no source file links to a document file, a docs upload path or a download control", () => {
  const offenders = []
  for (const f of walk(path.join(ROOT, "src")).filter((x) => /\.(tsx?|css)$/.test(x))) {
    const t = fs.readFileSync(f, "utf8")
    if (/lovable-uploads\/docs|\.(pdf|docx?|xlsx?|pptx?)["'`)\s]/i.test(t)) offenders.push(`${path.relative(ROOT, f)}: document path`)
    if (/<a\b[^>]*\sdownload\b/.test(t)) offenders.push(`${path.relative(ROOT, f)}: download anchor`)
  }
  assert.deepEqual(offenders, [])
})

test("the home page no longer offers a Company Documents section or a Documents navigation entry", () => {
  const idx = fs.readFileSync(path.join(ROOT, "src/pages/Index.tsx"), "utf8")
  const header = fs.readFileSync(path.join(ROOT, "src/components/Header.tsx"), "utf8")
  assert.doesNotMatch(idx, /DocumentsSection|Company Documents/)
  assert.doesNotMatch(header, /#documents|name: "Documents"/)
  assert.ok(!fs.existsSync(path.join(ROOT, "src/components/DocumentsSection.tsx")))
})

test("the news page offers no speech downloads, only the existing external presentation links", () => {
  const news = fs.readFileSync(path.join(ROOT, "src/pages/News.tsx"), "utf8")
  assert.doesNotMatch(news, /Read Speech|speech:/)
})
