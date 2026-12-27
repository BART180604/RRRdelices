import { createHash } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { translateDatabaseError } from "./db-errors.js";
import { AppError } from "./errors.js";

/**
 * Normalisation déterministe du payload (DATA_MODEL.md §3.6.1.2) :
 * clés triées, espaces de bord supprimés, téléphones normalisés,
 * emails en minuscules, absent ↔ null, ordre des options stabilisé.
 * Le téléphone est une donnée métier du hash, jamais une identité.
 */
export function canonicalize(value: unknown): unknown {
  if (value === undefined || value === null) {
    return null;
  }
  if (Array.isArray(value)) {
    const items = value.map(canonicalize);
    return [...items].sort((a, b) => JSON.stringify(a).localeCompare(JSON.stringify(b)));
  }
  if (typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const raw = (value as Record<string, unknown>)[key];
      if (key.toLowerCase() === "email" && typeof raw === "string") {
        result[key] = raw.trim().toLowerCase();
      } else if (key.toLowerCase() === "phone" && typeof raw === "string") {
        const trimmed = raw.trim();
        result[key] = trimmed.startsWith("+")
          ? `+${trimmed.slice(1).replace(/[^\d]/g, "")}`
          : trimmed.replace(/[^\d]/g, "");
      } else {
        result[key] = canonicalize(raw);
      }
    }
    return result;
  }
  if (typeof value === "string") {
    return value.trim();
  }
  return value;
}

export function hashRequest(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(canonicalize(payload))).digest("hex");
}

export interface IdempotentResult<TStored, TResponse = TStored> {
  response: TResponse;
  replayed: boolean;
  resourceId: string;
}

interface RunIdempotentArgs<TStored, TResponse> {
  prisma: PrismaClient;
  operation: string;
  actorScope: string;
  key: string;
  requestHash: string;
  execute: (tx: Prisma.TransactionClient) => Promise<{
    response: TStored;
    resourceId: string;
    httpResponse?: TResponse | undefined;
  }>;
}

/**
 * Transaction unique : INSERT IN_PROGRESS ... ON CONFLICT DO NOTHING,
 * opération métier, UPDATE SUCCEEDED, COMMIT.
 * En concurrence, ON CONFLICT attend la fin de la transaction qui détient la clé ;
 * le SELECT suivant relit la ligne SUCCEEDED (READ COMMITTED).
 * Toute erreur provoque le ROLLBACK de la ligne IN_PROGRESS et de l'opération.
 */
export async function runWithIdempotency<TStored, TResponse = TStored>(
  args: RunIdempotentArgs<TStored, TResponse>,
): Promise<IdempotentResult<TStored, TResponse>> {
  const { prisma, operation, actorScope, key, requestHash, execute } = args;

  try {
    return (await prisma.$transaction(async (tx) => {
      const inserted = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        INSERT INTO "idempotency_record" ("id", "operation", "actor_scope", "key", "request_hash", "status")
        VALUES (gen_random_uuid(), ${operation}, ${actorScope}, ${key}, ${requestHash}, 'IN_PROGRESS')
        ON CONFLICT ("operation", "actor_scope", "key") DO NOTHING
        RETURNING "id"
      `);

      if (inserted.length === 0) {
        const existing = await tx.$queryRaw<
          Array<{
            id: string;
            status: string;
            request_hash: string;
            response_json: TStored | null;
            resource_id: string | null;
          }>
        >(Prisma.sql`
          SELECT "id", "status", "request_hash", "response_json", "resource_id"
          FROM "idempotency_record"
          WHERE "operation" = ${operation} AND "actor_scope" = ${actorScope} AND "key" = ${key}
          FOR UPDATE
        `);

        const record = existing[0];
        if (!record) {
          throw new AppError("IDEMPOTENCY_IN_PROGRESS", "Idempotency record unavailable", 409);
        }
        if (record.status === "IN_PROGRESS" || record.status === "FAILED") {
          throw new AppError(
            "IDEMPOTENCY_IN_PROGRESS",
            "Idempotency record requires operator recovery",
            409,
          );
        }
        if (record.request_hash !== requestHash) {
          throw new AppError(
            "IDEMPOTENCY_KEY_REUSED",
            "Idempotency key was already used with a different request",
            409,
          );
        }
        if (!record.response_json || !record.resource_id) {
          throw new AppError("IDEMPOTENCY_IN_PROGRESS", "Idempotency response missing", 409);
        }

        return {
          response: record.response_json as unknown as TResponse,
          replayed: true,
          resourceId: record.resource_id,
        };
      }

      const result = await execute(tx);
      await tx.$executeRaw(Prisma.sql`
        UPDATE "idempotency_record"
        SET "status" = 'SUCCEEDED',
            "response_json" = ${JSON.stringify(result.response)}::jsonb,
            "resource_id" = ${result.resourceId}::uuid,
            "completed_at" = now()
        WHERE "id" = ${inserted[0]!.id}
      `);

      return {
        response: result.httpResponse ?? result.response,
        replayed: false,
        resourceId: result.resourceId,
      };
    })) as IdempotentResult<TStored, TResponse>;
  } catch (error) {
    translateDatabaseError(error);
  }
}
