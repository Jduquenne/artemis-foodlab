import {
  GENERATED_SLOTS,
  GENERATED_SLOT_LABELS,
  FixedMeal,
  GeneratedMeal,
  GeneratedSlotType,
  MealReason,
  MenuGenerationResult,
  MenuGeneratorSettings,
  PeriodDay,
  RecipeDietProfile,
} from "../../domain/menuGenerator";
import { Macronutrients } from "../../domain/nutrition";
import { RecipeUsageItem } from "../../domain/planningUsage";
import { RecipeDetails } from "../../domain/recipe";
import { createSeededRandom, pickRandom } from "../../utils/randomUtils";
import { formatSourceDayFull } from "../../utils/dateUtils";
import { weeksSinceIsoWeek } from "../../utils/weekUtils";
import { MenuCatalogue, dayCandidates, recipeDietProfile, slotCandidates } from "./candidateLogic";
import { HabitMatcher, SlotHabits, habitLabel, isOneMealHabit, matchesHabitRule, respectsStrictHabits, slotHabits } from "./habitLogic";
import { FreezerBatchStock } from "../freezer/freezerStockLogic";
import { FreezerReservation, OpenSlot, createFreezerPlan, reserveFreezerSlots } from "./freezerPlanLogic";
import { kcalDeviation, scoreCandidate, slotKcalTarget } from "./mealScoreLogic";
import { STARCH_SCORE, starchFoodIds, starchRunViolations } from "./starchLogic";
import { generatedMealCodes, generatedRecipeCode } from "./generatedMealLogic";
import { dessertCandidates, dessertPickLabel, dessertRuleFor, pickDessert, seasonalDessertPool } from "./dessertLogic";
import {
  DAY_NUTRITION_SCORE_CAP,
  DayNutrients,
  EMPTY_NUTRIENTS,
  addNutrients,
  bestDayDeviation,
  formatDayLimits,
  formatNutrients,
  hasDayLimits,
  nutrientsOutOfLimits,
  recipeNutrients,
} from "./dayNutritionLogic";
import { assignToRandomSlots, createFoodIndex, preferredFoodReason } from "./preferredFoodLogic";
import { assignDiscoverySlots, repertoireOf, scopeToRepertoire } from "./repertoireLogic";
import {
  QuotaBlock,
  assignQuotaSlots,
  countsForQuota,
  matchesQuota,
  quotaCounterKey,
  quotaLabel,
  quotaMinFor,
  quotaScore,
  quotaTargetFoods,
  periodBlocks,
} from "./quotaLogic";

export interface MenuEngineInput {
  days: readonly PeriodDay[];
  settings: MenuGeneratorSettings;
  catalogue: MenuCatalogue;
  categoryNames: Record<string, string>;
  groupNames: Record<string, string>;
  macros: Record<string, Macronutrients>;
  kcalTarget: number | null;
  weeksSinceEaten: Record<string, number>;
  plannedCounts: Record<string, number>;
  existing: Record<string, string[]>;
  existingDesserts: Record<string, string[]>;
  fixed: Record<string, FixedMeal>;
  rejected: Record<string, string[]>;
  freezer: readonly FreezerBatchStock[];
  householdSize: number;
  seed: number;
}

const SCORE_BAND = 1;

export function mealKey(date: string, slot: GeneratedSlotType): string {
  return `${date}:${slot}`;
}

export function weeksSinceEatenMap(usage: readonly RecipeUsageItem[], now: Date): Record<string, number> {
  const result: Record<string, number> = {};
  for (const item of usage) {
    const weeks = weeksSinceIsoWeek(item.lastWeek, now);
    if (weeks !== null) result[item.code] = weeks;
  }
  return result;
}

function chooseRecipe(
  pool: readonly RecipeDetails[],
  score: (recipe: RecipeDetails) => { score: number; reasons: MealReason[] },
  random: () => number,
): { recipe: RecipeDetails; reasons: MealReason[] } | null {
  if (pool.length === 0) return null;
  const scored = pool.map((recipe) => ({ recipe, ...score(recipe) }));
  const best = Math.max(...scored.map((entry) => entry.score));
  const picked = pickRandom(scored.filter((entry) => entry.score >= best - SCORE_BAND), random);
  return picked ? { recipe: picked.recipe, reasons: picked.reasons } : null;
}

