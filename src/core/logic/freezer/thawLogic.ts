import { addDays } from "date-fns";
import { BatchFreezerItem, FoodFreezerItem, FreezerBag, FreezerCategory, THAW_FOOD_CATEGORIES } from "../../domain/freezer";
import { Food } from "../../domain/ingredient";
import { isBatchItem, isFoodItem } from "../../domain/freezerPredicates";
import { isRemovedIngredient } from "../../domain/ingredientPredicates";
import { MealSlot } from "../../domain/planning";
import { slotsOfDay } from "../planning/todayLogic";
import { RecipeDetails } from "../../domain/recipe";
import { formatBatchQuantity } from "./batchQuantityLogic";
import { bagQuantity, getFoodBagsSummary } from "./freezerStockLogic";
import { formatQty, pluralizeUnit } from "../unit/unitFormatLogic";
import { formatBagDate, toIsoDate } from "../../utils/dateUtils";

export type ThawReminder =
  | { kind: "batch"; key: string; name: string; amount: string; recipeNames: string[] }
  | { kind: "food"; key: string; name: string; amount: string; recipeNames: string[]; categoryId: string; categoryName: string; itemId: string; oldestBag: FreezerBag };

function collectFoodIds(recipe: RecipeDetails, recipes: Record<string, RecipeDetails>, visited: Set<string>, found: Set<string>): void {
  if (visited.has(recipe.code)) return;
  visited.add(recipe.code);
  for (const ingredient of recipe.ingredients) {
    if (ingredient.link === "food" && !isRemovedIngredient(ingredient)) found.add(ingredient.foodId);
    const base = ingredient.link === "base" ? recipes[ingredient.baseId] : undefined;
    if (base) collectFoodIds(base, recipes, visited, found);
  }
}

function oldestBagOf(bags: readonly FreezerBag[]): FreezerBag | undefined {
  return [...bags].sort((a, b) => a.addedDate.localeCompare(b.addedDate))[0];
}

export function bagLabel(bag: FreezerBag): string {
  const quantity = bagQuantity(bag);
  const parts = [`${formatQty(quantity)} ${pluralizeUnit(bag.unit, quantity)}`, `du ${formatBagDate(bag.addedDate)}`];
  if (bag.preparation) parts.push(bag.preparation);
  return parts.join(" · ");
}

function needsThawing(foodId: string, foods: Record<string, Food>): boolean {
  const category = foods[foodId]?.category;
  return category === undefined || THAW_FOOD_CATEGORIES.has(category);
}

export function thawReminders(slots: readonly MealSlot[], recipes: Record<string, RecipeDetails>, catalogueFoods: Record<string, Food>, categories: readonly FreezerCategory[]): ThawReminder[] {
  const items = categories.flatMap((category) => category.items);
  const batches = new Map(items.filter(isBatchItem).map((item): [string, BatchFreezerItem] => [item.id, item]));
  const foods = categories.flatMap((category) =>
    category.items
      .filter(isFoodItem)
      .filter((item): item is FoodFreezerItem & { foodId: string } => !!item.foodId && item.bags.length > 0)
      .map((item) => ({ item, category })),
  );
  const batchReminders = new Map<string, Extract<ThawReminder, { kind: "batch" }>>();
  const foodRecipes = new Map<string, Set<string>>();

  const remindBatch = (freezerItemId: string, quantity: number, recipeName: string) => {
    const batch = batches.get(freezerItemId);
    if (!batch) return;
    const existing = batchReminders.get(batch.id);
    if (existing) existing.recipeNames.push(recipeName);
    else batchReminders.set(batch.id, { kind: "batch", key: `batch-${batch.id}`, name: batch.recipeName, amount: formatBatchQuantity(batch.unit, quantity), recipeNames: [recipeName] });
  };

  for (const slot of slots) {
    for (const code of [...slot.recipeIds, ...(slot.dessertIds ?? [])]) {
      const recipe = recipes[code];
      if (!recipe) continue;
      const frozenBatch = slot.frozenBatches?.[code];
      if (frozenBatch) {
        remindBatch(frozenBatch.freezerItemId, frozenBatch.quantity, recipe.name);
        continue;
      }
      for (const choice of slot.baseVersionChoices?.[code] ?? []) {
        if (choice.version === "frozen") remindBatch(choice.freezerItemId, choice.quantity, recipe.name);
      }
      const foodIds = new Set<string>();
      collectFoodIds(recipe, recipes, new Set(), foodIds);
      for (const foodId of foodIds) {
        const names = foodRecipes.get(foodId) ?? new Set<string>();
        names.add(recipe.name);
        foodRecipes.set(foodId, names);
      }
    }
  }

  const foodReminders: ThawReminder[] = foods
    .filter(({ item }) => foodRecipes.has(item.foodId) && needsThawing(item.foodId, catalogueFoods))
    .flatMap(({ item, category }) => {
      const oldestBag = oldestBagOf(item.bags);
      if (!oldestBag) return [];
      return [{
        kind: "food" as const,
        key: `food-${item.id}`,
        name: item.name,
        amount: getFoodBagsSummary(item),
        recipeNames: [...(foodRecipes.get(item.foodId) ?? [])],
        categoryId: category.id,
        categoryName: category.name,
        itemId: item.id,
        oldestBag,
      }];
    });
  return [...batchReminders.values(), ...foodReminders];
}

export interface ThawDay {
  offset: number;
  date: Date;
  reminders: ThawReminder[];
}

export function upcomingThawDays(from: Date, horizon: number, slots: readonly MealSlot[], recipes: Record<string, RecipeDetails>, catalogueFoods: Record<string, Food>, categories: readonly FreezerCategory[]): ThawDay[] {
  return Array.from({ length: horizon }, (_, index) => {
    const offset = index + 1;
    const date = addDays(from, offset);
    return { offset, date, reminders: thawReminders(slotsOfDay(date, slots), recipes, catalogueFoods, categories) };
  }).filter((day) => day.reminders.length > 0);
}

export function thawDoneId(date: Date, key: string): string {
  return `${toIsoDate(date)}|${key}`;
}

export function withoutTakenOut(days: readonly ThawDay[], done: ReadonlySet<string>): ThawDay[] {
  return days
    .map((day) => ({ ...day, reminders: day.reminders.filter((reminder) => !done.has(thawDoneId(day.date, reminder.key))) }))
    .filter((day) => day.reminders.length > 0);
}

export function keepThawDoneFrom(ids: readonly string[], today: Date): string[] {
  const from = toIsoDate(today);
  return ids.filter((id) => id.slice(0, 10) >= from);
}
