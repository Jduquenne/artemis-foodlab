import { MealSlot } from "../../domain/planning";
import { RecipeDetails } from "../../domain/recipe";
import { getAllRecipeIds } from "../../domain/recipePredicates";
import { ShoppingCatalogue, WholeBatchPlan } from "../../domain/shopping";
import { roundTo } from "../../utils/numberUtils";
import { withDefaultPersons } from "../planning/personDefaultsLogic";
import { portionsPerPersonOf } from "../recipe/portionsPerPersonLogic";

export function slotScaleFactor(
  slot: MealSlot,
  recipeId: string,
  defaultPortions: number,
  baseGramsById: Record<string, number>,
  portionsPerPerson = 1,
): number {
  const recipePersonsOverride = slot.recipePersons?.[recipeId];
  const recipeGramsOverride = slot.recipeQuantities?.[recipeId];
  const baseGrams = baseGramsById[recipeId];
  if (recipeGramsOverride !== undefined && baseGrams) {
    const persons =
      recipePersonsOverride ?? slot.persons ?? defaultPortions;
    return (persons * recipeGramsOverride) / (defaultPortions * baseGrams);
  }
  if (recipePersonsOverride !== undefined && defaultPortions > 0) {
    return (recipePersonsOverride * portionsPerPerson) / defaultPortions;
  }
  if (slot.persons !== undefined && defaultPortions > 0) {
    return (slot.persons * portionsPerPerson) / defaultPortions;
  }
  if (slot.dessertIds?.includes(recipeId) && defaultPortions > 0) {
    return portionsPerPerson / defaultPortions;
  }
  return 1;
}

function isWholeBatchRecipe(recipe: RecipeDetails | undefined): recipe is RecipeDetails {
  return recipe?.wholeBatchOnly === true && recipe.defaultPortions > 0;
}

export function wholeBatchPlans(slots: readonly MealSlot[], catalogue: ShoppingCatalogue): Map<string, WholeBatchPlan> {
  const plannedScale = new Map<string, number>();
  for (const rawSlot of slots) {
    const slot = withDefaultPersons(rawSlot, catalogue.personDefaults ?? []);
    for (const recipeId of getAllRecipeIds(slot)) {
      const recipe = catalogue.recipes[recipeId];
      if (!isWholeBatchRecipe(recipe) || slot.frozenBatches?.[recipeId]) continue;
      const scale = slotScaleFactor(slot, recipeId, recipe.defaultPortions, catalogue.baseGrams, portionsPerPersonOf(recipe));
      plannedScale.set(recipeId, (plannedScale.get(recipeId) ?? 0) + scale);
    }
  }
  const plans = new Map<string, WholeBatchPlan>();
  for (const [recipeId, scale] of plannedScale) {
    if (scale <= 0) continue;
    const batchPortions = catalogue.recipes[recipeId]?.defaultPortions ?? 1;
    plans.set(recipeId, {
      batches: Math.max(1, Math.ceil(roundTo(scale, 6))),
      batchPortions,
      plannedPortions: scale * batchPortions,
    });
  }
  return plans;
}

export function wholeBatchMultiplier(plan: WholeBatchPlan | undefined): number {
  if (!plan || plan.plannedPortions <= 0) return 1;
  return (plan.batches * plan.batchPortions) / plan.plannedPortions;
}

export function wholeBatchLabel(plan: WholeBatchPlan): string {
  const batches = `${plan.batches} fournée${plan.batches > 1 ? "s" : ""}`;
  const planned = String(roundTo(plan.plannedPortions, 1)).replace(".", ",");
  return `${batches} (${plan.batches * plan.batchPortions}) pour ${planned} prévu${plan.plannedPortions > 1 ? "s" : ""}`;
}
