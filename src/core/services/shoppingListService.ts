import { FreezerCategory } from "../domain/freezer";
import { ShoppingDay } from "../domain/planning";
import { RecipeDetails } from "../domain/recipe";
import { BaseEntry, ConsolidatedIngredient, ShoppingCatalogue } from "../domain/shopping";
import { aggregateBases, aggregateSlots, groupDaysByWeek } from "../logic/shopping/shoppingAggregation";
import { FrozenTakeout, frozenTakeouts } from "../logic/shopping/shoppingFrozenTakeoutLogic";
import { wholeBatchPlans } from "../logic/shopping/shoppingScaleLogic";
import { getWeekSlots } from "./planningService";

async function loadSlotsForDays(days: ShoppingDay[]) {
  const weeks = groupDaysByWeek(days);
  const perWeek = await Promise.all(
    weeks.map(async (entry) => (await getWeekSlots(entry.year, entry.week)).filter((slot) => entry.days.has(slot.day))),
  );
  return perWeek.flat();
}

export const getShoppingListForDays = async (
  days: ShoppingDay[],
  catalogue: ShoppingCatalogue,
): Promise<ConsolidatedIngredient[]> => {
  if (days.length === 0) return [];
  const slots = await loadSlotsForDays(days);
  return aggregateSlots(slots, catalogue, wholeBatchPlans(slots, catalogue));
};

export const getBasesForDays = async (
  days: ShoppingDay[],
  catalogue: ShoppingCatalogue,
): Promise<BaseEntry[]> => {
  if (days.length === 0) return [];
  const slots = await loadSlotsForDays(days);
  return aggregateBases(slots, catalogue, wholeBatchPlans(slots, catalogue));
};

export const getFrozenTakeoutsForDays = async (
  days: ShoppingDay[],
  recipes: Record<string, RecipeDetails>,
  categories: readonly FreezerCategory[],
): Promise<FrozenTakeout[]> => {
  if (days.length === 0) return [];
  return frozenTakeouts(await loadSlotsForDays(days), recipes, categories);
};
