import Redis from "ioredis";

const redisUrl = process.env.REDIS_URL || "redis://localhost:6379";

export const redis = new Redis(redisUrl, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const delay = Math.min(times * 200, 2000);
    return delay;
  },
  lazyConnect: true,
});

redis.on("connect", () => {
  console.log("✅ Redis connected");
});

redis.on("error", (err) => {
  console.warn("⚠️  Redis error:", err.message);
});

// Try to connect, but don't crash if Redis is unavailable
redis.connect().catch((err) => {
  console.warn("⚠️  Redis connection failed (rate limiting disabled):", err.message);
});
