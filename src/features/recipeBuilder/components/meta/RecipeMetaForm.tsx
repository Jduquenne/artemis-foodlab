import { useState } from "react";
import { Maximize2 } from "lucide-react";
import { MealType, RecipeKind } from "../../../../core/domain/recipe";
import { MEAL_TYPE_LABELS, RECIPE_KIND_LABELS } from "../../../../core/domain/recipeLabels";
import { RecipeBuilderState } from "../../../../core/domain/recipeBuilderTypes";
import { useCategoriesSnapshot, useRecipesSnapshot } from "../../../../shared/hooks/useCatalogueSnapshot";
import { CATEGORY_PREFIX, buildRecipeId, suggestNextRecipeNumber } from "../../../../core/logic/recipeBuilder/recipeCodeLogic";
import { useBuilderSourceRecipe } from "../../../../shared/hooks/useBuilderSourceRecipe";
import { isCategoryUnlocked, registerUnlockClick } from "../../../../core/logic/recipeBuilder/recipeCategoryChangeLogic";
import { categoryLabel } from "../../../../core/logic/recipe/categoryLogic";
import { isRecipeCategory, supportsCookedWeight } from "../../../../core/domain/recipePredicates";
import { InstructionsModal } from "./InstructionsModal";
import { IndustrialEquivalentField } from "./IndustrialEquivalentField";
import { CategoryChangeModal } from "./CategoryChangeModal";
import { DecimalInput } from "../../../../shared/components/ui/DecimalInput";
import { cookedWeightPerPortion } from "../../../../core/logic/recipe/cookedWeightLogic";
import { roundTo } from "../../../../core/utils/numberUtils";

export interface RecipeMetaFormProps {
  state: RecipeBuilderState;
  onChange: (patch: Partial<RecipeBuilderState>) => void;
}

const labelClass = "block text-[10px] font-black text-slate-400 uppercase tracking-wide mb-1";
const inputClass =
  "w-full px-3 py-2 bg-surface border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-400";

const chipClass = (active: boolean) =>
  `flex-1 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
    active
      ? "bg-orange-500 text-white border-orange-500"
      : "bg-surface text-slate-500 border-slate-200 hover:border-orange-300"
  }`;

