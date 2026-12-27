import type { z } from "zod";
import type { recordPaymentSchema, refundPaymentSchema } from "./payments.schemas.js";

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type RefundPaymentInput = z.infer<typeof refundPaymentSchema>;
