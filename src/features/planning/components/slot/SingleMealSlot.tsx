import { Plus, Snowflake } from 'lucide-react';
import { PersonsEditor } from './PersonsEditor';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { IS_TOUCH } from '../../../../shared/utils/deviceUtils';
import { isOutdoor, plannableRecipe } from '../../../../core/domain/recipePredicates';
import { SlotPersonsBadge } from './SlotPersonsBadge';
import { SlotActions } from './SlotActions';
import { DessertColumn } from './DessertColumn';
import { MealPhoto } from './MealPhoto';
import { usePendingKey } from '../../../../shared/hooks/usePendingKey';
import { usePlannableSnapshot } from '../../../../shared/hooks/useCatalogueSnapshot';
import { useGroupIngredients } from '../../../../shared/hooks/useGroupIngredients';
import { useHasMealChoices } from '../../../../shared/hooks/useHasMealChoices';
import { defaultPersonsOf } from '../../../../core/logic/recipe/portionsPerPersonLogic';
import { useProfileStore } from '../../../../shared/store/useProfileStore';
import { foodChoiceStatus } from '../../../../core/logic/foodGroup/foodChoiceLogic';
import { FoodChoice } from '../../../../core/domain/foodGroup';
import { BaseVersionChoice } from '../../../../core/domain/baseVersion';
import { hasFrozenChoice } from '../../../../core/logic/baseVersion/baseVersionLogic';
import { FoodChoiceBadge } from './FoodChoiceBadge';

export interface SingleMealSlotProps {
    label: string;
    icon: string;
    slotId: string;
    recipeIds: string[];
    persons?: number;
    isEditingPersons: boolean;
    isAnyEditing: boolean;
    onNavigate: () => void;
    onOpenPicker: () => void;
    onModify?: () => void;
    onDelete?: () => void;
    onOpenPersonsEditor: () => void;
    onConfirmPersons: (n: number) => void;
    onCancelPersons: () => void;
    isAddMode?: boolean;
    onAddToSlot?: () => void;
    hasDessert?: boolean;
    dessertIds?: string[];
    onAddDessert?: () => void;
    onRemoveDessert?: (recipeId: string) => void;
    onCopyDessert?: (recipeId: string) => void;
    copySourceDessertId?: string;
    dessertCopyTargetState?: 'selectable' | 'selected';
    onSelectDessertAsTarget?: () => void;
    inFreezer?: boolean;
    freezerRecipeIds?: ReadonlySet<string>;
    recipePersons?: Record<string, number>;
    onSetDessertPersons?: (id: string, n: number) => Promise<boolean>;
    foodChoices?: Record<string, FoodChoice[]>;
    baseVersionChoices?: Record<string, BaseVersionChoice[]>;
    onChooseFood?: (recipeId: string) => void;
}

