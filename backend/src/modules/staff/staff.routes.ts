import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { z } from "zod";
import {
  requireAuthentication,
  requirePermission,
  type AuthenticatedRequest,
} from "../../common/authorization.js";
import { StaffService } from "./staff.service.js";
import { createStaffSchema, setStaffRolesSchema, updateStaffSchema } from "./staff.schemas.js";

interface StaffRoutesOptions {
  prisma: PrismaClient;
}

const paramsSchema = z.object({
  id: z.uuid(),
});

const staffRoutes: FastifyPluginAsync<StaffRoutesOptions> = async (app, options) => {
  const service = new StaffService(options.prisma);

  app.get(
    "/staff/users",
    {
      preHandler: [requireAuthentication, requirePermission("staff:read")],
    },
    async () => service.list(),
  );

  app.post(
    "/staff/users",
    {
      preHandler: [requireAuthentication, requirePermission("staff:write")],
    },
    async (request: AuthenticatedRequest) => {
      const input = createStaffSchema.parse(request.body);
      if (!request.auth) {
        return;
      }
      return service.create(input, request.auth.subject);
    },
  );

  app.patch(
    "/staff/users/:id",
    {
      preHandler: [requireAuthentication, requirePermission("staff:write")],
    },
    async (request: AuthenticatedRequest) => {
      const { id } = paramsSchema.parse(request.params);
      const input = updateStaffSchema.parse(request.body);
      if (!request.auth) {
        return;
      }
      return service.update(id, input, request.auth.subject);
    },
  );

  app.put(
    "/staff/users/:id/roles",
    {
      preHandler: [requireAuthentication, requirePermission("staff:roles:write")],
    },
    async (request: AuthenticatedRequest) => {
      const { id } = paramsSchema.parse(request.params);
      const input = setStaffRolesSchema.parse(request.body);
      if (!request.auth) {
        return;
      }
      return service.setRoles(id, input.roleCodes, request.auth.subject);
    },
  );

  app.post(
    "/staff/users/:id/disable",
    {
      preHandler: [requireAuthentication, requirePermission("staff:write")],
    },
    async (request: AuthenticatedRequest) => {
      const { id } = paramsSchema.parse(request.params);
      if (!request.auth) {
        return;
      }
      return service.disable(id, request.auth.subject);
    },
  );
};

export default fp(staffRoutes);
