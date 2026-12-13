// RB-11 (M2-BUSINESS-AND-CATALOGUE-REMEDIATION-01): the slightly used tractor listed on /used-tractors.
//
// The earlier page named the machine two different ways (one model name in the heading, title and table, another in the
// image names and alt text) and published a hard-coded specification table that nothing verified. The owner directed neutral
// wording until supplier documentation or the machine's identification plate establishes the model.
//
//  - No model identifier is published: not in visible text, metadata, structured data, alt text or public file names.
//  - No specification values live here. The page reads them through the same gate as the catalogue (shownSpecs in
//    data/spec-verification.ts), so a value added later is shown in production only after it is VERIFIED there.
//  - To publish a specific model or specifications later: add the value with a VERIFIED entry in SPEC_STATUS["used-tractor"]
//    and cite the supplier document or plate photograph in docs. tests/used-tractor.test.mjs fails until this is done on purpose.
import type { Product } from "@/data/products"

export const USED_TRACTOR_HEADING = "Slightly Used Zoomlion Tractor with Plough"
export const USED_TRACTOR_ALT = "Slightly used Zoomlion tractor with plough"
export const USED_TRACTOR_PHOTOS = Array.from({ length: 9 }, (_, i) => `/lovable-uploads/used/used-tractor-${i + 1}.jpeg`)

export const usedTractor: Product = {
  id: "used-tractor",
  slug: "used-tractor",
  category: "tractors",
  name: USED_TRACTOR_HEADING,
  description: "A slightly used Zoomlion tractor supplied with a plough.",
  image: USED_TRACTOR_PHOTOS[0],
  // keySpecs, specTable and advantages are intentionally absent: nothing about this machine has been verified.
}
