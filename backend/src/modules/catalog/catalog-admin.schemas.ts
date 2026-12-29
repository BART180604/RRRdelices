import { z } from "zod";
import { AppError } from "../../common/errors.js";

const xofMax = 9_223_372_036_854_775_807n;
const nameSchema = z.string().trim().min(1).max(120);
const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const positionSchema = z.number().int().min(0).max(2_147_483_647);
const xofSchema = z
  .string()
  .regex(/^\d{1,19}$/)
  .refine((value) => /^\d{1,19}$/.test(value) && BigInt(value) <= xofMax);
const descriptionSchema = z.string().trim().min(1).max(2000).nullable();

function isAllowedImageReference(value: string): boolean {
  if (value.startsWith("/")) {
    try {
      const path = decodeURIComponent(value);
      return path.startsWith("/images/") && !path.split("/").includes("..") && !/[?#]/.test(value);
    } catch {
      return false;
    }
  }

  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname === "res.cloudinary.com" &&
      url.username === "" &&
      url.password === "" &&
      url.port === "" &&
      url.pathname.includes("/image/upload/") &&
      !url.search &&
      !url.hash
    );
  } catch {
    return false;
  }
}

const imageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(isAllowedImageReference)
  .nullable();

const categoryFields = {
  name: nameSchema,
  slug: slugSchema,
  position: positionSchema,
  description: descriptionSchema,
  isActive: z.boolean(),
};

const nonNullImageUrlSchema = z
  .string()
  .trim()
  .min(1)
  .max(2048)
  .refine(isAllowedImageReference);

const imagesArraySchema = z.array(nonNullImageUrlSchema).max(6);

const productFields = {
  categoryId: z.uuid(),
  name: nameSchema,
  slug: slugSchema,
  basePriceXof: xofSchema,
  position: positionSchema,
  description: descriptionSchema,
  imageUrl: imageUrlSchema,
  images: imagesArraySchema,
  isActive: z.boolean(),
};

function requireAtLeastOneField<T extends Record<string, unknown>>(
  value: T,
  context: z.RefinementCtx,
) {
  if (Object.keys(value).length === 0) {
    context.addIssue({ code: "custom", message: "At least one field must be provided" });
  }
}

export const catalogIdParamsSchema = z.object({ id: z.uuid() }).strict();
export const catalogProductIdParamsSchema = z.object({ productId: z.uuid() }).strict();
export const catalogOptionGroupParamsSchema = z
  .object({ productId: z.uuid(), groupId: z.uuid() })
  .strict();
export const catalogOptionParamsSchema = z
  .object({ productId: z.uuid(), groupId: z.uuid(), optionId: z.uuid() })
  .strict();

export const categoryCreateSchema = z
  .object({
    name: categoryFields.name,
    slug: categoryFields.slug,
    position: categoryFields.position,
    description: categoryFields.description.optional(),
  })
  .strict();

export const categoryPatchSchema = z
  .object(categoryFields)
  .partial()
  .strict()
  .superRefine(requireAtLeastOneField);

export const productCreateSchema = z
  .object({
    categoryId: productFields.categoryId,
    name: productFields.name,
    slug: productFields.slug,
    basePriceXof: productFields.basePriceXof,
    position: productFields.position,
    description: productFields.description.optional(),
    imageUrl: productFields.imageUrl.optional(),
    images: productFields.images.optional(),
  })
  .strict();

export const productPatchSchema = z
  .object(productFields)
  .partial()
  .strict()
  .superRefine(requireAtLeastOneField);

const optionCreateSchema = z
  .object({
    name: nameSchema,
    priceDeltaXof: xofSchema,
    position: positionSchema,
    isAvailable: z.boolean().optional(),
  })
  .strict();

const optionGroupFields = {
  name: nameSchema,
  minSelect: z.number().int().min(0).max(100),
  maxSelect: z.number().int().min(0).max(100),
  position: positionSchema,
  isRequired: z.boolean(),
};

export const optionGroupCreateSchema = z
  .object({
    ...optionGroupFields,
    isRequired: optionGroupFields.isRequired.optional(),
    options: z.array(optionCreateSchema).max(100).default([]),
  })
  .strict()
  .superRefine((value, context) => {
    if (value.minSelect > value.maxSelect) {
      context.addIssue({
        code: "custom",
        path: ["maxSelect"],
        message: "maxSelect must be greater than or equal to minSelect",
      });
    }

    const minimum = value.isRequired ? Math.max(1, value.minSelect) : value.minSelect;
    const availableOptions = value.options.filter((option) => option.isAvailable !== false).length;
    if (value.isRequired && value.maxSelect < 1) {
      context.addIssue({
        code: "custom",
        path: ["maxSelect"],
        message: "A required group must allow at least one selection",
      });
    }
    if (minimum > availableOptions) {
      context.addIssue({
        code: "custom",
        path: ["options"],
        message: "The group must have enough available options to satisfy minSelect",
      });
    }
  });

export const optionGroupPatchSchema = z
  .object(optionGroupFields)
  .partial()
  .strict()
  .superRefine(requireAtLeastOneField)
  .superRefine((value, context) => {
    if (
      value.minSelect !== undefined &&
      value.maxSelect !== undefined &&
      value.minSelect > value.maxSelect
    ) {
      context.addIssue({
        code: "custom",
        path: ["maxSelect"],
        message: "maxSelect must be greater than or equal to minSelect",
      });
    }
    if (value.isRequired && value.maxSelect === 0) {
      context.addIssue({
        code: "custom",
        path: ["maxSelect"],
        message: "A required group must allow at least one selection",
      });
    }
  });

export const optionCreateBodySchema = optionCreateSchema;

export const optionPatchSchema = z
  .object({
    name: nameSchema.optional(),
    priceDeltaXof: xofSchema.optional(),
    position: positionSchema.optional(),
    isAvailable: z.boolean().optional(),
  })
  .strict()
  .superRefine(requireAtLeastOneField);

export const availabilitySchema = z.object({ isAvailable: z.boolean() }).strict();

export type CategoryCreateInput = z.infer<typeof categoryCreateSchema>;
export type CategoryPatchInput = z.infer<typeof categoryPatchSchema>;
export type ProductCreateInput = z.infer<typeof productCreateSchema>;
export type ProductPatchInput = z.infer<typeof productPatchSchema>;
export type OptionGroupCreateInput = z.infer<typeof optionGroupCreateSchema>;
export type OptionGroupPatchInput = z.infer<typeof optionGroupPatchSchema>;
export type OptionCreateInput = z.infer<typeof optionCreateBodySchema>;
export type OptionPatchInput = z.infer<typeof optionPatchSchema>;

export function parseCatalogInput<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    throw new AppError("VALIDATION_ERROR", "Catalog input is invalid", 422, {
      issues: parsed.error.issues,
    });
  }
  return parsed.data;
}
