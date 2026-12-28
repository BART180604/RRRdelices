import { Prisma, type PrismaClient } from "@prisma/client";
import { translateDatabaseError } from "../../common/db-errors.js";
import {
  creditOrderPointsIfEligible,
  reverseOrderPointsIfEarned,
} from "../loyalty/loyalty.service.js";
import { AppError } from "../../common/errors.js";
import { hashRequest, runWithIdempotency } from "../../common/idempotency.js";
import { parseXof } from "../../common/money.js";
import { redactForAudit } from "../../common/redact.js";
import type { RecordPaymentInput, RefundPaymentInput } from "./payments.types.js";
import { derivePaymentStatus, summarizePayments } from "./payment-status.js";

export interface PaymentPublicResponse {
  id: string;
  orderId: string;
  kind: string;
  amountXof: string;
  originPaymentId: string | null;
  method: string;
  isManualConfirmation: boolean;
  recordedByStaffUserId: string | null;
  confirmedAt: string | null;
  evidence: string | null;
  reason: string | null;
  notes: string | null;
  createdAt: string;
}

interface PaymentRow {
  id: string;
  orderId: string;
  kind: string;
  amountXof: bigint;
  originPaymentId: string | null;
  method: string;
  isManualConfirmation: boolean;
  recordedByStaffUserId: string | null;
  confirmedAt: Date | null;
  evidence: string | null;
  reason: string | null;
  notes: string | null;
  createdAt: Date;
}

