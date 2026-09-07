import { describe, it, expect, vi, beforeEach } from "vitest";
import { checkUserActionRateLimit } from "../lib/rate-limit";
import * as redisModule from "../lib/redis";

describe("Rate Limiter (apps/web)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("fails open when Redis client is null (no REDIS_URL)", async () => {
    vi.spyOn(redisModule, "getWebRedis").mockReturnValue(null);

    const result = await checkUserActionRateLimit("user-1", "sync_media", 5, 60);

    expect(result.allowed).toBe(true);
    expect(result.error).toBeUndefined();
  });

  it("allows action when count is within the limit", async () => {
    const multiMock = {
      incr: vi.fn().mockReturnThis(),
      expire: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue([[null, 3], [null, 1]]),
    };

    const redisMock = {
      multi: vi.fn().mockReturnValue(multiMock),
    } as unknown as ReturnType<typeof redisModule.getWebRedis>;

    vi.spyOn(redisModule, "getWebRedis").mockReturnValue(redisMock);
    vi.spyOn(redisModule, "ensureConnected").mockResolvedValue();

    const result = await checkUserActionRateLimit("user-1", "sync_media", 5, 60);

    expect(result.allowed).toBe(true);
    expect(result.error).toBeUndefined();
    expect(multiMock.incr).toHaveBeenCalledWith("rl:action:sync_media:user-1");
    expect(multiMock.expire).toHaveBeenCalledWith("rl:action:sync_media:user-1", 60, "NX");
  });

  it("blocks action and returns friendly error when count exceeds limit", async () => {
    const multiMock = {
      incr: vi.fn().mockReturnThis(),
      expire: vi.fn().mockReturnThis(),
      exec: vi.fn().mockResolvedValue([[null, 6], [null, 1]]),
    };

    const redisMock = {
      multi: vi.fn().mockReturnValue(multiMock),
    } as unknown as ReturnType<typeof redisModule.getWebRedis>;

    vi.spyOn(redisModule, "getWebRedis").mockReturnValue(redisMock);
    vi.spyOn(redisModule, "ensureConnected").mockResolvedValue();

    const result = await checkUserActionRateLimit("user-1", "sync_media", 5, 120);

    expect(result.allowed).toBe(false);
    expect(result.error).toContain("Too many requests");
    expect(result.error).toContain("2 minutes");
  });

  it("fails open when Redis operation throws an error", async () => {
    const redisMock = {
      multi: vi.fn().mockImplementation(() => {
        throw new Error("Redis cluster down");
      }),
    } as unknown as ReturnType<typeof redisModule.getWebRedis>;

    vi.spyOn(redisModule, "getWebRedis").mockReturnValue(redisMock);
    vi.spyOn(redisModule, "ensureConnected").mockResolvedValue();

    const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});

    const result = await checkUserActionRateLimit("user-1", "sync_media", 5, 60);

    expect(result.allowed).toBe(true);
    expect(consoleErrorSpy).toHaveBeenCalled();
  });
});
