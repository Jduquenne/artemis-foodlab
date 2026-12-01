import { addDays, parseISO } from "date-fns";
import {
  AdvancedMode,
  AdvancedSettings,
  DEFAULT_ADVANCED_SETTINGS,
  DayNutritionLimits,
  DessertPick,
  DessertRule,
  DietFilter,
  DiscoveryLevel,
  FoodList,
  NUTRIENT_KEYS,
  NutrientRange,
  GENERATED_SLOTS,
  GeneratedSlotType,
  HabitProtein,
  HabitRule,
  HabitStrength,
  HabitTarget,
  MAX_GENERATION_DAYS,
  MIN_GENERATION_DAYS,
  QuotaStrictness,
  QuotaTarget,
  WeeklyQuota,
  MenuGeneratorSettings,
  PeriodDay,
  PreferredFood,
  PreferredFoodMode,
  SavedGeneratorSettings,
  SeasonMode,
} from "../../domain/menuGenerator";
import { MealSlot } from "../../domain/planning";
import { DAYS } from "../../domain/planningConfig";
import { toggleInList } from "../../utils/collectionUtils";
import { toIsoDate, isoDateFromWeekDay } from "../../utils/dateUtils";
import { mealKey } from "./menuEngineLogic";
import { periodLength, validatePeriod } from "./periodLogic";
import { MAX_QUOTA_COUNT } from "./quotaLogic";

export const DIET_OPTIONS: { id: DietFilter; label: string }[] = [
  { id: "all", label: "Tout" },
  { id: "pescatarian", label: "Pescétarien" },
  { id: "vegetarian", label: "Végétarien" },
];

export const DISCOVERY_OPTIONS: { id: DiscoveryLevel; label: string }[] = [
  { id: "none", label: "Aucune" },
  { id: "one", label: "1 / semaine" },
  { id: "two", label: "2 / semaine" },
];

export const SEASON_OPTIONS: { id: SeasonMode; label: string }[] = [
  { id: "preferred", label: "De préférence" },
  { id: "strict", label: "Uniquement" },
  { id: "off", label: "Ignorer" },
];

const DEFAULT_PERIOD_DAYS = 7;

function endDateFor(startDate: string, periodDays: number): string {
  return toIsoDate(addDays(parseISO(startDate), periodDays - 1));
}

export function defaultGeneratorSettings(startDate: string): MenuGeneratorSettings {
  return {
    startDate,
    endDate: endDateFor(startDate, DEFAULT_PERIOD_DAYS),
    slots: [...GENERATED_SLOTS],
    diet: "all",
    excludedFoodIds: [],
    preferredFoods: [],
    season: "preferred",
    useFreezer: true,
    discoveries: "one",
    habits: [],
    quotas: [],
    foodLists: [],
    dessertRules: [],
    favoriteRecipeCodes: [],
    bannedRecipeCodes: [],
    advanced: DEFAULT_ADVANCED_SETTINGS,
  };
}

export function validateGeneratorSettings(settings: MenuGeneratorSettings): string | null {
  return validatePeriod(settings.startDate, settings.endDate)
    ?? (settings.slots.length === 0 ? "Choisis au moins un repas à générer." : null);
}

export function toggleGeneratedSlot(slots: readonly GeneratedSlotType[], slot: GeneratedSlotType): GeneratedSlotType[] {
  const next = slots.includes(slot) ? slots.filter((s) => s !== slot) : [...slots, slot];
  return GENERATED_SLOTS.filter((s) => next.includes(s));
}

export const PREFERRED_FOOD_MODE_OPTIONS: { id: PreferredFoodMode; label: string }[] = [
  { id: "bonus", label: "Bonus" },
  { id: "atLeastOnce", label: "Au moins 1×" },
];

export function toggleExcludedFood(
  settings: Pick<MenuGeneratorSettings, "excludedFoodIds" | "preferredFoods">,
  foodId: string,
): Pick<MenuGeneratorSettings, "excludedFoodIds" | "preferredFoods"> {
  const excluded = settings.excludedFoodIds.includes(foodId);
  return {
    excludedFoodIds: excluded ? settings.excludedFoodIds.filter((id) => id !== foodId) : [...settings.excludedFoodIds, foodId],
    preferredFoods: settings.preferredFoods.filter((item) => item.foodId !== foodId),
  };
}

