import { RateLimiterRedis, RateLimiterMemory } from "rate-limiter-flexible";
import { redis } from "../lib/redis.js";
import type { Request, Response, NextFunction } from "express";

// Use Redis if available, otherwise fall back to in-memory
let claimLimiter: RateLimiterRedis | RateLimiterMemory;
let walletLimiter: RateLimiterRedis | RateLimiterMemory;

try {
  claimLimiter = new RateLimiterRedis({
    storeClient: redis,
    keyPrefix: "furtim_claim_ip",
    points: 5,     // 5 attempts
    duration: 60,  // per 60 seconds
  });

  walletLimiter = new RateLimiterRedis({
    storeClient: redis,
    keyPrefix: "furtim_claim_wallet",
    points: 2,     // 2 claims
    duration: 60,  // per 60 seconds
  });
} catch {
  console.warn("⚠️  Redis not available, using in-memory rate limiter");
  claimLimiter = new RateLimiterMemory({ points: 5, duration: 60 });
  walletLimiter = new RateLimiterMemory({ points: 2, duration: 60 });
}

export async function claimRateLimiter(req: Request, res: Response, next: NextFunction) {
  try {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    await claimLimiter.consume(ip);

    const walletAddress = req.body?.walletAddress;
    if (walletAddress) {
      await walletLimiter.consume(walletAddress);
    }

    next();
  } catch {
    res.status(429).json({
      success: false,
      error: "Too many claim attempts. Please wait and try again.",
    });
  }
}

// General API rate limiter
let apiLimiter: RateLimiterRedis | RateLimiterMemory;
try {
  apiLimiter = new RateLimiterRedis({
    storeClient: redis,
    keyPrefix: "furtim_api",
    points: 100,
    duration: 60,
  });
} catch {
  apiLimiter = new RateLimiterMemory({ points: 100, duration: 60 });
}

export async function apiRateLimiter(req: Request, res: Response, next: NextFunction) {
  try {
    const ip = req.ip || req.socket.remoteAddress || "unknown";
    await apiLimiter.consume(ip);
    next();
  } catch {
    res.status(429).json({
      success: false,
      error: "Too many requests. Please slow down.",
    });
  }
}
