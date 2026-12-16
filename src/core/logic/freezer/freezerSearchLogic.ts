import { FreezerCategory } from "../../domain/freezer";
import { Food } from "../../domain/ingredient";
import { RecipeDetails } from "../../domain/recipe";
import { isBatchCookable } from "../../domain/recipePredicates";
import { compareByName } from "../../utils/sortUtils";
import { foldText, includesText, normalizeQuery, rankByQuery } from "../../utils/textUtils";
import { getFreezerItemName } from "./freezerItemsLogic";

export interface BatchRecipeResult {
  id: string;
  name: string;
  isBatch: boolean;
}

export function searchBatchRecipes(recipes: Record<string, RecipeDetails>, query: string): BatchRecipeResult[] {
  const q = normalizeQuery(query);
  return Object.entries(recipes)
    .filter(([, r]) => r.assets?.mealPhoto && (!q || includesText(r.name, q)))
    .sort(([, a], [, b]) => {
      const aBatch = isBatchCookable(a);
      const bBatch = isBatchCookable(b);
      if (aBatch && !bBatch) return -1;
      if (!aBatch && bBatch) return 1;
      return compareByName(a, b);
    })
    .slice(0, 30)
    .map(([id, r]) => ({ id, name: r.name, isBatch: isBatchCookable(r) }));
}

export function searchFreezerFoods(foods: Record<string, Food>, query: string): Food[] {
  const q = normalizeQuery(query);
  if (!q) return [];
  return rankByQuery(Object.values(foods).sort(compareByName), q, (food) => food.name).slice(0, 8);
}

export interface FreezerCategoryMatch {
  category: FreezerCategory;
  matchedItemIds: ReadonlySet<string>;
}

const NO_MATCH: ReadonlySet<string> = new Set();

export function filterFreezerCategories(categories: readonly FreezerCategory[], query: string): FreezerCategoryMatch[] {
  const folded = foldText(query);
  if (!folded) return categories.map((category) => ({ category, matchedItemIds: NO_MATCH }));
  return categories.flatMap((category) => {
    const matched = category.items.filter((item) => foldText(getFreezerItemName(item)).includes(folded));
    return matched.length > 0 ? [{ category, matchedItemIds: new Set(matched.map((item) => item.id)) }] : [];
  });
}
