import { BatchFreezerItem, FreezerCategory } from "../../domain/freezer";
import { isBatchItem } from "../../domain/freezerPredicates";
import { FrozenBatchLink, MealSlot } from "../../domain/planning";
import { RecipeDetails } from "../../domain/recipe";
import { formatBatchQuantity, isValidBatchQuantity } from "./batchQuantityLogic";
import { cookedWeightPerPortion } from "../recipe/cookedWeightLogic";
import { portionsPerPersonOf } from "../recipe/portionsPerPersonLogic";

export interface FrozenBatchOption {
  item: BatchFreezerItem;
  categoryName: string;
  available: number;
}

export function frozenBatchOptions(
  categories: readonly FreezerCategory[],
  recipeCode: string,
  current: FrozenBatchLink | null,
): FrozenBatchOption[] {
  return categories.flatMap((category) =>
    category.items
      .filter(isBatchItem)
      .filter((item) => item.recipeId === recipeCode)
      .map((item) => ({
        item,
        categoryName: category.name,
        available: item.quantity + (current?.freezerItemId === item.id ? current.quantity : 0),
      }))
      .filter((option) => option.available > 0),
  );
}

export function suggestedDishBatchQuantity(recipe: RecipeDetails | undefined, persons: number, option: FrozenBatchOption): number {
  const portions = persons * (recipe ? portionsPerPersonOf(recipe) : 1);
  if (option.item.unit === "portion") return Math.min(option.available, Math.max(1, Math.round(portions)));
  const perPortion = recipe ? cookedWeightPerPortion(recipe) : null;
  return perPortion === null ? option.available : Math.min(option.available, Math.round(portions * perPortion));
}

export function isValidFrozenBatchLink(link: FrozenBatchLink | null, options: readonly FrozenBatchOption[]): boolean {
  if (!link) return true;
  const option = options.find((candidate) => candidate.item.id === link.freezerItemId);
  return !!option && isValidBatchQuantity(option.item.unit, link.quantity) && link.quantity <= option.available;
}

export function frozenBatchOptionHint(option: FrozenBatchOption): string {
  return `${option.categoryName} · ${formatBatchQuantity(option.item.unit, option.available)} dispo`;
}

export function slotFreezerRecipeIds(batchRecipeIds: ReadonlySet<string> | undefined, slot: MealSlot | undefined): Set<string> {
  return new Set([...(batchRecipeIds ?? []), ...Object.keys(slot?.frozenBatches ?? {})]);
}
