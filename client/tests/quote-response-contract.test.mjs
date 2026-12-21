// M2-QUALITY-HARDEN-01 (C3/C4): quotation response contract and drawer product-context regression coverage.
// C3 recovers the intent of the original drawer test (ad79b25) against the current typed SubmitOutcome model.
// C4 pins the HTTP 201 contract: a 201 is a confirmed receipt only when the body carries ok:true.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath, pathToFileURL } from "node:url"
import { build } from "esbuild"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8")

async function bundle(entry, name) {
  const cache = path.join(ROOT, "node_modules/.cache")
  fs.mkdirSync(cache, { recursive: true })
  const outfile = path.join(cache, `${name}.mjs`)
  await build({
    entryPoints: [path.join(ROOT, entry)], outfile, bundle: true, format: "esm", platform: "node", logLevel: "silent",
    alias: { "@": path.join(ROOT, "src") }, loader: { ".json": "json" },
    define: { "import.meta.env.BASE_URL": '"/"', "import.meta.env.DEV": "false", "import.meta.env.VITE_API_BASE": '""' },
  })
  return import(pathToFileURL(outfile).href + "?t=" + Date.now())
}

// Unique bundle names so this file never collides with other test files sharing node_modules/.cache.
const api = await bundle("src/lib/api.ts", "contract-api")
const fb = await bundle("src/lib/submit-feedback.ts", "contract-feedback")
const SUCCESS = { title: "Quote request sent" }
const BASE = "https://api.example.invalid"
const payload = { name: "Test Buyer", email: "buyer@example.test", phone: "0700000000", county: "Nakuru", area: "Njoro", productInterest: "Tractors", message: "[Product: Test Tractor] hello there" }
const respond = (status, body, raw) => async () => ({ status, json: async () => { if (raw) throw new SyntaxError("not json"); return body } })

test("C4: 201 is a confirmed receipt only with ok:true", () => {
  assert.deepEqual(api.classifyResponse(201, { ok: true, message: "Quote request received." }), { kind: "received" })
  for (const body of [{}, null, undefined, "html", [], { ok: false }, { ok: "true" }, { message: "Quote request received." }]) {
    assert.deepEqual(api.classifyResponse(201, body), { kind: "unexpected", status: 201 }, JSON.stringify(body))
  }
})

test("C4: the distinctions between stored, stored-not-notified, duplicate, invalid, timeout and network are preserved", async () => {
  assert.equal(api.classifyResponse(200, { ok: true, duplicate: true }).kind, "duplicate")
  assert.equal(api.classifyResponse(200, { ok: true }).kind, "received")
  assert.equal(api.classifyResponse(200, { ok: false }).kind, "unexpected")
  assert.equal(api.classifyResponse(502, { ok: false, code: "notification_failed" }).kind, "saved_not_notified")
  assert.equal(api.classifyResponse(409, { ok: false, code: "in_progress" }).kind, "in_progress")
  assert.deepEqual(api.classifyResponse(400, { ok: false, errors: { fieldErrors: { county: ["x"] } } }), { kind: "invalid", fields: ["county"] })
  assert.equal(api.classifyResponse(503, {}).kind, "unavailable")
  assert.equal(api.classifyResponse(500, {}).kind, "unexpected")
  // network failure and timeout stay distinct
  const net = await api.send("/api/quotes", payload, { base: BASE, fetchImpl: async () => { throw new TypeError("fetch failed") } })
  assert.equal(net.kind, "network")
  const slow = await api.send("/api/quotes", payload, {
    base: BASE, timeoutMs: 20,
    fetchImpl: (_u, init) => new Promise((_res, rej) => init.signal.addEventListener("abort", () => rej(new DOMException("aborted", "AbortError")))),
  })
  assert.equal(slow.kind, "timeout")
})

