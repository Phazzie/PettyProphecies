import { drawReading } from "../../src/readings/drawReading"
import { historyEntry } from "../../src/readings/historyEntry"
import { spreads } from "../../src/data/tarotSpreads"

describe("the same reading reaches the reader and their saved history", () => {
  it.each(spreads)("P-reading-1 $name", (spread) => {
    const draw = jest.spyOn(spread, "getReading")
    const interpret = jest.spyOn(spread, "interpret")
    try {
      const result = drawReading(spread.name)
      if (!result) throw new Error("Missing reading")
      expect(draw).toHaveBeenCalledTimes(1)
      expect(result.reading).toHaveLength(spread.positions.length)
      expect(interpret).toHaveBeenCalledTimes(1)
      expect(interpret).toHaveBeenCalledWith(result.reading)
      expect(result.interpretation).toBe(interpret.mock.results[0].value)
      expect(historyEntry("reader", result)).toEqual({
        userId: "reader",
        spreadName: spread.name,
        cards: result.reading.map(card => card.name),
        interpretation: result.interpretation,
      })
    } finally {
      draw.mockRestore()
      interpret.mockRestore()
    }
  })

  it("P-reading-2 rejects unsupported choices", () => {
    for (const choice of ["", "absent", undefined, null, 12, {}]) {
      expect(drawReading(choice)).toBeUndefined()
    }
  })

  it("P-reading-3 accepts different casing and stores the catalog spelling", () => {
    const spread = spreads[spreads.length - 1]
    expect(drawReading(spread.name.toUpperCase())?.spreadName).toBe(spread.name)
  })

  it("P-history-1 persists only the names, preserving order and duplicate cards", () => {
    const fool = { name: "The Fool", number: 0 }
    const emperor = { name: "The Emperor", number: 4 }
    const reading = Object.freeze([emperor, fool, emperor])
    const entry = historyEntry("reader-B", { spreadName: "Example", reading, interpretation: "Same text" })
    expect(entry).toEqual({
      userId: "reader-B", spreadName: "Example", cards: ["The Emperor", "The Fool", "The Emperor"],
      interpretation: "Same text",
    })
    expect(reading[0]).toBe(emperor)
  })
})
