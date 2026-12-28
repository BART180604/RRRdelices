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
import { createWasteRecordSchema } from "./waste.schemas.js";
import { WasteService } from "./waste.service.js";

interface WasteRoutesOptions {
  prisma: PrismaClient;
}

const wasteRoutes: FastifyPluginAsync<WasteRoutesOptions> = async (app, options) => {
  const service = new WasteService(options.prisma);

  app.get(
    "/admin/waste",
    { preHandler: [requireAuthentication, requirePermission("waste:read")] },
    async () => service.list(),
  );

  app.post(
    "/admin/waste",
    { preHandler: [requireAuthentication, requirePermission("waste:write")] },
    async (request: AuthenticatedRequest, reply) => {
      const input = createWasteRecordSchema.parse(request.body);
      const idempotencyKey = getIdempotencyKey(request);
      if (!request.auth || request.auth.kind !== "staff") {
        throw new AppError("AUTH_REQUIRED", "Staff authentication required", 401);
      }
      const record = await service.create(input, request.auth.subject, idempotencyKey);
      return reply.code(201).send(record);
    },
  );
};

export default fp(wasteRoutes);
