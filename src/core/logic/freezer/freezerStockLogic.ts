import { BatchFreezerItem, FoodFreezerItem, FreezerBag, FreezerCategory, FreezerItem, LocatedFreezerBag } from "../../domain/freezer";
import { isBatchItem, isFoodItem } from "../../domain/freezerPredicates";
import { formatQty, pluralizeUnit } from "../unit/unitFormatLogic";
import { earliestText, groupBy, sumBy } from "../../utils/collectionUtils";
import { toNumber } from "../../utils/numberUtils";
import { formatBatchQuantity } from "./batchQuantityLogic";

export function bagQuantity(bag: Pick<FreezerBag, "quantity">): number {
  return toNumber(bag.quantity);
}

export function totalBagQuantity(bags: readonly FreezerBag[]): number {
  return sumBy(bags, bagQuantity);
}

export function latestBagOf(bags: readonly FreezerBag[]): FreezerBag | undefined {
  return [...bags].sort((a, b) => b.addedDate.localeCompare(a.addedDate))[0];
}

type LinkedFoodItem = FoodFreezerItem & { foodId: string };

function isLinkedFoodItem(item: FreezerItem): item is LinkedFoodItem {
  return isFoodItem(item) && Boolean(item.foodId);
}

function flattenFreezerItems(categories: FreezerCategory[]): FreezerItem[] {
  return categories.flatMap((category) => category.items);
}

export function getFoodBagsSummary(item: FoodFreezerItem): string {
  const count = item.bags.length;
  if (count === 0) return "Vide";
  const bagsLabel = `${count} sac${count > 1 ? "s" : ""}`;
  const units = new Set(item.bags.map((b) => b.unit));
  const [unit] = units;
  if (units.size === 1 && unit !== undefined) {
    const total = totalBagQuantity(item.bags);
    return `${bagsLabel} · ${formatQty(total)}${unit ? " " + pluralizeUnit(unit, total) : ""}`;
  }
  return bagsLabel;
}

export interface FreezerBatchStock {
  recipeCode: string;
  portions: number;
  addedDate: string;
}

export function freezerBatchStocks(categories: FreezerCategory[]): FreezerBatchStock[] {
  const batches = flattenFreezerItems(categories)
    .filter(isBatchItem)
    .filter((item) => item.unit === "portion" && item.quantity > 0);
  return [...groupBy(batches, (item: BatchFreezerItem) => item.recipeId).entries()]
    .map(([recipeCode, items]) => ({
      recipeCode,
      portions: sumBy(items, (item) => item.quantity),
      addedDate: earliestText(items.map((item) => item.addedDate)),
    }))
    .sort((a, b) => a.addedDate.localeCompare(b.addedDate) || a.recipeCode.localeCompare(b.recipeCode));
}

export function getBatchRecipeIdsInFreezer(categories: FreezerCategory[]): Set<string> {
  return new Set(
    flattenFreezerItems(categories)
      .filter(isBatchItem)
      .filter((item) => item.quantity > 0)
      .map((item) => item.recipeId),
  );
}

export function getFoodIdsInFreezer(categories: FreezerCategory[]): Set<string> {
  const ids = new Set<string>();
  for (const item of flattenFreezerItems(categories).filter(isFoodItem)) {
    if (item.foodId && totalBagQuantity(item.bags) > 0) ids.add(item.foodId);
  }
  return ids;
}

export function getFoodBagsInFreezer(categories: FreezerCategory[]): Map<string, LocatedFreezerBag[]> {
  const result = new Map<string, LocatedFreezerBag[]>();
  for (const category of categories) {
    for (const item of category.items.filter(isLinkedFoodItem)) {
      const bags = item.bags
        .filter((bag) => bagQuantity(bag) > 0)
        .map((bag): LocatedFreezerBag => ({ ...bag, categoryName: category.name }));
      if (bags.length > 0) result.set(item.foodId, [...(result.get(item.foodId) ?? []), ...bags]);
    }
  }
  return result;
}

export function freezerCategoriesLabel(bags: readonly LocatedFreezerBag[]): string {
  return [...new Set(bags.map((bag) => bag.categoryName))].join(", ");
}

export function computeFreezerBagSelection(
  current: string[],
  bagId: string,
  allBags: FreezerBag[],
): { next: string[]; total: number } {
  const isSelected = current.includes(bagId);
  const next = isSelected ? current.filter(id => id !== bagId) : [...current, bagId];
  const total = next.reduce((sum, id) => {
    const bag = allBags.find(b => b.id === id);
    return sum + (bag ? bagQuantity(bag) : 0);
  }, 0);
  return { next, total };
}

export interface FreezerCategorySummary {
  total: number;
  foodCount: number;
  batchCount: number;
  portions: number;
  grams: number;
}

export function summarizeFreezerCategory(category: FreezerCategory): FreezerCategorySummary {
  let foodCount = 0;
  let batchCount = 0;
  let portions = 0;
  let grams = 0;
  for (const item of category.items) {
    if (item.type === 'batch') {
      batchCount++;
      if (item.unit === "g") grams += toNumber(item.quantity);
      else portions += toNumber(item.quantity);
    } else {
      foodCount++;
    }
  }
  return { total: category.items.length, foodCount, batchCount, portions, grams };
}

export function formatFreezerCategoryCount(summary: FreezerCategorySummary): string {
  if (summary.total === 0) return "Vide";
  const items = `${summary.total} article${summary.total > 1 ? "s" : ""}`;
  const parts = [items];
  if (summary.portions > 0) parts.push(formatBatchQuantity("portion", summary.portions));
  if (summary.grams > 0) parts.push(formatBatchQuantity("g", summary.grams));
  return parts.join(" · ");
}
