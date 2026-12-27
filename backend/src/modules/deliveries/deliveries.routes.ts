import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { z } from "zod";
import {
  requireAuthentication,
  requirePermission,
  type AuthenticatedRequest,
} from "../../common/authorization.js";
import { AppError } from "../../common/errors.js";
import { uuidParamsSchema } from "../orders/orders.schemas.js";
import { DeliveryService } from "./deliveries.service.js";

interface DeliveryRoutesOptions {
  prisma: PrismaClient;
}

const updateDeliverySchema = z.object({
  status: z.enum(["ASSIGNED", "IN_TRANSIT", "DELIVERED", "FAILED", "CANCELLED"]).optional(),
  assignedToStaffUserId: z.uuid().nullable().optional(),
  addressLine: z.string().trim().min(4).max(300).optional(),
  zone: z.string().trim().min(1).max(80).optional(),
  instructions: z.string().trim().max(500).nullable().optional(),
});

const deliveryRoutes: FastifyPluginAsync<DeliveryRoutesOptions> = async (app, options) => {
  const service = new DeliveryService(options.prisma);

  app.get(
    "/admin/deliveries",
    { preHandler: [requireAuthentication, requirePermission("deliveries:read")] },
    async () => service.list(),
  );

  app.patch(
    "/admin/deliveries/:id",
    { preHandler: [requireAuthentication, requirePermission("deliveries:update")] },
    async (request: AuthenticatedRequest) => {
      const { id } = uuidParamsSchema.parse(request.params);
      const input = updateDeliverySchema.parse(request.body);
      if (!request.auth) {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      return service.update(id, input, request.auth.subject);
    },
  );
};

export default fp(deliveryRoutes);
