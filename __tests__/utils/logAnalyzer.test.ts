import { LogAnalyzer } from "../../src/utils/logAnalyzer"

test("counts the first error in a new minute and only alerts once per window", () => {
  const analyzer = new LogAnalyzer()
  for (const start of [0, 60_000]) {
    const alerts = Array.from({ length: 6 }, (_, offset) => analyzer.recordError(start + offset))
    expect(alerts).toEqual([false, false, false, false, true, false])
  }
})
