import { LocatedFreezerBag } from "../../domain/freezer";
import { ConsolidatedIngredient } from "../../domain/shopping";
import { freezerCategoriesLabel } from "../freezer/freezerStockLogic";

export function itemFreezerBags(
  item: ConsolidatedIngredient,
  foodBags: ReadonlyMap<string, readonly LocatedFreezerBag[]>,
): LocatedFreezerBag[] {
  if (!item.foodId) return [];
  return (foodBags.get(item.foodId) ?? []).filter((bag) => bag.unit === item.unit);
}

export function freezerLabelsByItem(
  items: readonly ConsolidatedIngredient[],
  foodBags: ReadonlyMap<string, readonly LocatedFreezerBag[]>,
): Map<string, string> {
  const labels = new Map<string, string>();
  for (const item of items) {
    const bags = itemFreezerBags(item, foodBags);
    if (bags.length > 0) labels.set(item.key, freezerCategoriesLabel(bags));
  }
  return labels;
}