export const SingleMealSlot = ({
    label, icon, slotId, recipeIds, persons,
    isEditingPersons, isAnyEditing,
    onNavigate, onOpenPicker, onModify, onDelete,
    onOpenPersonsEditor, onConfirmPersons, onCancelPersons,
    isAddMode, onAddToSlot,
    hasDessert, dessertIds, onAddDessert, onRemoveDessert,
    onCopyDessert, copySourceDessertId, dessertCopyTargetState, onSelectDessertAsTarget,
    inFreezer, freezerRecipeIds, recipePersons, onSetDessertPersons,
    foodChoices, baseVersionChoices, onChooseFood,
}: SingleMealSlotProps) => {
    const plannable = usePlannableSnapshot();
    const firstId = recipeIds[0];
    const recipe = firstId ? plannable[firstId] : undefined;
    const hasPhoto = Boolean(recipe?.assets?.mealPhoto);
    const hasRecipesPage = Boolean(recipe?.assets?.mealPhoto || recipe?.assets?.instructionsPhoto);
    const defaultPortion = defaultPersonsOf(plannableRecipe(recipe));
    const isDeletePending = usePendingKey(`planning-slot-delete:${slotId}`);
    const isPersonsPending = usePendingKey(`planning-persons:${slotId}`);
    const groupIngredients = useGroupIngredients(firstId);
    const profiles = useProfileStore((s) => s.profiles);
    const choiceStatus = groupIngredients.length > 0 && firstId
        ? foodChoiceStatus(groupIngredients, profiles, foodChoices?.[firstId] ?? [])
        : null;
    const mainBaseVersions = firstId ? baseVersionChoices?.[firstId] : undefined;
    const hasMealChoices = useHasMealChoices(firstId, mainBaseVersions, Boolean(inFreezer));
    const showFreezer = Boolean(inFreezer) || hasFrozenChoice(mainBaseVersions);
    const chooseMainFood = hasMealChoices && firstId && onChooseFood ? () => onChooseFood(firstId) : undefined;

    const { setNodeRef: setDropRef, isOver } = useDroppable({ id: slotId });
    const { setNodeRef: setDragRef, listeners, attributes, isDragging } = useDraggable({
        id: slotId,
        disabled: recipeIds.length === 0 || isAnyEditing || IS_TOUCH || !!isAddMode,
    });

    const setRef = (el: HTMLDivElement | null) => {
        setDropRef(el);
        setDragRef(el);
    };

    const handleMainClick = () => {
        if (isAddMode) { onAddToSlot?.(); return; }
        if (isAnyEditing) return;
        if (hasPhoto) {
            if (hasRecipesPage) onNavigate();
        } else {
            onOpenPicker();
        }
    };

    const borderClass = isAddMode
        ? 'ring-2 ring-orange-400 border-orange-300 cursor-pointer'
        : isDragging
            ? 'opacity-30 border-slate-200'
            : isOver
                ? 'border-orange-400 bg-orange-50/40'
                : hasPhoto
                    ? 'border-slate-200 shadow-sm hover:border-orange-200'
                    : 'border-dashed border-slate-200 hover:bg-orange-50/30';

    const displayPersons = persons ?? defaultPortion;
    const isCustom = persons !== undefined;
    const showDessertColumn = hasDessert && !isOutdoor(recipe);

    const mainContent = (
        <>
            <button
                onClick={handleMainClick}
                className={`relative w-full h-full rounded-xl border-2 transition-all overflow-hidden bg-surface ${borderClass} ${hasPhoto && !hasRecipesPage ? 'cursor-default' : ''}`}
            >
                {recipe && hasPhoto ? (
                    <div className="relative w-full h-full">
                        <MealPhoto asset={recipe.assets.mealPhoto} name={recipe.name} />
                    </div>
                ) : (
                    <>
                        <div className="flex flex-col items-center justify-center gap-1 h-full w-full opacity-40">
                            <span className="text-2xl">{icon}</span>
                            <span className="text-[12px] font-black uppercase tracking-tighter">{label}</span>
                        </div>
                        <div className="absolute bottom-1 right-1 p-1.5 bg-surface-raised/90 text-orange-500 rounded-lg border border-slate-200">
                            <Plus size={14} />
                        </div>
                    </>
                )}
            </button>

            {hasPhoto && !isDragging && !isAddMode && (showFreezer || (!isEditingPersons && displayPersons !== undefined)) && (
                <div className="absolute top-1 right-1 z-20 flex items-center gap-1">
                    {showFreezer && (
                        <div className="p-1 bg-cyan-500/80 text-white rounded-lg shadow-sm pointer-events-none">
                            <Snowflake size={10} />
                        </div>
                    )}
                    {!isEditingPersons && displayPersons !== undefined && (
                        <SlotPersonsBadge
                            persons={displayPersons}
                            isCustom={isCustom}
                            isAnyEditing={isAnyEditing}
                            onEdit={onOpenPersonsEditor}
                        />
                    )}
                </div>
            )}

            {hasPhoto && !isDragging && !isEditingPersons && !isAddMode && (
                <SlotActions
                    listeners={listeners}
                    attributes={attributes}
                    onModify={onModify}
                    onEditPersons={displayPersons !== undefined && !isAnyEditing ? onOpenPersonsEditor : undefined}
                    onChooseFood={!isAnyEditing ? chooseMainFood : undefined}
                    onDelete={onDelete}
                    pending={isDeletePending}
                />
            )}

            {hasPhoto && !isDragging && !isEditingPersons && !isAddMode && !isAnyEditing && choiceStatus && chooseMainFood && (
                <FoodChoiceBadge status={choiceStatus} onOpen={chooseMainFood} />
            )}

            {isEditingPersons && (
                <PersonsEditor
                    initialValue={persons ?? defaultPortion ?? 2}
                    defaultPortion={defaultPortion}
                    onConfirm={onConfirmPersons}
                    onCancel={onCancelPersons}
                    pending={isPersonsPending}
                />
            )}
        </>
    );

    if (showDessertColumn) {
        return (
            <div ref={setRef} className="relative w-full h-full group flex flex-col gap-1">
                <div className="relative flex-2 min-h-0 h-full">
                    {mainContent}
                </div>
                <div className="flex-1 min-h-0">
                    <DessertColumn
                        slotId={slotId}
                        dessertIds={dessertIds ?? []}
                        isAddMode={isAddMode}
                        dessertCopyTargetState={dessertCopyTargetState}
                        copySourceDessertId={copySourceDessertId}
                        onAddDessert={onAddDessert}
                        onRemoveDessert={onRemoveDessert}
                        onCopyDessert={onCopyDessert}
                        onSelectAsTarget={onSelectDessertAsTarget}
                        recipePersons={recipePersons}
                        slotPersons={displayPersons}
                        onSetDessertPersons={onSetDessertPersons}
                        onChooseFood={onChooseFood}
                        freezerRecipeIds={freezerRecipeIds}
                    />
                </div>
            </div>
        );
    }

    return (
        <div ref={setRef} className="relative w-full h-full group">
            {mainContent}
        </div>
    );
};