export function togglePreferredFood(
  settings: Pick<MenuGeneratorSettings, "excludedFoodIds" | "preferredFoods">,
  foodId: string,
): Pick<MenuGeneratorSettings, "excludedFoodIds" | "preferredFoods"> {
  const preferred = settings.preferredFoods.some((item) => item.foodId === foodId);
  return {
    excludedFoodIds: settings.excludedFoodIds.filter((id) => id !== foodId),
    preferredFoods: preferred
      ? settings.preferredFoods.filter((item) => item.foodId !== foodId)
      : [...settings.preferredFoods, { foodId, mode: "bonus" }],
  };
}

export function setPreferredFoodMode(foods: readonly PreferredFood[], foodId: string, mode: PreferredFoodMode): PreferredFood[] {
  return foods.map((item) => (item.foodId === foodId ? { ...item, mode } : item));
}

function restorePreferredFoods(value: unknown): PreferredFood[] {
  if (!Array.isArray(value)) return [];
  const result: PreferredFood[] = [];
  for (const item of value) {
    if (typeof item !== "object" || item === null || !("foodId" in item) || typeof item.foodId !== "string") continue;
    if (result.some((existing) => existing.foodId === item.foodId)) continue;
    const mode = "mode" in item && item.mode === "atLeastOnce" ? "atLeastOnce" : "bonus";
    result.push({ foodId: item.foodId, mode });
  }
  return result;
}

export function existingMealsByKey(slots: readonly MealSlot[], days: readonly PeriodDay[]): Record<string, string[]> {
  const dates = new Set(days.map((day) => day.date));
  const result: Record<string, string[]> = {};
  for (const slot of slots) {
    if ((slot.slot !== "lunch" && slot.slot !== "dinner") || slot.recipeIds.length === 0) continue;
    const date = isoDateFromWeekDay(slot.year, slot.week, slot.day);
    if (dates.has(date)) result[mealKey(date, slot.slot as GeneratedSlotType)] = [...slot.recipeIds];
  }
  return result;
}

export function existingDessertsByKey(slots: readonly MealSlot[], days: readonly PeriodDay[]): Record<string, string[]> {
  const dates = new Set(days.map((day) => day.date));
  const result: Record<string, string[]> = {};
  for (const slot of slots) {
    if ((slot.slot !== "lunch" && slot.slot !== "dinner") || (slot.dessertIds ?? []).length === 0) continue;
    const date = isoDateFromWeekDay(slot.year, slot.week, slot.day);
    if (dates.has(date)) result[mealKey(date, slot.slot as GeneratedSlotType)] = [...(slot.dessertIds ?? [])];
  }
  return result;
}

function settingsSignature(settings: MenuGeneratorSettings): string {
  return JSON.stringify({
    ...settings,
    excludedFoodIds: [...settings.excludedFoodIds].sort(),
    preferredFoods: [...settings.preferredFoods].sort((a, b) => a.foodId.localeCompare(b.foodId)),
  });
}

export function sameGeneratorSettings(a: MenuGeneratorSettings, b: MenuGeneratorSettings): boolean {
  return settingsSignature(a) === settingsSignature(b);
}

export function toSavedSettings(settings: MenuGeneratorSettings): SavedGeneratorSettings {
  const { startDate, endDate, ...rest } = settings;
  return { ...rest, periodDays: periodLength(startDate, endDate) ?? DEFAULT_PERIOD_DAYS };
}

function oneOf<T extends string>(value: unknown, options: readonly { id: T }[], fallback: T): T {
  return options.find((option) => option.id === value)?.id ?? fallback;
}

const HABIT_PROTEINS: readonly HabitProtein[] = ["fish", "meat", "redMeat", "whiteMeat", "deli", "vegetarian"];