export const RecipeMetaForm = ({ state, onChange }: RecipeMetaFormProps) => {
  const [instructionsOpen, setInstructionsOpen] = useState(false);
  const instructions = state.instructions ?? [];
  const hasCategory = isRecipeCategory({ id: state.categoryId }) && Boolean(state.categoryId);
  const prefix = CATEGORY_PREFIX[state.categoryId] ?? state.categoryId.toUpperCase();
  const computedId = buildRecipeId(state.categoryId, state.recipeNumber);
  const isBase = state.kind === RecipeKind.BASE;
  const cookedPerPortion = state.cookedWeightGrams === null ? null : cookedWeightPerPortion({ cookedWeightGrams: state.cookedWeightGrams, defaultPortions: state.defaultPortions });
  const recipes = useRecipesSnapshot();
  const categories = useCategoriesSnapshot();
  const source = useBuilderSourceRecipe(state);
  const isExisting = Boolean(source);
  const [unlockClicks, setUnlockClicks] = useState<number[]>([]);
  const [categoryChangeOpen, setCategoryChangeOpen] = useState(false);

  const handleLockedCategoryClick = () => {
    const next = registerUnlockClick(unlockClicks, Date.now());
    setUnlockClicks(isCategoryUnlocked(next) ? [] : next);
    if (isCategoryUnlocked(next)) setCategoryChangeOpen(true);
  };

  const changeCategory = (categoryId: string) => {
    onChange({ categoryId, recipeNumber: suggestNextRecipeNumber(Object.keys(recipes), categoryId) });
  };

  const toggleMealType = (type: MealType) => {
    const next = state.mealTypes.includes(type)
      ? state.mealTypes.filter((t) => t !== type)
      : [...state.mealTypes, type];
    onChange({ mealTypes: next });
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-2 items-end">
        <div className="flex-1 min-w-0">
          <label className={labelClass}>Nom</label>
          <input
            type="text"
            value={state.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="Nom de la recette…"
            className={inputClass}
          />
        </div>
        <div className="w-16 shrink-0">
          <label className={labelClass}>Portions</label>
          <DecimalInput
            integer
            min={1}
            value={state.defaultPortions}
            onValueChange={(v) => onChange({ defaultPortions: v ?? 1 })}
            className={`${inputClass} text-center px-1`}
          />
        </div>
      </div>

      <div className="flex gap-2 items-end">
        <div className="flex-1 min-w-0">
          <label className={labelClass}>Catégorie</label>
          {isExisting ? (
            <button type="button" onClick={handleLockedCategoryClick} className={`${inputClass} opacity-60 text-left truncate cursor-default select-none`}>
              {categoryLabel(categories, state.categoryId)}
            </button>
          ) : (
            <select value={hasCategory ? state.categoryId : ""} onChange={(e) => changeCategory(e.target.value)} className={inputClass}>
              {!hasCategory && (
                <option value="" disabled>
                  À définir
                </option>
              )}
              {categories.filter(isRecipeCategory).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          {categoryChangeOpen && source?.apiId && state.sourceCode && (
            <CategoryChangeModal
              apiId={source.apiId}
              sourceCode={state.sourceCode}
              recipeName={source.name}
              currentCategoryId={source.categoryId}
              onClose={() => setCategoryChangeOpen(false)}
            />
          )}
        </div>
        <div className="shrink-0">
          <label className={labelClass}>N°</label>
          <div className="flex items-center gap-1.5 px-2 border border-slate-200 rounded-xl bg-surface focus-within:border-orange-400 focus-within:ring-1 focus-within:ring-orange-400">
            <span className="text-xs font-mono font-bold text-slate-400">{hasCategory ? `${prefix}_` : "—"}</span>
            <DecimalInput
              integer
              min={1}
              value={state.recipeNumber ? Number(state.recipeNumber) : null}
              disabled={isExisting || !hasCategory}
              onValueChange={(v) => onChange({ recipeNumber: v === null ? "" : String(v) })}
              placeholder="16"
              className="w-12 py-2 bg-transparent text-sm text-slate-800 font-mono placeholder-slate-400 focus:outline-none text-center"
            />
          </div>
        </div>
      </div>
      {hasCategory && state.recipeNumber && (
        <div className="flex items-center gap-2 -mt-1.5">
          <span className="text-[10px] text-slate-400 uppercase tracking-wide">ID</span>
          <span className="px-2 py-0.5 bg-orange-100 dark:bg-orange-900/30 text-orange-700 dark:text-orange-400 text-xs font-mono font-bold rounded-lg">
            {computedId}
          </span>
          {isExisting && <span className="text-[10px] text-slate-400">recette existante, identifiant figé</span>}
        </div>
      )}

      <div>
        <label className={labelClass}>Type</label>
        <div className="flex gap-1.5">
          {Object.values(RecipeKind).map((k) => (
            <button key={k} type="button" onClick={() => onChange({ kind: k })} className={chipClass(state.kind === k)}>
              {RECIPE_KIND_LABELS[k]}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className={labelClass}>Options</label>
        <div className="flex gap-1.5">
          {!isBase && (
            <button
              type="button"
              onClick={() => onChange({ isDessert: !state.isDessert })}
              className={chipClass(state.isDessert)}
            >
              Dessert
            </button>
          )}
          <button
            type="button"
            onClick={() => onChange({ batchCooking: !state.batchCooking })}
            className={chipClass(state.batchCooking)}
          >
            Batch
          </button>
          {state.kind === RecipeKind.DISH && (
            <button
              type="button"
              onClick={() => onChange({ wholeBatchOnly: !state.wholeBatchOnly })}
              title="Recette à faire en entier : les courses comptent des fournées complètes"
              className={chipClass(state.wholeBatchOnly)}
            >
              En entier
            </button>
          )}
          <button
            type="button"
            onClick={() => onChange({ isFromBook: !state.isFromBook })}
            className={chipClass(state.isFromBook)}
          >
            Livre
          </button>
        </div>
      </div>

      {state.kind === RecipeKind.DISH && (
        <div>
          <label className={labelClass}>Portions par personne</label>
          <DecimalInput
            min={0}
            value={state.portionsPerPerson ?? 1}
            onValueChange={(portionsPerPerson) => onChange({ portionsPerPerson })}
            placeholder="1"
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Portion de référence d&apos;une personne (ex. 4 si la recette compte une portion par pancake et qu&apos;on en mange 4). Sert au total calorique du jour, au journal et aux courses.
          </p>
        </div>
      )}

      {supportsCookedWeight({ categoryId: state.categoryId }) && (
        <div>
          <label className={labelClass}>Poids cuit (g)</label>
          <DecimalInput
            min={0}
            value={state.cookedWeightGrams ?? null}
            onValueChange={(cookedWeightGrams) => onChange({ cookedWeightGrams })}
            placeholder="Optionnel"
            className={inputClass}
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Poids de la recette finie, après cuisson (le pain pèse moins que sa pâte). Permet de saisir des grammes mangés au journal.
            {cookedPerPortion !== null && ` Soit environ ${roundTo(cookedPerPortion, 1)} g par portion.`}
          </p>
        </div>
      )}

      {isBase && (
        <IndustrialEquivalentField
          value={state.industrialEquivalent}
          onChange={(industrialEquivalent) => onChange({ industrialEquivalent })}
        />
      )}

      {!isBase && (
        <div>
          <label className={labelClass}>Types de repas</label>
          <div className="flex gap-1.5">
            {Object.values(MealType).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => toggleMealType(type)}
                className={chipClass(state.mealTypes.includes(type))}
              >
                {MEAL_TYPE_LABELS[type]}
              </button>
            ))}
          </div>
        </div>
      )}

      {state.isFromBook && (
        <div>
          <label className={labelClass}>Page du livre</label>
          <DecimalInput
            integer
            min={1}
            value={state.bookPage}
            onValueChange={(bookPage) => onChange({ bookPage })}
            placeholder="ex. 42"
            className={inputClass}
          />
        </div>
      )}

      {!state.isFromBook && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className={`${labelClass} mb-0`}>Instructions</label>
            <span className="text-[10px] text-slate-400 font-semibold">
              {instructions.length > 0 ? `${instructions.length} étape${instructions.length > 1 ? "s" : ""}` : "Aucune étape"}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setInstructionsOpen(true)}
            className={`${inputClass} flex items-center justify-between gap-2 text-left hover:border-orange-300 transition-colors`}
          >
            <span className="flex-1 min-w-0 truncate">
              {instructions[0] || <span className="text-slate-400 italic">Aucune instruction renseignée</span>}
            </span>
            <Maximize2 className="w-3.5 h-3.5 shrink-0 text-slate-400" />
          </button>

          {instructionsOpen && (
            <InstructionsModal
              instructions={instructions}
              onChange={(next) => onChange({ instructions: next })}
              onClose={() => setInstructionsOpen(false)}
            />
          )}
        </div>
      )}
    </div>
  );
};
