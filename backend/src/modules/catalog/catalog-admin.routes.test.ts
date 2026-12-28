import Fastify from "fastify";
import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import type { AuthenticatedRequest } from "../../common/authorization.js";
import { parseEnv } from "../../config/env.js";
import errorHandlerPlugin from "../../plugins/error-handler.js";
import catalogAdminRoutes from "./catalog-admin.routes.js";
import catalogRoutes from "./catalog.routes.js";

const staffId = "9a7a02d4-d564-431f-8898-45b0e896f964";
const categoryId = "197a8d75-9e90-40e9-a29e-364580f167b4";
const productId = "c246bcc8-35bb-42b9-bc5f-df2dc79d86cc";
const env = parseEnv({
  DATABASE_URL: "postgresql://test:test@localhost:5432/test",
  REDIS_URL: "redis://localhost:6379",
  PORT: "3000",
  BUSINESS_TIMEZONE: "Africa/Porto-Novo",
  REFRESH_TOKEN_SECRET: "r".repeat(32),
  ACCESS_TOKEN_SECRET: "a".repeat(32),
  OTP_SECRET: "o".repeat(32),
  SMTP_URL: "smtp://localhost:1025",
  SMTP_FROM: "noreply@example.test",
  TRACKING_TOKEN_SECRET_V1: "t".repeat(32),
  IDEMPOTENCY_SCOPE_SECRET: "i".repeat(32),
  CORS_ORIGINS: "http://localhost:3001",
  NODE_ENV: "test",
});

async function buildApp(
  prisma: PrismaClient,
  permissions: string[] | null,
  includePublicCatalog = false,
) {
  const app = Fastify({ logger: false });
  app.decorateRequest("auth", undefined);
  if (permissions) {
    app.addHook("onRequest", async (request) => {
      (request as AuthenticatedRequest).auth = {
        kind: "staff",
        subject: staffId,
        permissions,
      };
    });
  }
  await app.register(errorHandlerPlugin);
  await app.register(catalogAdminRoutes, { prisma, env });
  if (includePublicCatalog) {
    await app.register(catalogRoutes, { prisma });
  }
  await app.ready();
  return app;
}