const HABIT_STRENGTHS: readonly HabitStrength[] = ["mandatory", "preferred", "avoid", "forbidden"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function restoreHabitTarget(value: unknown): HabitTarget | null {
  if (!isRecord(value)) return null;
  switch (value.kind) {
    case "protein": {
      const protein = HABIT_PROTEINS.find((item) => item === value.protein);
      return protein ? { kind: "protein", protein } : null;
    }
    case "category":
      return typeof value.categoryId === "string" ? { kind: "category", categoryId: value.categoryId } : null;
    case "food":
    {
      const listed = Array.isArray(value.foodIds) ? value.foodIds.filter((id): id is string => typeof id === "string") : [];
      const foodIds = [...new Set(typeof value.foodId === "string" ? [value.foodId, ...listed] : listed)];
      return foodIds.length > 0 ? { kind: "food", foodIds } : null;
    }
    case "family":
      return typeof value.groupId === "string" && value.groupId ? { kind: "family", groupId: value.groupId } : null;
    case "list":
      return typeof value.listId === "string" && value.listId ? { kind: "list", listId: value.listId } : null;
    case "name": {
      const keywords = restoreCodes(value.keywords).map((keyword) => keyword.trim()).filter(Boolean);
      return keywords.length > 0 ? { kind: "name", keywords } : null;
    }
    case "recipe":
      return typeof value.recipeCode === "string" ? { kind: "recipe", recipeCode: value.recipeCode } : null;
    case "noMeal":
      return { kind: "noMeal" };
    default:
      return null;
  }
}

function restoreHabit(value: unknown): HabitRule | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  const target = restoreHabitTarget(value.target);
  const strength = HABIT_STRENGTHS.find((item) => item === value.strength);
  const rawDays = Array.isArray(value.days) ? value.days : [];
  const rawSlots = Array.isArray(value.slots) ? value.slots : [];
  const days = DAYS.filter((day) => rawDays.includes(day));
  const slots = GENERATED_SLOTS.filter((slot) => rawSlots.includes(slot));
  if (!target || !strength || days.length === 0 || slots.length === 0) return null;
  const scope = value.scope === "oneMeal" ? "oneMeal" : "eachMeal";
  return { id: value.id, enabled: value.enabled !== false, days, slots, scope, target, exceptFoodIds: restoreCodes(value.exceptFoodIds), strength };
}

export const ADVANCED_LIMITS = {
  repeatWeeks: { min: 1, max: 8, step: 1 },
  starchMax: { min: 1, max: 4, step: 1 },
  kcalTolerance: { min: 5, max: 30, step: 5 },
  kcalShare: { min: 15, max: 60, step: 5 },
} as const;

const ADVANCED_MODES: readonly AdvancedMode[] = ["off", "preferred", "strict"];

export const ADVANCED_MODE_OPTIONS: readonly { id: AdvancedMode; label: string }[] = [
  { id: "off", label: "Ignorer" },
  { id: "preferred", label: "De préférence" },
  { id: "strict", label: "Strict" },
];

function clampInteger(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === "number" && Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : fallback;
}

function restoreMode(value: unknown, fallback: AdvancedMode): AdvancedMode {
  return ADVANCED_MODES.find((mode) => mode === value) ?? fallback;
}

function restoreAdvanced(value: unknown): AdvancedSettings {
  const defaults = DEFAULT_ADVANCED_SETTINGS;
  if (!isRecord(value)) return defaults;
  const shares = isRecord(value.kcalShares) ? value.kcalShares : {};
  const { kcalShare } = ADVANCED_LIMITS;
  return {
    repeatWeeks: clampInteger(value.repeatWeeks, ADVANCED_LIMITS.repeatWeeks.min, ADVANCED_LIMITS.repeatWeeks.max, defaults.repeatWeeks),
    repeatMode: restoreMode(value.repeatMode, defaults.repeatMode),
    categoryInRow: restoreMode(value.categoryInRow, defaults.categoryInRow),
    starchInRow: restoreMode(value.starchInRow, defaults.starchInRow),
    starchMax: clampInteger(value.starchMax, ADVANCED_LIMITS.starchMax.min, ADVANCED_LIMITS.starchMax.max, defaults.starchMax),
    kcalMode: restoreMode(value.kcalMode, defaults.kcalMode),
    kcalTolerance: clampInteger(value.kcalTolerance, ADVANCED_LIMITS.kcalTolerance.min, ADVANCED_LIMITS.kcalTolerance.max, defaults.kcalTolerance),
    kcalShares: {
      lunch: clampInteger(shares.lunch, kcalShare.min, kcalShare.max, defaults.kcalShares.lunch),
      dinner: clampInteger(shares.dinner, kcalShare.min, kcalShare.max, defaults.kcalShares.dinner),
    },
    dayNutrition: restoreDayNutrition(value.dayNutrition),
  };
}

