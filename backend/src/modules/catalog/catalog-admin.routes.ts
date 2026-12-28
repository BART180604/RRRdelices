import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import {
  requireAuthentication,
  requirePermission,
  type AuthenticatedRequest,
} from "../../common/authorization.js";
import { assertAllowedOrigin } from "../../common/csrf.js";
import { AppError } from "../../common/errors.js";
import type { Env } from "../../config/env.js";
import { CatalogAdminService } from "./catalog-admin.service.js";
import {
  availabilitySchema,
  catalogIdParamsSchema,
  catalogOptionGroupParamsSchema,
  catalogOptionParamsSchema,
  catalogProductIdParamsSchema,
  categoryCreateSchema,
  categoryPatchSchema,
  optionCreateBodySchema,
  optionGroupCreateSchema,
  optionGroupPatchSchema,
  optionPatchSchema,
  parseCatalogInput,
  productCreateSchema,
  productPatchSchema,
} from "./catalog-admin.schemas.js";

interface CatalogAdminRoutesOptions {
  prisma: PrismaClient;
  env: Env;
}

function actorStaffUserId(request: AuthenticatedRequest): string {
  if (!request.auth || request.auth.kind !== "staff") {
    throw new AppError("AUTH_REQUIRED", "Authentication required", 401);
  }
  return request.auth.subject;
}

function assertMutationOrigin(request: AuthenticatedRequest, env: Env): void {
  assertAllowedOrigin(request.headers.origin, env);
}

const catalogAdminRoutes: FastifyPluginAsync<CatalogAdminRoutesOptions> = async (app, options) => {
  const service = new CatalogAdminService(options.prisma);

  app.get(
    "/admin/catalog/categories",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async () => service.listCategories(),
  );

  app.post(
    "/admin/catalog/categories",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest, reply) => {
      assertMutationOrigin(request, options.env);
      const input = parseCatalogInput(categoryCreateSchema, request.body);
      const category = await service.createCategory(input, actorStaffUserId(request));
      return reply.code(201).send(category);
    },
  );

  app.patch(
    "/admin/catalog/categories/:id",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest) => {
      assertMutationOrigin(request, options.env);
      const { id } = parseCatalogInput(catalogIdParamsSchema, request.params);
      const input = parseCatalogInput(categoryPatchSchema, request.body);
      return service.updateCategory(id, input, actorStaffUserId(request));
    },
  );

  app.get(
    "/admin/catalog/products",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async () => service.listProducts(),
  );

  app.post(
    "/admin/catalog/products",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest, reply) => {
      assertMutationOrigin(request, options.env);
      const input = parseCatalogInput(productCreateSchema, request.body);
      const product = await service.createProduct(input, actorStaffUserId(request));
      return reply.code(201).send(product);
    },
  );

  app.patch(
    "/admin/catalog/products/:id",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest) => {
      assertMutationOrigin(request, options.env);
      const { id } = parseCatalogInput(catalogIdParamsSchema, request.params);
      const input = parseCatalogInput(productPatchSchema, request.body);
      return service.updateProduct(id, input, actorStaffUserId(request));
    },
  );

  app.post(
    "/admin/catalog/products/:id/availability",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:availability:write")],
    },
    async (request: AuthenticatedRequest) => {
      assertMutationOrigin(request, options.env);
      const { id } = parseCatalogInput(catalogIdParamsSchema, request.params);
      const { isAvailable } = parseCatalogInput(availabilitySchema, request.body);
      return service.updateAvailability(id, isAvailable, actorStaffUserId(request));
    },
  );

  app.post(
    "/admin/catalog/products/:productId/options/groups",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest, reply) => {
      assertMutationOrigin(request, options.env);
      const { productId } = parseCatalogInput(catalogProductIdParamsSchema, request.params);
      const input = parseCatalogInput(optionGroupCreateSchema, request.body);
      const group = await service.createOptionGroup(productId, input, actorStaffUserId(request));
      return reply.code(201).send(group);
    },
  );

  app.patch(
    "/admin/catalog/products/:productId/options/groups/:groupId",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest) => {
      assertMutationOrigin(request, options.env);
      const { productId, groupId } = parseCatalogInput(
        catalogOptionGroupParamsSchema,
        request.params,
      );
      const input = parseCatalogInput(optionGroupPatchSchema, request.body);
      return service.updateOptionGroup(productId, groupId, input, actorStaffUserId(request));
    },
  );

  app.post(
    "/admin/catalog/products/:productId/options/groups/:groupId/options",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest, reply) => {
      assertMutationOrigin(request, options.env);
      const { productId, groupId } = parseCatalogInput(
        catalogOptionGroupParamsSchema,
        request.params,
      );
      const input = parseCatalogInput(optionCreateBodySchema, request.body);
      const option = await service.createOption(
        productId,
        groupId,
        input,
        actorStaffUserId(request),
      );
      return reply.code(201).send(option);
    },
  );

  app.patch(
    "/admin/catalog/products/:productId/options/groups/:groupId/options/:optionId",
    {
      preHandler: [requireAuthentication, requirePermission("catalog:write")],
    },
    async (request: AuthenticatedRequest) => {
      assertMutationOrigin(request, options.env);
      const { productId, groupId, optionId } = parseCatalogInput(
        catalogOptionParamsSchema,
        request.params,
      );
      const input = parseCatalogInput(optionPatchSchema, request.body);
      return service.updateOption(productId, groupId, optionId, input, actorStaffUserId(request));
    },
  );
};

export default fp(catalogAdminRoutes);
