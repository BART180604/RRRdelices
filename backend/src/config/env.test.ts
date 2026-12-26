import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

const validEnv = {
  DATABASE_URL: "postgresql://triple_r:password@localhost:5432/triple_r_delices",
  REDIS_URL: "redis://localhost:6379",
  PORT: "3000",
  BUSINESS_TIMEZONE: "Africa/Porto-Novo",
  REFRESH_TOKEN_SECRET: "refresh-secret-at-least-32-characters",
  TRACKING_TOKEN_SECRET_V1: "tracking-secret-at-least-32-characters",
  IDEMPOTENCY_SCOPE_SECRET: "idempotency-secret-at-least-32-characters",
  CORS_ORIGINS: "http://localhost:3000",
};

describe("parseEnv", () => {
  it("accepts a valid environment", () => {
    expect(parseEnv(validEnv)).toMatchObject({
      PORT: 3000,
      BUSINESS_TIMEZONE: "Africa/Porto-Novo",
    });
  });

  it("fails when a required variable is missing", () => {
    expect(() => parseEnv({ ...validEnv, DATABASE_URL: undefined })).toThrow("Invalid environment");
  });

  it("fails for an invalid timezone", () => {
    expect(() => parseEnv({ ...validEnv, BUSINESS_TIMEZONE: "Not/A_Timezone" })).toThrow(
      "BUSINESS_TIMEZONE",
    );
  });
});
