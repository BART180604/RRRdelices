import type { PrismaClient } from "@prisma/client";
import type { FastifyPluginAsync } from "fastify";
import fp from "fastify-plugin";
import { z } from "zod";
import { AppError } from "../../common/errors.js";

interface CatalogRoutesOptions {
  prisma: PrismaClient;
}

const productsQuerySchema = z.object({
  category: z.string().trim().min(1).max(100).optional(),
  available: z.enum(["true", "false"]).optional(),
});

const slugParamsSchema = z.object({
  slug: z.string().trim().min(1).max(120),
});

const listProductInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { position: "asc" as const }, select: { id: true, url: true, position: true } },
} as const;

const detailProductInclude = {
  category: { select: { id: true, name: true, slug: true } },
  images: { orderBy: { position: "asc" as const }, select: { id: true, url: true, position: true } },
  optionGroups: {
    orderBy: { position: "asc" as const },
    include: {
      options: {
        where: { isAvailable: true },
        orderBy: { position: "asc" as const },
      },
    },
  },
} as const;

function serializeProduct(product: {
  id: string;
  categoryId: string;
  name: string;
  slug: string;
  basePriceXof: bigint;
  isAvailable: boolean;
  position: number;
  description: string | null;
  imageUrl: string | null;
  images?: Array<{ id: string; url: string; position: number }>;
  category: { id: string; name: string; slug: string };
}) {
  return {
    ...product,
    images: product.images ?? (product.imageUrl ? [{ id: "cover", url: product.imageUrl, position: 0 }] : []),
    basePriceXof: product.basePriceXof.toString(),
    currencyCode: "XOF" as const,
  };
}

const catalogRoutes: FastifyPluginAsync<CatalogRoutesOptions> = async (app, { prisma }) => {
  app.get("/catalog/categories", async () => {
    return prisma.category.findMany({
      where: { isActive: true },
      orderBy: [{ position: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, position: true, description: true },
    });
  });

  app.get("/catalog/products", async (request) => {
    const query = productsQuerySchema.parse(request.query);
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        category: { isActive: true, ...(query.category ? { slug: query.category } : {}) },
        ...(query.available ? { isAvailable: query.available === "true" } : {}),
      },
      include: listProductInclude,
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });
    return products.map(serializeProduct);
  });

  app.get("/catalog/products/:slug", async (request) => {
    const { slug } = slugParamsSchema.parse(request.params);
    const product = await prisma.product.findFirst({
      where: { slug, isActive: true, category: { isActive: true } },
      include: detailProductInclude,
    });
    if (!product) {
      throw new AppError("NOT_FOUND", "Product not found", 404);
    }

    return {
      ...serializeProduct(product),
      optionGroups: product.optionGroups.map((group) => ({
        id: group.id,
        name: group.name,
        minSelect: group.minSelect,
        maxSelect: group.maxSelect,
        isRequired: group.isRequired,
        options: group.options.map((option) => ({
          id: option.id,
          name: option.name,
          priceDeltaXof: option.priceDeltaXof.toString(),
          isAvailable: option.isAvailable,
        })),
      })),
    };
  });

  app.get("/delivery-zones", async () => {
    const zones = await prisma.deliveryZone.findMany({
      where: { isActive: true },
      orderBy: { label: "asc" },
      select: { code: true, label: true, deliveryFeeXof: true },
    });
    return zones.map((zone) => ({
      ...zone,
      deliveryFeeXof: zone.deliveryFeeXof.toString(),
      currencyCode: "XOF" as const,
    }));
  });
};

export default fp(catalogRoutes);
