import type { PrismaClient } from "@prisma/client";
import { describe, expect, it, vi } from "vitest";
import { CatalogAdminService } from "./catalog-admin.service.js";

const actorId = "9a7a02d4-d564-431f-8898-45b0e896f964";
const categoryId = "197a8d75-9e90-40e9-a29e-364580f167b4";
const productId = "c246bcc8-35bb-42b9-bc5f-df2dc79d86cc";
const groupId = "d71fbbbf-19e9-4f34-9b1d-6716fc85a5df";
const optionId = "29cb01fa-1f12-47d2-9798-1707b7f4dc69";

function createService(transaction: (work: (tx: never) => Promise<unknown>) => Promise<unknown>) {
  return new CatalogAdminService({ $transaction: transaction } as unknown as PrismaClient);
}

describe("CatalogAdminService", () => {
  it("creates and updates categories with transactional audit snapshots", async () => {
    const currentCategory = {
      id: categoryId,
      name: "Grillades",
      slug: "grillades",
      position: 0,
      description: null,
      isActive: true,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
    };
    const updatedCategory = { ...currentCategory, name: "Grillades maison" };
    const tx = {
      category: {
        create: vi.fn().mockResolvedValue(currentCategory),
        findUnique: vi.fn().mockResolvedValue(currentCategory),
        update: vi.fn().mockResolvedValue(updatedCategory),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const service = createService(async (work) => work(tx as never));

    await service.createCategory({ name: "Grillades", slug: "grillades", position: 0 }, actorId);
    const result = await service.updateCategory(categoryId, { name: "Grillades maison" }, actorId);

    expect(result).toMatchObject({ id: categoryId, name: "Grillades maison" });
    expect(tx.auditLog.create).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        data: expect.objectContaining({
          action: "CATALOG_CATEGORY_CREATED",
          entityId: categoryId,
          afterSnapshot: expect.objectContaining({ slug: "grillades" }),
        }),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        data: expect.objectContaining({
          action: "CATALOG_CATEGORY_UPDATED",
          beforeSnapshot: expect.objectContaining({ name: "Grillades" }),
          afterSnapshot: expect.objectContaining({ name: "Grillades maison" }),
        }),
      }),
    );
  });

  it("stores XOF values as BigInt and audits category-linked product creation", async () => {
    const product = {
      id: productId,
      categoryId,
      name: "Poulet braisé",
      slug: "poulet-braise",
      basePriceXof: 4500n,
      isActive: true,
      isAvailable: true,
      position: 0,
      description: null,
      imageUrl: null,
      createdAt: new Date("2026-01-01T00:00:00.000Z"),
      updatedAt: new Date("2026-01-01T00:00:00.000Z"),
      category: {
        id: categoryId,
        name: "Grillades",
        slug: "grillades",
        isActive: true,
      },
      optionGroups: [],
    };
    const tx = {
      category: { findFirst: vi.fn().mockResolvedValue({ id: categoryId }) },
      product: { create: vi.fn().mockResolvedValue(product) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const service = createService(async (work) => work(tx as never));

    const result = await service.createProduct(
      {
        categoryId,
        name: "Poulet braisé",
        slug: "poulet-braise",
        basePriceXof: "4500",
        position: 0,
      },
      actorId,
    );

    expect(tx.product.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ basePriceXof: 4500n }),
      }),
    );
    expect(result).toMatchObject({ id: productId, basePriceXof: "4500", currencyCode: "XOF" });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorStaffUserId: actorId,
          action: "CATALOG_PRODUCT_CREATED",
          entityType: "Product",
          entityId: productId,
          afterSnapshot: expect.objectContaining({ basePriceXof: "4500" }),
        }),
      }),
    );
  });

  it("updates products with BigInt prices and a before/after audit", async () => {
    const currentProduct = {
      id: productId,
      categoryId,
      name: "Poulet braisé",
      slug: "poulet-braise",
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
    const updatedProduct = {
      ...currentProduct,
      basePriceXof: 5000n,
      isActive: false,
    };
    const tx = {
      product: {
        findUnique: vi.fn().mockResolvedValue(currentProduct),
        update: vi.fn().mockResolvedValue(updatedProduct),
      },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const service = createService(async (work) => work(tx as never));

    const result = await service.updateProduct(
      productId,
      { basePriceXof: "5000", isActive: false },
      actorId,
    );

    expect(result).toMatchObject({
      basePriceXof: "5000",
      isActive: false,
    });
    expect(tx.product.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { basePriceXof: 5000n, isActive: false },
        include: expect.any(Object),
      }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "CATALOG_PRODUCT_UPDATED",
          beforeSnapshot: expect.objectContaining({ basePriceXof: "4500", isActive: true }),
          afterSnapshot: expect.objectContaining({ basePriceXof: "5000", isActive: false }),
        }),
      }),
    );
  });

  it("updates product availability with a before/after audit", async () => {
    const currentProduct = {
      id: productId,
      categoryId,
      name: "Poulet braisé",
      slug: "poulet-braise",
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
    const service = createService(async (work) => work(tx as never));

    const result = await service.updateAvailability(productId, false, actorId);

    expect(result).toMatchObject({ id: productId, isAvailable: false });
    expect(tx.product.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: productId }, data: { isAvailable: false } }),
    );
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          beforeSnapshot: { isAvailable: true },
          afterSnapshot: { isAvailable: false },
        }),
      }),
    );
  });

  it("creates option groups and serializes option deltas for the public contract", async () => {
    const optionGroup = {
      id: groupId,
      productId,
      name: "Accompagnement",
      minSelect: 1,
      maxSelect: 1,
      isRequired: true,
      position: 0,
      options: [
        {
          id: optionId,
          groupId,
          name: "Alloco",
          priceDeltaXof: 300n,
          isAvailable: true,
          position: 0,
        },
      ],
    };
    const tx = {
      product: { findUnique: vi.fn().mockResolvedValue({ id: productId }) },
      productOptionGroup: { create: vi.fn().mockResolvedValue(optionGroup) },
      auditLog: { create: vi.fn().mockResolvedValue({}) },
    };
    const service = createService(async (work) => work(tx as never));

    const result = await service.createOptionGroup(
      productId,
      {
        name: "Accompagnement",
        minSelect: 1,
        maxSelect: 1,
        isRequired: true,
        position: 0,
        options: [{ name: "Alloco", priceDeltaXof: "300", position: 0 }],
      },
      actorId,
    );

    expect(tx.productOptionGroup.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          options: {
            create: [expect.objectContaining({ priceDeltaXof: 300n, isAvailable: true })],
          },
        }),
      }),
    );
    expect(result).toMatchObject({
      id: groupId,
      options: [{ id: optionId, priceDeltaXof: "300" }],
    });
    expect(tx.auditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: "CATALOG_OPTION_GROUP_CREATED",
          entityId: groupId,
        }),
      }),
    );
  });

  it("prevents disabling the last available option in a required group", async () => {
    const tx = {
      productOptionGroup: {
        findFirst: vi.fn().mockResolvedValue({
          id: groupId,
          productId,
          name: "Accompagnement",
          minSelect: 1,
          maxSelect: 1,
          isRequired: true,
          position: 0,
          options: [
            {
              id: optionId,
              groupId,
              name: "Frites",
              priceDeltaXof: 0n,
              isAvailable: true,
              position: 0,
            },
          ],
        }),
      },
      productOption: { update: vi.fn() },
      auditLog: { create: vi.fn() },
    };
    const service = createService(async (work) => work(tx as never));

    await expect(
      service.updateOption(productId, groupId, optionId, { isAvailable: false }, actorId),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      statusCode: 422,
    });
    expect(tx.productOption.update).not.toHaveBeenCalled();
    expect(tx.auditLog.create).not.toHaveBeenCalled();
  });
});
