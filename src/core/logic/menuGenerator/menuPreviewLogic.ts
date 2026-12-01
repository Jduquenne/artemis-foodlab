import {
  FixedMeal,
  GeneratedMeal,
  GeneratedSlotType,
  AdvancedSettings,
  MealReason,
  MealReasonKind,
  NutrientKey,
  PeriodDay,
} from "../../domain/menuGenerator";
import { Macronutrients } from "../../domain/nutrition";
import { DAYS } from "../../domain/planningConfig";
import { firstAndLast } from "../../utils/collectionUtils";
import { formatSourceDayShort, formatWeekdayShort, isoDateFromWeekDay } from "../../utils/dateUtils";
import { mealKey } from "./menuEngineLogic";
import { generatedMealCodes } from "./generatedMealLogic";
import { DayNutrients, EMPTY_NUTRIENTS, addNutrients, hasDayLimits, nutrientsOutOfLimits, recipeNutrients } from "./dayNutritionLogic";

export interface PreviewColumn {
  date: string;
  label: string;
  inPeriod: boolean;
}

export interface PreviewWeek {
  key: string;
  label: string;
  columns: PreviewColumn[];
}

const BADGE_KINDS: readonly MealReasonKind[] = ["freezer", "discovery", "preferred", "habit", "quota", "favorite", "offSeason", "repeat", "recent", "season"];

const MAX_BADGES = 2;

export interface DayKcalSummary {
  kcal: number | null;
  target: number | null;
  onTarget: boolean | null;
  nutrition: { total: DayNutrients; out: NutrientKey[] } | null;
}

export function countGeneratedMeals(meals: readonly GeneratedMeal[]): number {
  return meals.filter((meal) => meal.kind === "recipe").length;
}

export function toggleMealLock(meals: readonly GeneratedMeal[], key: string): GeneratedMeal[] {
  return meals.map((meal) => (meal.key === key && meal.kind === "recipe" ? { ...meal, locked: !meal.locked } : meal));
}

export function lockedMealsByKey(meals: readonly GeneratedMeal[]): Record<string, FixedMeal> {
  return Object.fromEntries(meals.flatMap((meal) => (meal.kind === "recipe" && meal.locked ? [[meal.key, meal]] : [])));
}

export function mealsAroundByKey(meals: readonly GeneratedMeal[], key: string): Record<string, FixedMeal> {
  return Object.fromEntries(meals.flatMap((meal) => (meal.kind !== "kept" && meal.key !== key ? [[meal.key, meal]] : [])));
}

export function rejectedForMeal(meals: readonly GeneratedMeal[], key: string): Record<string, string[]> {
  const meal = meals.find((item) => item.key === key);
  return meal && meal.kind === "recipe" ? { [key]: [meal.recipeCode] } : {};
}

export function previewWeeks(days: readonly PeriodDay[]): PreviewWeek[] {
  const weeks = new Map<string, PeriodDay[]>();
  for (const day of days) {
    const key = `${day.year}-W${day.week}`;
    weeks.set(key, [...(weeks.get(key) ?? []), day]);
  }
  return [...weeks.entries()].flatMap(([key, weekDays]) => {
    const bounds = firstAndLast(weekDays);
    if (!bounds) return [];
    const { year, week } = bounds.first;
    const inPeriod = new Set(weekDays.map((day) => day.date));
    const first = bounds.first.date;
    const last = bounds.last.date;
    const range = first === last ? formatSourceDayShort(first) : `${formatSourceDayShort(first)} → ${formatSourceDayShort(last)}`;
    return {
      key,
      label: `S${week} · ${range}`,
      columns: DAYS.map((dayName) => {
        const date = isoDateFromWeekDay(year, week, dayName);
        return { date, label: formatWeekdayShort(date), inPeriod: inPeriod.has(date) };
      }),
    };
  });
}

export function mealsByKey(meals: readonly GeneratedMeal[]): Record<string, GeneratedMeal> {
  return Object.fromEntries(meals.map((meal) => [meal.key, meal]));
}

export function reasonBadges(reasons: readonly MealReason[]): MealReasonKind[] {
  const kinds = new Set(reasons.map((reason) => reason.kind));
  return BADGE_KINDS.filter((kind) => kinds.has(kind)).slice(0, MAX_BADGES);
}

export function dayKcalSummary(
  date: string,
  slots: readonly GeneratedSlotType[],
  meals: Record<string, GeneratedMeal>,
  existing: Record<string, string[]>,
  macros: Record<string, Macronutrients>,
  dailyTarget: number | null,
  advanced: AdvancedSettings,
): DayKcalSummary {
  const values = slots.flatMap((slot) => {
    const key = mealKey(date, slot);
    const meal = meals[key];
    const codes = meal ? generatedMealCodes(meal, existing) : [];
    return codes.map((code) => macros[code]?.kcal).filter((kcal): kcal is number => kcal !== undefined && kcal > 0);
  });
  const kcal = values.length > 0 ? Math.round(values.reduce((sum, value) => sum + value, 0)) : null;
  const share = slots.reduce((sum, slot) => sum + advanced.kcalShares[slot], 0);
  const target = dailyTarget && dailyTarget > 0 && share > 0 ? Math.round((dailyTarget * share) / 100) : null;
  const onTarget = kcal !== null && target !== null ? Math.abs(kcal - target) / target <= advanced.kcalTolerance / 100 : null;
  return { kcal, target, onTarget, nutrition: dayNutrition(date, slots, meals, existing, macros, advanced) };
}

function dayNutrition(
  date: string,
  slots: readonly GeneratedSlotType[],
  meals: Record<string, GeneratedMeal>,
  existing: Record<string, string[]>,
  macros: Record<string, Macronutrients>,
  advanced: AdvancedSettings,
): DayKcalSummary["nutrition"] {
  const limits = advanced.dayNutrition;
  if (!hasDayLimits(limits)) return null;
  let total = EMPTY_NUTRIENTS;
  let complete = slots.length > 1;
  for (const slot of slots) {
    const key = mealKey(date, slot);
    const meal = meals[key];
    const codes = meal ? generatedMealCodes(meal, existing) : [];
    if (!meal || meal.kind === "noMeal" || codes.length === 0) {
      complete = false;
      continue;
    }
    for (const code of codes) {
      const values = recipeNutrients(code, macros);
      if (values) total = addNutrients(total, values);
      else complete = false;
    }
  }
  return { total, out: nutrientsOutOfLimits(total, limits, complete) };
}
