/**
 * @seam history
 * Purpose: Translate the reading to the saved history format.
 * Inputs: A reader ID and the exact result of the draw
 * Outputs: A history entry with the card names and no extra card metadata
 * Steps:
 *  1. Take the selected spread and completed interpretation
 *  2. Keep card names in their original order
 *  3. Associate the stored entry with its reader
 * Promises:
 *  P-history-1: Keep the reader, spread, ordered card names and interpretation without persisting other card details.
 *  P-history-2: Keep duplicate draws in place and leave source cards unchanged.
 */

export function historyEntry(userId: string, result: { spreadName: string; reading: readonly { name: string }[]; interpretation: string }) {
  // Step 1: Take the selected spread and completed interpretation
  const { spreadName, reading, interpretation } = result
  // Step 2: Keep card names in their original order
  const cards = reading.map((card) => card.name)
  // Step 3: Associate the stored entry with its reader
  return { userId, spreadName, cards, interpretation }
}
