import Redis from "ioredis";

export interface ThrottleConfig {
  redisClient: Redis;
  commenterWindowSeconds?: number; // default 86400 (24h)
  accountPerHour?: number; // default 100
}

export function createThrottles(config: ThrottleConfig) {
  const redis = config.redisClient;

  const commenterWindow = config.commenterWindowSeconds || 86400;
  const accountPerHour = config.accountPerHour || 750;

  async function checkLimit(key: string, limit: number, windowSecs: number) {
    const now = Date.now();
    const windowStart = now - windowSecs * 1000;
    
    // Redis transaction
    const pipeline = redis.pipeline();
    pipeline.zremrangebyscore(key, 0, windowStart);
    pipeline.zadd(key, now, `${now}-${Math.random()}`);
    pipeline.zcard(key);
    pipeline.expire(key, windowSecs);
    
    const results = await pipeline.exec();
    if (!results) return { success: false };
    
    const count = results[2][1] as number;
    return { success: count <= limit };
  }

  return {
    async checkCommenterLimit(campaignId: string, commenterId: string) {
      const key = `rl:commenter:${campaignId}:${commenterId}`;
      return checkLimit(key, 1, commenterWindow);
    },
    
    async checkAccountLimit(igAccountId: string) {
      const key = `rl:account:${igAccountId}:hour`;
      return checkLimit(key, accountPerHour, 3600);
    }
  };
}
