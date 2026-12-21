const ERROR_THRESHOLD = 5
const TIME_WINDOW = 60_000

/** Count the first error in each window and trigger one alert at the threshold. */
export class LogAnalyzer {
  private count = 0
  private start = 0

  recordError(now = Date.now()): boolean {
    if (!this.count || now - this.start >= TIME_WINDOW) {
      this.count = 0
      this.start = now
    }
    this.count++
    return this.count === ERROR_THRESHOLD
  }
}

export const logAnalyzer = new LogAnalyzer()
