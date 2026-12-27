import { z } from "zod";

const phoneSchema = z
  .string()
  .trim()
  .min(6)
  .max(32)
  .regex(/^\+?[\d\s().-]+$/, "Invalid phone format");

export const createOrderSchema = z.object({
  fulfillmentMode: z.enum(["PICKUP", "DELIVERY"]),
  customer: z.object({
    name: z.string().trim().min(2).max(120),
    phone: phoneSchema,
    email: z.email().optional(),
  }),
  items: z
    .array(
      z.object({
        productId: z.uuid(),
        quantity: z.number().int().min(1).max(99),
        optionIds: z.array(z.uuid()).max(50).optional(),
        notes: z.string().trim().max(300).optional(),
      }),
    )
    .min(1)
    .max(50),
  notes: z.string().trim().max(1000).optional(),
  delivery: z
    .object({
      addressLine: z.string().trim().min(4).max(300),
      zone: z.string().trim().min(1).max(80),
      instructions: z.string().trim().max(500).optional(),
    })
    .optional(),
});

export const createManualOrderSchema = createOrderSchema.extend({
  source: z.enum(["WHATSAPP_MANUAL", "PHONE_MANUAL"]),
  pickupInstructions: z.string().trim().max(500).optional(),
});

export const orderStatusUpdateSchema = z.object({
  toStatus: z.enum(["CONFIRMED", "PREPARING", "READY", "COMPLETED", "CANCELLED"]),
  reason: z.string().trim().max(500).optional(),
});

export const orderCancelSchema = z.object({
  reason: z.string().trim().min(2).max(500),
});

export const orderListQuerySchema = z.object({
  orderStatus: z.enum(["PENDING", "CONFIRMED", "PREPARING", "READY", "COMPLETED", "CANCELLED"]).optional(),
  paymentStatus: z
    .enum(["VOID", "PENDING", "UNPAID", "REFUNDED", "PARTIALLY_REFUNDED", "PAID", "PARTIALLY_PAID"])
    .optional(),
  placedFrom: z.iso.datetime().optional(),
  placedTo: z.iso.datetime().optional(),
});

export const referenceParamsSchema = z.object({
  reference: z.string().trim().min(3).max(40),
});

export const uuidParamsSchema = z.object({
  id: z.uuid(),
});
