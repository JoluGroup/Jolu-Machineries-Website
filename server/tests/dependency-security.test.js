// RB-12: the MongoDB driver must stay on a release that fixes GHSA-qmhq-mh7j-xr7c (fixed in 7.8.0), GHSA-77w5-j825-v4qm
// (fixed in 6.22.0) and GHSA-c5cf-gf4q-92vj (fixed in 7.9.0; no 6.x fix). Driver 7 needs Node >= 20.19.0, so the runtime
// declarations (package engines and the Render blueprint) must not fall below that.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const semver = (v) => v.split("-")[0].split(".").map(Number);
const gte = (a, b) => { const x = semver(a), y = semver(b); for (let i = 0; i < 3; i++) { if (x[i] !== y[i]) return x[i] > y[i]; } return true; };

test("installed MongoDB driver is at or above the patched 7.9.0 and the lockfile agrees", () => {
  const installed = require("mongodb/package.json").version;
  assert.ok(gte(installed, "7.9.0"), `installed mongodb ${installed} is below 7.9.0`);
  const lock = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package-lock.json"), "utf8"));
  assert.ok(gte(lock.packages["node_modules/mongodb"].version, "7.9.0"), "lockfile pins a vulnerable mongodb");
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.match(manifest.dependencies.mongodb, /^[\^~]?7\.(9|[1-9]\d)\.\d+$/, "manifest range must not allow a vulnerable driver");
});

test("declared Node runtimes satisfy the driver's minimum (Node >= 20.19.0)", () => {
  const manifest = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "package.json"), "utf8"));
  assert.equal(manifest.engines.node, ">=20.19.0 <23");
  const yaml = fs.readFileSync(path.join(__dirname, "..", "..", "render.yaml"), "utf8");
  const m = yaml.match(/key: NODE_VERSION\s+value: ([\d.]+)/);
  assert.ok(m, "blueprint declares NODE_VERSION");
  assert.ok(gte(m[1], "20.19.0"), `blueprint NODE_VERSION ${m[1]} is below 20.19.0`);
  assert.ok(gte(process.versions.node, "20.19.0"), "tests are running on a supported Node");
});
