import { Prisma, type PrismaClient } from "@prisma/client";
import { AppError } from "../../common/errors.js";
import { redactForAudit } from "../../common/redact.js";
import { translateDatabaseError } from "../../common/db-errors.js";

const DELIVERY_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["ASSIGNED", "CANCELLED"],
  ASSIGNED: ["IN_TRANSIT", "FAILED", "CANCELLED"],
  IN_TRANSIT: ["DELIVERED", "FAILED"],
  DELIVERED: [],
  FAILED: [],
  CANCELLED: [],
};

export interface DeliveryPublicResponse {
  id: string;
  orderId: string;
  status: string;
  addressLine: string;
  zone: string | null;
  instructions: string | null;
  assignedToStaffUserId: string | null;
  createdAt: string;
  dispatchedAt: string | null;
  deliveredAt: string | null;
  failedAt: string | null;
}

function serializeDelivery(row: {
  id: string;
  orderId: string;
  status: string;
  addressLine: string;
  zone: string | null;
  instructions: string | null;
  assignedToStaffUserId: string | null;
  createdAt: Date;
  dispatchedAt: Date | null;
  deliveredAt: Date | null;
  failedAt: Date | null;
}): DeliveryPublicResponse {
  return {
    id: row.id,
    orderId: row.orderId,
    status: row.status,
    addressLine: row.addressLine,
    zone: row.zone,
    instructions: row.instructions,
    assignedToStaffUserId: row.assignedToStaffUserId,
    createdAt: row.createdAt.toISOString(),
    dispatchedAt: row.dispatchedAt?.toISOString() ?? null,
    deliveredAt: row.deliveredAt?.toISOString() ?? null,
    failedAt: row.failedAt?.toISOString() ?? null,
  };
}

export interface UpdateDeliveryInput {
  status?: string | undefined;
  assignedToStaffUserId?: string | null | undefined;
  addressLine?: string | undefined;
  zone?: string | undefined;
  instructions?: string | null | undefined;
}

export class DeliveryService {
  constructor(private readonly prisma: PrismaClient) {}

  async list(): Promise<DeliveryPublicResponse[]> {
    const rows = await this.prisma.delivery.findMany({ orderBy: { createdAt: "desc" } });
    return rows.map(serializeDelivery);
  }

  async update(
    id: string,
    input: UpdateDeliveryInput,
    staffUserId: string,
  ): Promise<DeliveryPublicResponse> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Ordre de verrous uniforme Order -> Delivery.
        const found = await tx.$queryRaw<Array<{ order_id: string }>>(Prisma.sql`
          SELECT "order_id" FROM "delivery" WHERE "id" = ${id}
        `);
        const orderId = found[0]?.order_id;
        if (!orderId) {
          throw new AppError("ORDER_NOT_FOUND", "Delivery not found", 404);
        }

        await tx.$queryRaw(Prisma.sql`
          SELECT "id" FROM "order" WHERE "id" = ${orderId} FOR UPDATE
        `);
        const locked = await tx.$queryRaw<Array<{
          id: string;
          status: string;
          assigned_to_staff_user_id: string | null;
        }>>(Prisma.sql`
          SELECT "id", "status", "assigned_to_staff_user_id"
          FROM "delivery" WHERE "id" = ${id} FOR UPDATE
        `);
        const current = locked[0];
        if (!current) {
          throw new AppError("ORDER_NOT_FOUND", "Delivery not found", 404);
        }
        if (input.status && !DELIVERY_TRANSITIONS[current.status]?.includes(input.status)) {
          throw new AppError("INVALID_TRANSITION", "Invalid delivery status transition", 409);
        }
        if (
          input.status === "ASSIGNED" &&
          !input.assignedToStaffUserId &&
          !current.assigned_to_staff_user_id
        ) {
          throw new AppError(
            "DELIVERY_ASSIGNMENT_REQUIRED",
            "Assign an active staff member before marking the delivery as assigned",
            422,
          );
        }
        if (
          input.assignedToStaffUserId &&
          input.assignedToStaffUserId !== current.assigned_to_staff_user_id
        ) {
          const assignee = await tx.staffUser.findFirst({
            where: { id: input.assignedToStaffUserId, isActive: true },
            select: { id: true },
          });
          if (!assignee) {
            throw new AppError(
              "DELIVERY_ASSIGNMENT_INVALID",
              "Delivery assignee must be an active staff member",
              422,
            );
          }
        }

        const now = new Date();
        const updated = await tx.delivery.update({
          where: { id },
          data: {
            ...(input.status ? { status: input.status } : {}),
            ...(input.assignedToStaffUserId !== undefined
              ? { assignedToStaffUserId: input.assignedToStaffUserId }
              : {}),
            ...(input.addressLine !== undefined ? { addressLine: input.addressLine } : {}),
            ...(input.zone !== undefined ? { zone: input.zone } : {}),
            ...(input.instructions !== undefined ? { instructions: input.instructions } : {}),
            ...(input.status === "IN_TRANSIT" ? { dispatchedAt: now } : {}),
            ...(input.status === "DELIVERED" ? { deliveredAt: now } : {}),
            ...(input.status === "FAILED" ? { failedAt: now } : {}),
          },
        });
        await tx.auditLog.create({
          data: {
            actorStaffUserId: staffUserId,
            action: "DELIVERY_UPDATE",
            entityType: "Delivery",
            entityId: id,
            beforeSnapshot: { status: current.status },
            afterSnapshot: {
              status: updated.status,
              assignedToStaffUserId: updated.assignedToStaffUserId,
              instructions: redactForAudit(updated.instructions),
            },
          },
        });
        return serializeDelivery(updated);
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      translateDatabaseError(error);
    }
  }
}
