import { DISCOVERIES_PER_WEEK, DiscoveryLevel, MealReason, QUOTA_BLOCK_DAYS } from "../../domain/menuGenerator";
import { RecipeUsageItem } from "../../domain/planningUsage";
import { RecipeDetails } from "../../domain/recipe";
import { RandomSource, pickRandom } from "../../utils/randomUtils";
import { QuotaBlock } from "./quotaLogic";

export interface RepertoireScope {
  pool: RecipeDetails[];
  reason: MealReason | null;
}

const DISCOVERY_REASON: MealReason = { kind: "discovery", label: "Découverte : jamais planifiée chez toi" };

const NO_FIT_REASON: MealReason = { kind: "discovery", label: "Hors de ton répertoire : aucun de tes plats ne convient à ce repas" };

const ALL_USED_REASON: MealReason = { kind: "discovery", label: "Hors de ton répertoire : tes plats possibles ici sont déjà tous proposés sur la période" };

export function plannedCountsOf(usage: readonly RecipeUsageItem[]): Record<string, number> {
  return Object.fromEntries(usage.filter((item) => item.plannedCount > 0).map((item) => [item.code, item.plannedCount]));
}

export function repertoireOf(plannedCounts: Record<string, number>, favoriteCodes: readonly string[]): ReadonlySet<string> {
  return new Set([...Object.keys(plannedCounts), ...favoriteCodes]);
}

export function discoveriesFor(level: DiscoveryLevel, dayCount: number): number {
  return Math.round((DISCOVERIES_PER_WEEK[level] * Math.min(dayCount, QUOTA_BLOCK_DAYS)) / QUOTA_BLOCK_DAYS);
}

export function assignDiscoverySlots(
  blocks: readonly QuotaBlock[],
  level: DiscoveryLevel,
  repertoire: ReadonlySet<string>,
  taken: ReadonlySet<string>,
  random: RandomSource,
): Set<string> {
  const assigned = new Set<string>();
  if (repertoire.size === 0) return assigned;
  for (const block of blocks) {
    let options = block.slots.filter((slot) => !taken.has(slot.key) && slot.candidates.some((recipe) => !repertoire.has(recipe.code)));
    for (let count = discoveriesFor(level, block.dayCount); count > 0; count -= 1) {
      const picked = pickRandom(options, random);
      if (!picked) break;
      assigned.add(picked.key);
      const otherDays = options.filter((slot) => slot.date !== picked.date);
      options = otherDays.length > 0 ? otherDays : options.filter((slot) => slot.key !== picked.key);
    }
  }
  return assigned;
}

export function scopeToRepertoire(
  eligible: readonly RecipeDetails[],
  repertoire: ReadonlySet<string>,
  discoverySlot: boolean,
  used: ReadonlySet<string>,
): RepertoireScope {
  if (repertoire.size === 0) return { pool: [...eligible], reason: null };
  const inside = eligible.filter((recipe) => repertoire.has(recipe.code));
  const outside = eligible.filter((recipe) => !repertoire.has(recipe.code));
  const freshOutside = outside.filter((recipe) => !used.has(recipe.code));
  if (discoverySlot && freshOutside.length > 0) return { pool: freshOutside, reason: DISCOVERY_REASON };
  if (inside.some((recipe) => !used.has(recipe.code))) return { pool: inside, reason: null };
  if (freshOutside.length > 0) return { pool: freshOutside, reason: inside.length > 0 ? ALL_USED_REASON : NO_FIT_REASON };
  return inside.length > 0 ? { pool: inside, reason: null } : { pool: [...eligible], reason: outside.length > 0 ? NO_FIT_REASON : null };
}
