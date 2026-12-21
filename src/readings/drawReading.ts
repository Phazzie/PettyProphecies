/**
 * @seam reading
 * Purpose: Create exactly one interpretation for the requested spread.
 * Inputs: A spread name submitted by the reader
 * Outputs: The spread name, cards and interpretation, or undefined for an invalid choice
 * Steps:
 *  1. Reject names absent from the catalog
 *  2. Draw one card for each spread position
 *  3. Interpret the same cards in their drawn order
 * Promises:
 *  P-reading-1: Each of the six spreads produces the matching five cards and their own interpretation.
 *  P-reading-2: Unknown or malformed names produce no reading.
 *  P-reading-3: Name matching ignores case while preserving the canonical spread name.
 */

import { getSpreadByName } from "../data/tarotSpreads"

export function drawReading(name: unknown) {
  // Step 1: Reject names absent from the catalog
  const spread = typeof name === "string" ? getSpreadByName(name) : undefined
  if (!spread) return undefined
  // Step 2: Draw one card for each spread position
  const reading = spread.getReading()
  // Step 3: Interpret the same cards in their drawn order
  return { spreadName: spread.name, reading, interpretation: spread.interpret(reading) }
}
