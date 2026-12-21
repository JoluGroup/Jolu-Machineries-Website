// M2-PRIVACY-HARDEN-01: newsletter collection is disabled. No rendered component may expose a subscribe form or call the
// subscribe endpoint; the dormant NewsletterSignup component must stay unreferenced until reactivation is authorised.
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const files = []
const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (/\.(tsx?|jsx?|mjs)$/.test(e.name)) files.push(f) } }
walk(path.join(ROOT, "src")); walk(path.join(ROOT, "scripts"))
const rel = (f) => path.relative(ROOT, f).split(path.sep).join("/")
const withText = (re) => files.filter((f) => re.test(fs.readFileSync(f, "utf8"))).map(rel).sort()

test("the dormant newsletter component is not imported anywhere", () => {
  assert.deepEqual(withText(/NewsletterSignup/).filter((f) => f !== "src/components/NewsletterSignup.tsx"), [])
})

test("only the dormant component and the API client reference the subscribe endpoint or helper", () => {
  assert.deepEqual(withText(/api\.subscribe|\/api\/subscribe/).filter((f) => !["src/components/NewsletterSignup.tsx", "src/lib/api.ts"].includes(f)), [])
})

test("no rendered source contains newsletter or subscription copy outside the dormant component and the claims registry", () => {
  const allowed = new Set(["src/components/NewsletterSignup.tsx", "src/config/business.ts", "src/lib/api.ts"])
  assert.deepEqual(withText(/newsletter|subscrib|stay updated/i).filter((f) => !allowed.has(f)), [])
})

test("the footer has no email input, subscribe button or subscription state", () => {
  const footer = fs.readFileSync(path.join(ROOT, "src/components/Footer.tsx"), "utf8")
  assert.doesNotMatch(footer, /type="email"|handleSubscribe|subscrib|newsletter|ui\/input/i)
})
