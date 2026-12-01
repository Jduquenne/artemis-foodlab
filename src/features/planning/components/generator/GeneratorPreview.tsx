import { useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { AdvancedSettings, GeneratedMeal, GeneratedSlotType, PeriodDay, RelaxedFilter, RuleCheck } from "../../../../core/domain/menuGenerator";
import { generatedRecipeCode } from "../../../../core/logic/menuGenerator/generatedMealLogic";
import { dayKcalSummary, mealsByKey, previewWeeks } from "../../../../core/logic/menuGenerator/menuPreviewLogic";
import { useActiveProfile } from "../../../../shared/hooks/useActiveProfile";
import { useRecipeMetricsSnapshot, useRecipesSnapshot } from "../../../../shared/hooks/useCatalogueSnapshot";
import { ChoicePills } from "./ChoicePills";
import { GeneratedMealDetail } from "./GeneratedMealDetail";
import { GeneratorDayList } from "./GeneratorDayList";
import { GeneratorWeekGrid } from "./GeneratorWeekGrid";
import { RuleReport } from "./RuleReport";

export interface GeneratorPreviewProps {
  days: PeriodDay[];
  slots: GeneratedSlotType[];
  meals: GeneratedMeal[];
  existing: Record<string, string[]>;
  warnings: string[];
  checks: RuleCheck[];
  runId: number;
  advanced: AdvancedSettings;
  onToggleLock: (key: string) => void;
  onRegenerate: (key: string) => void;
  onRelax: (key: string, filter: RelaxedFilter) => void;
}

export const GeneratorPreview = ({ days, slots, meals, existing, warnings, checks, runId, advanced, onToggleLock, onRegenerate, onRelax }: GeneratorPreviewProps) => {
  const recipes = useRecipesSnapshot();
  const { macros } = useRecipeMetricsSnapshot();
  const kcalTarget = useActiveProfile()?.kcalTarget ?? null;
  const weeks = useMemo(() => previewWeeks(days), [days]);
  const byKey = useMemo(() => mealsByKey(meals), [meals]);
  const [chosenWeek, setChosenWeek] = useState(weeks[0]?.key ?? "");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const week = weeks.find((w) => w.key === chosenWeek) ?? weeks[0];
  const recipeNameOf = (code: string | null) => (code ? (recipes[code]?.name ?? code) : null);
  const selected = selectedKey ? (byKey[selectedKey] ?? null) : null;
  const kcalOf = (date: string) => dayKcalSummary(date, slots, byKey, existing, macros, kcalTarget, advanced);

  if (!week) return null;

  const gridProps = {
    week,
    slots,
    meals: byKey,
    recipeNameOf,
    kcalOf,
    selectedKey,
    onSelect: setSelectedKey,
    onToggleLock,
    onRegenerate,
  };

  return (
    <div className="h-full min-h-0 flex flex-col gap-3">
      <RuleReport key={runId} checks={checks} />
      {warnings.length > 0 && (
        <ul className="shrink-0 flex flex-col gap-1 rounded-xl bg-amber-50 dark:bg-amber-900/20 px-3 py-2">
          {warnings.map((warning) => (
            <li key={warning} className="flex items-start gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400">
              <AlertTriangle size={12} className="mt-0.5 shrink-0" />
              {warning}
            </li>
          ))}
        </ul>
      )}
      {weeks.length > 1 && (
        <div className="shrink-0">
          <ChoicePills
            options={weeks.map((w) => ({ id: w.key, label: w.label }))}
            isActive={(id) => id === week.key}
            onToggle={setChosenWeek}
          />
        </div>
      )}
      <div className="hidden sm:block flex-1 min-h-0">
        <GeneratorWeekGrid {...gridProps} />
      </div>
      <div className="sm:hidden">
        <GeneratorDayList key={week.key} {...gridProps} />
      </div>
      <div className="shrink-0 min-h-16 rounded-xl bg-muted px-3 py-2">
        <GeneratedMealDetail
          meal={selected}
          recipeName={recipeNameOf(selected ? generatedRecipeCode(selected) : null)}
          dessertNames={(selected?.dessertCodes ?? []).map((code) => recipeNameOf(code) ?? code)}
          onRelax={onRelax}
        />
      </div>
    </div>
  );
};
