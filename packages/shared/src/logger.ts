// packages/shared/src/logger.ts
// Minimal structured logger shared by all server-side apps and packages.
//
// Design goals:
//   - Single-line JSON output → plays nicely with the Docker json-file log
//     driver used in production and with any future log shipper (Loki, DLQ
//     dashboards, CloudWatch, ...). Grep-able by scope and level.
//   - Level filtering via LOG_LEVEL ("debug" | "info" | "warn" | "error").
//     Backward compatible: DEBUG_LOGS=true (or DEBUG=true) implies "debug".
//   - Never throws — logging must not take down a worker or a request.
//
// Usage:
//   const log = createLogger("Queue");
//   log.info("DM sent", { commentId, campaignId });
//   log.error("Send failed", { err, commentId });
//
// SECURITY: never pass access tokens or other credentials as fields.
// Error objects are serialized to { name, message } (+ stack for errors).

export type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

/** Keys whose values must never reach log output (M6: fail-safe redaction). */
const SENSITIVE_KEY_PATTERN = /token|secret|password|api[_-]?key|authorization|cookie|session|otp/i;

/**
 * Recursively redacts secret-like fields so one accidental
 * `log.info("x", { accessToken })` cannot leak credentials to Docker logs.
 * Never throws; depth-capped to stay cheap on hot paths.
 */
function scrub(value: unknown, depth = 0): unknown {
  if (value instanceof Error) return serializeError(value);
  if (depth > 5 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((v) => scrub(v, depth + 1));
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY_PATTERN.test(k) ? "[REDACTED]" : scrub(v, depth + 1);
    }
    return out;
  }
  return value;
}
/** Serializes thrown values into safe, log-friendly plain objects. */
export function serializeError(err: unknown): Record<string, unknown> {
  if (err instanceof Error) {
    return { name: err.name, message: err.message, stack: err.stack };
  }
  if (typeof err === "string") return { message: err };
  try {
    return { message: JSON.stringify(err) };
  } catch {
    return { message: String(err) };
  }
}

function resolveLevelWeight(): number {
  const raw = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (raw && raw in LEVEL_WEIGHT) {
    return LEVEL_WEIGHT[raw as LogLevel];
  }
  // Backward compatibility: DEBUG_LOGS=true enables verbose debug output
  if (process.env.DEBUG_LOGS === "true" || process.env.DEBUG === "true") {
    return LEVEL_WEIGHT.debug;
  }
  return LEVEL_WEIGHT.info;
}

/** Module-level cached threshold; cheap enough to re-check per call anyway. */
function enabled(level: LogLevel): boolean {
  return LEVEL_WEIGHT[level] >= resolveLevelWeight();
}

function write(level: LogLevel, scope: string, msg: string, fields?: Record<string, unknown>): void {
  try {
    const entry: Record<string, unknown> = {
      t: new Date().toISOString(),
      level,
      scope,
      msg,
    };

    if (fields) {
      for (const [key, value] of Object.entries(fields)) {
        entry[key] = SENSITIVE_KEY_PATTERN.test(key) ? "[REDACTED]" : scrub(value);
      }
    }

    const line = JSON.stringify(entry);
    if (level === "error") console.error(line);
    else if (level === "warn") console.warn(line);
    else console.log(line);
  } catch {
    // Logging must never crash the caller (circular fields, etc.)
  }
}

export interface Logger {
  debug(msg: string, fields?: Record<string, unknown>): void;
  info(msg: string, fields?: Record<string, unknown>): void;
  warn(msg: string, fields?: Record<string, unknown>): void;
  error(msg: string, fields?: Record<string, unknown>): void;
  /** Returns a logger with a dotted sub-scope, e.g. "Queue" -> "Queue.Sync". */
  child(subScope: string): Logger;
}

/**
 * Creates a scoped logger instance. Scopes identify the emitting component
 * (e.g. "Webhook", "Queue", "TokenRefresh") so logs can be filtered easily.
 */
export function createLogger(scope: string): Logger {
  return {
    debug(msg, fields) {
      if (enabled("debug")) write("debug", scope, msg, fields);
    },
    info(msg, fields) {
      if (enabled("info")) write("info", scope, msg, fields);
    },
    warn(msg, fields) {
      if (enabled("warn")) write("warn", scope, msg, fields);
    },
    error(msg, fields) {
      if (enabled("error")) write("error", scope, msg, fields);
    },
    child(subScope) {
      return createLogger(`${scope}.${subScope}`);
    },
  };
}