const MAX_NUTRIENT_VALUE = 10000;

function restoreBound(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.min(MAX_NUTRIENT_VALUE, value) : null;
}

function restoreRange(value: unknown): NutrientRange {
  if (!isRecord(value)) return { min: null, max: null };
  const min = restoreBound(value.min);
  const max = restoreBound(value.max);
  return min !== null && max !== null && min > max ? { min: null, max: null } : { min, max };
}

function restoreDayNutrition(value: unknown): DayNutritionLimits {
  const defaults = DEFAULT_ADVANCED_SETTINGS.dayNutrition;
  if (!isRecord(value)) return defaults;
  const ranges = isRecord(value.ranges) ? value.ranges : {};
  return {
    mode: value.mode === "preferred" ? "preferred" : "strict",
    ranges: Object.fromEntries(NUTRIENT_KEYS.map((key) => [key, restoreRange(ranges[key])])) as DayNutritionLimits["ranges"],
  };
}

export function validateNutrientRange(range: NutrientRange): string | null {
  return range.min !== null && range.max !== null && range.min > range.max ? "Le minimum dépasse le maximum." : null;
}

function restoreCodes(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((code): code is string => typeof code === "string"))] : [];
}

export function toggleFavoriteRecipe(
  settings: Pick<MenuGeneratorSettings, "favoriteRecipeCodes" | "bannedRecipeCodes">,
  code: string,
): Pick<MenuGeneratorSettings, "favoriteRecipeCodes" | "bannedRecipeCodes"> {
  return {
    favoriteRecipeCodes: toggleInList(settings.favoriteRecipeCodes, code),
    bannedRecipeCodes: settings.bannedRecipeCodes.filter((item) => item !== code),
  };
}

export function toggleBannedRecipe(
  settings: Pick<MenuGeneratorSettings, "favoriteRecipeCodes" | "bannedRecipeCodes">,
  code: string,
): Pick<MenuGeneratorSettings, "favoriteRecipeCodes" | "bannedRecipeCodes"> {
  return {
    favoriteRecipeCodes: settings.favoriteRecipeCodes.filter((item) => item !== code),
    bannedRecipeCodes: toggleInList(settings.bannedRecipeCodes, code),
  };
}

const QUOTA_STRICTNESSES: readonly QuotaStrictness[] = ["strict", "preferred"];

function restoreQuota(value: unknown): WeeklyQuota | null {
  if (!isRecord(value) || typeof value.id !== "string") return null;
  const target = restoreHabitTarget(value.target);
  const strictness = QUOTA_STRICTNESSES.find((item) => item === value.strictness);
  const bound = (raw: unknown) => (typeof raw === "number" && Number.isInteger(raw) ? Math.min(MAX_QUOTA_COUNT, Math.max(0, raw)) : null);
  const legacy = bound(value.count);
  const min = "min" in value ? bound(value.min) : value.comparator === "atLeast" ? legacy : null;
  const max = "max" in value ? bound(value.max) : value.comparator === "atMost" ? legacy : null;
  if (!target || target.kind === "noMeal" || !strictness || (min === null && max === null)) return null;
  if (min !== null && max !== null && min > max) return null;
  const quotaTarget: QuotaTarget = target;
  return {
    id: value.id,
    enabled: value.enabled !== false,
    target: quotaTarget,
    min,
    max,
    strictness,
    distinctFoods: value.distinctFoods === true,
    noConsecutive: value.noConsecutive === true,
  };
}

