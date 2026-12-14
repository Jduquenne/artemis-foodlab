import { Ingredient, IngredientLink, IngredientCategory } from "../../domain/ingredient";
import {
  MealType,
  OutdoorEntry,
  RecipeAsset,
  RecipeAssetKey,
  RecipeDetails,
  RecipeKind,
} from "../../domain/recipe";
import { parseUnit } from "../unit/unitLogic";
import { ApiIndustrialEquivalent, mapApiIndustrialEquivalent } from "../recipeBuilder/industrialEquivalentLogic";

export interface ApiIngredient {
  id: string;
  name: string;
  quantity: number | null;
  unit: string | null;
  categoryId: string;
  category: string;
  foodId: string | null;
  baseId: string | null;
  foodGroupId: string | null;
  preparation: string | null;
  removed: boolean;
}

export interface ApiRecipe {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  kind: string;
  mealTypes: string[];
  defaultPortions: number;
  portionsPerPerson?: number;
  cookedWeightGrams: number | null;
  batchCooking: boolean;
  wholeBatchOnly?: boolean;
  isDessert: boolean;
  isFromBook: boolean;
  bookPage: number | null;
  instructions: string | null;
  announcedAt: string | null;
  industrialEquivalent: ApiIndustrialEquivalent | null;
  ingredients: ApiIngredient[];
  assets: Partial<Record<RecipeAssetKey, RecipeAsset>>;
}

export interface ApiIngredientInput {
  id?: string;
  name: string;
  categoryId?: string;
  foodId: string | null;
  baseId: string | null;
  foodGroupId: string | null;
  quantity: number | null;
  unit: string | null;
  preparation: string | null;
  removed: boolean;
}

export interface ApiRecipeInput {
  code: string;
  name: string;
  categoryId: string;
  kind: string;
  mealTypes: string[];
  defaultPortions: number;
  portionsPerPerson: number;
  cookedWeightGrams: number | null;
  batchCooking: boolean;
  wholeBatchOnly: boolean;
  isDessert: boolean;
  isFromBook: boolean;
  bookPage: number | null;
  instructions: string | null;
  industrialEquivalent: ApiIndustrialEquivalent | null;
  ingredients: ApiIngredientInput[];
}

export interface ApiOutdoorActivity {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  isFromBook: boolean;
  bookPage: number | null;
  instructions: string | null;
  assets: Partial<Record<RecipeAssetKey, RecipeAsset>>;
}

function buildCodeByApiId(recipes: ApiRecipe[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const r of recipes) map.set(r.id, r.code);
  return map;
}

function mapApiIngredientLink(ing: ApiIngredient, codeByApiId: Map<string, string>): IngredientLink {
  if (ing.baseId) return { link: "base", baseId: codeByApiId.get(ing.baseId) ?? ing.baseId };
  if (ing.foodId) return { link: "food", foodId: ing.foodId, foodGroupId: ing.foodGroupId, removed: ing.removed === true };
  return { link: "free" };
}

function mapApiIngredient(ing: ApiIngredient, codeByApiId: Map<string, string>): Ingredient {
  return {
    id: ing.id,
    name: ing.name,
    quantity: ing.quantity,
    unit: parseUnit(ing.unit),
    category: ing.category as IngredientCategory,
    ...(ing.preparation ? { preparation: ing.preparation } : {}),
    ...mapApiIngredientLink(ing, codeByApiId),
  };
}

export function mapApiRecipe(api: ApiRecipe, codeByApiId: Map<string, string>): RecipeDetails {
  return {
    code: api.code,
    apiId: api.id,
    name: api.name,
    categoryId: api.categoryId,
    mealTypes: api.mealTypes as MealType[],
    kind: api.kind as RecipeKind,
    defaultPortions: api.defaultPortions,
    portionsPerPerson: api.portionsPerPerson,
    cookedWeightGrams: api.cookedWeightGrams ?? undefined,
    ingredients: api.ingredients.map((ing) => mapApiIngredient(ing, codeByApiId)),
    instructions: api.instructions,
    announcedAt: api.announcedAt,
    assets: api.assets,
    batchCooking: api.batchCooking || undefined,
    wholeBatchOnly: api.wholeBatchOnly || undefined,
    isDessert: api.isDessert || undefined,
    isFromBook: api.isFromBook || undefined,
    bookPage: api.bookPage ?? undefined,
    industrialEquivalent: mapApiIndustrialEquivalent(api.industrialEquivalent),
  };
}

export function mapApiRecipes(recipes: ApiRecipe[]): Record<string, RecipeDetails> {
  const codeByApiId = buildCodeByApiId(recipes);
  const result: Record<string, RecipeDetails> = {};
  for (const r of recipes) result[r.code] = mapApiRecipe(r, codeByApiId);
  return result;
}

function mapApiOutdoorActivity(api: ApiOutdoorActivity): OutdoorEntry {
  return {
    code: api.code,
    apiId: api.id,
    name: api.name,
    categoryId: api.categoryId,
    instructions: api.instructions,
    isFromBook: api.isFromBook || undefined,
    bookPage: api.bookPage ?? undefined,
    assets: api.assets,
  };
}

export function mapApiOutdoorActivities(activities: ApiOutdoorActivity[]): Record<string, OutdoorEntry> {
  const result: Record<string, OutdoorEntry> = {};
  for (const a of activities) result[a.code] = mapApiOutdoorActivity(a);
  return result;
}
