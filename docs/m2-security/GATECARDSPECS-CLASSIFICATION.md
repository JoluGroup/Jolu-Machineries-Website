# M2-SECURITY-HARDEN-01 (F3): `gateCardSpecs` classification

**Classification: latent design limitation, Low. No production leakage demonstrated. Deferred; no code change.**

Where: `client/src/data/spec-verification.ts` `gateCardSpecs` (used by `ProductsSection.tsx`, homepage cards).
Behaviour: a card's `horsepower`, `capacity` and `features[]` text is kept only if every number token in it appears as a whole
token in a **shown (publishable)** spec value of the same product. It compares values, not labels, so a number that
coincides with a different spec's value would pass. Unsupported-claim patterns are checked separately.

Evidence (executed against the RC dataset, strict mode, bundle of the real card array and `products`): every numeric token
that survives gating is present under a shown spec whose label matches the claim:
ZL120 `120 HP` (Horse Power, Rated HP); RS1304/1604 `130-160 HP` (Horse Power); `16F+8R` (Number of gears, Gearbox);
ZL105 `6.0 kg/s` (Feeding Capacity); PL2304 `230 HP` and `40F+40R`; ZC123S `120 HP`; PG2004 `200 HP`; TE100 `190 HP` and
`190hp ...` (Horse Power, Maximum Output). No retained number matches only an unrelated or withheld spec, so no reproducible
example of an unsupported or conflicting value reaching a production card exists today.

Regression guard added: `client/tests/card-spec-labels.test.mjs` fails if a retained card number is found only under a label
outside its claim kind (power, gearbox, feeding capacity), or if new numeric card copy needs classification.
Proposed smallest future fix if a defect appears: key the card claim to a spec label (label-aware match). Not implemented.
Not changed: verification statuses, withheld specs, PG2004 (remains unapproved).