describe("catalog administration routes", () => {
  it("requires authentication and catalog write permission for admin reads", async () => {
    const findMany = vi.fn();
    const prisma = { category: { findMany } } as unknown as PrismaClient;
    const unauthenticatedApp = await buildApp(prisma, null);
    const staffApp = await buildApp(prisma, ["orders:read"]);

    try {
      const unauthenticated = await unauthenticatedApp.inject({
        method: "GET",
        url: "/admin/catalog/categories",
      });
      const forbidden = await staffApp.inject({
        method: "GET",
        url: "/admin/catalog/categories",
      });

      expect(unauthenticated.statusCode).toBe(401);
      expect(forbidden.statusCode).toBe(403);
      expect(findMany).not.toHaveBeenCalled();
    } finally {
      await Promise.all([unauthenticatedApp.close(), staffApp.close()]);
    }
  });

  it("validates integer XOF amounts before starting a transaction", async () => {
    const transaction = vi.fn();
    const app = await buildApp({ $transaction: transaction } as unknown as PrismaClient, [
      "catalog:write",
    ]);

    try {
      for (const basePriceXof of ["12.5", "-1", "", "9223372036854775808"]) {
        const response = await app.inject({
          method: "POST",
          url: "/admin/catalog/products",
          headers: {
            origin: "http://localhost:3001",
            "content-type": "application/json",
          },
          payload: {
            categoryId,
            name: "Plat test",
            slug: "plat-test",
            basePriceXof,
            position: 0,
          },
        });

        expect(response.statusCode).toBe(422);
        expect(response.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
      }
      expect(transaction).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("requires the dedicated availability permission", async () => {
    const transaction = vi.fn();
    const app = await buildApp({ $transaction: transaction } as unknown as PrismaClient, [
      "catalog:write",
    ]);

    try {
      const response = await app.inject({
        method: "POST",
        url: `/admin/catalog/products/${productId}/availability`,
        headers: {
          origin: "http://localhost:3001",
          "content-type": "application/json",
        },
        payload: { isAvailable: false },
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: { code: "FORBIDDEN" } });
      expect(transaction).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("rejects mutations without an allowed browser origin", async () => {
    const transaction = vi.fn();
    const app = await buildApp({ $transaction: transaction } as unknown as PrismaClient, [
      "catalog:write",
    ]);

    try {
      const response = await app.inject({
        method: "POST",
        url: "/admin/catalog/categories",
        payload: { name: "Grillades", slug: "grillades", position: 0 },
      });

      expect(response.statusCode).toBe(403);
      expect(response.json()).toMatchObject({ error: { code: "CSRF_ORIGIN_REJECTED" } });
      expect(transaction).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("allows an authorized origin and permission to create a category", async () => {
    const category = {
      id: categoryId,
      name: "Grillades",
      slug: "grillades",
      position: 0,
      description: null,
      isActive: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    const tx = {
      category: { create: vi.fn().mockResolvedValue(category) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const transaction = vi.fn(async (work: (transaction: typeof tx) => Promise<unknown>) =>
      work(tx),
    );
    const app = await buildApp({ $transaction: transaction } as unknown as PrismaClient, [
      "catalog:write",
    ]);

    try {
      const response = await app.inject({
        method: "POST",
        url: "/admin/catalog/categories",
        headers: { origin: "http://localhost:3001" },
        payload: { name: "Grillades", slug: "grillades", position: 0 },
      });

      expect(response.statusCode).toBe(201);
      expect(response.json()).toMatchObject({ id: categoryId, slug: "grillades" });
      expect(transaction).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });

  it("rejects option groups whose selection bounds are inconsistent", async () => {
    const transaction = vi.fn();
    const app = await buildApp({ $transaction: transaction } as unknown as PrismaClient, [
      "catalog:write",
    ]);

    try {
      const response = await app.inject({
        method: "POST",
        url: `/admin/catalog/products/${productId}/options/groups`,
        headers: { origin: "http://localhost:3001" },
        payload: {
          name: "Accompagnement",
          minSelect: 2,
          maxSelect: 1,
          position: 0,
          options: [
            { name: "Frites", priceDeltaXof: "0", position: 0 },
            { name: "Alloco", priceDeltaXof: "300", position: 1 },
          ],
        },
      });

      expect(response.statusCode).toBe(422);
      expect(response.json()).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
      expect(transaction).not.toHaveBeenCalled();
    } finally {
      await app.close();
    }
  });

  it("allows availability changes with the dedicated permission", async () => {
    const currentProduct = {
      id: productId,
      categoryId,
      name: "Plat test",
      slug: "plat-test",
      basePriceXof: 4500n,
      isActive: true,
      isAvailable: true,
      position: 0,
      description: null,
      imageUrl: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      category: { id: categoryId, name: "Grillades", slug: "grillades", isActive: true },
      optionGroups: [],
    };
    const updatedProduct = { ...currentProduct, isAvailable: false };
    const tx = {
      product: {
        findUnique: vi.fn().mockResolvedValue(currentProduct),
        update: vi.fn().mockResolvedValue(updatedProduct),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const transaction = vi.fn(async (work: (transaction: typeof tx) => Promise<unknown>) =>
      work(tx),
    );
    const app = await buildApp({ $transaction: transaction } as unknown as PrismaClient, [
      "catalog:availability:write",
    ]);

    try {
      const response = await app.inject({
        method: "POST",
        url: `/admin/catalog/products/${productId}/availability`,
        headers: { origin: "http://localhost:3001" },
        payload: { isAvailable: false },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({ isAvailable: false });
      expect(tx.auditLog.create).toHaveBeenCalledOnce();
    } finally {
      await app.close();
    }
  });

  it("reflects an admin availability change in the public catalog", async () => {
    let product = {
      id: productId,
      categoryId,
      name: "Plat test [DÉMO]",
      slug: "plat-test-demo",
      basePriceXof: 4500n,
      isActive: true,
      isAvailable: true,
      position: 0,
      description: null,
      imageUrl: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      category: { id: categoryId, name: "Grillades [DÉMO]", slug: "grillades-demo" },
      optionGroups: [],
    };
    const tx = {
      product: {
        findUnique: vi.fn(async () => product),
        update: vi.fn(async ({ data }: { data: { isAvailable: boolean } }) => {
          product = { ...product, ...data };
          return product;
        }),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const transaction = vi.fn(async (work: (transaction: typeof tx) => Promise<unknown>) =>
      work(tx),
    );
    const findMany = vi.fn(async ({ where }: { where: { isAvailable?: boolean } }) =>
      where.isAvailable === undefined || where.isAvailable === product.isAvailable ? [product] : [],
    );
    const prisma = {
      $transaction: transaction,
      product: { findMany },
    } as unknown as PrismaClient;
    const app = await buildApp(
      prisma,
      ["catalog:availability:write"],
      true,
    );

    try {
      const mutation = await app.inject({
        method: "POST",
        url: `/admin/catalog/products/${productId}/availability`,
        headers: { origin: "http://localhost:3001" },
        payload: { isAvailable: false },
      });
      const publicCatalog = await app.inject({
        method: "GET",
        url: "/catalog/products",
      });
      const availableProducts = await app.inject({
        method: "GET",
        url: "/catalog/products?available=true",
      });

      expect(mutation.statusCode).toBe(200);
      expect(mutation.json()).toMatchObject({ isAvailable: false });
      expect(publicCatalog.json()).toMatchObject([
        { id: productId, isAvailable: false },
      ]);
      expect(availableProducts.json()).toEqual([]);
    } finally {
      await app.close();
    }
  });
});
