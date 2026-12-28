import { describe, expect, it } from "vitest";
import { AppError } from "../../common/errors.js";
import { priceItems, type CatalogProduct } from "./pricing.js";

const product: CatalogProduct = {
  id: "product-id",
  name: "Plat [DÉMO]",
  basePriceXof: 1000n,
  isActive: true,
  isAvailable: true,
  optionGroups: [
    {
      id: "group-id",
      name: "Accompagnement [DÉMO]",
      minSelect: 0,
      maxSelect: 1,
      isRequired: true,
      options: [
        {
          id: "option-id",
          name: "Riz [DÉMO]",
          priceDeltaXof: 0n,
          isAvailable: true,
        },
      ],
    },
  ],
};

describe("order option pricing", () => {
  it("rejects orders missing a selection from a required option group", () => {
    try {
      priceItems(
        [{ productId: product.id, quantity: 1, optionIds: [] }],
        new Map([[product.id, product]]),
      );
      throw new Error("Expected required selection to be rejected");
    } catch (error) {
      expect(error).toBeInstanceOf(AppError);
      expect(error).toMatchObject({ code: "OPTION_INVALID", statusCode: 422 });
    }
  });
});
