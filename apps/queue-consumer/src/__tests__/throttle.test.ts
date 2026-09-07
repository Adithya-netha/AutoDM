import { describe, it, expect, vi, beforeEach } from "vitest";
import { createThrottles } from "../throttle";

describe("createThrottles - Sliding Window Lua & Commenter Rate Limiter", () => {
  let mockRedis: any;

  beforeEach(() => {
    mockRedis = {
      set: vi.fn(),
      eval: vi.fn(),
    };
  });

  it("allows commenter if not yet seen within window (SET NX returns OK)", async () => {
    mockRedis.set.mockResolvedValue("OK");
    const throttles = createThrottles({
      redisClient: mockRedis,
      commenterWindowSeconds: 86400,
      accountPerHour: 600,
    });

    const result = await throttles.checkCommenterLimit("camp_1", "user_123");
    expect(result.success).toBe(true);
    expect(mockRedis.set).toHaveBeenCalledWith("rl:commenter:camp_1:user_123", "1", "EX", 86400, "NX");
  });

  it("blocks commenter if already seen within window (SET NX returns null)", async () => {
    mockRedis.set.mockResolvedValue(null);
    const throttles = createThrottles({
      redisClient: mockRedis,
      commenterWindowSeconds: 86400,
      accountPerHour: 600,
    });

    const result = await throttles.checkCommenterLimit("camp_1", "user_123");
    expect(result.success).toBe(false);
  });

  it("allows account send when Lua throttle returns [1, count, 0]", async () => {
    mockRedis.eval.mockResolvedValue([1, "0"]);
    const throttles = createThrottles({
      redisClient: mockRedis,
      commenterWindowSeconds: 86400,
      accountPerHour: 600,
    });

    const result = await throttles.checkAccountLimit("ig_acc_1");
    expect(result.success).toBe(true);
  });

  it("blocks account send when Lua throttle returns [0, oldestScore]", async () => {
    const now = Date.now();
    mockRedis.eval.mockResolvedValue([0, (now - 1000).toString()]);
    const throttles = createThrottles({
      redisClient: mockRedis,
      commenterWindowSeconds: 86400,
      accountPerHour: 600,
    });

    const result = await throttles.checkAccountLimit("ig_acc_1");
    expect(result.success).toBe(false);
    expect(result.retryDelayMs).toBeGreaterThan(0);
  });

  it("fails closed with 60000ms retryDelayMs when Redis eval throws an error", async () => {
    mockRedis.eval.mockRejectedValue(new Error("Redis cluster disconnected"));
    const throttles = createThrottles({
      redisClient: mockRedis,
      commenterWindowSeconds: 86400,
      accountPerHour: 600,
    });

    const result = await throttles.checkAccountLimit("ig_acc_1");
    expect(result.success).toBe(false);
    expect(result.retryDelayMs).toBe(60000);
  });
});

