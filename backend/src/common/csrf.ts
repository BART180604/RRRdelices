import type { FastifyRequest } from "fastify";
import type { Env } from "../config/env.js";
import { AppError } from "./errors.js";

/** Vérification de l'origine pour les routes authentifiées par cookie (CSRF). */
export function assertAllowedOrigin(origin: string | undefined, env: Env): void {
  const allowed = env.CORS_ORIGINS.split(",").map((value) => value.trim());
  if (!origin || !allowed.includes(origin)) {
    throw new AppError("CSRF_ORIGIN_REJECTED", "Origin rejected", 403);
  }
}

export function getIdempotencyKey(request: FastifyRequest): string {
  const header = request.headers["idempotency-key"];
  const value = typeof header === "string" ? header.trim() : "";
  if (value.length < 8 || value.length > 128) {
    throw new AppError(
      "IDEMPOTENCY_KEY_REQUIRED",
      "Idempotency-Key header is required (8 to 128 characters)",
      400,
    );
  }
  return value;
}
