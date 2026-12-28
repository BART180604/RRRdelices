import { randomBytes } from "node:crypto";
import { Prisma, type PrismaClient } from "@prisma/client";
import { translateDatabaseError } from "../../common/db-errors.js";
import {
  creditOrderPointsIfEligible,
  reverseOrderPointsIfEarned,
} from "../loyalty/loyalty.service.js";
import { AppError } from "../../common/errors.js";
import { hashRequest, runWithIdempotency } from "../../common/idempotency.js";
import { hashTrackingToken, verifyVersionedHash } from "../../common/hmac.js";
import { redactForAudit } from "../../common/redact.js";
import { createOpaqueToken } from "../../common/tokens.js";
import type { Env } from "../../config/env.js";
import { TRACKING_TOKEN_TTL_SECONDS } from "../../config/ttl.js";
import { derivePaymentStatus, summarizePayments } from "../payments/payment-status.js";
import { priceItems, type CatalogProduct } from "./pricing.js";
import type { CreateManualOrderSchemaInput, CreateOrderSchemaInput } from "./orders.types.js";

export const orderInclude = {
  items: {
    include: {
      options: true,
      product: { select: { imageUrl: true } },
    },
    orderBy: { id: "asc" as const },
  },
  statusHistory: { orderBy: { createdAt: "asc" as const } },
  payments: {
    select: { id: true, kind: true, amountXof: true, originPaymentId: true },
    orderBy: { createdAt: "asc" as const },
  },
  delivery: true,
} as const;

export type OrderWithRelations = Prisma.OrderGetPayload<{ include: typeof orderInclude }>;

export interface OrderPublicResponse {
  id: string;
  referenceCode: string;
  orderStatus: string;
  paymentStatus: string;
  fulfillmentMode: string;
  subtotalXof: string;
  deliveryFeeXof: string;
  discountXof: string;
  totalXof: string;
  currencyCode: "XOF";
  source: string;
  placedAt: string;
  confirmedAt: string | null;
  completedAt: string | null;
  cancelledAt: string | null;
  items: Array<{
    productId: string | null;
    productNameSnapshot: string;
    productImageUrl: string | null;
    unitPriceXof: string;
    quantity: number;
    lineTotalXof: string;
    options: Array<{
      productOptionId: string | null;
      optionGroupNameSnapshot: string;
      optionNameSnapshot: string;
      priceDeltaXof: string;
    }>;
  }>;
  delivery: {
    id: string;
    status: string;
    addressLine: string;
    zone: string | null;
    instructions: string | null;
    assignedToStaffUserId: string | null;
    dispatchedAt: string | null;
    deliveredAt: string | null;
  } | null;
  statusHistory: Array<{
    fromStatus: string | null;
    toStatus: string;
    createdAt: string;
    reason: string | null;
  }>;
  paymentSummary: {
    confirmedXof: string;
    refundedXof: string;
    netCollectedXof: string;
  };
  trackingAvailable?: boolean;
}

export interface OrderStaffResponse extends Omit<OrderPublicResponse, "items"> {
  customer: {
    name: string;
    phone: string;
    email: string | null;
  };
  notes: string | null;
  pickupInstructions: string | null;
  items: Array<OrderPublicResponse["items"][number] & { notes: string | null }>;
}

