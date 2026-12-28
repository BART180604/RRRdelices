import { describe, expect, it } from "vitest";
import { createWasteRecordSchema } from "./waste.schemas.js";

describe("createWasteRecordSchema", () => {
  it("accepts positive whole-article quantities and a reason category", () => {
    expect(
      createWasteRecordSchema.parse({
        productNameSnapshot: "Riz au gras",
        quantity: 3,
        reason: "UNSOLD",
      }),
    ).toMatchObject({
      productNameSnapshot: "Riz au gras",
      quantity: 3,
      reason: "UNSOLD",
    });
  });

  it("rejects fractional quantities and missing product identity", () => {
    expect(
      createWasteRecordSchema.safeParse({
        productNameSnapshot: "Riz au gras",
        quantity: 1.5,
        reason: "SPOILAGE",
      }).success,
    ).toBe(false);
    expect(
      createWasteRecordSchema.safeParse({
        quantity: 1,
        reason: "SPOILAGE",
      }).success,
    ).toBe(false);
  });
});
