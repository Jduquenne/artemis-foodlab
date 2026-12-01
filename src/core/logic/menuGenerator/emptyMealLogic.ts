import { DietFilter, EmptyMealDiagnosis, MenuGeneratorSettings } from "../../domain/menuGenerator";
import { RecipeDetails } from "../../domain/recipe";
import { MenuCatalogue, matchesDiet, recipeDietProfile, seasonAllows, usesExcludedFood } from "./candidateLogic";

export interface MealFilter {
  id: string;
  label: string;
  keep: (recipe: RecipeDetails) => boolean;
}

export function diagnoseEmptyMeal(base: readonly RecipeDetails[], filters: readonly MealFilter[]): EmptyMealDiagnosis {
  const causes = filters
    .map((filter, index) => {
      const others = filters.filter((_other, position) => position !== index);
      return {
        id: filter.id,
        label: filter.label,
        removes: base.filter((recipe) => !filter.keep(recipe)).length,
        unlocks: base.filter((recipe) => others.every((other) => other.keep(recipe))).length,
      };
    })
    .filter((cause) => cause.removes > 0)
    .sort((a, b) => b.unlocks - a.unlocks || b.removes - a.removes);
  return { total: base.length, causes };
}

const recipesLabel = (count: number): string => `${count} recette${count > 1 ? "s" : ""}`;

export function emptyMealSummary(diagnosis: EmptyMealDiagnosis): string {
  if (diagnosis.total === 0) return "aucun plat de ce type de repas dans le catalogue";
  const relaxable = diagnosis.causes.filter((cause) => cause.unlocks > 0);
  const [first, second] = relaxable;
  if (first) {
    const alternative = second ? ` ou « ${second.label} » (${recipesLabel(second.unlocks)})` : "";
    return `il suffit d'assouplir « ${first.label} » (${recipesLabel(first.unlocks)})${alternative}`;
  }
  const blocking = diagnosis.causes.slice(0, 3).map((cause) => `« ${cause.label} »`);
  return blocking.length > 0 ? `ces règles se contredisent : ${blocking.join(" + ")}` : "aucune recette ne convient";
}

const DIET_LABELS: Record<Exclude<DietFilter, "all">, string> = {
  pescatarian: "régime pescétarien",
  vegetarian: "régime végétarien",
};

export function settingsFilters(
  settings: Pick<MenuGeneratorSettings, "diet" | "excludedFoodIds" | "bannedRecipeCodes" | "season">,
  month: number,
  catalogue: MenuCatalogue,
): MealFilter[] {
  const excludedNames = settings.excludedFoodIds.map((id) => catalogue.foods[id]?.name ?? id);
  const diet = settings.diet;
  return [
    ...(settings.bannedRecipeCodes.length > 0
      ? [{ id: "banned", label: "recettes bannies", keep: (recipe: RecipeDetails) => !settings.bannedRecipeCodes.includes(recipe.code) }]
      : []),
    ...(diet !== "all"
      ? [{ id: "diet", label: DIET_LABELS[diet], keep: (recipe: RecipeDetails) => matchesDiet(recipeDietProfile(recipe, catalogue), diet) }]
      : []),
    ...(excludedNames.length > 0
      ? [{
          id: "excluded",
          label: `aliments à éviter (${excludedNames.slice(0, 3).join(", ")}${excludedNames.length > 3 ? "…" : ""})`,
          keep: (recipe: RecipeDetails) => !usesExcludedFood(recipe, settings.excludedFoodIds, catalogue),
        }]
      : []),
    ...(settings.season === "strict"
      ? [{ id: "season", label: "de saison uniquement", keep: (recipe: RecipeDetails) => seasonAllows(recipe, month, "strict", catalogue) }]
      : []),
  ];
}

export function relaxedSettings<T extends Pick<MenuGeneratorSettings, "diet" | "excludedFoodIds" | "bannedRecipeCodes" | "season">>(
  settings: T,
  relaxedIds: ReadonlySet<string>,
): T {
  return {
    ...settings,
    bannedRecipeCodes: relaxedIds.has("banned") ? [] : settings.bannedRecipeCodes,
    diet: relaxedIds.has("diet") ? "all" : settings.diet,
    excludedFoodIds: relaxedIds.has("excluded") ? [] : settings.excludedFoodIds,
    season: relaxedIds.has("season") && settings.season === "strict" ? "preferred" : settings.season,
  };
}
