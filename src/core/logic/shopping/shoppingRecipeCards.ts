import { RecipeDetails, RecipeKind } from "../../domain/recipe";
import { BaseEntry, ConsolidatedIngredient, FrozenTakeout, IngredientSource, RecipeCard, RecipeCardFrozenLine, RecipeCardIngredient, WholeBatchPlan } from "../../domain/shopping";
import { compareByName, compareText } from "../../utils/sortUtils";
import { earliestText } from "../../utils/collectionUtils";

export function groupAndSortSources(sources: IngredientSource[]): IngredientSource[][] {
  const seen = new Map<string, IngredientSource[]>();
  for (const src of sources) {
    const existing = seen.get(src.recipeId);
    if (existing) { existing.push(src); } else { seen.set(src.recipeId, [src]); }
  }
  return [...seen.values()].sort((a, b) => {
    const minA = earliestText(a.map((s) => s.isoDate));
    const minB = earliestText(b.map((s) => s.isoDate));
    return compareText(minA, minB);
  });
}

function accumulateIngredient(
  target: Map<string, RecipeCardIngredient>,
  ing: ConsolidatedIngredient,
  source: IngredientSource,
): void {
  const existing = target.get(ing.key);
  if (existing) {
    existing.quantity += source.quantity;
    existing.sources.push(source);
    return;
  }
  target.set(ing.key, { ingredientKey: ing.key, name: ing.name, quantity: source.quantity, unit: ing.unit, sources: [source] });
}

interface RecipeCardAccumulator {
  recipeId: string;
  recipeName: string;
  batch: WholeBatchPlan | null;
  directIngs: Map<string, RecipeCardIngredient>;
  baseGroups: Map<string, { baseId: string; baseName: string; ings: Map<string, RecipeCardIngredient> }>;
  frozen: RecipeCardFrozenLine[];
}

export function buildRecipeCards(
  ingredients: ConsolidatedIngredient[],
  bases: BaseEntry[],
  recipes: Record<string, RecipeDetails>,
  takeouts: readonly FrozenTakeout[] = [],
): RecipeCard[] {
  const recipeMap = new Map<string, RecipeCardAccumulator>();
  const cardOf = (recipeId: string, recipeName: string, batch: WholeBatchPlan | null): RecipeCardAccumulator => {
    const existing = recipeMap.get(recipeId);
    if (existing) return existing;
    const created: RecipeCardAccumulator = { recipeId, recipeName, batch, directIngs: new Map(), baseGroups: new Map(), frozen: [] };
    recipeMap.set(recipeId, created);
    return created;
  };
  for (const ing of ingredients) {
    for (const source of ing.sources) {
      const recipe = cardOf(source.recipeId, source.recipeName, source.batch ?? null);
      if (!source.fromBaseId) {
        accumulateIngredient(recipe.directIngs, ing, source);
        continue;
      }
      let baseGroup = recipe.baseGroups.get(source.fromBaseId);
      if (!baseGroup) {
        const baseName = bases.find((b) => b.baseId === source.fromBaseId)?.name ?? recipes[source.fromBaseId]?.name ?? source.fromBaseId;
        baseGroup = { baseId: source.fromBaseId, baseName, ings: new Map() };
        recipe.baseGroups.set(source.fromBaseId, baseGroup);
      }
      accumulateIngredient(baseGroup.ings, ing, source);
    }
  }
  for (const takeout of takeouts) {
    for (const meal of takeout.meals) {
      cardOf(meal.recipeId, meal.recipeName, null).frozen.push({
        key: `${takeout.key}|${meal.isoDate}|${meal.slot}`,
        name: takeout.name,
        amount: meal.amount,
        isoDate: meal.isoDate,
        day: meal.day,
        slot: meal.slot,
      });
    }
  }
  return Array.from(recipeMap.values())
    .filter((r) => recipes[r.recipeId]?.kind !== RecipeKind.INGREDIENT)
    .map((r) => ({
      recipeId: r.recipeId,
      recipeName: r.recipeName,
      batch: r.batch,
      directIngredients: Array.from(r.directIngs.values()).sort(compareByName),
      baseGroups: Array.from(r.baseGroups.values())
        .map((b) => ({ baseId: b.baseId, baseName: b.baseName, ingredients: Array.from(b.ings.values()).sort(compareByName) }))
        .sort((a, b) => compareText(a.baseName, b.baseName)),
      frozen: [...r.frozen].sort((a, b) => compareText(a.isoDate, b.isoDate)),
    }))
    .sort((a, b) => compareText(a.recipeName, b.recipeName));
}

export function recipeCardMealLabel(card: Pick<RecipeCard, "directIngredients" | "baseGroups" | "frozen">, slotLabels: Record<string, string>): string {
  const sources = [...card.directIngredients, ...card.baseGroups.flatMap((group) => group.ingredients)].flatMap((ing) => ing.sources);
  const meals = [...sources, ...card.frozen].map((meal) => ({ key: `${meal.isoDate}|${meal.slot}`, day: meal.day, slot: meal.slot }));
  const count = new Set(meals.map((meal) => meal.key)).size;
  if (count !== 1) return `${count} repas`;
  const first = meals[0];
  return first ? `${first.day} · ${slotLabels[first.slot] ?? first.slot}` : "";
}
