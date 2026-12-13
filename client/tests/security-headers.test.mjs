// M2-SECURITY-HARDEN-01 (F1): contract for the browser security headers in client/vercel.json.
// STATIC CONFIG TEST ONLY: it proves what the file declares, not what Vercel serves or what a browser enforces.
// Deployed behaviour (response headers, CSP violations on a preview) is a separate release gate; see docs/m2-security/SECURITY-HEADERS.md.
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, "vercel.json"), "utf8"))
const rule = cfg.routes[0]
const H = rule.headers
const csp = Object.fromEntries(H["Content-Security-Policy-Report-Only"].split(";").map((d) => d.trim()).filter(Boolean).map((d) => { const [k, ...v] = d.split(/\s+/); return [k, v] }))

test("header rule is first, applies to every path, and continues routing", () => {
  assert.equal(cfg.routes.indexOf(rule), 0)
  assert.equal(rule.src, "/(.*)")
  assert.equal(rule.continue, true)
  assert.equal(rule.handle, undefined)
})

test("baseline headers", () => {
  assert.equal(H["X-Content-Type-Options"], "nosniff")
  assert.equal(H["Referrer-Policy"], "strict-origin-when-cross-origin")
  assert.equal(H["X-Frame-Options"], "DENY")
  for (const f of ["camera", "microphone", "geolocation", "payment", "usb"]) assert.match(H["Permissions-Policy"], new RegExp(`${f}=\\(\\)`))
})

test("HSTS: modest max-age, no includeSubDomains, no preload", () => {
  const v = H["Strict-Transport-Security"]
  assert.match(v, /^max-age=\d+$/)
  assert.ok(Number(v.split("=")[1]) <= 31536000)
  assert.doesNotMatch(v, /includeSubDomains|preload/i)
})

test("CSP ships report-only (not enforced until validated on a preview) and has no enforcing twin", () => {
  assert.ok(H["Content-Security-Policy-Report-Only"])
  assert.equal(H["Content-Security-Policy"], undefined)
})

test("CSP is narrow: no wildcards, no unsafe-eval, no inline scripts, no http:/data: script or connect sources", () => {
  const all = Object.values(csp).flat()
  for (const s of all) { assert.ok(!s.includes("*"), `wildcard ${s}`); assert.notEqual(s, "'unsafe-eval'"); assert.ok(s !== "http:" && s !== "https:", `scheme-wide ${s}`) }
  assert.deepEqual(csp["script-src"], ["'self'"])
  assert.deepEqual(csp["object-src"], ["'none'"])
  assert.deepEqual(csp["base-uri"], ["'self'"])
  assert.deepEqual(csp["frame-ancestors"], ["'none'"])
  assert.ok(!csp["connect-src"].includes("data:"))
  assert.deepEqual(csp["default-src"], ["'self'"])
})

test("CSP origins match the click-to-load embeds and API; GA4 origins stay out while analytics is disabled", () => {
  assert.deepEqual([...csp["frame-src"]].sort(), ["https://drive.google.com", "https://www.google.com", "https://www.youtube-nocookie.com"])
  assert.deepEqual(csp["connect-src"], ["'self'", "https://jolu-machineries-api.onrender.com"])
  const text = H["Content-Security-Policy-Report-Only"]
  assert.doesNotMatch(text, /googletagmanager|google-analytics|analytics\.google/)
})

test("every https origin the client source embeds or frames is covered by frame-src (embeds)", () => {
  const frameHosts = csp["frame-src"].map((u) => new URL(u).host)
  for (const f of ["src/components/YouTubeEmbed.tsx", "src/components/MapEmbed.tsx"]) {
    const src = fs.readFileSync(path.join(ROOT, f), "utf8")
    for (const m of src.matchAll(/https:\/\/([a-z0-9.-]+)\/(?:embed|maps)/g)) assert.ok(frameHosts.includes(m[1]), `${f}: ${m[1]}`)
  }
})
