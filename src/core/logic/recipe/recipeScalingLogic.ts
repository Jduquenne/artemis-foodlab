import { MealContext, encodeMealContext } from "../planning/mealContextLogic";
import { Food, UNIT_WEIGHT_UNITS } from "../../domain/ingredient";
import { RecipeDetails } from "../../domain/recipe";
import { roundTo } from "../../utils/numberUtils";

export function patchRecipeQuantities(recipe: RecipeDetails, quantities: Record<string, number>): RecipeDetails {
  return {
    ...recipe,
    ingredients: recipe.ingredients.map(ing => ({
      ...ing,
      quantity: quantities[ing.id] ?? ing.quantity,
    })),
  };
}

export function resolveInitialPortions(defaultPortions: number, portionsParam: string | null): number {
  const parsed = portionsParam ? parseInt(portionsParam, 10) : NaN;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : defaultPortions;
}

export function wholeBatchPortions(recipe: Pick<RecipeDetails, "wholeBatchOnly" | "defaultPortions">, planned: number): number {
  if (recipe.wholeBatchOnly !== true || recipe.defaultPortions <= 0) return planned;
  return Math.max(1, Math.ceil(roundTo(planned / recipe.defaultPortions, 6))) * recipe.defaultPortions;
}

export function initialDetailPortions(recipe: RecipeDetails | undefined, portionsParam: string | null, fromMeal: boolean): number {
  const planned = resolveInitialPortions(recipe?.defaultPortions ?? 1, portionsParam);
  return recipe && fromMeal ? wholeBatchPortions(recipe, planned) : planned;
}

export function scaleRecipeToPortions(recipe: RecipeDetails, portions: number): RecipeDetails {
  if (portions <= 0 || recipe.defaultPortions <= 0 || portions === recipe.defaultPortions) return recipe;
  const factor = portions / recipe.defaultPortions;
  return {
    ...recipe,
    defaultPortions: portions,
    ingredients: recipe.ingredients.map(ing => ({
      ...ing,
      quantity: ing.quantity === null ? null : roundTo(ing.quantity * factor, 2),
    })),
  };
}

export function buildRecipeDetailUrl(recipeId: string, portions: number | undefined, meal?: MealContext): string {
  const params = [
    ...(portions ? [`portions=${portions}`] : []),
    ...(meal ? [`meal=${encodeURIComponent(encodeMealContext(meal))}`] : []),
  ];
  return params.length > 0 ? `/recipes/detail/${recipeId}?${params.join("&")}` : `/recipes/detail/${recipeId}`;
}

export function buildUnitWeightOverrides(foods: Record<string, Food>, recipe: RecipeDetails): Record<string, number> {
  const map: Record<string, number> = {};
  for (const ing of recipe.ingredients) {
    if (ing.link === "food" && UNIT_WEIGHT_UNITS.includes(ing.unit)) {
      const food = foods[ing.foodId];
      if (food && food.unitWeight !== null) map[ing.foodId] = food.unitWeight;
    }
  }
  return map;
}

export function applyUnitWeightOverrides(foods: Record<string, Food>, unitWeights: Record<string, number>): Record<string, Food> {
  const result = { ...foods };
  for (const [foodId, weight] of Object.entries(unitWeights)) {
    if (result[foodId]) result[foodId] = { ...result[foodId], unitWeight: weight };
  }
  return result;
}
