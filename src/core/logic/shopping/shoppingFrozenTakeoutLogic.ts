import { BatchFreezerItem, FreezerCategory } from "../../domain/freezer";
import { isBatchItem } from "../../domain/freezerPredicates";
import { MealSlot } from "../../domain/planning";
import { RecipeDetails } from "../../domain/recipe";
import { FrozenTakeout, FrozenTakeoutMeal } from "../../domain/shopping";
import { getAllRecipeIds } from "../../domain/recipePredicates";
import { SLOT_LABELS } from "../../domain/slotLabels";
import { isoDateFromWeekDay } from "../../utils/dateUtils";
import { compareText } from "../../utils/sortUtils";
import { formatBatchQuantity } from "../freezer/batchQuantityLogic";

interface TakeoutAccumulator {
  batch: BatchFreezerItem | undefined;
  name: string;
  quantity: number;
  meals: Array<Omit<FrozenTakeoutMeal, "amount"> & { quantity: number }>;
}

export function frozenTakeouts(
  slots: readonly MealSlot[],
  recipes: Record<string, RecipeDetails>,
  categories: readonly FreezerCategory[],
): FrozenTakeout[] {
  const batches = new Map(categories.flatMap((category) => category.items).filter(isBatchItem).map((item): [string, BatchFreezerItem] => [item.id, item]));
  const takeouts = new Map<string, TakeoutAccumulator>();

  const add = (freezerItemId: string, quantity: number, fallbackName: string, meal: Omit<FrozenTakeoutMeal, "amount">) => {
    const existing = takeouts.get(freezerItemId);
    if (existing) {
      existing.quantity += quantity;
      existing.meals.push({ ...meal, quantity });
      return;
    }
    const batch = batches.get(freezerItemId);
    takeouts.set(freezerItemId, { batch, name: batch?.recipeName ?? fallbackName, quantity, meals: [{ ...meal, quantity }] });
  };

  for (const slot of slots) {
    for (const recipeId of getAllRecipeIds(slot)) {
      const recipe = recipes[recipeId];
      if (!recipe) continue;
      const meal: Omit<FrozenTakeoutMeal, "amount"> = {
        recipeId,
        recipeName: recipe.name,
        isoDate: isoDateFromWeekDay(slot.year, slot.week, slot.day),
        day: slot.day,
        slot: slot.slot,
      };
      const frozenBatch = slot.frozenBatches?.[recipeId];
      if (frozenBatch) {
        add(frozenBatch.freezerItemId, frozenBatch.quantity, recipe.name, meal);
        continue;
      }
      for (const choice of slot.baseVersionChoices?.[recipeId] ?? []) {
        if (choice.version === "frozen") add(choice.freezerItemId, choice.quantity, recipes[choice.baseCode]?.name ?? choice.baseCode, meal);
      }
    }
  }

  return [...takeouts.entries()]
    .map(([freezerItemId, takeout]) => ({
      key: freezerItemId,
      name: takeout.name,
      amount: takeout.batch ? formatBatchQuantity(takeout.batch.unit, takeout.quantity) : null,
      meals: takeout.meals
        .map(({ quantity, ...meal }) => ({ ...meal, amount: takeout.batch ? formatBatchQuantity(takeout.batch.unit, quantity) : null }))
        .sort((a, b) => compareText(a.isoDate, b.isoDate)),
    }))
    .sort((a, b) => compareText(a.meals[0]?.isoDate ?? "", b.meals[0]?.isoDate ?? "") || compareText(a.name, b.name));
}

export function frozenTakeoutMealLabel(meal: Pick<FrozenTakeoutMeal, "day" | "slot">): string {
  return `${meal.day} · ${SLOT_LABELS[meal.slot]}`;
}

export function frozenTakeoutMealsLabel(takeout: Pick<FrozenTakeout, "name" | "meals">): string {
  return takeout.meals
    .map((meal) => (meal.recipeName === takeout.name ? frozenTakeoutMealLabel(meal) : `${frozenTakeoutMealLabel(meal)} (${meal.recipeName})`))
    .join(", ");
}
