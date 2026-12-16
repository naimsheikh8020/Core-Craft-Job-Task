import Redis from "ioredis";
import env from "./env.js";

const redis = env.REDIS_URL
  ? new Redis(env.REDIS_URL, {
      lazyConnect: true,
      enableOfflineQueue: false,
      maxRetriesPerRequest: 1,
      retryStrategy: (attempt) => (
        attempt > 3 ? null : Math.min(attempt * 250, 1500)
      ),
    })
  : null;

if (redis) {
  redis.on("error", (error) => {
    console.error("Redis client error:", error.message);
  });
}

export async function connectRedis() {
  if (!redis) {
    console.warn("REDIS_URL is not configured; live answer sync will use PostgreSQL directly.");
    return false;
  }

  try {
    if (redis.status === "wait") {
      await redis.connect();
    }
    await redis.ping();
    return true;
  } catch (error) {
    console.error("Redis is unavailable; live answer sync will use PostgreSQL directly:", error.message);
    return false;
  }
}

export function isRedisAvailable() {
  return Boolean(redis && redis.status === "ready");
}

export async function closeRedis() {
  if (redis && redis.status !== "end") {
    await redis.quit();
  }
}

export default redis;