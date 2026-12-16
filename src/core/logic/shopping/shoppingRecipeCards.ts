import { RecipeDetails, RecipeKind } from "../../domain/recipe";
import { BaseEntry, ConsolidatedIngredient, IngredientSource, RecipeCard, RecipeCardIngredient, WholeBatchPlan } from "../../domain/shopping";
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
}

export function buildRecipeCards(
  ingredients: ConsolidatedIngredient[],
  bases: BaseEntry[],
  recipes: Record<string, RecipeDetails>,
): RecipeCard[] {
  const recipeMap = new Map<string, RecipeCardAccumulator>();
  for (const ing of ingredients) {
    for (const source of ing.sources) {
      let recipe = recipeMap.get(source.recipeId);
      if (!recipe) {
        recipe = { recipeId: source.recipeId, recipeName: source.recipeName, batch: source.batch ?? null, directIngs: new Map(), baseGroups: new Map() };
        recipeMap.set(source.recipeId, recipe);
      }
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
    }))
    .sort((a, b) => compareText(a.recipeName, b.recipeName));
}

export function recipeCardMealLabel(card: Pick<RecipeCard, "directIngredients" | "baseGroups">, slotLabels: Record<string, string>): string {
  const meals = new Set<string>();
  const sources = [...card.directIngredients, ...card.baseGroups.flatMap((group) => group.ingredients)].flatMap((ing) => ing.sources);
  for (const source of sources) meals.add(`${source.isoDate}|${source.slot}`);
  if (meals.size !== 1) return `${meals.size} repas`;
  const first = sources[0];
  return first ? `${first.day} · ${slotLabels[first.slot] ?? first.slot}` : "";
}
