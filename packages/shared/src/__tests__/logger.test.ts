import { describe, it, expect, vi, afterEach } from "vitest";
import { createLogger, serializeError } from "../logger";

const consoleSpies: ReturnType<typeof vi.spyOn>[] = [];

function captureConsole() {
  const logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
  const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
  consoleSpies.push(logSpy, warnSpy, errorSpy);
  return { logSpy, warnSpy, errorSpy };
}

function lastEntry(spy: { mock: { calls: unknown[][] } }): Record<string, unknown> {
  const calls = spy.mock.calls;
  return JSON.parse(String(calls[calls.length - 1][0]));
}

afterEach(() => {
  consoleSpies.forEach((s) => s.mockRestore());
  consoleSpies.length = 0;
  delete process.env.LOG_LEVEL;
  delete process.env.DEBUG_LOGS;
});

describe("createLogger", () => {
  it("emits single-line JSON with timestamp, level, scope and msg", () => {
    const { logSpy } = captureConsole();
    const log = createLogger("Test.Scope");
    log.info("hello world");
    const entry = lastEntry(logSpy);
    expect(entry.level).toBe("info");
    expect(entry.scope).toBe("Test.Scope");
    expect(entry.msg).toBe("hello world");
    expect(typeof entry.t).toBe("string");
  });

  it("includes structured fields and serializes Errors", () => {
    const { errorSpy } = captureConsole();
    const log = createLogger("Test");
    log.error("send failed", { commentId: "c1", err: new Error("boom") });
    const entry = lastEntry(errorSpy);
    expect(entry.commentId).toBe("c1");
    expect(entry.err).toMatchObject({ name: "Error", message: "boom" });
  });

  it("respects LOG_LEVEL filtering", () => {
    process.env.LOG_LEVEL = "warn";
    const { logSpy, warnSpy } = captureConsole();
    const log = createLogger("Test");
    log.debug("noisy");
    log.info("routine");
    log.warn("careful");
    expect(logSpy).not.toHaveBeenCalled();
    expect(warnSpy).toHaveBeenCalledTimes(1);
  });

  it("keeps DEBUG_LOGS=true backward compatibility as debug level", () => {
    process.env.DEBUG_LOGS = "true";
    const { logSpy } = captureConsole();
    const log = createLogger("Test");
    log.debug("verbose detail");
    expect(logSpy).toHaveBeenCalledTimes(1);
  });

  it("creates child logger with dotted sub-scope", () => {
    const { logSpy } = captureConsole();
    const parent = createLogger("Queue");
    const child = parent.child("Send");
    child.info("processing send");
    const entry = lastEntry(logSpy);
    expect(entry.scope).toBe("Queue.Send");
    expect(entry.msg).toBe("processing send");
  });

  it("redacts secret-like fields (M6)", () => {
    const { logSpy } = captureConsole();
    const log = createLogger("Test");
    log.info("connected", {
      accessToken: "secret-value",
      nested: { api_key: "k", userId: "u1" },
      commentId: "c1",
    });
    const entry = lastEntry(logSpy);
    expect(entry.accessToken).toBe("[REDACTED]");
    expect(entry.nested).toMatchObject({ api_key: "[REDACTED]", userId: "u1" });
    expect(entry.commentId).toBe("c1");
  });
});

describe("serializeError", () => {
  it("serializes plain strings and non-Error values safely", () => {
    expect(serializeError("plain")).toEqual({ message: "plain" });
    expect(serializeError(42)).toEqual({ message: "42" });
  });
});
