import { Prisma, PrismaClient } from "@prisma/client";
import { AppError } from "../../common/errors.js";
import type {
  CategoryCreateInput,
  CategoryPatchInput,
  OptionCreateInput,
  OptionGroupCreateInput,
  OptionGroupPatchInput,
  OptionPatchInput,
  ProductCreateInput,
  ProductPatchInput,
} from "./catalog-admin.schemas.js";

const adminProductInclude = {
  category: { select: { id: true, name: true, slug: true, isActive: true } },
  images: { orderBy: { position: "asc" as const }, select: { id: true, url: true, position: true } },
  optionGroups: {
    orderBy: { position: "asc" as const },
    include: {
      options: { orderBy: { position: "asc" as const } },
    },
  },
} as const;

type AdminProduct = Prisma.ProductGetPayload<{ include: typeof adminProductInclude }>;
type AdminOptionGroup = AdminProduct["optionGroups"][number];

function categorySnapshot(category: {
  id: string;
  name: string;
  slug: string;
  position: number;
  description: string | null;
  isActive: boolean;
}) {
  return {
    id: category.id,
    name: category.name,
    slug: category.slug,
    position: category.position,
    description: category.description,
    isActive: category.isActive,
  };
}

function productSnapshot(product: AdminProduct) {
  return {
    id: product.id,
    categoryId: product.categoryId,
    name: product.name,
    slug: product.slug,
    basePriceXof: product.basePriceXof.toString(),
    isActive: product.isActive,
    isAvailable: product.isAvailable,
    position: product.position,
    description: product.description,
    imageUrl: product.imageUrl,
    images: product.images.map((image) => image.url),
  };
}

function optionGroupSnapshot(group: AdminOptionGroup) {
  return {
    id: group.id,
    productId: group.productId,
    name: group.name,
    minSelect: group.minSelect,
    maxSelect: group.maxSelect,
    position: group.position,
    isRequired: group.isRequired,
    options: group.options.map((option) => ({
      id: option.id,
      name: option.name,
      priceDeltaXof: option.priceDeltaXof.toString(),
      position: option.position,
      isAvailable: option.isAvailable,
    })),
  };
}

function serializeProduct(product: AdminProduct) {
  return {
    ...product,
    basePriceXof: product.basePriceXof.toString(),
    optionGroups: product.optionGroups.map((group) => ({
      ...group,
      options: group.options.map((option) => ({
        ...option,
        priceDeltaXof: option.priceDeltaXof.toString(),
      })),
    })),
    currencyCode: "XOF" as const,
  };
}

function selectionMinimum(isRequired: boolean, minSelect: number): number {
  return isRequired ? Math.max(1, minSelect) : minSelect;
}

export class CatalogAdminService {
  constructor(private readonly prisma: PrismaClient) {}

  async listCategories() {
    return this.prisma.category.findMany({
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });
  }

  async listProducts() {
    const products = await this.prisma.product.findMany({
      include: adminProductInclude,
      orderBy: [{ position: "asc" }, { name: "asc" }],
    });
    return products.map(serializeProduct);
  }

