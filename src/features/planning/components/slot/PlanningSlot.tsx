import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { slotFreezerRecipeIds } from "../../../../core/logic/freezer/frozenBatchLogic";
import { MealSlot } from "../../../../core/domain/planning";
import { SingleMealSlot } from "./SingleMealSlot";
import { MultiMealSlot } from "./MultiMealSlot";
import { MealSlotDef } from "../../../../core/domain/planningConfig";
import { SLOT_DISPLAY } from "../../slotDisplay";
import { SlotCopyProps } from "../../../../core/logic/planning/planningCopyLogic";
import { buildRecipeDetailUrl } from "../../../../core/logic/recipe/recipeScalingLogic";
import { plannedPortions } from "../../../../core/logic/recipe/portionsPerPersonLogic";
import { plannableRecipe } from "../../../../core/domain/recipePredicates";
import { usePlannableSnapshot } from "../../../../shared/hooks/useCatalogueSnapshot";
import { useAnyPendingKey } from "../../../../shared/hooks/useAnyPendingKey";
import { MealContext } from "../../../../core/logic/planning/mealContextLogic";

export interface PlanningSlotProps {
  mealType: MealSlotDef;
  slotId: string;
  savedMeal: MealSlot | undefined;
  defaultPersons: number | undefined;
  isEditingPersons: boolean;
  isDimmed: boolean;
  isAnyEditing: boolean;
  isSelectionMode: boolean;
  isAddMode: boolean;
  isCopyMode: boolean;
  copyProps: SlotCopyProps;
  onOpenPicker: () => void;
  onOpenDessertPicker: () => void;
  onDelete: () => void;
  onAddToSlot: () => void;
  onEditPersons: () => void;
  onConfirmPersons: (n: number) => void;
  onCancelPersons: () => void;
  onRemoveRecipe: (id: string) => void;
  onSaveRecipeMeta: (rid: string, p: number, g: number) => Promise<boolean>;
  onCopyRecipe: (id: string) => void;
  onCopyDessert: (id: string) => void;
  onRemoveDessert: (id: string) => void;
  onSetDessertPersons: (id: string, n: number) => Promise<boolean>;
  onSelectAsTarget: () => void;
  onChooseFood: (recipeId: string) => void;
  batchRecipeIds?: Set<string>;
}