export function serializeOrder(order: OrderWithRelations): OrderPublicResponse {
  const summary = summarizePayments(order.payments);
  return {
    id: order.id,
    referenceCode: order.referenceCode,
    orderStatus: order.status,
    paymentStatus: derivePaymentStatus(summary, order.totalXof, order.status),
    fulfillmentMode: order.fulfillmentMode,
    subtotalXof: order.subtotalXof.toString(),
    deliveryFeeXof: order.deliveryFeeXof.toString(),
    discountXof: order.discountXof.toString(),
    totalXof: order.totalXof.toString(),
    currencyCode: "XOF",
    source: order.source,
    placedAt: order.placedAt.toISOString(),
    confirmedAt: order.confirmedAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    cancelledAt: order.cancelledAt?.toISOString() ?? null,
    items: order.items.map((item) => ({
      productId: item.productId,
      productNameSnapshot: item.productNameSnapshot,
      productImageUrl: item.product?.imageUrl ?? null,
      unitPriceXof: item.unitPriceXof.toString(),
      quantity: item.quantity,
      lineTotalXof: item.lineTotalXof.toString(),
      options: item.options.map((option) => ({
        productOptionId: option.productOptionId,
        optionGroupNameSnapshot: option.optionGroupNameSnapshot,
        optionNameSnapshot: option.optionNameSnapshot,
        priceDeltaXof: option.priceDeltaXof.toString(),
      })),
    })),
    delivery: order.delivery
      ? {
          id: order.delivery.id,
          status: order.delivery.status,
          addressLine: order.delivery.addressLine,
          zone: order.delivery.zone,
          instructions: order.delivery.instructions,
          assignedToStaffUserId: order.delivery.assignedToStaffUserId,
          dispatchedAt: order.delivery.dispatchedAt?.toISOString() ?? null,
          deliveredAt: order.delivery.deliveredAt?.toISOString() ?? null,
        }
      : null,
    statusHistory: order.statusHistory.map((entry) => ({
      fromStatus: entry.fromStatus,
      toStatus: entry.toStatus,
      createdAt: entry.createdAt.toISOString(),
      reason: entry.reason,
    })),
    paymentSummary: {
      confirmedXof: summary.confirmedXof.toString(),
      refundedXof: summary.refundedXof.toString(),
      netCollectedXof: summary.netCollectedXof.toString(),
    },
  };
}

export function serializeStaffOrder(order: OrderWithRelations): OrderStaffResponse {
  const serialized = serializeOrder(order);
  return {
    ...serialized,
    customer: {
      name: order.customerName,
      phone: order.customerPhone,
      email: order.customerEmail,
    },
    notes: order.notes,
    pickupInstructions: order.pickupInstructions,
    items: serialized.items.map((item, index) => ({
      ...item,
      notes: order.items[index]?.notes ?? null,
    })),
  };
}

export interface CreateOrderContext {
  env: Env;
  idempotencyKey: string;
  actorScope: string;
  guestSessionId: string | null;
  customerAccountId: string | null;
  source: "WEB" | "MOBILE" | "WHATSAPP_MANUAL" | "PHONE_MANUAL";
  webBaseUrl?: string | undefined;
  actorStaffId?: string | undefined;
}

