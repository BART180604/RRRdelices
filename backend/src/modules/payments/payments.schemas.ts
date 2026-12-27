import { z } from "zod";

export const positiveXofSchema = z
  .string()
  .regex(/^[1-9]\d*$/, "amountXof must be a positive integer string in XOF")
  .max(20);

export const recordPaymentSchema = z.object({
  kind: z.enum(["ATTEMPT", "CONFIRMED", "FAILED", "VOID"]),
  originPaymentId: z.uuid().optional(),
  amountXof: positiveXofSchema,
  method: z.enum(["CASH", "MOBILE_MONEY_MANUAL", "OTHER_MANUAL"]),
  isManualConfirmation: z.boolean().optional(),
  evidence: z.string().trim().min(1).max(1000).optional(),
  reason: z.string().trim().min(1).max(500).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const refundPaymentSchema = z.object({
  amountXof: positiveXofSchema,
  reason: z.string().trim().min(2).max(500),
});
