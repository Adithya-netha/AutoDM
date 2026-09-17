import type Redis from "ioredis";
import { createLogger } from "@AutoDM/shared";

const log = createLogger("Queue.Throttle");

export interface ThrottleConfig {
  redisClient: Redis;
  commenterWindowSeconds?: number; // default 86400 (24h)
  accountPerHour?: number; // default soft cap 600 (Meta hard cap 750)
}

const ACCOUNT_SLIDING_WINDOW_LUA = `
-- KEYS[1] = rl:account:{igAccountId}:hour
-- ARGV[1] = now_ms, ARGV[2] = window_start_ms, ARGV[3] = limit, ARGV[4] = member, ARGV[5] = ttl_sec
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, ARGV[2])
local count = redis.call('ZCARD', KEYS[1])
if count >= tonumber(ARGV[3]) then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  local oldest_score = (oldest and oldest[2]) and oldest[2] or ARGV[1]
  return {0, tostring(oldest_score)}
end
redis.call('ZADD', KEYS[1], ARGV[1], ARGV[4])
redis.call('EXPIRE', KEYS[1], ARGV[5])
return {1, "0"}
`;

export function createThrottles(config: ThrottleConfig) {
  const redis = config.redisClient;
  const defaultCommenterWindow = config.commenterWindowSeconds || 86400;
  const defaultAccountPerHour = config.accountPerHour || 600; // Soft cap at 600/hr (Meta hard cap is 750/hr)

  let cachedDynamicSettings: { accountPerHour?: number; commenterWindow?: number } | null = null;
  let lastDynamicCheck = 0;

  async function resolveThrottles(): Promise<{ commenterWindow: number; accountPerHour: number }> {
    const now = Date.now();
    if (cachedDynamicSettings && now - lastDynamicCheck < 15000) {
      return {
        commenterWindow: cachedDynamicSettings.commenterWindow ?? defaultCommenterWindow,
        accountPerHour: cachedDynamicSettings.accountPerHour ?? defaultAccountPerHour,
      };
    }

    try {
      const raw = await redis.get("cache:system_settings");
      if (raw) {
        const parsed = JSON.parse(raw);
        cachedDynamicSettings = {
          accountPerHour: typeof parsed.throttle_account_per_hour === "number" ? parsed.throttle_account_per_hour : undefined,
          commenterWindow: typeof parsed.commenter_window_seconds === "number" ? parsed.commenter_window_seconds : undefined,
        };
      }
    } catch {
      // Fall back cleanly to defaults on parse/redis error
    }
    lastDynamicCheck = now;

    return {
      commenterWindow: cachedDynamicSettings?.commenterWindow ?? defaultCommenterWindow,
      accountPerHour: cachedDynamicSettings?.accountPerHour ?? defaultAccountPerHour,
    };
  }

  return {
    async checkCommenterLimit(campaignId: string, commenterId: string): Promise<{ success: boolean }> {
      const { commenterWindow } = await resolveThrottles();
      const key = `rl:commenter:${campaignId}:${commenterId}`;
      const res = await redis.set(key, "1", "EX", commenterWindow, "NX");
      return { success: res !== null };
    },

    async releaseCommenterLimit(campaignId: string, commenterId: string): Promise<void> {
      const key = `rl:commenter:${campaignId}:${commenterId}`;
      await redis.del(key).catch(() => {});
    },

    async checkAccountLimit(igAccountId: string): Promise<{ success: boolean; retryDelayMs?: number }> {
      const { accountPerHour } = await resolveThrottles();
      const key = `rl:account:${igAccountId}:hour`;
      const now = Date.now();
      const windowStart = now - 3600 * 1000;
      const member = `${now}-${Math.random().toString(36).substring(2, 9)}`;

      try {
        const result = (await redis.eval(
          ACCOUNT_SLIDING_WINDOW_LUA,
          1,
          key,
          now.toString(),
          windowStart.toString(),
          accountPerHour.toString(),
          member,
          "3600"
        )) as [number, string];

        const [allowed, oldestScoreStr] = result;
        if (allowed === 1) {
          return { success: true };
        }

        const oldestScore = parseInt(oldestScoreStr, 10) || now;
        const retryDelayMs = Math.max(1000, oldestScore + 3600 * 1000 - now);
        return { success: false, retryDelayMs };
      } catch (err) {
        log.error("Redis Lua throttle execution failed — failing closed", { err });
        // Fail closed for safety
        return { success: false, retryDelayMs: 60000 };
      }
    },
  };
}