export const PlanningSlot = ({
  mealType, slotId, savedMeal, defaultPersons,
  isEditingPersons, isDimmed,
  isAnyEditing, isSelectionMode, isAddMode, isCopyMode,
  copyProps,
  onOpenPicker, onOpenDessertPicker, onDelete, onAddToSlot,
  onEditPersons, onConfirmPersons, onCancelPersons,
  onRemoveRecipe, onSaveRecipeMeta,
  onCopyRecipe, onCopyDessert, onRemoveDessert, onSetDessertPersons, onSelectAsTarget,
  onChooseFood,
  batchRecipeIds,
}: PlanningSlotProps) => {
  const navigate = useNavigate();
  const plannable = usePlannableSnapshot();
  const recipeIds = savedMeal?.recipeIds ?? [];
  const slotPersons = savedMeal?.persons ?? defaultPersons;
  const mealContext = (persons: number | undefined): MealContext | undefined =>
    savedMeal ? { day: savedMeal.day, slot: mealType.id, persons: persons ?? null } : undefined;
  const blocked = isSelectionMode || isAddMode || isCopyMode;
  const freezerRecipeIds = slotFreezerRecipeIds(batchRecipeIds, savedMeal);
  const isWriting = useAnyPendingKey([`planning-add-to-slot:${slotId}`, `planning-move:${slotId}`]);

  return (
    <div className={`relative h-full w-full min-h-0 min-w-0 transition-opacity ${isDimmed ? "pointer-events-none opacity-30" : ""}`}>
      {mealType.multi ? (
        <MultiMealSlot
          label={SLOT_DISPLAY[mealType.id].label}
          icon={SLOT_DISPLAY[mealType.id].icon}
          slotId={slotId}
          recipeIds={recipeIds}
          onAdd={blocked ? () => {} : onOpenPicker}
          onRemoveRecipe={blocked ? () => {} : onRemoveRecipe}
          onNavigateToRecipe={isAddMode || isCopyMode ? () => {} : (rid) => navigate(buildRecipeDetailUrl(rid, plannedPortions(savedMeal?.recipePersons?.[rid] ?? slotPersons, plannableRecipe(plannable[rid])), mealContext(savedMeal?.recipePersons?.[rid] ?? slotPersons)))}
          isAddMode={isAddMode}
          onAddToSlot={isAddMode ? onAddToSlot : undefined}
          onCopyRecipe={!blocked ? onCopyRecipe : undefined}
          copyTargetState={copyProps.multiCopyTargetState}
          onSelectAsTarget={
            copyProps.multiCopyTargetState === "selectable" || copyProps.multiCopyTargetState === "selected"
              ? onSelectAsTarget
              : undefined
          }
          recipePersons={savedMeal?.recipePersons}
          recipeQuantities={savedMeal?.recipeQuantities}
          onSaveRecipeMeta={!blocked ? onSaveRecipeMeta : undefined}
          batchRecipeIds={freezerRecipeIds}
          persons={slotPersons}
          isEditingPersons={isEditingPersons}
          onOpenPersonsEditor={isAddMode || isCopyMode ? () => {} : onEditPersons}
          onConfirmPersons={onConfirmPersons}
          onCancelPersons={onCancelPersons}
          onChooseFood={!blocked ? onChooseFood : undefined}
        />
      ) : (
        <SingleMealSlot
          label={SLOT_DISPLAY[mealType.id].label}
          icon={SLOT_DISPLAY[mealType.id].icon}
          slotId={slotId}
          recipeIds={recipeIds}
          persons={slotPersons}
          isEditingPersons={isEditingPersons}
          isAnyEditing={isAnyEditing || isCopyMode}
          onNavigate={() => { if (recipeIds[0]) navigate(buildRecipeDetailUrl(recipeIds[0], plannedPortions(slotPersons, plannableRecipe(plannable[recipeIds[0]])), mealContext(slotPersons))); }}
          onOpenPicker={blocked ? () => {} : onOpenPicker}
          onModify={blocked ? () => {} : onOpenPicker}
          onDelete={blocked ? () => {} : onDelete}
          onOpenPersonsEditor={isAddMode || isCopyMode ? () => {} : onEditPersons}
          onConfirmPersons={onConfirmPersons}
          onCancelPersons={onCancelPersons}
          isAddMode={isAddMode}
          onAddToSlot={isAddMode ? onAddToSlot : undefined}
          hasDessert={mealType.hasDessert}
          dessertIds={savedMeal?.dessertIds ?? []}
          onAddDessert={blocked ? undefined : onOpenDessertPicker}
          onRemoveDessert={isCopyMode ? undefined : onRemoveDessert}
          onCopyDessert={!blocked ? onCopyDessert : undefined}
          onSetDessertPersons={!blocked ? onSetDessertPersons : undefined}
          recipePersons={savedMeal?.recipePersons}
          copySourceDessertId={copyProps.copySourceDessertId}
          dessertCopyTargetState={copyProps.dessertCopyTargetState}
          onSelectDessertAsTarget={copyProps.dessertCopyTargetState ? onSelectAsTarget : undefined}
          inFreezer={recipeIds[0] !== undefined && freezerRecipeIds.has(recipeIds[0])}
          freezerRecipeIds={freezerRecipeIds}
          foodChoices={savedMeal?.foodChoices}
          baseVersionChoices={savedMeal?.baseVersionChoices}
          onChooseFood={!blocked ? onChooseFood : undefined}
        />
      )}
      {isWriting && (
        <div className="absolute inset-0 z-40 flex items-center justify-center rounded-xl bg-black/20 pointer-events-none">
          <Loader2 size={20} className="text-white animate-spin" />
        </div>
      )}
    </div>
  );
};

