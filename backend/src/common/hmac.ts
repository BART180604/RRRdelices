import { createHmac, timingSafeEqual } from "node:crypto";
import type { Env } from "../config/env.js";

/** Domaine séparé pour les liens de suivi invité (option B, C24). */
export function hashTrackingToken(env: Env, version: number, rawToken: string): string {
  return hmacHex(requireSecret(env.trackingTokenSecrets, version), `tracking:${rawToken}`);
}

/** Domaine séparé pour le cookie opaque de session invité (C23). */
export function hashGuestSessionCookie(env: Env, version: number, rawCookie: string): string {
  return hmacHex(requireSecret(env.idempotencyScopeSecrets, version), `guest-session:${rawCookie}`);
}

/**
 * Calcule le hash d'un secret brut avec la version stockée sur la ligne,
 * puis comparaison en temps constant. Aucun ré-hachage avec une autre clé.
 */
export function verifyVersionedHash(
  expectedHash: string,
  computeWithVersion: (version: number) => string,
  storedVersion: number,
): boolean {
  const actual = computeWithVersion(storedVersion);
  const left = Buffer.from(expectedHash, "hex");
  const right = Buffer.from(actual, "hex");
  return left.length === right.length && timingSafeEqual(left, right);
}

export function requireSecret(secrets: Record<number, string>, version: number): string {
  const secret = secrets[version];
  if (!secret) {
    throw new Error(`Missing HMAC secret for key version ${version}`);
  }
  return secret;
}

function hmacHex(secret: string, value: string): string {
  return createHmac("sha256", secret).update(value).digest("hex");
}
