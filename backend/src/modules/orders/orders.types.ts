import type { z } from "zod";
import type { createManualOrderSchema, createOrderSchema } from "./orders.schemas.js";

export type CreateOrderSchemaInput = z.infer<typeof createOrderSchema>;
export type CreateManualOrderSchemaInput = z.infer<typeof createManualOrderSchema>;
