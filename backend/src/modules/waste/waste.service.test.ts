import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { WasteService } from "./waste.service.js";

function buildService({
  product = null,
  recordId = "waste-record-id",
}: {
  product?: { name: string } | null;
  recordId?: string;
} = {}) {
  const record = {
    id: recordId,
    productId: product ? "product-id" : null,
    productNameSnapshot: product?.name ?? "Riz au gras",
    quantity: 2,
    reason: "UNSOLD",
    recordedByStaffUserId: "staff-id",
    occurredAt: new Date("2026-12-28T13:00:00.000Z"),
    notes: "Fin de service",
  };
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([{ id: "idempotency-id" }]),
    $executeRaw: vi.fn().mockResolvedValue(1),
    product: { findUnique: vi.fn().mockResolvedValue(product) },
    wasteRecord: { create: vi.fn().mockResolvedValue(record) },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx),
    ),
    wasteRecord: { findMany: vi.fn().mockResolvedValue([record]) },
  } as unknown as PrismaClient;
  return { service: new WasteService(prisma), prisma, tx, record };
}

describe("WasteService", () => {
  it("records a snapshot and audits the write in the idempotent transaction", async () => {
    const { service, tx } = buildService();
    const result = await service.create(
      {
        productNameSnapshot: "Riz au gras",
        quantity: 2,
        reason: "UNSOLD",
        notes: "Fin de service",
      },
      "staff-id",
      "waste-key-123",
    );

    expect(result).toMatchObject({
      productNameSnapshot: "Riz au gras",
      quantity: 2,
      reason: "UNSOLD",
      recordedByStaffUserId: "staff-id",
    });
    expect(tx.wasteRecord.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        productId: null,
        productNameSnapshot: "Riz au gras",
        quantity: 2,
        recordedByStaffUserId: "staff-id",
        reason: "UNSOLD",
        notes: "Fin de service",
      }),
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorStaffUserId: "staff-id",
        action: "WASTE_RECORD_CREATE",
        entityType: "WasteRecord",
        afterSnapshot: expect.objectContaining({
          productNameSnapshot: "Riz au gras",
          quantity: 2,
          reason: "UNSOLD",
          notes: "Fin de service",
        }),
      }),
    });
    expect(tx.$executeRaw).toHaveBeenCalledOnce();
  });

  it("uses the current product name for its immutable snapshot", async () => {
    const { service, tx } = buildService({ product: { name: "Plat actif" } });
    await service.create(
      {
        productId: "product-id",
        productNameSnapshot: "Nom falsifié côté client",
        quantity: 1,
        reason: "QUALITY_ISSUE",
      },
      "staff-id",
      "waste-key-456",
    );

    expect(tx.product.findUnique).toHaveBeenCalledWith({
      where: { id: "product-id" },
      select: { name: true },
    });
    expect(tx.wasteRecord.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ productNameSnapshot: "Plat actif" }),
    });
  });

  it("lists waste records newest first", async () => {
    const { service, prisma, record } = buildService();
    const result = await service.list();
    expect(result).toHaveLength(1);
    expect(result[0]?.occurredAt).toBe(record.occurredAt.toISOString());
    expect(prisma.wasteRecord.findMany).toHaveBeenCalledWith({
      orderBy: { occurredAt: "desc" },
    });
  });
});
