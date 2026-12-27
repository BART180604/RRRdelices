import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

const validEnv = {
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

  it("accepts an empty optional Cloudinary config but rejects partial credentials", () => {
    expect(
      parseEnv({
        ...validEnv,
        CLOUDINARY_CLOUD_NAME: "",
        CLOUDINARY_API_KEY: "",
        CLOUDINARY_API_SECRET: "",
      }),
    ).toMatchObject({ CLOUDINARY_CLOUD_NAME: undefined });
    expect(() => parseEnv({ ...validEnv, CLOUDINARY_CLOUD_NAME: "triple-r-cloud" })).toThrow(
      "must be set together",
    );
  });
});