function serializePayment(row: PaymentRow): PaymentPublicResponse {
  return {
    id: row.id,
    orderId: row.orderId,
    kind: row.kind,
    amountXof: row.amountXof.toString(),
    originPaymentId: row.originPaymentId,
    method: row.method,
    isManualConfirmation: row.isManualConfirmation,
    recordedByStaffUserId: row.recordedByStaffUserId,
    confirmedAt: row.confirmedAt?.toISOString() ?? null,
    evidence: row.evidence,
    reason: row.reason,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

export interface OrderPaymentsResponse {
  payments: PaymentPublicResponse[];
  netCollectedXof: string;
  confirmedXof: string;
  refundedXof: string;
  paymentStatus: string;
}

export class PaymentService {
  constructor(private readonly prisma: PrismaClient) {}

  async listByOrder(orderId: string): Promise<OrderPaymentsResponse> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { totalXof: true, status: true },
    });
    const payments = await this.prisma.payment.findMany({
      where: { orderId },
      orderBy: { createdAt: "asc" },
    });
    if (!order) {
      throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
    }

    const summary = summarizePayments(payments);
    return {
      payments: payments.map(serializePayment),
      netCollectedXof: summary.netCollectedXof.toString(),
      confirmedXof: summary.confirmedXof.toString(),
      refundedXof: summary.refundedXof.toString(),
      paymentStatus: derivePaymentStatus(summary, order.totalXof, order.status),
    };
  }

  async recordPayment(
    orderId: string,
    input: RecordPaymentInput,
    staffUserId: string,
    idempotencyKey: string,
  ): Promise<PaymentPublicResponse> {
    const amountXof = parseXof(input.amountXof);
    if (amountXof <= 0n) {
      throw new AppError("VALIDATION_ERROR", "amountXof must be positive", 422);
    }

    try {
      const result = await runWithIdempotency<PaymentPublicResponse>({
        prisma: this.prisma,
        operation: "PAYMENT_RECORD",
        actorScope: `STAFF:${staffUserId}`,
        key: idempotencyKey,
        requestHash: hashRequest({ orderId, ...input }),
        execute: async (tx) => {
          // Ordre de verrous uniforme : Order -> Payment.
          const orders = await tx.$queryRaw<Array<{ id: string; total_xof: string }>>(Prisma.sql`
            SELECT "id", "total_xof" FROM "order" WHERE "id" = ${orderId} FOR UPDATE
          `);
          const order = orders[0];
          if (!order) {
            throw new AppError("ORDER_NOT_FOUND", "Order not found", 404);
          }

          if (input.kind === "ATTEMPT") {
            if (input.originPaymentId) {
              throw new AppError("PAYMENT_ORIGIN_INVALID", "ATTEMPT must have no origin", 422);
            }
            const payment = await this.insertPayment(tx, {
              orderId,
              kind: "ATTEMPT",
              amountXof,
              originPaymentId: null,
              method: input.method,
              isManualConfirmation: false,
              recordedByStaffUserId: staffUserId,
              confirmedAt: null,
              evidence: null,
              reason: null,
              notes: input.notes ?? null,
            }, staffUserId);
            return { response: serializePayment(payment), resourceId: payment.id };
          }

          if (!input.originPaymentId) {
            throw new AppError("PAYMENT_ORIGIN_INVALID", "Terminal outcome requires an ATTEMPT origin", 422);
          }
          const origins = await tx.$queryRaw<Array<{ id: string; kind: string; amount_xof: bigint }>>(
            Prisma.sql`
              SELECT "id", "kind", "amount_xof" FROM "payment"
              WHERE "id" = ${input.originPaymentId} AND "order_id" = ${orderId} FOR UPDATE
            `,
          );
          const origin = origins[0];
          if (!origin || origin.kind !== "ATTEMPT" || BigInt(origin.amount_xof) !== amountXof) {
            throw new AppError("PAYMENT_ORIGIN_INVALID", "Origin must be an ATTEMPT of the same amount", 422);
          }

          if (input.kind === "CONFIRMED") {
            if (input.isManualConfirmation !== true || !input.evidence) {
              throw new AppError(
                "PAYMENT_ORIGIN_INVALID",
                "Manual confirmation requires proof and an identified staff member",
                422,
              );
            }
            const totals = await tx.$queryRaw<Array<{ confirmed_xof: string | null }>>(
              Prisma.sql`
                SELECT SUM("amount_xof") AS "confirmed_xof"
                FROM "payment" WHERE "order_id" = ${orderId} AND "kind" = 'CONFIRMED'
              `,
            );
            const alreadyConfirmed = BigInt(totals[0]?.confirmed_xof ?? 0);
            if (alreadyConfirmed + amountXof > BigInt(order.total_xof)) {
              throw new AppError("OVERPAYMENT_REJECTED", "Overpayment is not accepted", 422);
            }
          } else if (!input.reason) {
            throw new AppError("PAYMENT_ORIGIN_INVALID", "FAILED and VOID require a reason", 422);
          }

          const payment = await this.insertPayment(tx, {
            orderId,
            kind: input.kind,
            amountXof,
            originPaymentId: input.originPaymentId,
            method: input.method,
            isManualConfirmation: input.kind === "CONFIRMED",
            recordedByStaffUserId: staffUserId,
            confirmedAt: input.kind === "CONFIRMED" ? new Date() : null,
            evidence: input.kind === "CONFIRMED" ? (input.evidence ?? null) : null,
            reason: input.kind === "CONFIRMED" ? null : (input.reason ?? null),
            notes: input.notes ?? null,
          }, staffUserId);
          if (input.kind === "CONFIRMED") {
            await creditOrderPointsIfEligible(tx, orderId);
          }
          return { response: serializePayment(payment), resourceId: payment.id };
        },
      });
      return result.response;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      translateDatabaseError(error);
    }
  }

  async refundPayment(
    originPaymentId: string,
    input: RefundPaymentInput,
    staffUserId: string,
    idempotencyKey: string,
  ): Promise<PaymentPublicResponse> {
    const amountXof = parseXof(input.amountXof);
    if (amountXof <= 0n) {
      throw new AppError("VALIDATION_ERROR", "amountXof must be positive", 422);
    }

    try {
      const result = await runWithIdempotency<PaymentPublicResponse>({
        prisma: this.prisma,
        operation: "PAYMENT_REFUND",
        actorScope: `STAFF:${staffUserId}`,
        key: idempotencyKey,
        requestHash: hashRequest({ originPaymentId, ...input }),
        execute: async (tx) => {
          // D'abord localiser order_id, puis verrouiller Order -> Payment (ordre uniforme).
          const found = await tx.$queryRaw<Array<{ order_id: string }>>(Prisma.sql`
            SELECT "order_id" FROM "payment" WHERE "id" = ${originPaymentId}
          `);
          const orderId = found[0]?.order_id;
          if (!orderId) {
            throw new AppError("PAYMENT_ORIGIN_INVALID", "Origin payment not found", 404);
          }

          await tx.$queryRaw(Prisma.sql`
            SELECT "id" FROM "order" WHERE "id" = ${orderId} FOR UPDATE
          `);
          const origins = await tx.$queryRaw<
            Array<{ id: string; kind: string; amount_xof: bigint; method: string }>
          >(Prisma.sql`
            SELECT "id", "kind", "amount_xof", "method" FROM "payment"
            WHERE "id" = ${originPaymentId} AND "order_id" = ${orderId} FOR UPDATE
          `);
          const origin = origins[0];
          if (!origin || origin.kind !== "CONFIRMED") {
            throw new AppError("PAYMENT_ORIGIN_INVALID", "Refund origin must be a CONFIRMED payment", 422);
          }

          const refundedRows = await tx.$queryRaw<Array<{ refunded_xof: Prisma.Decimal | string | null }>>(
            Prisma.sql`
              SELECT SUM("amount_xof") AS "refunded_xof"
              FROM "payment"
              WHERE "kind" = 'REFUND' AND "origin_payment_id" = ${originPaymentId}
            `,
          );
          const remaining = BigInt(origin.amount_xof) - BigInt(String(refundedRows[0]?.refunded_xof ?? 0));
          if (amountXof > remaining) {
            throw new AppError("REFUND_EXCEEDS_REMAINING", "Refund exceeds remaining amount", 422);
          }

          const payment = await this.insertPayment(tx, {
            orderId,
            kind: "REFUND",
            amountXof,
            originPaymentId,
            method: origin.method,
            isManualConfirmation: false,
            recordedByStaffUserId: staffUserId,
            confirmedAt: null,
            evidence: null,
            reason: input.reason,
            notes: null,
          }, staffUserId);
          await reverseOrderPointsIfEarned(tx, orderId, input.reason);
          return { response: serializePayment(payment), resourceId: payment.id };
        },
      });
      return result.response;
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      translateDatabaseError(error);
    }
  }

  private async insertPayment(
    tx: Prisma.TransactionClient,
    data: {
      orderId: string;
      kind: string;
      amountXof: bigint;
      originPaymentId: string | null;
      method: string;
      isManualConfirmation: boolean;
      recordedByStaffUserId: string | null;
      confirmedAt: Date | null;
      evidence: string | null;
      reason: string | null;
      notes: string | null;
    },
    staffUserId: string,
  ): Promise<PaymentRow> {
    const payment = await tx.payment.create({ data });
    // AuditLog dans LA MÊME transaction que chaque INSERT dans Payment.
    await tx.auditLog.create({
      data: {
        actorStaffUserId: staffUserId,
        action: "PAYMENT_RECORD",
        entityType: "Payment",
        entityId: payment.id,
        afterSnapshot: {
          orderId: payment.orderId,
          paymentId: payment.id,
          kind: payment.kind,
          amountXof: payment.amountXof.toString(),
          originPaymentId: payment.originPaymentId,
          reason: redactForAudit(payment.reason),
          evidence: payment.evidence ? "[REDACTED]" : null,
        },
      },
    });
    return payment;
  }
}
