import { AppError } from "../../common/errors.js";
import { multiplyXof } from "../../common/money.js";

export interface PricingInputItem {
  productId: string;
  quantity: number;
  optionIds: string[];
  notes?: string | undefined;
}

export interface CatalogOption {
  id: string;
  name: string;
  priceDeltaXof: bigint;
  isAvailable: boolean;
}

export interface CatalogOptionGroup {
  id: string;
  name: string;
  minSelect: number;
  maxSelect: number;
  isRequired: boolean;
  options: CatalogOption[];
}

export interface CatalogProduct {
  id: string;
  name: string;
  basePriceXof: bigint;
  isActive: boolean;
  isAvailable: boolean;
  optionGroups: CatalogOptionGroup[];
}

export interface PricedOption {
  productOptionId: string;
  optionGroupNameSnapshot: string;
  optionNameSnapshot: string;
  priceDeltaXof: bigint;
}

export interface PricedItem {
  productId: string;
  productNameSnapshot: string;
  unitPriceXof: bigint;
  quantity: number;
  lineTotalXof: bigint;
  notes?: string | undefined;
  options: PricedOption[];
}

/** Recalcul serveur intégral en BigInt : aucun montant n'est accepté du client. */
export function priceItems(
  items: PricingInputItem[],
  catalog: Map<string, CatalogProduct>,
): { pricedItems: PricedItem[]; subtotalXof: bigint } {
  const pricedItems: PricedItem[] = [];
  let subtotalXof = 0n;

  for (const item of items) {
    const product = catalog.get(item.productId);
    if (!product || !product.isActive || !product.isAvailable) {
      throw new AppError("PRODUCT_UNAVAILABLE", "Product is unavailable", 422);
    }

    const uniqueOptionIds = new Set(item.optionIds);
    if (uniqueOptionIds.size !== item.optionIds.length) {
      throw new AppError("OPTION_INVALID", "Duplicate option in item", 422);
    }

    const optionIndex = new Map<string, { option: CatalogOption; group: CatalogOptionGroup }>();
    for (const group of product.optionGroups) {
      for (const option of group.options) {
        optionIndex.set(option.id, { option, group });
      }
    }

    const selectedByGroup = new Map<string, PricedOption[]>();
    let deltaXof = 0n;
    for (const optionId of uniqueOptionIds) {
      const match = optionIndex.get(optionId);
      if (!match || !match.option.isAvailable) {
        throw new AppError("OPTION_INVALID", "Option is invalid or unavailable for this product", 422);
      }
      const pricedOption: PricedOption = {
        productOptionId: match.option.id,
        optionGroupNameSnapshot: match.group.name,
        optionNameSnapshot: match.option.name,
        priceDeltaXof: match.option.priceDeltaXof,
      };
      const list = selectedByGroup.get(match.group.id) ?? [];
      list.push(pricedOption);
      selectedByGroup.set(match.group.id, list);
      deltaXof += match.option.priceDeltaXof;
    }

    for (const group of product.optionGroups) {
      const count = selectedByGroup.get(group.id)?.length ?? 0;
      const minimum = group.isRequired ? Math.max(1, group.minSelect) : group.minSelect;
      if (count < minimum || count > group.maxSelect) {
        throw new AppError("OPTION_INVALID", "Option selection does not match group constraints", 422);
      }
    }

    const unitPriceXof = product.basePriceXof + deltaXof;
    const lineTotalXof = multiplyXof(unitPriceXof, BigInt(item.quantity));
    subtotalXof += lineTotalXof;

    pricedItems.push({
      productId: product.id,
      productNameSnapshot: product.name,
      unitPriceXof,
      quantity: item.quantity,
      lineTotalXof,
      notes: item.notes,
      options: item.optionIds
        .map((optionId) => {
          const match = optionIndex.get(optionId)!;
          return {
            productOptionId: match.option.id,
            optionGroupNameSnapshot: match.group.name,
            optionNameSnapshot: match.option.name,
            priceDeltaXof: match.option.priceDeltaXof,
          };
        }),
    });
  }

  return { pricedItems, subtotalXof };
}
