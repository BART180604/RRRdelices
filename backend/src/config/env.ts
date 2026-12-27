import { z } from "zod";

const optionalEnvString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().min(1).optional(),
);

const baseEnvSchema = z
  .object({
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
    WEB_BASE_URL: z.url().optional(),
    CLOUDINARY_CLOUD_NAME: optionalEnvString,
    CLOUDINARY_API_KEY: optionalEnvString,
    CLOUDINARY_API_SECRET: optionalEnvString,
    JWT_ISSUER: z.string().min(1).default("triple-r-delices"),
    JWT_AUDIENCE: z.string().min(1).default("triple-r-delices-api"),
    ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).default(900),
    REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().min(300).default(2_592_000),
    OTP_TTL_SECONDS: z.coerce.number().int().min(60).default(300),
    OTP_MAX_ATTEMPTS: z.coerce.number().int().min(1).default(5),
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    LOG_LEVEL: z
      .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
      .default("info"),
  })
  .superRefine((env, context) => {
    const cloudinaryValues = [
      env.CLOUDINARY_CLOUD_NAME,
      env.CLOUDINARY_API_KEY,
      env.CLOUDINARY_API_SECRET,
    ];
    const configuredValues = cloudinaryValues.filter(Boolean).length;
    if (configuredValues > 0 && configuredValues < cloudinaryValues.length) {
      context.addIssue({
        code: "custom",
        message:
          "CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET must be set together",
        path: ["CLOUDINARY_CLOUD_NAME"],
      });
    }
  });

export interface Env extends z.infer<typeof baseEnvSchema> {
  /** Versions de clés HMAC de suivi, coexistence pour rotation sans ré-hachage (C24). */
  trackingTokenSecrets: Record<number, string>;
  trackingTokenKeyVersion: number;
  /** Versions de clés HMAC de session invité, idem. */
  idempotencyScopeSecrets: Record<number, string>;
  idempotencyScopeKeyVersion: number;
}

export function parseEnv(input: NodeJS.ProcessEnv): Env {
  const parsed = baseEnvSchema.safeParse(input);

  if (!parsed.success) {
    const message = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment: ${message}`);
  }

  const trackingTokenSecrets = collectVersionedSecrets(input, /^TRACKING_TOKEN_SECRET_V(\d+)$/);
  if (!trackingTokenSecrets[1]) {
    trackingTokenSecrets[1] = parsed.data.TRACKING_TOKEN_SECRET_V1;
  }

  const idempotencyScopeSecrets = collectVersionedSecrets(
    input,
    /^IDEMPOTENCY_SCOPE_SECRET_V(\d+)$/,
  );
  if (!idempotencyScopeSecrets[1]) {
    idempotencyScopeSecrets[1] = parsed.data.IDEMPOTENCY_SCOPE_SECRET;
  }

  return {
    ...parsed.data,
    trackingTokenSecrets,
    trackingTokenKeyVersion: latestVersion(trackingTokenSecrets),
    idempotencyScopeSecrets,
    idempotencyScopeKeyVersion: latestVersion(idempotencyScopeSecrets),
  };
}

export function corsOrigins(env: Env): string[] {
  return env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function collectVersionedSecrets(
  input: NodeJS.ProcessEnv,
  pattern: RegExp,
): Record<number, string> {
  const result: Record<number, string> = {};
  for (const [name, value] of Object.entries(input)) {
    const match = pattern.exec(name);
    if (match && value && value.length >= 32) {
      result[Number(match[1])] = value;
    }
  }
  return result;
}

function latestVersion(secrets: Record<number, string>): number {
  return Math.max(...Object.keys(secrets).map(Number));
}

function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format();
    return true;
  } catch {
    return false;
  }
}
