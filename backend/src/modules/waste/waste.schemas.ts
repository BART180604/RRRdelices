import { z } from "zod";

export const WASTE_REASONS = [
  "SPOILAGE",
  "UNSOLD",
  "PREPARATION_ERROR",
  "DAMAGED",
  "QUALITY_ISSUE",
  "OTHER",
] as const;

export const wasteReasonSchema = z.enum(WASTE_REASONS);

export const createWasteRecordSchema = z
  .object({
    productId: z.uuid().optional(),
    productNameSnapshot: z.string().trim().min(1).max(200).optional(),
    quantity: z.number().int().positive().max(2_147_483_647),
    reason: wasteReasonSchema,
    notes: z.string().trim().max(500).optional(),
  })
  .refine((value) => value.productId !== undefined || value.productNameSnapshot !== undefined, {
    message: "productId or productNameSnapshot is required",
  });
