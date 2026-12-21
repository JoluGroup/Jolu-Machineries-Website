# /used-tractors — owner decision RB-11 (13 December 2026)

The page previously named the machine **RK754-A** (heading, SEO title and description, specification-table header) and
**RX754-A** (image file names, image alt text, a code comment). No registry entry, manufacturer record or supplier document
establishes which is right, and the specification table (power, gearbox, weight, dimensions, PTO, clearance) was hard-coded
outside the verification gate.

Owner decision: keep the page and its enquiry pathways, and neutralise it.

- Heading: "Slightly Used Zoomlion Tractor with Plough". SEO title and description describe the same neutral listing.
- No model identifier anywhere public: visible text, metadata, structured data, alt text or public file names.
- No specification values. The page reads specifications through `shownSpecs` in `data/spec-verification.ts`; this listing
  has none, so the page says the details are being confirmed from supplier documentation.
- The nine photographs are unchanged; their public file names changed from `rx754a-N.jpeg` to `used-tractor-N.jpeg`.
  The original files and names are preserved privately in the owner's evidence folder and in git history.
- Route `/used-tractors` and the Request a Quote and WhatsApp pathways are unchanged.

To publish a model or specifications later, supply supplier documentation or a photograph of the machine's identification
plate, then add the values with a VERIFIED entry in `SPEC_STATUS["used-tractor"]`. `tests/used-tractor.test.mjs` is written to fail
until that is done deliberately.