function restoreQuotas(value: unknown): WeeklyQuota[] {
  if (!Array.isArray(value)) return [];
  return value.map(restoreQuota).filter((quota): quota is WeeklyQuota => quota !== null);
}

function restoreDessertPick(value: unknown): DessertPick | null {
  if (!isRecord(value)) return null;
  if (value.kind === "recipe") return typeof value.recipeCode === "string" && value.recipeCode ? { kind: "recipe", recipeCode: value.recipeCode } : null;
  if (value.kind !== "pick") return null;
  const target = restoreHabitTarget(value.target);
  return target && target.kind !== "noMeal" ? { kind: "pick", target } : null;
}

function restoreDessertRules(value: unknown): DessertRule[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): DessertRule[] => {
    if (!isRecord(item) || typeof item.id !== "string") return [];
    const rawDays = Array.isArray(item.days) ? item.days : [];
    const rawSlots = Array.isArray(item.slots) ? item.slots : [];
    const days = DAYS.filter((day) => rawDays.includes(day));
    const slots = GENERATED_SLOTS.filter((slot) => rawSlots.includes(slot));
    const items = (Array.isArray(item.items) ? item.items : []).map(restoreDessertPick).filter((pick): pick is DessertPick => pick !== null).slice(0, 3);
    return days.length > 0 && slots.length > 0 && items.length > 0 ? [{ id: item.id, enabled: item.enabled !== false, days, slots, items }] : [];
  });
}

function restoreFoodLists(value: unknown): FoodList[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item): FoodList[] => {
    if (!isRecord(item) || typeof item.id !== "string" || typeof item.name !== "string") return [];
    const foodIds = restoreCodes(item.foodIds);
    return item.name.trim() && foodIds.length > 0 ? [{ id: item.id, name: item.name.trim(), foodIds }] : [];
  });
}

function restoreHabits(value: unknown): HabitRule[] {
  if (!Array.isArray(value)) return [];
  return value.map(restoreHabit).filter((rule): rule is HabitRule => rule !== null);
}

export function restoreGeneratorSettings(saved: Partial<SavedGeneratorSettings> | null, startDate: string): MenuGeneratorSettings {
  const defaults = defaultGeneratorSettings(startDate);
  if (!saved) return defaults;
  const periodDays = typeof saved.periodDays === "number" && Number.isInteger(saved.periodDays)
    ? Math.min(MAX_GENERATION_DAYS, Math.max(MIN_GENERATION_DAYS, saved.periodDays))
    : DEFAULT_PERIOD_DAYS;
  const slots = Array.isArray(saved.slots) ? GENERATED_SLOTS.filter((slot) => saved.slots?.includes(slot)) : defaults.slots;
  return {
    ...defaults,
    endDate: endDateFor(startDate, periodDays),
    slots: slots.length > 0 ? slots : defaults.slots,
    diet: oneOf(saved.diet, DIET_OPTIONS, defaults.diet),
    season: oneOf(saved.season, SEASON_OPTIONS, defaults.season),
    excludedFoodIds: Array.isArray(saved.excludedFoodIds) ? saved.excludedFoodIds.filter((id) => typeof id === "string") : [],
    preferredFoods: restorePreferredFoods(saved.preferredFoods),
    useFreezer: typeof saved.useFreezer === "boolean" ? saved.useFreezer : defaults.useFreezer,
    discoveries: oneOf(saved.discoveries, DISCOVERY_OPTIONS, defaults.discoveries),
    habits: restoreHabits(saved.habits),
    quotas: restoreQuotas(saved.quotas),
    foodLists: restoreFoodLists(saved.foodLists),
    dessertRules: restoreDessertRules(saved.dessertRules),
    favoriteRecipeCodes: restoreCodes(saved.favoriteRecipeCodes),
    bannedRecipeCodes: restoreCodes(saved.bannedRecipeCodes),
    advanced: restoreAdvanced(saved.advanced),
  };
}
