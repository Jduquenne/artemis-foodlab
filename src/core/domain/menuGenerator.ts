import { MealType } from "./recipe";

export type GeneratedSlotType = MealType.LUNCH | MealType.DINNER;

export const GENERATED_SLOTS: readonly [GeneratedSlotType, ...GeneratedSlotType[]] = [MealType.LUNCH, MealType.DINNER];

export const GENERATED_SLOT_LABELS: Record<GeneratedSlotType, string> = {
  [MealType.LUNCH]: "Déjeuner",
  [MealType.DINNER]: "Dîner",
};

export const MIN_GENERATION_DAYS = 7;

export const MAX_GENERATION_DAYS = 14;

export const QUOTA_BLOCK_DAYS = 7;

export type DietFilter = "all" | "pescatarian" | "vegetarian";

export type SeasonMode = "off" | "preferred" | "strict";

export type PreferredFoodMode = "bonus" | "atLeastOnce";

export interface PreferredFood {
  foodId: string;
  mode: PreferredFoodMode;
}

export type HabitProtein = "fish" | "meat" | "redMeat" | "whiteMeat" | "deli" | "vegetarian";

export type HabitTarget =
  | { kind: "protein"; protein: HabitProtein }
  | { kind: "category"; categoryId: string }
  | { kind: "food"; foodIds: string[] }
  | { kind: "family"; groupId: string }
  | { kind: "list"; listId: string }
  | { kind: "name"; keywords: string[] }
  | { kind: "recipe"; recipeCode: string }
  | { kind: "noMeal" };

export type HabitStrength = "mandatory" | "preferred" | "avoid" | "forbidden";

export type HabitScope = "eachMeal" | "oneMeal";

export interface HabitRule {
  id: string;
  enabled: boolean;
  days: string[];
  slots: GeneratedSlotType[];
  scope: HabitScope;
  target: HabitTarget;
  exceptFoodIds: string[];
  strength: HabitStrength;
}

export interface FoodList {
  id: string;
  name: string;
  foodIds: string[];
}

export type QuotaStrictness = "strict" | "preferred";

export type QuotaTarget = Exclude<HabitTarget, { kind: "noMeal" }>;

export interface WeeklyQuota {
  id: string;
  enabled: boolean;
  target: QuotaTarget;
  min: number | null;
  max: number | null;
  strictness: QuotaStrictness;
  distinctFoods: boolean;
  noConsecutive: boolean;
}

export type AdvancedMode = "off" | "preferred" | "strict";

export type NutrientKey = "kcal" | "proteins" | "carbohydrates" | "lipids";

export const NUTRIENT_KEYS: readonly NutrientKey[] = ["kcal", "proteins", "carbohydrates", "lipids"];

export interface NutrientRange {
  min: number | null;
  max: number | null;
}

export interface DayNutritionLimits {
  mode: Exclude<AdvancedMode, "off">;
  ranges: Record<NutrientKey, NutrientRange>;
}

export interface AdvancedSettings {
  repeatWeeks: number;
  repeatMode: AdvancedMode;
  categoryInRow: AdvancedMode;
  starchInRow: AdvancedMode;
  starchMax: number;
  kcalMode: AdvancedMode;
  kcalTolerance: number;
  kcalShares: Record<GeneratedSlotType, number>;
  dayNutrition: DayNutritionLimits;
}

export const DEFAULT_ADVANCED_SETTINGS: AdvancedSettings = {
  repeatWeeks: 3,
  repeatMode: "preferred",
  categoryInRow: "preferred",
  starchInRow: "off",
  starchMax: 2,
  kcalMode: "preferred",
  kcalTolerance: 15,
  kcalShares: { [MealType.LUNCH]: 35, [MealType.DINNER]: 30 },
  dayNutrition: {
    mode: "strict",
    ranges: {
      kcal: { min: null, max: null },
      proteins: { min: null, max: null },
      carbohydrates: { min: null, max: null },
      lipids: { min: null, max: null },
    },
  },
};

export type DessertPick =
  | { kind: "recipe"; recipeCode: string }
  | { kind: "pick"; target: QuotaTarget };

export interface DessertRule {
  id: string;
  enabled: boolean;
  days: string[];
  slots: GeneratedSlotType[];
  items: DessertPick[];
}

export type DiscoveryLevel = "none" | "one" | "two";

export const DISCOVERIES_PER_WEEK: Record<DiscoveryLevel, number> = { none: 0, one: 1, two: 2 };

export interface MenuGeneratorSettings {
  startDate: string;
  endDate: string;
  slots: GeneratedSlotType[];
  diet: DietFilter;
  excludedFoodIds: string[];
  preferredFoods: PreferredFood[];
  season: SeasonMode;
  useFreezer: boolean;
  discoveries: DiscoveryLevel;
  habits: HabitRule[];
  quotas: WeeklyQuota[];
  foodLists: FoodList[];
  dessertRules: DessertRule[];
  favoriteRecipeCodes: string[];
  bannedRecipeCodes: string[];
  advanced: AdvancedSettings;
}

export type SavedGeneratorSettings = Omit<MenuGeneratorSettings, "startDate" | "endDate"> & {
  periodDays: number;
};

export interface PeriodDay {
  date: string;
  year: number;
  week: number;
  day: string;
  month: number;
}

export interface RecipeDietProfile {
  hasMeat: boolean;
  hasFish: boolean;
  hasRedMeat: boolean;
  hasWhiteMeat: boolean;
  hasDeli: boolean;
}

export type MealReasonKind =
  | "season"
  | "offSeason"
  | "freezer"
  | "preferred"
  | "habit"
  | "quota"
  | "favorite"
  | "history"
  | "recent"
  | "kcal"
  | "repeat"
  | "empty"
  | "kept"
  | "discovery"
  | "relaxed";

export interface RelaxedFilter {
  id: string;
  label: string;
}

export interface MealReason {
  kind: MealReasonKind;
  label: string;
}

export interface EmptyMealCause {
  id: string;
  label: string;
  removes: number;
  unlocks: number;
}

export interface EmptyMealDiagnosis {
  total: number;
  causes: EmptyMealCause[];
}

export type GeneratedMealContent =
  | { kind: "recipe"; recipeCode: string; locked: boolean }
  | { kind: "empty"; diagnosis: EmptyMealDiagnosis }
  | { kind: "noMeal" }
  | { kind: "kept" };

export type GeneratedMeal = {
  key: string;
  day: PeriodDay;
  slot: GeneratedSlotType;
  dessertCodes: string[];
  reasons: MealReason[];
} & GeneratedMealContent;

export type FixedMeal = Exclude<GeneratedMeal, { kind: "kept" }>;

export type RuleCheckStatus = "respected" | "partly" | "missed";

export interface RuleCheck {
  id: string;
  label: string;
  status: RuleCheckStatus;
  misses: string[];
}

export interface MenuGenerationResult {
  meals: GeneratedMeal[];
  warnings: string[];
  checks: RuleCheck[];
}
