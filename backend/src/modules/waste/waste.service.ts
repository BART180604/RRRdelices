import type { PrismaClient } from "@prisma/client";
import { AppError } from "../../common/errors.js";
import { hashRequest, runWithIdempotency } from "../../common/idempotency.js";
import { redactForAudit } from "../../common/redact.js";
import type { CreateWasteRecordInput } from "./waste.types.js";

export interface WasteRecordResponse {
  id: string;
  productId: string | null;
  productNameSnapshot: string;
  quantity: number;
  reason: string;
  recordedByStaffUserId: string;
  occurredAt: string;
  notes: string | null;
}

interface WasteRecordRow {
  id: string;
  productId: string | null;
  productNameSnapshot: string;
  quantity: number;
  reason: string;
  recordedByStaffUserId: string;
  occurredAt: Date;
  notes: string | null;
}

function serializeWasteRecord(row: WasteRecordRow): WasteRecordResponse {
  return {
    id: row.id,
    productId: row.productId,
    productNameSnapshot: row.productNameSnapshot,
    quantity: row.quantity,
    reason: row.reason,
    recordedByStaffUserId: row.recordedByStaffUserId,
    occurredAt: row.occurredAt.toISOString(),
    notes: row.notes,
  };
}

export class WasteService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(): Promise<WasteRecordResponse[]> {
    const records = await this.prisma.wasteRecord.findMany({
      orderBy: { occurredAt: "desc" },
    });
    return records.map(serializeWasteRecord);
  }

  async create(
    input: CreateWasteRecordInput,
    staffUserId: string,
    idempotencyKey: string,
  ): Promise<WasteRecordResponse> {
    const result = await runWithIdempotency<WasteRecordResponse>({
      prisma: this.prisma,
      operation: "WASTE_RECORD_CREATE",
      actorScope: `STAFF:${staffUserId}`,
      key: idempotencyKey,
      requestHash: hashRequest(input),
      execute: async (tx) => {
        let productNameSnapshot = input.productNameSnapshot ?? "";
        if (input.productId) {
          const product = await tx.product.findUnique({
            where: { id: input.productId },
            select: { name: true },
          });
          if (!product) {
            throw new AppError("NOT_FOUND", "Product not found", 404);
          }
          productNameSnapshot = product.name;
        } else if (!input.productNameSnapshot) {
          throw new AppError(
            "VALIDATION_ERROR",
            "Product name is required when no product is selected",
            422,
          );
        }

        const record = await tx.wasteRecord.create({
          data: {
            productId: input.productId ?? null,
            productNameSnapshot,
            quantity: input.quantity,
            reason: input.reason,
            recordedByStaffUserId: staffUserId,
            occurredAt: new Date(),
            notes: input.notes ?? null,
          },
        });
        await tx.auditLog.create({
          data: {
            actorStaffUserId: staffUserId,
            action: "WASTE_RECORD_CREATE",
            entityType: "WasteRecord",
            entityId: record.id,
            afterSnapshot: {
              productNameSnapshot: redactForAudit(record.productNameSnapshot),
              quantity: record.quantity,
              reason: record.reason,
              occurredAt: record.occurredAt.toISOString(),
              notes: redactForAudit(record.notes),
            },
          },
        });
        const response = serializeWasteRecord(record);
        return { response, resourceId: record.id };
      },
    });
    return result.response;
  }
}
