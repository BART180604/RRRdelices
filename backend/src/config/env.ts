import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.url(),
  REDIS_URL: z.url(),
  PORT: z.coerce.number().int().min(1).max(65_535),
  BUSINESS_TIMEZONE: z.string().min(1).refine(isValidTimeZone, {
    message: "BUSINESS_TIMEZONE must be a valid IANA timezone",
  }),
  REFRESH_TOKEN_SECRET: z.string().min(32),
  ACCESS_TOKEN_SECRET: z.string().min(32),
  OTP_SECRET: z.string().min(32),
  SMTP_URL: z.url(),
  SMTP_FROM: z.email(),
  TRACKING_TOKEN_SECRET_V1: z.string().min(32),
  IDEMPOTENCY_SCOPE_SECRET: z.string().min(32),
  CORS_ORIGINS: z.string().min(1),
  JWT_ISSUER: z.string().min(1).default("triple-r-delices"),
  JWT_AUDIENCE: z.string().min(1).default("triple-r-delices-api"),
  ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
  REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).default(2_592_000),
  OTP_TTL_SECONDS: z.coerce.number().int().min(60).default(300),
  OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(5),
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(input: NodeJS.ProcessEnv): Env {
  const parsed = envSchema.safeParse(input);

  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${message}`);
  }

  return parsed.data;
}

export function corsOrigins(env: Env): string[] {
  return env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}
