import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis/cloudflare";

// Cache for ratelimiters (since workers are stateful per isolate)
const cache = new Map();

export interface ThrottleConfig {
  upstashRestUrl: string;
  upstashRestToken: string;
  commenterWindowSeconds?: number; // default 86400 (24h)
  accountPerHour?: number; // default 100
}

export function createThrottles(config: ThrottleConfig) {
  const redis = new Redis({
    url: config.upstashRestUrl,
    token: config.upstashRestToken,
  });

  // Limit 1: Per commenter per campaign. Default 1 per 24h
  const commenterWindow = config.commenterWindowSeconds || 86400;
  const commenterRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(1, `${commenterWindow} s`),
    ephemeralCache: cache,
    analytics: false,
  });

  // Limit 2: Per IG account global. Default 100 per 1h
  const accountPerHour = config.accountPerHour || 100;
  const accountRatelimit = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(accountPerHour, "3600 s"),
    ephemeralCache: cache,
    analytics: false,
  });

  return {
    async checkCommenterLimit(campaignId: string, commenterId: string) {
      const key = `rl:commenter:${campaignId}:${commenterId}`;
      return commenterRatelimit.limit(key);
    },
    
    async checkAccountLimit(igAccountId: string) {
      const key = `rl:account:${igAccountId}:hour`;
      return accountRatelimit.limit(key);
    }
  };
}
