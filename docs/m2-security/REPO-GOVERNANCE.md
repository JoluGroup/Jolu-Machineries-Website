# M2-SECURITY-HARDEN-01 (F2): repository governance recommendation

Preparation only. **No GitHub setting, ruleset, PR, tag or visibility was changed.** Verified earlier: `main` unprotected, no
rulesets, tags or releases; repo is public under a User account, so which controls are available (rulesets, required reviews
by a sole owner, etc.) depends on plan and is **unconfirmed**.

Recommended for `main` and `release/*` (apply via ruleset or classic protection, whichever the plan offers):
1. **Pull request required**, no direct pushes. Required approving reviews: 1 where a second reviewer exists; for a sole
   owner, require the PR and the checks but do not block on self-review (an unsatisfiable review rule locks the repo).
2. **Required status checks** (job names as in `.github/workflows/ci.yml`; Lane C adds blocking typecheck and lint inside the
   client job, so the names stay the same): `server (install, tests)`, `client (install, tests, build)`,
   `production dependency audit` (both matrix entries), `CI summary`. Require branches to be up to date.
3. **Block force pushes and deletions** of `main`, `release/*`, `integration/*`.
4. **Bypass:** none, or the owner only; no bots.
5. **Release tagging:** annotated tag per production release (e.g. `m2-v1.0.0`) on the exact deployed commit, recorded in
   RELEASE-GATE.md; tag the current production commit `6244d87` before the first merge so the rollback target is named.
6. **Dependency monitoring:** enable Dependabot alerts and security updates; add `.github/dependabot.yml` (npm for `client`
   and `server`, github-actions, weekly, grouped) in a reviewed change.
7. **Secret scanning:** keep secret scanning and push protection; enable non-provider patterns if the plan allows (a database
   password is not a provider token), but do not rely on them (see G-7).
8. **CODEOWNERS** (optional): own `client/vercel.json`, `.github/`, `server/` and `docs/m2-security/` so security-relevant
   changes request review.
9. Do not close stale PRs or change visibility as part of this; those are separate owner decisions.