export function generateMenu(input: MenuEngineInput): MenuGenerationResult {
  const { days, settings, catalogue } = input;
  const random = createSeededRandom(input.seed);
  const candidatesBySlot = new Map(settings.slots.map((slot) => [slot, slotCandidates(catalogue, slot, settings)]));
  const fixedCodes = Object.values(input.fixed).flatMap((meal) => (meal.kind === "recipe" ? [meal.recipeCode] : []));
  const existingCodes = Object.values(input.existing).flat();
  const used = new Set([...existingCodes, ...fixedCodes]);
  const categoryOf = (code: string | null) => (code ? (catalogue.recipes[code]?.categoryId ?? null) : null);
  const foodsOf = createFoodIndex(catalogue);
  const dietCache = new Map<string, RecipeDietProfile>();
  const matcher: HabitMatcher = {
    foodsOf: (code) => foodsOf(code),
    dietOf: (code) => {
      const cached = dietCache.get(code);
      if (cached) return cached;
      const recipe = catalogue.recipes[code];
      const diet = recipe
        ? recipeDietProfile(recipe, catalogue)
        : { hasMeat: false, hasFish: false, hasRedMeat: false, hasWhiteMeat: false, hasDeli: false };
      dietCache.set(code, diet);
      return diet;
    },
    foodGroupOf: (foodId) => catalogue.foods[foodId]?.groupId ?? null,
    listFoods: (listId) => settings.foodLists.find((list) => list.id === listId)?.foodIds ?? [],
  };
  const names = { catalogue, categoryNames: input.categoryNames, groupNames: input.groupNames, lists: settings.foodLists };
  const oneMealWarnings: string[] = [];

  const sequence = days.flatMap((day) => settings.slots.map((slot) => ({ day, slot, key: mealKey(day.date, slot) })));
  const isKept = (key: string) => (input.existing[key]?.length ?? 0) > 0;
  const fixedOf = (key: string) => {
    const fixed = input.fixed[key];
    return fixed && (fixed.kind !== "recipe" || catalogue.recipes[fixed.recipeCode]) ? fixed : null;
  };
  const fixedCodeOf = (key: string) => {
    const fixed = fixedOf(key);
    return fixed ? generatedRecipeCode(fixed) : null;
  };
  const baseHabitsByKey = new Map<string, SlotHabits>(sequence.map(({ day, slot, key }) => [key, slotHabits(settings.habits, day.day, slot)]));
  const assignedHabits = new Map<string, typeof settings.habits>();
  for (const rule of settings.habits.filter((item) => item.enabled && isOneMealHabit(item))) {
    for (const day of days.filter((item) => rule.days.includes(item.day))) {
      const daySlots = sequence.filter((entry) => entry.day.date === day.date && rule.slots.includes(entry.slot));
      const placedCodes = daySlots.flatMap(({ key }) =>
        isKept(key) ? (input.existing[key] ?? []) : [fixedCodeOf(key)].filter((code): code is string => Boolean(code)),
      );
      if (placedCodes.some((code) => catalogue.recipes[code] && matchesHabitRule(catalogue.recipes[code], rule, matcher))) continue;
      const options = daySlots.filter(({ slot, key }) => {
        const base = baseHabitsByKey.get(key);
        if (isKept(key) || fixedOf(key) || !base || base.noMeal) return false;
        return (candidatesBySlot.get(slot) ?? []).some((recipe) => respectsStrictHabits(recipe, base, matcher) && matchesHabitRule(recipe, rule, matcher));
      });
      const picked = pickRandom(options, random);
      if (picked) assignedHabits.set(picked.key, [...(assignedHabits.get(picked.key) ?? []), rule]);
      else if (rule.strength === "mandatory") oneMealWarnings.push(`${formatSourceDayFull(day.date)} : aucun repas ne peut respecter l'habitude ${habitLabel(rule, names)}.`);
    }
  }
  const habitsByKey = new Map<string, SlotHabits>(
    sequence.map(({ day, slot, key }) => [key, slotHabits(settings.habits, day.day, slot, assignedHabits.get(key) ?? [])]),
  );
  const noHabits = slotHabits([], "", GENERATED_SLOTS[0]);
  const habitsOf = (key: string) => habitsByKey.get(key) ?? noHabits;
  const slotPoolOf = (slot: GeneratedSlotType, key: string) => {
    const rejected = input.rejected[key] ?? [];
    const habits = habitsOf(key);
    return (candidatesBySlot.get(slot) ?? []).filter(
      (recipe) => !rejected.includes(recipe.code) && respectsStrictHabits(recipe, habits, matcher),
    );
  };
  const openSlots: OpenSlot[] = sequence.flatMap(({ day, slot, key }, index) =>
    !isKept(key) && !fixedOf(key) && !habitsOf(key).noMeal
      ? [{ key, index, date: day.date, candidateCodes: new Set(slotPoolOf(slot, key).map((recipe) => recipe.code)) }]
      : [],
  );
  const reservations: Record<string, FreezerReservation> = settings.useFreezer
    ? reserveFreezerSlots(createFreezerPlan(input.freezer, input.householdSize, [...existingCodes, ...fixedCodes]), openSlots, categoryOf, random)
    : {};
  for (const reservation of Object.values(reservations)) used.add(reservation.recipeCode);
  const preferredReasonOf = (code: string) => {
    const reason = preferredFoodReason(foodsOf(code), settings.preferredFoods, catalogue);
    return reason ? [reason] : null;
  };
  const covered = new Set<string>();
  const cover = (code: string | null) => foodsOf(code).forEach((id) => covered.add(id));
  [...existingCodes, ...fixedCodes, ...Object.values(reservations).map((r) => r.recipeCode)].forEach(cover);
  const required = new Set(settings.preferredFoods.filter((item) => item.mode === "atLeastOnce").map((item) => item.foodId));
  const toPlace = settings.preferredFoods.filter((item) => !covered.has(item.foodId)).map((item) => item.foodId);
  const eligibleOf = (day: PeriodDay, slot: GeneratedSlotType, key: string) =>
    dayCandidates(slotPoolOf(slot, key), day.month, settings.season, catalogue);
  const freeSlots = sequence
    .filter(({ key }) => !isKept(key) && !fixedOf(key) && !reservations[key] && !habitsOf(key).noMeal)
    .map(({ day, slot, key }) => ({ key, candidates: eligibleOf(day, slot, key) }));
  const preferredFoodBySlot = assignToRandomSlots(toPlace, freeSlots, (recipe, foodId) => foodsOf(recipe.code).has(foodId), random);
  const favoriteCodes = new Set(settings.favoriteRecipeCodes);
  const placedCodes = new Set([...existingCodes, ...fixedCodes, ...Object.values(reservations).map((r) => r.recipeCode)]);
  const favoriteBySlot = assignToRandomSlots(
    settings.favoriteRecipeCodes.filter((code) => !placedCodes.has(code)),
    freeSlots,
    (recipe, code) => recipe.code === code,
    random,
  );
  const advanced = settings.advanced;
  const dayLimits = advanced.dayNutrition;
  const dayLimitsActive = hasDayLimits(dayLimits);
  const nutrientsOf = (code: string | null) => recipeNutrients(code, input.macros);
  const sumCodes = (codes: readonly string[]): DayNutrients | null => {
    const values = codes.map(nutrientsOf);
    return values.every((value): value is DayNutrients => value !== null) ? values.reduce(addNutrients, EMPTY_NUTRIENTS) : null;
  };
  const quotas = settings.quotas.filter((quota) => quota.enabled);
  const codesOfKey = (key: string): string[] => {
    if (isKept(key)) return input.existing[key] ?? [];
    const code = fixedCodeOf(key) ?? reservations[key]?.recipeCode ?? null;
    return code ? [code] : [];
  };
  const emptyFoods = new Set<string>();
  const countInto = (counts: Map<string, number>, usedFoods: Map<string, Set<string>>, codes: readonly string[], blockKey: string) => {
    for (const quota of quotas) {
      const counterKey = quotaCounterKey(quota.id, blockKey);
      const used = usedFoods.get(counterKey) ?? emptyFoods;
      const recipe = codes.map((code) => catalogue.recipes[code]).find((item) => item && countsForQuota(item, quota, matcher, used));
      if (!recipe) continue;
      counts.set(counterKey, (counts.get(counterKey) ?? 0) + 1);
      usedFoods.set(counterKey, new Set([...used, ...quotaTargetFoods(recipe, quota, matcher)]));
    }
  };
  const knownCounts = new Map<string, number>();
  const knownFoods = new Map<string, Set<string>>();
  const blocks = periodBlocks(days);
  const blockKeyOf = (day: PeriodDay) => blocks.get(day.date)?.blockKey ?? "";
  for (const { day, key } of sequence) countInto(knownCounts, knownFoods, codesOfKey(key), blockKeyOf(day));
  const quotaBlocks: QuotaBlock[] = [...new Set(sequence.map(({ day }) => blockKeyOf(day)))].map((blockKey) => {
    const blockSlots = sequence.filter(({ day }) => blockKeyOf(day) === blockKey);
    return {
      blockKey,
      label: blocks.get(blockSlots[0]?.day.date ?? "")?.label ?? blockKey,
      dayCount: new Set(blockSlots.map(({ day }) => day.date)).size,
      slots: blockSlots
        .filter(({ key }) => !isKept(key) && !fixedOf(key) && !reservations[key] && !habitsOf(key).noMeal)
        .map(({ day, slot, key }) => ({ key, date: day.date, candidates: eligibleOf(day, slot, key) })),
    };
  });
  const dayCountOf = (blockKey: string) => quotaBlocks.find((block) => block.blockKey === blockKey)?.dayCount ?? 0;
  const quotaBySlot = assignQuotaSlots(quotas, quotaBlocks, knownCounts, new Set(Object.keys(preferredFoodBySlot)), matcher, random);
  const repertoire = repertoireOf(input.plannedCounts, settings.favoriteRecipeCodes);
  const discoverySlots = assignDiscoverySlots(
    quotaBlocks,
    settings.discoveries,
    repertoire,
    new Set([...Object.keys(preferredFoodBySlot), ...Object.keys(quotaBySlot)]),
    random,
  );
  const forcedQuotaIds = new Map<string, Set<string>>(
    sequence
      .filter(({ key }) => !isKept(key) && !fixedOf(key) && !reservations[key] && !habitsOf(key).noMeal)
      .map(({ day, slot, key }) => {
        const pool = eligibleOf(day, slot, key);
        const forced = quotas.filter((quota) => pool.length > 0 && pool.every((recipe) => matchesQuota(recipe, quota, matcher)));
        return [key, new Set(forced.map((quota) => quota.id))];
      }),
  );
  const forcedAfter = (quotaId: string, blockKey: string, index: number) =>
    sequence.filter((entry, position) => position > index && blockKeyOf(entry.day) === blockKey && forcedQuotaIds.get(entry.key)?.has(quotaId)).length;
  const counts = new Map<string, number>();
  const countedFoods = new Map<string, Set<string>>();
  const deferredQuotas = new Map<string, number>();
  const knownCodeOf = (key: string | undefined) =>
    key ? (input.existing[key]?.[0] ?? fixedCodeOf(key) ?? reservations[key]?.recipeCode ?? null) : null;
  let previousCode: string | null = null;
  const starchesOf = (codes: readonly (string | null)[]) =>
    new Set(codes.flatMap((code) => [...starchFoodIds(foodsOf(code), catalogue.foods)]));
  const starchHistory: Set<string>[] = [];
  const knownCategoryOf = (key: string | undefined) =>
    key ? (categoryOf(input.existing[key]?.[0] ?? null) ?? categoryOf(fixedCodeOf(key) ?? null) ?? categoryOf(reservations[key]?.recipeCode ?? null)) : null;

  const meals: GeneratedMeal[] = [];
  const warnings: string[] = [...oneMealWarnings];
  if (repertoire.size === 0) warnings.push("Aucun plat planifié jusqu'ici : les propositions viennent de tout le catalogue.");
  if (dayLimitsActive && dayLimits.mode === "strict") {
    const withoutData = new Set([...candidatesBySlot.values()].flat().filter((recipe) => !nutrientsOf(recipe.code)).map((recipe) => recipe.code));
    if (withoutData.size > 0) {
      warnings.push(`${withoutData.size} recette${withoutData.size > 1 ? "s" : ""} sans valeurs nutritionnelles ${withoutData.size > 1 ? "ne sont" : "n'est"} pas proposée${withoutData.size > 1 ? "s" : ""} (limites nutritionnelles strictes).`);
    }
  }
  let previousCategoryId: string | null = null;
  let sameDayCategoryIds: string[] = [];

  for (const [index, { day, slot, key }] of sequence.entries()) {
    if (index > 0 && sequence[index - 1]?.day.date !== day.date) sameDayCategoryIds = [];
    const blockKey = blockKeyOf(day);
    const countOf = (quotaId: string) => counts.get(quotaCounterKey(quotaId, blockKey)) ?? 0;
    const place = (meal: GeneratedMeal, categoryId: string | null) => {
      meals.push(meal);
      const codes = generatedMealCodes(meal, input.existing);
      countInto(counts, countedFoods, codes, blockKey);
      previousCode = codes[0] ?? null;
      starchHistory.push(starchesOf(codes));
      cover(codes[0] ?? null);
      previousCategoryId = categoryId;
      if (categoryId) sameDayCategoryIds.push(categoryId);
    };

    if (isKept(key)) {
      place(
        { key, day, slot, kind: "kept", dessertCodes: [], reasons: [{ kind: "kept", label: "Déjà rempli dans le planning" }] },
        categoryOf(input.existing[key]?.[0] ?? null),
      );
      continue;
    }

    const fixed = fixedOf(key);
    if (fixed) {
      place({ ...fixed, day, slot }, categoryOf(generatedRecipeCode(fixed)));
      continue;
    }

    const habits = habitsOf(key);
    if (habits.noMeal) {
      const reason: MealReason = { kind: "habit", label: `Habitude : ${habitLabel(habits.noMeal, names)}` };
      place({ key, day, slot, kind: "noMeal", dessertCodes: [], reasons: [reason] }, null);
      continue;
    }

    const reservation = reservations[key];
    if (reservation) {
      place(
        {
          key,
          day,
          slot,
          kind: "recipe",
          recipeCode: reservation.recipeCode,
          locked: false,
          dessertCodes: [],
          reasons: [reservation.reason, ...(preferredReasonOf(reservation.recipeCode) ?? [])],
        },
        categoryOf(reservation.recipeCode),
      );
      continue;
    }

    const targetFood = preferredFoodBySlot[key];
    const pendingFood = targetFood && !covered.has(targetFood) ? targetFood : null;
    const nextCategoryId = knownCategoryOf(sequence[index + 1]?.key);
    const kcalTarget = slotKcalTarget(input.kcalTarget, slot, advanced);
    const upcomingStarches: Set<string>[] = [];
    for (const entry of sequence.slice(index + 1)) {
      const code = knownCodeOf(entry.key);
      if (!code) break;
      upcomingStarches.push(starchesOf(isKept(entry.key) ? (input.existing[entry.key] ?? []) : [code]));
    }
    const dayEntries = sequence.filter((entry) => entry.day.date === day.date);
    let dayPartial: DayNutrients = EMPTY_NUTRIENTS;
    let dayComplete = dayEntries.length > 1;
    let laterOptions: DayNutrients[] | null = null;
    for (const entry of dayEntries.filter((item) => item.key !== key)) {
      const placed = meals.find((meal) => meal.key === entry.key);
      const placedCodes = placed ? generatedMealCodes(placed, input.existing) : null;
      const knownCode = knownCodeOf(entry.key);
      const knownCodes = placedCodes ?? (isKept(entry.key) ? (input.existing[entry.key] ?? []) : knownCode ? [knownCode] : null);
      if (placed?.kind === "noMeal" || (!placed && habitsOf(entry.key).noMeal)) {
        dayComplete = false;
      } else if (knownCodes !== null) {
        const known = knownCodes.length > 0 ? sumCodes(knownCodes) : null;
        if (known) dayPartial = addNutrients(dayPartial, known);
        else dayComplete = false;
      } else if (dayLimitsActive) {
        laterOptions = eligibleOf(entry.day, entry.slot, entry.key).map((recipe) => nutrientsOf(recipe.code)).filter((value): value is DayNutrients => value !== null);
      }
    }
    const dayDeviation = (recipe: RecipeDetails) => {
      const own = nutrientsOf(recipe.code);
      return own ? bestDayDeviation(addNutrients(dayPartial, own), laterOptions, dayLimits, dayComplete) : Infinity;
    };
    const starchViolations = (recipe: RecipeDetails) =>
      advanced.starchInRow === "off" ? [] : starchRunViolations(starchesOf([recipe.code]), starchHistory, upcomingStarches, advanced.starchMax);
    const strictFilters: { label: string; keep: (recipe: RecipeDetails) => boolean }[] = [
      ...(advanced.repeatMode === "strict"
        ? [{
            label: `pas de recette planifiée il y a moins de ${advanced.repeatWeeks} sem.`,
            keep: (recipe: RecipeDetails) => (input.weeksSinceEaten[recipe.code] ?? Infinity) >= advanced.repeatWeeks,
          }]
        : []),
      ...(advanced.categoryInRow === "strict"
        ? [{
            label: "pas deux fois la même catégorie à la suite",
            keep: (recipe: RecipeDetails) => recipe.categoryId !== previousCategoryId && recipe.categoryId !== nextCategoryId,
          }]
        : []),
      ...(advanced.starchInRow === "strict"
        ? [{
            label: `pas plus de ${advanced.starchMax} repas de suite avec le même féculent`,
            keep: (recipe: RecipeDetails) => starchViolations(recipe).length === 0,
          }]
        : []),
      ...(dayLimitsActive && dayLimits.mode === "strict"
        ? [{
            label: `nutrition de la journée (${formatDayLimits(dayLimits)}${dayComplete ? "" : ", maximums seulement"})`,
            keep: (recipe: RecipeDetails) => dayDeviation(recipe) < 1e-9,
          }]
        : []),
      ...(!dayLimitsActive && advanced.kcalMode === "strict" && kcalTarget
        ? [{
            label: `kcal à ±${advanced.kcalTolerance} % de ${kcalTarget}`,
            keep: (recipe: RecipeDetails) => (kcalDeviation(input.macros[recipe.code]?.kcal, kcalTarget) ?? 0) <= advanced.kcalTolerance / 100,
          }]
        : []),
    ];
    const nextCode = knownCodeOf(sequence[index + 1]?.key);
    const adjacentMatch = (quota: (typeof quotas)[number]) =>
      [previousCode, nextCode].some((code) => code !== null && catalogue.recipes[code] !== undefined && matchesQuota(catalogue.recipes[code], quota, matcher));
    for (const quota of quotas.filter((item) => item.noConsecutive && item.strictness === "strict" && adjacentMatch(item))) {
      strictFilters.push({
        label: `pas 2 fois de suite : ${quotaLabel(quota, names)}`,
        keep: (recipe: RecipeDetails) => !matchesQuota(recipe, quota, matcher),
      });
    }
    const cappedQuotas = quotas.filter((quota) =>
      quota.max !== null
      && quota.strictness === "strict"
      && !forcedQuotaIds.get(key)?.has(quota.id)
      && countOf(quota.id) + forcedAfter(quota.id, blockKey, index) >= quota.max,
    );
    const quotaEligible = eligibleOf(day, slot, key).filter((recipe) => cappedQuotas.every((quota) => !matchesQuota(recipe, quota, matcher)));
    const blockingFilter = strictFilters.find((_filter, position) =>
      quotaEligible.filter((recipe) => strictFilters.slice(0, position + 1).every((f) => f.keep(recipe))).length === 0,
    );
    const allEligible = quotaEligible.filter((recipe) => strictFilters.every((filter) => filter.keep(recipe)));
    const requiredPool = pendingFood && required.has(pendingFood)
      ? allEligible.filter((recipe) => foodsOf(recipe.code).has(pendingFood))
      : [];
    const foodEligible = requiredPool.length > 0 ? requiredPool : allEligible;
    const isMissing = (quota: (typeof quotas)[number]) => countOf(quota.id) < quotaMinFor(quota, dayCountOf(blockKey));
    const blockedByNeighbour = (quota: (typeof quotas)[number]) => quota.noConsecutive && quota.strictness === "strict" && adjacentMatch(quota);
    const assignedQuota = quotas.find((quota) => quota.id === quotaBySlot[key]);
    if (assignedQuota && isMissing(assignedQuota) && blockedByNeighbour(assignedQuota)) {
      const counterKey = quotaCounterKey(assignedQuota.id, blockKey);
      deferredQuotas.set(counterKey, (deferredQuotas.get(counterKey) ?? 0) + 1);
    }
    const deferredQuota = assignedQuota && !blockedByNeighbour(assignedQuota)
      ? null
      : quotas.find((quota) => (deferredQuotas.get(quotaCounterKey(quota.id, blockKey)) ?? 0) > 0 && isMissing(quota) && !blockedByNeighbour(quota));
    if (deferredQuota) {
      const counterKey = quotaCounterKey(deferredQuota.id, blockKey);
      deferredQuotas.set(counterKey, (deferredQuotas.get(counterKey) ?? 1) - 1);
    }
    const slotQuota = deferredQuota ?? (assignedQuota && !blockedByNeighbour(assignedQuota) ? assignedQuota : undefined);
    const pendingQuota = slotQuota && isMissing(slotQuota) ? slotQuota : null;
    const pendingFoods = pendingQuota ? (countedFoods.get(quotaCounterKey(pendingQuota.id, blockKey)) ?? emptyFoods) : emptyFoods;
    const quotaPool = pendingQuota && pendingQuota.strictness === "strict"
      ? foodEligible.filter((recipe) => countsForQuota(recipe, pendingQuota, matcher, pendingFoods))
      : [];
    const eligible = quotaPool.length > 0 ? quotaPool : foodEligible;
    const scope = scopeToRepertoire(eligible, repertoire, discoverySlots.has(key), used);
    const fresh = scope.pool.filter((recipe) => !used.has(recipe.code));
    const pool = fresh.length > 0 ? fresh : scope.pool;
    const context = {
      catalogue,
      macros: input.macros,
      kcalTarget: input.kcalTarget,
      weeksSinceEaten: input.weeksSinceEaten,
      season: settings.season,
      month: day.month,
      slot,
      previousCategoryId,
      nextCategoryId,
      sameDayCategoryIds,
      preferredFoods: settings.preferredFoods,
      bonusFoodId: pendingFood,
      foodsOf: (code: string) => foodsOf(code),
      habits,
      matcher,
      names,
      advanced,
      favoriteCodes,
      bonusFavoriteCode: favoriteBySlot[key] ?? null,
      dayLimitsActive,
      dayNutritionAdjust: (recipe: RecipeDetails) => {
        if (!dayLimitsActive) return { score: 0, reasons: [] };
        const own = nutrientsOf(recipe.code);
        if (!own) return { score: -2 * DAY_NUTRITION_SCORE_CAP, reasons: [{ kind: "kcal", label: "Pas de valeurs nutritionnelles" } satisfies MealReason] };
        const deviation = dayDeviation(recipe);
        const score = dayLimits.mode === "preferred" ? -Math.min(DAY_NUTRITION_SCORE_CAP, deviation * 60) : 0;
        if (laterOptions !== null) return { score, reasons: [] };
        const total = addNutrients(dayPartial, own);
        const out = nutrientsOutOfLimits(total, dayLimits, dayComplete);
        const label = `Journée : ${formatNutrients(total)}${out.length > 0 ? " (hors limites)" : ""}`;
        return { score, reasons: [{ kind: "kcal", label } satisfies MealReason] };
      },
      starchAdjust: (recipe: RecipeDetails) => {
        if (advanced.starchInRow !== "preferred") return { score: 0, reasons: [] };
        const repeated = starchViolations(recipe);
        if (repeated.length === 0) return { score: 0, reasons: [] };
        const label = `Même féculent plus de ${advanced.starchMax} fois de suite : ${repeated.map((id) => catalogue.foods[id]?.name ?? id).join(", ")}`;
        return { score: -STARCH_SCORE, reasons: [{ kind: "repeat", label } satisfies MealReason] };
      },
      quotaAdjust: (recipe: RecipeDetails) => quotaScore(recipe, quotas, pendingQuota?.id ?? null, countOf, adjacentMatch, matcher, names),
    };
    const choice = chooseRecipe(pool, (recipe) => scoreCandidate(recipe, context), random);

    if (!choice) {
      const strict = [...habits.mandatory, ...habits.forbidden];
      const strictLabel = strict.map((rule) => habitLabel(rule, names)).join(" + ");
      const cappedLabel = cappedQuotas.map((quota) => quotaLabel(quota, names)).join(" + ");
      if (strict.length === 0 && cappedQuotas.length > 0) {
        warnings.push(`${formatSourceDayFull(day.date)}, ${GENERATED_SLOT_LABELS[slot].toLowerCase()} : aucune recette possible sans dépasser ${cappedLabel}.`);
      }
      if (strict.length === 0 && cappedQuotas.length === 0 && blockingFilter && quotaEligible.length > 0) {
        warnings.push(`${formatSourceDayFull(day.date)}, ${GENERATED_SLOT_LABELS[slot].toLowerCase()} : aucune recette ne respecte le réglage strict « ${blockingFilter.label} ».`);
      }
      const label = strict.length > 0
        ? `Aucune recette ne respecte les habitudes : ${strictLabel}`
        : blockingFilter && quotaEligible.length > 0
          ? `Aucune recette ne respecte : ${blockingFilter.label}`
          : cappedQuotas.length > 0
          ? `Aucune recette possible sans dépasser : ${cappedLabel}`
          : (input.rejected[key] ?? []).length > 0
          ? "Aucune autre recette ne respecte les filtres"
          : "Aucune recette ne respecte les filtres";
      if (strict.length > 0) {
        warnings.push(`${formatSourceDayFull(day.date)}, ${GENERATED_SLOT_LABELS[slot].toLowerCase()} : aucune recette ne respecte les habitudes ${strictLabel}.`);
      }
      place({ key, day, slot, kind: "empty", dessertCodes: [], reasons: [{ kind: "empty", label }] }, null);
      continue;
    }

    used.add(choice.recipe.code);
    const scopeReasons = scope.reason ? [scope.reason] : [];
    const reasons = fresh.length > 0
      ? [...scopeReasons, ...choice.reasons]
      : [{ kind: "repeat", label: "Répétée faute d'autre recette" } satisfies MealReason, ...scopeReasons, ...choice.reasons];
    place({ key, day, slot, kind: "recipe", recipeCode: choice.recipe.code, locked: false, dessertCodes: [], reasons }, choice.recipe.categoryId);
  }
  const dessertPool = dessertCandidates(catalogue, settings.excludedFoodIds, settings.bannedRecipeCodes);
  const lastDesserts = new Map<string, Set<string>>();
  const missingDessertWarnings = new Set<string>();
  for (const meal of meals) {
    const fixed = fixedOf(meal.key);
    if (fixed) {
      meal.dessertCodes = [...fixed.dessertCodes];
      lastDesserts.set(meal.slot, new Set(meal.dessertCodes));
      continue;
    }
    const rule = meal.kind === "noMeal" || (input.existingDesserts[meal.key]?.length ?? 0) > 0 ? null : dessertRuleFor(settings.dessertRules, meal.day.day, meal.slot);
    if (!rule) continue;
    const pool = seasonalDessertPool(dessertPool, meal.day.month, settings.season, catalogue);
    const avoid = new Set(lastDesserts.get(meal.slot) ?? []);
    const chosen: string[] = [];
    for (const item of rule.items) {
      const code = pickDessert(item, pool.filter((recipe) => !chosen.includes(recipe.code)), avoid, matcher, random);
      if (code && catalogue.recipes[code] && !chosen.includes(code)) chosen.push(code);
      else missingDessertWarnings.add(`Aucun dessert possible pour « ${dessertPickLabel(item, names)} » certains jours (filtres, saison ou recette introuvable).`);
    }
    meal.dessertCodes = chosen;
    lastDesserts.set(meal.slot, new Set(chosen));
  }
  warnings.push(...missingDessertWarnings);
  for (const quota of quotas.filter((item) => item.strictness === "strict")) {
    for (const block of quotaBlocks) {
      const count = counts.get(quotaCounterKey(quota.id, block.blockKey)) ?? 0;
      const target = quotaMinFor(quota, block.dayCount);
      if (quota.min !== null && count < target) {
        warnings.push(`${block.label} : ${quotaLabel(quota, names)} non atteint (${count} sur ${target}).`);
      }
      if (quota.max !== null && count > quota.max) {
        warnings.push(`${block.label} : ${quotaLabel(quota, names)} dépassé (${count}) à cause des repas déjà prévus, gardés ou des habitudes.`);
      }
    }
  }
  for (const foodId of required) {
    if (covered.has(foodId)) continue;
    const name = catalogue.foods[foodId]?.name ?? foodId;
    warnings.push(`« ${name} » n'a pas pu être utilisé : aucune recette compatible avec les filtres sur les créneaux libres.`);
  }
  return { meals, warnings };
}
