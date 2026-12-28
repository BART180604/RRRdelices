import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { DeliveryService } from "./deliveries.service.js";

function buildService(assignee: { id: string } | null = null) {
  const queryResults: unknown[][] = [
    [{ order_id: "order-id" }],
    [],
    [{ id: "delivery-id", status: "PENDING", assigned_to_staff_user_id: null }],
  ];
  const tx = {
    $queryRaw: vi.fn(async () => queryResults.shift() ?? []),
    staffUser: { findFirst: vi.fn().mockResolvedValue(assignee) },
  };
  const prisma = {
    $transaction: vi.fn(async (callback: (transaction: typeof tx) => Promise<unknown>) =>
      callback(tx),
    ),
  } as unknown as PrismaClient;
  return { service: new DeliveryService(prisma), tx };
}

describe("delivery assignment validation", () => {
  it("requires an assignee before the delivery status can become assigned", async () => {
    const { service, tx } = buildService();

    await expect(
      service.update("delivery-id", { status: "ASSIGNED" }, "staff-id"),
    ).rejects.toMatchObject({
      code: "DELIVERY_ASSIGNMENT_REQUIRED",
      statusCode: 422,
    });
    expect(tx.staffUser.findFirst).not.toHaveBeenCalled();
  });

  it("rejects assigning a staff member who is not active", async () => {
    const { service, tx } = buildService(null);

    await expect(
      service.update(
        "delivery-id",
        { assignedToStaffUserId: "inactive-staff-id" },
        "staff-id",
      ),
    ).rejects.toMatchObject({
      code: "DELIVERY_ASSIGNMENT_INVALID",
      statusCode: 422,
    });
    expect(tx.staffUser.findFirst).toHaveBeenCalledWith({
      where: { id: "inactive-staff-id", isActive: true },
      select: { id: true },
    });
  });
});
