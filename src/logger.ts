import { config } from "./config.js";

type Level = "debug" | "info" | "warn" | "error";
const priority: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const secretPattern = /(authorization|cookie|token|password|secret|api[_-]?key)/i;

function sanitize(value: unknown, key = ""): unknown {
  if (secretPattern.test(key)) return "[REDACTED]";
  if (Array.isArray(value)) return value.map((item) => sanitize(item));
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, sanitize(v, k)]));
  }
  if (typeof value === "string") return value.length > 2_000 ? value.slice(0, 2_000) + "…" : value;
  return value;
}

export function log(level: Level, message: string, context: Record<string, unknown> = {}): void {
  if (priority[level] < priority[config.LOG_LEVEL]) return;
  const entry = { timestamp: new Date().toISOString(), level, message, ...sanitize(context) as object };
  const line = JSON.stringify(entry);
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.error(line);
}