  async createCategory(input: CategoryCreateInput, actorStaffUserId: string) {
    return this.transaction(async (tx) => {
      const category = await tx.category.create({
        data: {
          ...input,
          description: input.description ?? null,
        },
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_CATEGORY_CREATED",
          entityType: "Category",
          entityId: category.id,
          afterSnapshot: categorySnapshot(category),
        },
      });
      return category;
    });
  }

  async updateCategory(id: string, input: CategoryPatchInput, actorStaffUserId: string) {
    return this.transaction(async (tx) => {
      const current = await tx.category.findUnique({ where: { id } });
      if (!current) throw this.notFound("Category");

      const updated = await tx.category.update({
        where: { id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.position !== undefined ? { position: input.position } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_CATEGORY_UPDATED",
          entityType: "Category",
          entityId: id,
          beforeSnapshot: categorySnapshot(current),
          afterSnapshot: categorySnapshot(updated),
        },
      });
      return updated;
    });
  }

  async createProduct(input: ProductCreateInput, actorStaffUserId: string) {
    return this.transaction(async (tx) => {
      await this.assertActiveCategory(tx, input.categoryId);
      const { images, ...rest } = input;
      const gallery = images ?? (input.imageUrl ? [input.imageUrl] : []);
      const coverUrl = gallery[0] ?? input.imageUrl ?? null;
      const product = await tx.product.create({
        data: {
          ...rest,
          basePriceXof: BigInt(input.basePriceXof),
          description: input.description ?? null,
          imageUrl: coverUrl,
          ...(gallery.length > 0
            ? {
                images: {
                  create: gallery.map((url, position) => ({ url, position })),
                },
              }
            : {}),
        },
        include: adminProductInclude,
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_PRODUCT_CREATED",
          entityType: "Product",
          entityId: product.id,
          afterSnapshot: productSnapshot(product),
        },
      });
      return serializeProduct(product);
    });
  }

  async updateProduct(id: string, input: ProductPatchInput, actorStaffUserId: string) {
    return this.transaction(async (tx) => {
      const current = await tx.product.findUnique({
        where: { id },
        include: adminProductInclude,
      });
      if (!current) throw this.notFound("Product");
      if (input.categoryId) await this.assertActiveCategory(tx, input.categoryId);

      const hasImages = input.images !== undefined;
      const coverUrl = hasImages
        ? (input.images![0] ?? null)
        : input.imageUrl !== undefined
          ? input.imageUrl
          : undefined;

      const updated = await tx.product.update({
        where: { id },
        data: {
          ...(input.categoryId !== undefined
            ? { category: { connect: { id: input.categoryId } } }
            : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.slug !== undefined ? { slug: input.slug } : {}),
          ...(input.basePriceXof !== undefined ? { basePriceXof: BigInt(input.basePriceXof) } : {}),
          ...(input.position !== undefined ? { position: input.position } : {}),
          ...(input.description !== undefined ? { description: input.description } : {}),
          ...(coverUrl !== undefined ? { imageUrl: coverUrl } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(hasImages
            ? {
                images: {
                  deleteMany: {},
                  create: input.images!.map((url, position) => ({ url, position })),
                },
              }
            : {}),
        },
        include: adminProductInclude,
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_PRODUCT_UPDATED",
          entityType: "Product",
          entityId: id,
          beforeSnapshot: productSnapshot(current),
          afterSnapshot: productSnapshot(updated),
        },
      });
      return serializeProduct(updated);
    });
  }

  async updateAvailability(id: string, isAvailable: boolean, actorStaffUserId: string) {
    return this.transaction(async (tx) => {
      const current = await tx.product.findUnique({
        where: { id },
        include: adminProductInclude,
      });
      if (!current) throw this.notFound("Product");

      const updated = await tx.product.update({
        where: { id },
        data: { isAvailable },
        include: adminProductInclude,
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_PRODUCT_AVAILABILITY_UPDATED",
          entityType: "Product",
          entityId: id,
          beforeSnapshot: { isAvailable: current.isAvailable },
          afterSnapshot: { isAvailable: updated.isAvailable },
        },
      });
      return serializeProduct(updated);
    });
  }

  async createOptionGroup(
    productId: string,
    input: OptionGroupCreateInput,
    actorStaffUserId: string,
  ) {
    return this.transaction(async (tx) => {
      await this.assertProductExists(tx, productId);
      const group = await tx.productOptionGroup.create({
        data: {
          productId,
          name: input.name,
          minSelect: input.minSelect,
          maxSelect: input.maxSelect,
          position: input.position,
          isRequired: input.isRequired ?? false,
          ...(input.options.length > 0
            ? {
                options: {
                  create: input.options.map((option) => ({
                    ...option,
                    priceDeltaXof: BigInt(option.priceDeltaXof),
                    isAvailable: option.isAvailable ?? true,
                  })),
                },
              }
            : {}),
        },
        include: { options: { orderBy: { position: "asc" } } },
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_OPTION_GROUP_CREATED",
          entityType: "ProductOptionGroup",
          entityId: group.id,
          afterSnapshot: optionGroupSnapshot(group),
        },
      });
      return this.serializeGroup(group);
    });
  }

  async updateOptionGroup(
    productId: string,
    groupId: string,
    input: OptionGroupPatchInput,
    actorStaffUserId: string,
  ) {
    return this.transaction(async (tx) => {
      const current = await tx.productOptionGroup.findFirst({
        where: { id: groupId, productId },
        include: { options: { orderBy: { position: "asc" } } },
      });
      if (!current) throw this.notFound("Option group");

      const minSelect = input.minSelect ?? current.minSelect;
      const maxSelect = input.maxSelect ?? current.maxSelect;
      const isRequired = input.isRequired ?? current.isRequired;
      const availableOptions = current.options.filter((option) => option.isAvailable).length;
      if (
        minSelect > maxSelect ||
        (isRequired && maxSelect < 1) ||
        selectionMinimum(isRequired, minSelect) > availableOptions
      ) {
        throw this.validationError("Group selection rules exceed its available options");
      }

      const updated = await tx.productOptionGroup.update({
        where: { id: groupId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.minSelect !== undefined ? { minSelect: input.minSelect } : {}),
          ...(input.maxSelect !== undefined ? { maxSelect: input.maxSelect } : {}),
          ...(input.position !== undefined ? { position: input.position } : {}),
          ...(input.isRequired !== undefined ? { isRequired: input.isRequired } : {}),
        },
        include: { options: { orderBy: { position: "asc" } } },
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_OPTION_GROUP_UPDATED",
          entityType: "ProductOptionGroup",
          entityId: groupId,
          beforeSnapshot: optionGroupSnapshot(current),
          afterSnapshot: optionGroupSnapshot(updated),
        },
      });
      return this.serializeGroup(updated);
    });
  }

  async createOption(
    productId: string,
    groupId: string,
    input: OptionCreateInput,
    actorStaffUserId: string,
  ) {
    return this.transaction(async (tx) => {
      const group = await tx.productOptionGroup.findFirst({
        where: { id: groupId, productId },
        include: { options: true },
      });
      if (!group) throw this.notFound("Option group");

      const nextAvailableCount =
        group.options.filter((option) => option.isAvailable).length +
        (input.isAvailable === false ? 0 : 1);
      if (selectionMinimum(group.isRequired, group.minSelect) > nextAvailableCount) {
        throw this.validationError("The group must have enough available options");
      }

      const option = await tx.productOption.create({
        data: {
          groupId,
          name: input.name,
          priceDeltaXof: BigInt(input.priceDeltaXof),
          position: input.position,
          isAvailable: input.isAvailable ?? true,
        },
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_OPTION_CREATED",
          entityType: "ProductOption",
          entityId: option.id,
          afterSnapshot: {
            ...option,
            priceDeltaXof: option.priceDeltaXof.toString(),
          },
        },
      });
      return { ...option, priceDeltaXof: option.priceDeltaXof.toString() };
    });
  }

  async updateOption(
    productId: string,
    groupId: string,
    optionId: string,
    input: OptionPatchInput,
    actorStaffUserId: string,
  ) {
    return this.transaction(async (tx) => {
      const group = await tx.productOptionGroup.findFirst({
        where: { id: groupId, productId },
        include: { options: true },
      });
      if (!group) throw this.notFound("Option group");
      const current = group.options.find((option) => option.id === optionId);
      if (!current) throw this.notFound("Product option");

      const nextAvailableCount =
        group.options.filter((option) => option.isAvailable && option.id !== optionId).length +
        ((input.isAvailable ?? current.isAvailable) ? 1 : 0);
      if (selectionMinimum(group.isRequired, group.minSelect) > nextAvailableCount) {
        throw this.validationError("The group must have enough available options");
      }

      const updated = await tx.productOption.update({
        where: { id: optionId },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.priceDeltaXof !== undefined
            ? { priceDeltaXof: BigInt(input.priceDeltaXof) }
            : {}),
          ...(input.position !== undefined ? { position: input.position } : {}),
          ...(input.isAvailable !== undefined ? { isAvailable: input.isAvailable } : {}),
        },
      });
      await tx.auditLog.create({
        data: {
          actorStaffUserId,
          action: "CATALOG_OPTION_UPDATED",
          entityType: "ProductOption",
          entityId: optionId,
          beforeSnapshot: {
            ...current,
            priceDeltaXof: current.priceDeltaXof.toString(),
          },
          afterSnapshot: {
            ...updated,
            priceDeltaXof: updated.priceDeltaXof.toString(),
          },
        },
      });
      return { ...updated, priceDeltaXof: updated.priceDeltaXof.toString() };
    });
  }

  private async assertActiveCategory(tx: Prisma.TransactionClient, categoryId: string) {
    const category = await tx.category.findFirst({
      where: { id: categoryId, isActive: true },
      select: { id: true },
    });
    if (!category) throw this.notFound("Active category");
  }

  private async assertProductExists(tx: Prisma.TransactionClient, productId: string) {
    const product = await tx.product.findUnique({
      where: { id: productId },
      select: { id: true },
    });
    if (!product) throw this.notFound("Product");
  }

  private serializeGroup<T extends AdminOptionGroup>(group: T) {
    return {
      ...group,
      options: group.options.map((option) => ({
        ...option,
        priceDeltaXof: option.priceDeltaXof.toString(),
      })),
    };
  }

  private async transaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    try {
      return await this.prisma.$transaction(work);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") {
          throw new AppError("CONFLICT", "A catalogue item with this slug already exists", 409);
        }
        if (error.code === "P2025") {
          throw this.notFound("Catalogue item");
        }
        if (error.code === "P2003") {
          throw this.validationError("The referenced catalogue item does not exist");
        }
      }
      throw error;
    }
  }

  private notFound(entity: string) {
    return new AppError("NOT_FOUND", `${entity} not found`, 404);
  }

  private validationError(message: string) {
    return new AppError("VALIDATION_ERROR", message, 422);
  }
}
