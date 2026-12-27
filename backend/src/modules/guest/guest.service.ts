import type { PrismaClient } from "@prisma/client";
import { createOpaqueToken } from "../../common/tokens.js";
import { hashGuestSessionCookie, verifyVersionedHash } from "../../common/hmac.js";
import type { Env } from "../../config/env.js";
import { GUEST_SESSION_TTL_SECONDS } from "../../config/ttl.js";

export interface GuestSession {
  id: string;
  isNew: boolean;
  rawCookie?: string;
}

export class GuestSessionService {
  constructor(private readonly prisma: PrismaClient) {}

  /** Pré-initialisation : POST /guest-session/init, sans Idempotency-Key. */
  async init(env: Env): Promise<{ id: string; rawCookie: string; expiresAt: Date }> {
    const rawCookie = createOpaqueToken();
    const version = env.idempotencyScopeKeyVersion;
    const tokenHash = hashGuestSessionCookie(env, version, rawCookie);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + GUEST_SESSION_TTL_SECONDS * 1000);

    const record = await this.prisma.guestOrderSession.create({
      data: {
        tokenHash,
        tokenKeyVersion: version,
        createdAt: now,
        expiresAt,
        lastSeenAt: now,
      },
    });

    return { id: record.id, rawCookie, expiresAt };
  }

  /**
   * Résout un cookie opaque depuis son HMAC versionné.
   * La vérification utilise la version enregistrée sur la ligne, jamais la version courante
   * par défaut ; aucune ré-hachage ni stockage du cookie brut (C23/C24).
   */
  async resolve(env: Env, rawCookie: string | undefined): Promise<GuestSession | null> {
    if (!rawCookie) {
      return null;
    }

    const versions = Object.keys(env.idempotencyScopeSecrets)
      .map(Number)
      .sort((a, b) => b - a);

    for (const version of versions) {
      const tokenHash = hashGuestSessionCookie(env, version, rawCookie);
      const record = await this.prisma.guestOrderSession.findUnique({ where: { tokenHash } });
      if (!record) {
        continue;
      }

      const matches = verifyVersionedHash(
        record.tokenHash,
        (storedVersion) => hashGuestSessionCookie(env, storedVersion, rawCookie),
        record.tokenKeyVersion,
      );
      if (!matches || record.revokedAt !== null || record.expiresAt <= new Date()) {
        return null;
      }

      await this.prisma.guestOrderSession.update({
        where: { id: record.id },
        data: { lastSeenAt: new Date() },
      });
      return { id: record.id, isNew: false };
    }

    return null;
  }

  /** Réutilise une session valide ou en crée une nouvelle (perte de cookie = intention distincte). */
  async ensure(env: Env, rawCookie: string | undefined): Promise<GuestSession> {
    const existing = await this.resolve(env, rawCookie);
    if (existing) {
      return existing;
    }

    const created = await this.init(env);
    return { id: created.id, isNew: true, rawCookie: created.rawCookie };
  }
}
