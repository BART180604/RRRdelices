import { describe, expect, it, vi } from "vitest";
import { buildApp } from "./app.js";
import { parseEnv } from "./config/env.js";
import type { PrismaLike, RedisLike } from "./types/dependencies.js";

const env = parseEnv({
  DATABASE_URL: "postgresql://triple_r:password@localhost:5432/triple_r_delices",
  REDIS_URL: "redis://localhost:6379",
  PORT: "3000",
  BUSINESS_TIMEZONE: "Africa/Porto-Novo",
  REFRESH_TOKEN_SECRET: "refresh-secret-at-least-32-characters",
  ACCESS_TOKEN_SECRET: "access-secret-at-least-32-characters",
  OTP_SECRET: "otp-secret-at-least-32-characters",
  SMTP_URL: "smtp://localhost:1025",
  SMTP_FROM: "noreply@example.test",
  TRACKING_TOKEN_SECRET_V1: "tracking-secret-at-least-32-characters",
  IDEMPOTENCY_SCOPE_SECRET: "idempotency-secret-at-least-32-characters",
  CORS_ORIGINS: "http://localhost:3000",
  JWT_ISSUER: "triple-r-delices",
  JWT_AUDIENCE: "triple-r-delices-api",
  ACCESS_TOKEN_TTL_SECONDS: "900",
  REFRESH_TOKEN_TTL_SECONDS: "2592000",
  OTP_TTL_SECONDS: "300",
  OTP_MAX_ATTEMPTS: "5",
  NODE_ENV: "test",
});

function dependencies(prismaDown = false, redisDown = false) {
  const prisma: PrismaLike = {
    $queryRawUnsafe: vi.fn(async () => {
      if (prismaDown) {
        throw new Error("database unavailable");
      }
      return [{ "?column?": 1 }];
    }),
  };
  const redis: RedisLike = {
    status: "ready",
    connect: vi.fn(async () => undefined),
    ping: vi.fn(async () => {
      if (redisDown) {
        throw new Error("redis unavailable");
      }
      return "PONG";
    }),
  };

  return { prisma, redis };
}

describe("health routes", () => {
  it("reports liveness", async () => {
    const app = await buildApp({ env, dependencies: dependencies() });
    const response = await app.inject({ method: "GET", url: "/health/live" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
    await app.close();
  });

  it("reports degraded readiness when Redis is unavailable", async () => {
    const app = await buildApp({
      env,
      dependencies: dependencies(false, true),
    });
    const response = await app.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      status: "degraded",
      dependencies: { postgres: "up", redis: "down" },
    });
    await app.close();
  });

  it("reports unavailable readiness when PostgreSQL is unavailable", async () => {
    const app = await buildApp({
      env,
      dependencies: dependencies(true, false),
    });
    const response = await app.inject({ method: "GET", url: "/health/ready" });

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({
      status: "unavailable",
      dependencies: { postgres: "down", redis: "unknown" },
    });
    await app.close();
  });
});

describe("CORS", () => {
  it("allows only a configured origin", async () => {
    const app = await buildApp({ env, dependencies: dependencies() });
    const allowed = await app.inject({
      method: "GET",
      url: "/health/live",
      headers: { origin: "http://localhost:3000" },
    });
    const denied = await app.inject({
      method: "GET",
      url: "/health/live",
      headers: { origin: "https://not-allowed.example" },
    });

    expect(allowed.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
    expect(denied.headers["access-control-allow-origin"]).toBeUndefined();
    await app.close();
  });
});

describe("rate limit", () => {
  it("returns 429 after the configured limit", async () => {
    const app = await buildApp({
      env,
      dependencies: dependencies(),
      rateLimit: { max: 1, timeWindow: 60_000 },
    });

    expect((await app.inject({ method: "GET", url: "/health/live" })).statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/health/live" })).statusCode).toBe(429);
    await app.close();
  });
});
