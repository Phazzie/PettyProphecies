import { logAnalyzer } from "./logAnalyzer"

type LogLevel = "error" | "warn" | "info" | "debug"

const LOG_LEVELS: Record<LogLevel, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
}

const currentLevel: LogLevel = (process.env.LOG_LEVEL as LogLevel) || "info"
const currentLevelValue = LOG_LEVELS[currentLevel]

function formatLog(level: LogLevel, message: string, meta?: unknown): string {
  const timestamp = new Date().toISOString()
  const metaStr = meta ? ` ${JSON.stringify(meta)}` : ""
  return `[${timestamp}] [${level.toUpperCase()}] ${message}${metaStr}`
}

function shouldLog(level: LogLevel): boolean {
  return LOG_LEVELS[level] <= currentLevelValue
}

// Simple console-based logger for Next.js
const wrappedLogger = {
  error: (message: string, meta?: unknown) => {
    if (shouldLog("error")) {
      if (logAnalyzer.recordError()) {
        console.error(formatLog("error", "High error rate detected"))
      }
      console.error(formatLog("error", message, meta))
    }
  },
  warn: (message: string, meta?: unknown) => {
    if (shouldLog("warn")) {
      console.warn(formatLog("warn", message, meta))
    }
  },
  info: (message: string, meta?: unknown) => {
    if (shouldLog("info")) {
      console.info(formatLog("info", message, meta))
    }
  },
  debug: (message: string, meta?: unknown) => {
    if (shouldLog("debug")) {
      console.debug(formatLog("debug", message, meta))
    }
  },
}

export default wrappedLogger

