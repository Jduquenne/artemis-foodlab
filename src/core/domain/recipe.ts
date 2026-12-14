import { Ingredient, Unit } from "./ingredient";

export interface Category {
  id: string;
  name: string;
  color: string;
}

export enum MealType {
  BREAKFAST = "breakfast",
  LUNCH = "lunch",
  DINNER = "dinner",
  SNACK = "snack",
}

export enum RecipeKind {
  DISH = "dish",
  INGREDIENT = "ingredient",
  BASE = "base",
}

export type RecipeAssetKey = "photo" | "ingredientsPhoto" | "instructionsPhoto" | "mealPhoto" | "bookPhoto";

export interface RecipeAsset {
  url: string;
  key?: string;
}

export interface IndustrialEquivalent {
  foodId: string;
  quantity: number;
  unit: Unit;
}

export interface RecipeDetails {
  code: string;
  apiId: string;
  name: string;
  categoryId: string;
  mealTypes: MealType[];
  kind: RecipeKind;
  defaultPortions: number;
  portionsPerPerson?: number;
  cookedWeightGrams?: number;
  ingredients: Ingredient[];
  instructions: string | null;
  assets: Partial<Record<RecipeAssetKey, RecipeAsset>>;
  batchCooking?: boolean;
  wholeBatchOnly?: boolean;
  isDessert?: boolean;
  isFromBook?: boolean;
  bookPage?: number;
  announcedAt: string | null;
  industrialEquivalent?: IndustrialEquivalent;
}

export type PlannableItem = (RecipeDetails & { source: "recipe" }) | (OutdoorEntry & { source: "outdoor" });

export interface OutdoorEntry {
  code: string;
  apiId: string;
  name: string;
  categoryId: string;
  instructions: string | null;
  isFromBook?: boolean;
  bookPage?: number;
  assets: Partial<Record<RecipeAssetKey, RecipeAsset>>;
}

