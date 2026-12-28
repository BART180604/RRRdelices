import Fastify from "fastify";
import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import errorHandlerPlugin from "../../plugins/error-handler.js";
import catalogRoutes from "./catalog.routes.js";

function buildCatalogTestApp(prisma: PrismaClient) {
  const app = Fastify({ logger: false });
  app.register(errorHandlerPlugin);
  app.register(catalogRoutes, { prisma });
  return app;
}

describe("public catalog API", () => {
  it("returns active categories ordered by position", async () => {
    const categories = [
      { id: "category-id", name: "Grillades", slug: "grillades", position: 0, description: null },
    ];
    const findMany = vi.fn().mockResolvedValue(categories);
    const app = buildCatalogTestApp({
      category: { findMany },
    } as unknown as PrismaClient);

    try {
      const response = await app.inject({ method: "GET", url: "/catalog/categories" });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual(categories);
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { isActive: true },
          orderBy: [{ position: "asc" }, { name: "asc" }],
        }),
      );
    } finally {
      await app.close();
    }
  });

  it("filters active products and serializes prices as integer strings", async () => {
    const product = {
      id: "product-id",
      categoryId: "category-id",
      name: "Poulet [DÉMO]",
      slug: "poulet-demo",
      basePriceXof: 4500n,
      isAvailable: true,
      position: 0,
      description: null,
      imageUrl: null,
      category: { id: "category-id", name: "Grillades [DÉMO]", slug: "grillades-demo" },
    };
    const findMany = vi.fn().mockResolvedValue([product]);
    const app = buildCatalogTestApp({
      product: { findMany },
    } as unknown as PrismaClient);

    try {
      const response = await app.inject({
        method: "GET",
        url: "/catalog/products?category=grillades-demo&available=true",
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject([
        { id: "product-id", basePriceXof: "4500", currencyCode: "XOF" },
      ]);
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            isActive: true,
            category: { isActive: true, slug: "grillades-demo" },
            isAvailable: true,
          },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it("returns an empty list when no active products are available", async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const app = buildCatalogTestApp({
      product: { findMany },
    } as unknown as PrismaClient);

    try {
      const response = await app.inject({ method: "GET", url: "/catalog/products" });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual([]);
      expect(findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expect.objectContaining({ isActive: true }) }),
      );
    } finally {
      await app.close();
    }
  });

  it("returns product option groups and filters unavailable options", async () => {
    const product = {
      id: "product-id",
      categoryId: "category-id",
      name: "Poulet [DÉMO]",
      slug: "poulet-demo",
      basePriceXof: 4500n,
      isAvailable: true,
      position: 0,
      description: null,
      imageUrl: null,
      category: { id: "category-id", name: "Grillades [DÉMO]", slug: "grillades-demo" },
      optionGroups: [
        {
          id: "group-id",
          name: "Accompagnement [DÉMO]",
          minSelect: 0,
          maxSelect: 1,
          isRequired: false,
          options: [
            {
              id: "option-id",
              name: "Alloco [DÉMO]",
              priceDeltaXof: 300n,
              isAvailable: true,
            },
          ],
        },
      ],
    };
    const findFirst = vi.fn().mockResolvedValue(product);
    const app = buildCatalogTestApp({
      product: { findFirst },
    } as unknown as PrismaClient);

    try {
      const response = await app.inject({ method: "GET", url: "/catalog/products/poulet-demo" });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toMatchObject({
        basePriceXof: "4500",
        optionGroups: [{ options: [{ priceDeltaXof: "300" }] }],
      });
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            slug: "poulet-demo",
            isActive: true,
            category: { isActive: true },
          },
        }),
      );
    } finally {
      await app.close();
    }
  });

  it("does not distinguish missing products from inactive products", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const app = buildCatalogTestApp({
      product: { findFirst },
    } as unknown as PrismaClient);

    try {
      const response = await app.inject({ method: "GET", url: "/catalog/products/hidden-demo" });
      expect(response.statusCode).toBe(404);
      expect(findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ isActive: true, category: { isActive: true } }),
        }),
      );
    } finally {
      await app.close();
    }
  });

  it("returns only active delivery zones with string amounts", async () => {
    const findMany = vi
      .fn()
      .mockResolvedValue([
        { code: "COTONOU-CENTRE", label: "Cotonou Centre [DÉMO]", deliveryFeeXof: 1000n },
      ]);
    const app = buildCatalogTestApp({
      deliveryZone: { findMany },
    } as unknown as PrismaClient);

    try {
      const response = await app.inject({ method: "GET", url: "/delivery-zones" });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual([
        {
          code: "COTONOU-CENTRE",
          label: "Cotonou Centre [DÉMO]",
          deliveryFeeXof: "1000",
          currencyCode: "XOF",
        },
      ]);
      expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { isActive: true } }));
    } finally {
      await app.close();
    }
  });
});
