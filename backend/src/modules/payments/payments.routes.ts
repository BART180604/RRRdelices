import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import {
  requireAuthentication,
  requirePermission,
  type AuthenticatedRequest,
} from "../../common/authorization.js";
import { getIdempotencyKey } from "../../common/csrf.js";
import { AppError } from "../../common/errors.js";
import { uuidParamsSchema } from "../orders/orders.schemas.js";
import { PaymentService } from "./payments.service.js";
import { recordPaymentSchema, refundPaymentSchema } from "./payments.schemas.js";

interface PaymentRoutesOptions {
  prisma: PrismaClient;
}

const paymentRoutes: FastifyPluginAsync<PaymentRoutesOptions> = async (app, options) => {
  const service = new PaymentService(options.prisma);

  app.get(
    "/admin/orders/:id/payments",
    { preHandler: [requireAuthentication, requirePermission("payments:read")] },
    async (request) => {
      const { id } = uuidParamsSchema.parse(request.params);
      return service.listByOrder(id);
    },
  );

  app.post(
    "/admin/orders/:id/payments",
    { preHandler: [requireAuthentication, requirePermission("payments:create")] },
    async (request: AuthenticatedRequest, reply) => {
      const { id } = uuidParamsSchema.parse(request.params);
      const input = recordPaymentSchema.parse(request.body);
      const idempotencyKey = getIdempotencyKey(request);
      if (!request.auth || request.auth.kind !== "staff") {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      const payment = await service.recordPayment(id, input, request.auth.subject, idempotencyKey);
      return reply.code(201).send(payment);
    },
  );

  app.post(
    "/admin/payments/:id/refund",
    { preHandler: [requireAuthentication, requirePermission("payments:refund")] },
    async (request: AuthenticatedRequest, reply) => {
      const { id } = uuidParamsSchema.parse(request.params);
      const input = refundPaymentSchema.parse(request.body);
      const idempotencyKey = getIdempotencyKey(request);
      if (!request.auth || request.auth.kind !== "staff") {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      const payment = await service.refundPayment(id, input, request.auth.subject, idempotencyKey);
      return reply.code(201).send(payment);
    },
  );
};

export default fp(paymentRoutes);