const ORDER_TRANSITIONS: Record<string, string[]> = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY"],
  READY: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export class OrderService {
  constructor(private readonly prisma: PrismaClient) {}

  async createOrder(
    body: CreateOrderSchemaInput | CreateManualOrderSchemaInput,
    context: CreateOrderContext,
  ): Promise<OrderPublicResponse & { trackingUrl?: string }> {
    if (body.fulfillmentMode === "PICKUP" && body.delivery) {
      throw new AppError(
        "DELIVERY_INCONSISTENT_WITH_PICKUP",
        "Delivery details are forbidden for PICKUP",
        422,
      );
    }
    if (body.fulfillmentMode === "DELIVERY" && !body.delivery) {
      throw new AppError("DELIVERY_REQUIRED", "Delivery details are required", 422);
    }

    const catalog = await this.loadCatalog(body.items.map((item) => item.productId));
    const { pricedItems, subtotalXof } = priceItems(
      body.items.map((item) => ({ ...item, optionIds: item.optionIds ?? [] })),
      catalog,
    );

    let deliveryFeeXof = 0n;
    if (body.fulfillmentMode === "DELIVERY" && body.delivery) {
      const zone = await this.prisma.deliveryZone.findUnique({
        where: { code: body.delivery.zone },
      });
      if (!zone || !zone.isActive) {
        throw new AppError("DELIVERY_ZONE_UNAVAILABLE", "Delivery zone is not configured", 422);
      }
      deliveryFeeXof = zone.deliveryFeeXof;
    }

    const totalXof = subtotalXof + deliveryFeeXof;
    const source = "source" in body ? body.source : context.source;
    const requestHash = hashRequest({ ...body, source });

    const result = await runWithIdempotency<
      OrderPublicResponse,
      OrderPublicResponse & { trackingUrl?: string }
    >({
      prisma: this.prisma,
      operation: "ORDER_CREATE",
      actorScope: context.actorScope,
      key: context.idempotencyKey,
      requestHash,
      execute: async (tx) => {
        const order = await tx.order.create({
          data: {
            referenceCode: generateReferenceCode(),
            status: "PENDING",
            fulfillmentMode: body.fulfillmentMode,
            customerName: body.customer.name,
            customerPhone: body.customer.phone.trim(),
            customerEmail: body.customer.email?.toLowerCase() ?? null,
            subtotalXof,
            deliveryFeeXof,
            discountXof: 0n,
            totalXof,
            source,
            customerAccountId: context.customerAccountId,
            guestSessionId: context.guestSessionId,
            notes: body.notes ?? null,
            pickupInstructions:
              "pickupInstructions" in body ? (body.pickupInstructions ?? null) : null,
          },
        });

        for (const pricedItem of pricedItems) {
          await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: pricedItem.productId,
              productNameSnapshot: pricedItem.productNameSnapshot,
              unitPriceXof: pricedItem.unitPriceXof,
              quantity: pricedItem.quantity,
              lineTotalXof: pricedItem.lineTotalXof,
              notes: pricedItem.notes ?? null,
              options: {
                create: pricedItem.options.map((option) => ({
                  productOptionId: option.productOptionId,
                  optionGroupNameSnapshot: option.optionGroupNameSnapshot,
                  optionNameSnapshot: option.optionNameSnapshot,
                  priceDeltaXof: option.priceDeltaXof,
                })),
              },
            },
          });
        }

        if (body.fulfillmentMode === "DELIVERY" && body.delivery) {
          // Verrou Order -> Delivery respecté ; trigger BEFORE + contrainte différée au COMMIT.
          await tx.$queryRaw(Prisma.sql`
            SELECT "id" FROM "order" WHERE "id" = ${order.id} FOR UPDATE
          `);
          await tx.delivery.create({
            data: {
              orderId: order.id,
              status: "PENDING",
              addressLine: body.delivery.addressLine,
              zone: body.delivery.zone,
              instructions: body.delivery.instructions ?? null,
            },
          });
        }

        await tx.orderStatusHistory.create({
          data: {
            orderId: order.id,
            fromStatus: null,
            toStatus: "PENDING",
            changedBySystem: true,
            reason: "Order created",
          },
        });

        await tx.auditLog.create({
          data: {
            actorStaffUserId: context.actorStaffId ?? null,
            actorCustomerId: context.customerAccountId,
            action: "ORDER_CREATE",
            entityType: "Order",
            entityId: order.id,
            afterSnapshot: {
              orderId: order.id,
              referenceCode: order.referenceCode,
              fulfillmentMode: order.fulfillmentMode,
              totalXof: totalXof.toString(),
              source,
            },
          },
        });

        let trackingUrl: string | undefined;
        if (context.guestSessionId) {
          trackingUrl = await this.issueTrackingToken(tx, {
            env: context.env,
            orderId: order.id,
            referenceCode: order.referenceCode,
            webBaseUrl: context.webBaseUrl,
            guestSessionId: context.guestSessionId,
          });
        }

        const full = await tx.order.findUniqueOrThrow({
          where: { id: order.id },
          include: orderInclude,
        });
        const response: OrderPublicResponse = {
          ...serializeOrder(full),
          trackingAvailable: Boolean(context.guestSessionId),
        };

        return {
          response,
          resourceId: order.id,
          httpResponse: trackingUrl ? { ...response, trackingUrl } : response,
        };
      },
    });

    return result.response;
  }

  /** Option B : nouveau raw_token 32 octets, hash HMAC versionné, aucun secret dans la base. */
  async issueTrackingToken(
    tx: Prisma.TransactionClient,
    args: {
      env: Env;
      orderId: string;
      referenceCode: string;
      webBaseUrl?: string | undefined;
      guestSessionId?: string | null | undefined;
      staffUserId?: string | null | undefined;
    },
  ): Promise<string> {
    const rawToken = createOpaqueToken();
    const version = args.env.trackingTokenKeyVersion;
    const tokenHash = hashTrackingToken(args.env, version, rawToken);
    const now = new Date();
    const expiresAt = new Date(now.getTime() + TRACKING_TOKEN_TTL_SECONDS * 1000);

    await tx.orderTrackingToken.create({
      data: {
        orderId: args.orderId,
        tokenHash,
        tokenKeyVersion: version,
        createdAt: now,
        expiresAt,
        createdByGuestSessionId: args.guestSessionId ?? null,
        createdByStaffUserId: args.staffUserId ?? null,
      },
    });

    const baseUrl = (args.webBaseUrl ?? args.env.WEB_BASE_URL ?? "").replace(/\/+$/, "");
    return `${baseUrl}/suivi/${encodeURIComponent(args.referenceCode)}#t=${rawToken}`;
  }

  /** Vérifie X-Tracking-Token en utilisant la version stockée sur la ligne (pas de ré-hachage). */
  async findByTrackingToken(
    env: Env,
    reference: string,
    rawToken: string,
  ): Promise<OrderWithRelations | null> {
    const versions = Object.keys(env.trackingTokenSecrets)
      .map(Number)
      .sort((a, b) => b - a);

    for (const version of versions) {
      const tokenHash = hashTrackingToken(env, version, rawToken);
      const tokenRecord = await this.prisma.orderTrackingToken.findUnique({
        where: { tokenHash },
        include: { order: { include: orderInclude } },
      });
      if (!tokenRecord) {
        continue;
      }
      const matches = verifyVersionedHash(
        tokenRecord.tokenHash,
        (storedVersion) => hashTrackingToken(env, storedVersion, rawToken),
        tokenRecord.tokenKeyVersion,
      );
      if (
        !matches ||
        tokenRecord.revokedAt !== null ||
        tokenRecord.expiresAt <= new Date() ||
        tokenRecord.order.referenceCode !== reference
      ) {
        return null;
      }
      return tokenRecord.order;
    }
    return null;
  }

  async resendTrackingLink(
    env: Env,
    order: OrderWithRelations,
    webBaseUrl: string | undefined,
    requester: { guestSessionId?: string; staffUserId?: string },
  ): Promise<{ trackingUrl: string }> {
    const trackingUrl = await this.prisma.$transaction(async (tx) => {
      const url = await this.issueTrackingToken(tx, {
        env,
        orderId: order.id,
        referenceCode: order.referenceCode,
        webBaseUrl,
        guestSessionId: requester.guestSessionId,
        staffUserId: requester.staffUserId,
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId: requester.staffUserId ?? null,
          action: "TRACKING_LINK_RESEND",
          entityType: "Order",
          entityId: order.id,
          afterSnapshot: { orderId: order.id, tokenKeyVersion: env.trackingTokenKeyVersion },
        },
      });
      return url;
    });
    return { trackingUrl };
  }

  async findByReference(reference: string): Promise<OrderWithRelations | null> {
    return this.prisma.order.findUnique({ where: { referenceCode: reference }, include: orderInclude });
  }

  async findById(id: string): Promise<OrderWithRelations | null> {
    return this.prisma.order.findUnique({ where: { id }, include: orderInclude });
  }

  async listByCustomer(customerAccountId: string): Promise<OrderPublicResponse[]> {
    const orders = await this.prisma.order.findMany({
      where: { customerAccountId },
      include: orderInclude,
      orderBy: { placedAt: "desc" },
    });
    return orders.map(serializeOrder);
  }

  async listAll(filters: {
    orderStatus?: string | undefined;
    paymentStatus?: string | undefined;
    placedFrom?: Date | undefined;
    placedTo?: Date | undefined;
  }): Promise<OrderStaffResponse[]> {
    const orders = await this.prisma.order.findMany({
      where: {
        ...(filters.orderStatus ? { status: filters.orderStatus } : {}),
        ...(filters.placedFrom || filters.placedTo
          ? {
              placedAt: {
                ...(filters.placedFrom ? { gte: filters.placedFrom } : {}),
                ...(filters.placedTo ? { lte: filters.placedTo } : {}),
              },
            }
          : {}),
      },
      include: orderInclude,
      orderBy: { placedAt: "desc" },
    });
    return orders
      .map(serializeStaffOrder)
      .filter((order) => !filters.paymentStatus || order.paymentStatus === filters.paymentStatus);
  }

  async changeStatus(
    orderId: string,
    toStatus: string,
    reason: string | undefined,
    staffUserId: string,
  ): Promise<OrderPublicResponse> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<Array<{ id: string; status: string }>>(Prisma.sql`
          SELECT "id", "status" FROM "order" WHERE "id" = ${orderId} FOR UPDATE
        `);
        const current = rows[0];
        if (!current) {
          throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
        }
        if (!ORDER_TRANSITIONS[current.status]?.includes(toStatus)) {
          throw new AppError("INVALID_TRANSITION", "Invalid order status transition", 409);
        }

        const now = new Date();
        await tx.order.update({
          where: { id: orderId },
          data: {
            status: toStatus,
            ...(toStatus === "CONFIRMED" ? { confirmedAt: now } : {}),
            ...(toStatus === "COMPLETED" ? { completedAt: now } : {}),
            ...(toStatus === "CANCELLED" ? { cancelledAt: now } : {}),
          },
        });
        await tx.orderStatusHistory.create({
          data: {
            orderId,
            fromStatus: current.status,
            toStatus,
            changedBySystem: false,
            changedByStaffUserId: staffUserId,
            reason: redactForAudit(reason),
          },
        });
        await tx.auditLog.create({
          data: {
            actorStaffUserId: staffUserId,
            action: "ORDER_STATUS_UPDATE",
            entityType: "Order",
            entityId: orderId,
            beforeSnapshot: { status: current.status },
            afterSnapshot: { status: toStatus, reason: redactForAudit(reason) },
          },
        });

        if (toStatus === "COMPLETED") {
          await creditOrderPointsIfEligible(tx, orderId);
        } else if (toStatus === "CANCELLED") {
          await reverseOrderPointsIfEarned(tx, orderId, reason ?? "Commande annulée");
        }

        const full = await tx.order.findUniqueOrThrow({ where: { id: orderId }, include: orderInclude });
        return serializeOrder(full);
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      translateDatabaseError(error);
    }
  }

  private async loadCatalog(productIds: string[]): Promise<Map<string, CatalogProduct>> {
    const products = await this.prisma.product.findMany({
      where: { id: { in: productIds } },
      include: {
        optionGroups: {
          include: { options: true },
          orderBy: { position: "asc" },
        },
      },
    });
    return new Map(
      products.map((product) => [
        product.id,
        {
          id: product.id,
          name: product.name,
          basePriceXof: product.basePriceXof,
          isActive: product.isActive,
          isAvailable: product.isAvailable,
          optionGroups: product.optionGroups.map((group) => ({
            id: group.id,
            name: group.name,
            minSelect: group.minSelect,
            maxSelect: group.maxSelect,
            isRequired: group.isRequired,
            options: group.options.map((option) => ({
              id: option.id,
              name: option.name,
              priceDeltaXof: option.priceDeltaXof,
              isAvailable: option.isAvailable,
            })),
          })),
        },
      ]),
    );
  }
}

function generateReferenceCode(): string {
  return `RR-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randomBytes(6)
    .toString("hex")
    .toUpperCase()}`;
}