test("C4: an unconfirmed 201 (HTML, empty or wrong body) is never shown as received nor as a safe-to-resend failure", async () => {
  for (const f of [respond(201, {}), respond(201, null, true), respond(201, { ok: false })]) {
    const outcome = await api.send("/api/quotes", payload, { base: BASE, fetchImpl: f })
    assert.deepEqual(outcome, { kind: "unexpected", status: 201 })
    const fbk = fb.describeOutcome(outcome, SUCCESS)
    assert.equal(fbk.stored, false, "the form is not cleared: nothing confirmed")
    assert.equal(fbk.variant, "destructive")
    assert.match(fbk.description, /may still have arrived/i, "no claim that it failed")
    assert.match(fbk.description, /before sending it again/i, "check before resending")
    assert.doesNotMatch(fbk.description, /may not have been sent|try again later|not sent/i, "must not invite a duplicate")
    assert.doesNotMatch(`${fbk.title} ${fbk.description}`, /[{}[\]]|<html/i, "no raw payload")
  }
  // a real 201 is unchanged and clears the form
  const ok = fb.describeOutcome(await api.send("/api/quotes", payload, { base: BASE, fetchImpl: respond(201, { ok: true }) }), SUCCESS)
  assert.equal(ok.stored, true); assert.equal(ok.title, "Quote request sent")
  // a non-2xx unexpected outcome keeps its existing wording
  assert.match(fb.describeOutcome({ kind: "unexpected", status: 500 }, SUCCESS).description, /may not have been sent/)
})

test("C4: the submission payload is sent unchanged as JSON to <base>/api/quotes", async () => {
  let seen
  await api.send("/api/quotes", payload, { base: BASE, fetchImpl: async (url, init) => { seen = { url, init }; return respond(201, { ok: true })() } })
  assert.equal(seen.url, `${BASE}/api/quotes`)
  assert.equal(seen.init.method, "POST")
  assert.equal(seen.init.headers["Content-Type"], "application/json")
  assert.deepEqual(JSON.parse(seen.init.body), payload)
})

test("C3: QuoteDrawer keeps product context, productInterest, the product prefix and the county precheck", () => {
  const src = read("src/components/QuoteDrawer.tsx")
  assert.match(src, /message: product \? `\[Product: \$\{product\.name\}\] \$\{form\.message\}` : form\.message/, "product prefix in the message")
  assert.match(src, /productInterest: form\.productInterest \|\| null/, "productInterest submitted (null when empty)")
  assert.match(src, /product\.interest \|\| matchProductInterest\(product\)/, "interest pre-filled from the product on open")
  assert.match(src, /Quoting for/, "visible product header")
  assert.match(src, /missingSelections\(form, \["county"\]\)/, "county validated client-side before any request")
  assert.match(src, /api\.quote\(/, "submits through the typed client")
  assert.match(src, /success: \{ title: "Quote request sent" \}/, "success copy unchanged")
  assert.match(src, /if \(session !== openSession\.current\) return;/, "late result cannot clear a newer opening")
})

test("C5: typecheck and lint are blocking CI steps and the existing checks are preserved", () => {
  const ci = fs.readFileSync(path.join(ROOT, "..", ".github/workflows/ci.yml"), "utf8")
  const step = (id) => { const m = ci.match(new RegExp(`- name: [^\\n]*\\n(?:        [^\\n]*\\n)*?        id: ${id}\\n((?:        [^\\n]*\\n)*)`)); assert.ok(m, `step ${id} exists`); return m[1] }
  for (const id of ["typecheck", "lint"]) assert.doesNotMatch(step(id), /continue-on-error/, `${id} must block`)
  assert.doesNotMatch(ci, /continue-on-error/, "no step in the workflow may silently fail")
  assert.match(ci, /tsc --noEmit -p tsconfig\.app\.json/)
  assert.match(ci, /npm run lint/)
  for (const keep of ["run-tests.sh server", "run-tests.sh client", "npm run build", "verify:seo", "audit.sh", "contents: read"]) assert.ok(ci.includes(keep), `${keep} preserved`)
  assert.doesNotMatch(ci, /^\s*pull_request_target:/m, "no privileged trigger")
})
