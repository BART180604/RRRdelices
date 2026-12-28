import type { createWasteRecordSchema } from "./waste.schemas.js";

export type CreateWasteRecordInput = ReturnType<typeof createWasteRecordSchema.parse>;
