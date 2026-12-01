import { GENERATED_SLOT_LABELS, GeneratedMeal, HabitRule, PreferredFood, RuleCheck, RuleCheckStatus, WeeklyQuota } from "../../domain/menuGenerator";
import { formatSourceDayFull } from "../../utils/dateUtils";
import { MenuCatalogue } from "./candidateLogic";
import { generatedMealCodes } from "./generatedMealLogic";
import { HabitMatcher, HabitNames, habitLabel, isOneMealHabit, matchesHabitRule } from "./habitLogic";
import { QuotaBlock, quotaLabel, quotaMinFor } from "./quotaLogic";

const statusOf = (total: number, missed: number): RuleCheckStatus =>
  missed === 0 ? "respected" : missed < total ? "partly" : "missed";

const mealLabel = (meal: GeneratedMeal): string => `${formatSourceDayFull(meal.day.date)}, ${GENERATED_SLOT_LABELS[meal.slot].toLowerCase()}`;

function habitCheck(
  rule: HabitRule,
  meals: readonly GeneratedMeal[],
  existing: Record<string, string[]>,
  catalogue: MenuCatalogue,
  matcher: HabitMatcher,
  names: HabitNames,
): RuleCheck | null {
  const concerned = meals.filter((meal) => rule.days.includes(meal.day.day) && rule.slots.includes(meal.slot) && meal.kind !== "noMeal");
  const wanted = rule.strength === "mandatory" || rule.strength === "preferred";
  const matches = (meal: GeneratedMeal) =>
    generatedMealCodes(meal, existing).some((code) => {
      const recipe = catalogue.recipes[code];
      return recipe !== undefined && matchesHabitRule(recipe, rule, matcher);
    });
  if (isOneMealHabit(rule)) {
    const dates = [...new Set(concerned.map((meal) => meal.day.date))];
    const missedDates = dates.filter((date) => !concerned.some((meal) => meal.day.date === date && matches(meal)));
    if (dates.length === 0) return null;
    return { id: rule.id, label: habitLabel(rule, names), status: statusOf(dates.length, missedDates.length), misses: missedDates.map(formatSourceDayFull) };
  }
  const judged = concerned.filter((meal) => meal.kind !== "kept");
  if (judged.length === 0) return null;
  const missed = judged.filter((meal) => (meal.kind === "empty" ? wanted : matches(meal) !== wanted));
  return { id: rule.id, label: habitLabel(rule, names), status: statusOf(judged.length, missed.length), misses: missed.map(mealLabel) };
}

export function habitChecks(
  habits: readonly HabitRule[],
  meals: readonly GeneratedMeal[],
  existing: Record<string, string[]>,
  catalogue: MenuCatalogue,
  matcher: HabitMatcher,
  names: HabitNames,
): RuleCheck[] {
  return habits
    .filter((rule) => rule.enabled && rule.target.kind !== "noMeal")
    .flatMap((rule) => habitCheck(rule, meals, existing, catalogue, matcher, names) ?? []);
}

export function quotaChecks(
  quotas: readonly WeeklyQuota[],
  blocks: readonly QuotaBlock[],
  countOf: (quotaId: string, blockKey: string) => number,
  names: HabitNames,
): RuleCheck[] {
  return quotas.map((quota) => {
    const misses = blocks.flatMap((block) => {
      const count = countOf(quota.id, block.blockKey);
      const min = quotaMinFor(quota, block.dayCount);
      if (quota.min !== null && count < min) return [`${block.label} : ${count} sur ${min}`];
      if (quota.max !== null && count > quota.max) return [`${block.label} : ${count} (au plus ${quota.max})`];
      return [];
    });
    return { id: quota.id, label: quotaLabel(quota, names), status: statusOf(blocks.length, misses.length), misses };
  });
}

export function preferredFoodChecks(preferred: readonly PreferredFood[], covered: ReadonlySet<string>, catalogue: MenuCatalogue): RuleCheck[] {
  return preferred.map((item) => {
    const name = catalogue.foods[item.foodId]?.name ?? item.foodId;
    const used = covered.has(item.foodId);
    return {
      id: `food:${item.foodId}`,
      label: `Utiliser : ${name}${item.mode === "atLeastOnce" ? " (au moins 1 fois)" : " (bonus)"}`,
      status: used ? "respected" : "missed",
      misses: used ? [] : ["aucun repas ne l'utilise"],
    };
  });
}

export interface RuleReportSummary {
  respected: number;
  partly: number;
  missed: number;
}

export function ruleReportSummary(checks: readonly RuleCheck[]): RuleReportSummary {
  return {
    respected: checks.filter((check) => check.status === "respected").length,
    partly: checks.filter((check) => check.status === "partly").length,
    missed: checks.filter((check) => check.status === "missed").length,
  };
}

const STATUS_ORDER: Record<RuleCheckStatus, number> = { missed: 0, partly: 1, respected: 2 };

export function sortedRuleChecks(checks: readonly RuleCheck[]): RuleCheck[] {
  return [...checks].sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
}
