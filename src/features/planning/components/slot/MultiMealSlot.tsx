import { useState } from 'react';
import { Plus, Check, Users, Snowflake } from 'lucide-react';
import { PersonsEditor } from './PersonsEditor';
import { SlotPersonsBadge } from './SlotPersonsBadge';
import { useDraggable, useDroppable } from '@dnd-kit/core';
import { IS_TOUCH } from '../../../../shared/utils/deviceUtils';
import { hasRecipes as slotHasRecipes, isSlotFull, isDish, isBase, plannableRecipe } from '../../../../core/domain/recipePredicates';
import { MultiRecipeGrid } from './MultiRecipeGrid';
import { MultiSlotActions } from './MultiSlotActions';
import { RecipeMetaEditor } from './RecipeMetaEditor';
import { MealPhoto } from './MealPhoto';
import { usePendingKey } from '../../../../shared/hooks/usePendingKey';
import { usePlannableSnapshot, useRecipeMetricsSnapshot } from '../../../../shared/hooks/useCatalogueSnapshot';
import { useHasMealChoices } from '../../../../shared/hooks/useHasMealChoices';
import { defaultPersonsOf } from '../../../../core/logic/recipe/portionsPerPersonLogic';

export interface MultiMealSlotProps {
    label: string;
    icon: string;
    slotId: string;
    recipeIds: string[];
    onAdd: () => void;
    onRemoveRecipe: (recipeId: string) => void;
    onNavigateToRecipe: (recipeId: string) => void;
    isAddMode?: boolean;
    onAddToSlot?: () => void;
    onCopyRecipe?: (recipeId: string) => void;
    copyTargetState?: 'source' | 'selectable' | 'selected';
    onSelectAsTarget?: () => void;
    recipePersons?: Record<string, number>;
    recipeQuantities?: Record<string, number>;
    onSaveRecipeMeta?: (recipeId: string, persons: number, grams: number) => Promise<boolean>;
    batchRecipeIds?: Set<string>;
    persons?: number;
    isEditingPersons?: boolean;
    onOpenPersonsEditor?: () => void;
    onConfirmPersons?: (n: number) => void;
    onCancelPersons?: () => void;
    onChooseFood?: (recipeId: string) => void;
}

export const MultiMealSlot = ({
    label,
    icon,
    slotId,
    recipeIds,
    onAdd,
    onRemoveRecipe,
    onNavigateToRecipe,
    isAddMode,
    onAddToSlot,
    onCopyRecipe,
    copyTargetState,
    onSelectAsTarget,
    recipePersons,
    recipeQuantities,
    onSaveRecipeMeta,
    batchRecipeIds,
    persons,
    isEditingPersons,
    onOpenPersonsEditor,
    onConfirmPersons,
    onCancelPersons,
    onChooseFood,
}: MultiMealSlotProps) => {
    const plannable = usePlannableSnapshot();
    const { baseGrams } = useRecipeMetricsSnapshot();
    const [editingMetaId, setEditingMetaId] = useState<string | null>(null);
    const isMetaPending = usePendingKey(`planning-recipe-meta:${slotId}:${editingMetaId ?? ''}`);
    const editingRecipe = plannableRecipe(editingMetaId ? plannable[editingMetaId] : undefined);
    const editingIsDish = isDish(editingRecipe) || isBase(editingRecipe);
    const editingDefaultPersons = editingIsDish ? 1 : editingRecipe?.defaultPortions ?? 1;
    const editingDefaultGrams = editingMetaId ? Math.round(baseGrams[editingMetaId] ?? 0) : 0;
    const isPersonsPending = usePendingKey(`planning-persons:${slotId}`);
    const isSingleRemovePending = usePendingKey(`planning-recipe-remove:${slotId}:${recipeIds[0] ?? ''}`);

    const [firstId] = recipeIds;
    const isSingle = recipeIds.length === 1;
    const [firstRecipe] = isSingle ? recipeIds.map((id) => plannable[id]) : [];
    const singleHasPhoto = Boolean(firstRecipe?.assets?.mealPhoto);
    const singleHasRecipesPage = Boolean(firstRecipe?.assets?.mealPhoto || firstRecipe?.assets?.instructionsPhoto);
    const firstDetails = plannableRecipe(firstRecipe);
    const singleIsDish = isDish(firstDetails) || isBase(firstDetails);
    const singleHasFoodChoice = useHasMealChoices(firstId, undefined, !!firstId && (batchRecipeIds?.has(firstId) ?? false)) && isSingle;

    const hasRecipes = slotHasRecipes({ recipeIds });
    const isFull = isSlotFull({ recipeIds });
    const canAddMore = !isFull;
    const isTargetMode = copyTargetState === 'selectable' || copyTargetState === 'selected';

    const { setNodeRef: setDropRef, isOver } = useDroppable({ id: slotId });
    const { setNodeRef: setDragRef, listeners, attributes, isDragging } = useDraggable({
        id: slotId,
        disabled: !hasRecipes || IS_TOUCH || !!isAddMode || !!copyTargetState,
    });

    const setRef = (el: HTMLDivElement | null) => {
        setDropRef(el);
        setDragRef(el);
    };

    const borderClass = copyTargetState === 'selected'
        ? 'ring-2 ring-violet-500 border-violet-400 cursor-pointer'
        : copyTargetState === 'selectable'
            ? 'ring-2 ring-violet-300 border-violet-300 cursor-pointer'
            : copyTargetState === 'source'
                ? 'border-amber-300 ring-2 ring-amber-300'
                : isAddMode
                    ? isFull ? 'border-slate-200 opacity-50' : 'ring-2 ring-orange-400 border-orange-300 cursor-pointer'
                    : isDragging
                        ? 'opacity-30 border-slate-200'
                        : isOver
                            ? 'border-orange-400 bg-orange-50/40'
                            : hasRecipes
                                ? 'border-slate-200 shadow-sm hover:border-orange-200'
                                : 'border-dashed border-slate-200 hover:bg-orange-50/30';

    const handleClick = isTargetMode
        ? (e: React.MouseEvent) => { e.stopPropagation(); onSelectAsTarget?.(); }
        : isAddMode && !isFull
            ? onAddToSlot
            : undefined;

    const singleRecipeId = recipeIds.length === 1 ? recipeIds[0] : null;
    const singleBaseGrams = singleRecipeId ? (baseGrams[singleRecipeId] ?? 0) : 0;
    const singleCurrentGrams = singleRecipeId ? recipeQuantities?.[singleRecipeId] : undefined;
    const singleCurrentPersons = singleRecipeId ? recipePersons?.[singleRecipeId] : undefined;
    const singleIsCustom = singleCurrentPersons !== undefined || (!singleIsDish && singleCurrentGrams !== undefined);
    const singleMetaEditable = !!singleRecipeId && !!onSaveRecipeMeta && (singleIsDish || singleBaseGrams > 0 || singleCurrentPersons !== undefined);
    const showSingleBadge = !!singleRecipeId && !isAddMode && !copyTargetState && !!onSaveRecipeMeta && !isEditingPersons && (singleIsDish || singleBaseGrams > 0 || singleCurrentPersons !== undefined);

    const inFreezer = isSingle && !!firstId && (batchRecipeIds?.has(firstId) ?? false);
    const displayPersons = persons ?? defaultPersonsOf(firstDetails);
    const isPersonsCustom = persons !== undefined;
    const showPersonsBadge = hasRecipes && !isAddMode && !copyTargetState && !editingMetaId && !isEditingPersons && displayPersons !== undefined && !!onOpenPersonsEditor;

    return (
        <div
            ref={setRef}
            className={`relative w-full h-full group ${isAddMode && isFull ? 'pointer-events-none' : ''}`}
            onClick={handleClick}
        >
            <div className={`relative w-full h-full rounded-xl border-2 transition-all overflow-hidden bg-surface ${borderClass}`}>

                {!hasRecipes && (
                    <>
                        <button
                            onClick={isTargetMode ? undefined : onAdd}
                            className="w-full h-full flex flex-col items-center justify-center gap-1 opacity-40 hover:opacity-70 transition-opacity"
                        >
                            <span className="text-lg">{icon}</span>
                            <span className="text-[12px] font-black uppercase tracking-tighter">{label}</span>
                        </button>
                        <div className="absolute bottom-1 right-1 p-1.5 bg-surface-raised/90 text-orange-500 rounded-lg border border-slate-200 pointer-events-none">
                            <Plus size={14} />
                        </div>
                    </>
                )}

                {recipeIds.length === 1 && (
                    <button
                        onClick={!isTargetMode && singleHasRecipesPage && isSingle && firstId ? () => onNavigateToRecipe(firstId) : undefined}
                        className={`w-full h-full ${!singleHasRecipesPage || isTargetMode ? 'cursor-default' : ''}`}
                    >
                        {singleHasPhoto && firstRecipe && (
                            <div className="relative w-full h-full">
                                <MealPhoto asset={firstRecipe.assets.mealPhoto} name={firstRecipe.name} />
                            </div>
                        )}
                    </button>
                )}

                {recipeIds.length >= 2 && (
                    <MultiRecipeGrid
                        slotId={slotId}
                        recipeIds={recipeIds}
                        canAddMore={canAddMore}
                        isTargetMode={isTargetMode}
                        isAddMode={isAddMode}
                        copyTargetState={copyTargetState}
                        onNavigateToRecipe={onNavigateToRecipe}
                        onRemoveRecipe={onRemoveRecipe}
                        onCopyRecipe={onCopyRecipe}
                        onAdd={onAdd}
                        recipePersons={recipePersons}
                        recipeQuantities={recipeQuantities}
                        onEditMeta={onSaveRecipeMeta ? (rid) => setEditingMetaId(rid) : undefined}
                        onChooseFood={onChooseFood}
                        batchRecipeIds={batchRecipeIds}
                    />
                )}

                {copyTargetState === 'selected' && (
                    <div className="absolute inset-0 z-20 flex items-center justify-center bg-violet-500/10 pointer-events-none">
                        <div className="bg-violet-500 rounded-full p-1.5 shadow-lg">
                            <Check size={14} className="text-white" />
                        </div>
                    </div>
                )}
            </div>

            {hasRecipes && !isAddMode && !copyTargetState && !editingMetaId && !showSingleBadge && (inFreezer || showPersonsBadge) && (
                <div className="absolute top-1 right-1 z-20 flex items-center gap-1">
                    {inFreezer && (
                        <div className="p-1 bg-cyan-500/80 text-white rounded-lg shadow-sm pointer-events-none">
                            <Snowflake size={10} />
                        </div>
                    )}
                    {showPersonsBadge && displayPersons !== undefined && onOpenPersonsEditor && (
                        <SlotPersonsBadge
                            persons={displayPersons}
                            isCustom={isPersonsCustom}
                            isAnyEditing={false}
                            onEdit={onOpenPersonsEditor}
                        />
                    )}
                </div>
            )}

            {showSingleBadge && !editingMetaId && (
                <button
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => { e.stopPropagation(); setEditingMetaId(singleRecipeId); }}
                    className={`absolute top-1 right-1 z-30 flex items-center gap-1 text-[10px] font-black px-1.5 py-0.5 rounded-lg shadow ${singleIsCustom ? 'bg-orange-500 text-white' : 'bg-black/30 text-white'}`}
                >
                    {singleIsDish ? (
                        <span className="flex items-center gap-0.5"><Users size={9} />{singleCurrentPersons !== undefined ? `${singleCurrentPersons}p` : ''}</span>
                    ) : (
                        <>
                            {singleCurrentPersons !== undefined && (
                                <span className="flex items-center gap-0.5"><Users size={9} />{singleCurrentPersons} ·</span>
                            )}
                            {singleBaseGrams > 0 && <span>{singleCurrentGrams ?? Math.round(singleBaseGrams)}g</span>}
                        </>
                    )}
                </button>
            )}

            {hasRecipes && !isDragging && !isAddMode && !copyTargetState && !editingMetaId && (
                <MultiSlotActions
                    recipeIds={recipeIds}
                    canAddMore={canAddMore}
                    listeners={listeners}
                    attributes={attributes}
                    onCopyRecipe={onCopyRecipe}
                    onRemoveRecipe={onRemoveRecipe}
                    onAdd={onAdd}
                    onEditQuantity={singleMetaEditable && singleRecipeId
                        ? () => setEditingMetaId(singleRecipeId)
                        : displayPersons !== undefined ? onOpenPersonsEditor : undefined}
                    onChooseFood={singleHasFoodChoice ? onChooseFood : undefined}
                    removePending={isSingleRemovePending}
                />
            )}

            {isEditingPersons && onConfirmPersons && onCancelPersons && (
                <PersonsEditor
                    initialValue={persons ?? defaultPersonsOf(firstDetails) ?? 2}
                    defaultPortion={defaultPersonsOf(firstDetails)}
                    onConfirm={onConfirmPersons}
                    onCancel={onCancelPersons}
                    pending={isPersonsPending}
                />
            )}

            {editingMetaId && onSaveRecipeMeta && (
                <RecipeMetaEditor
                    initialPersons={recipePersons?.[editingMetaId] ?? editingDefaultPersons}
                    defaultPersons={editingDefaultPersons}
                    initialGrams={recipeQuantities?.[editingMetaId] ?? editingDefaultGrams}
                    defaultGrams={editingDefaultGrams}
                    isDish={editingIsDish}
                    pending={isMetaPending}
                    onConfirm={async (persons, grams) => {
                        if (await onSaveRecipeMeta(editingMetaId, persons, grams)) setEditingMetaId(null);
                    }}
                    onCancel={() => setEditingMetaId(null)}
                />
            )}
        </div>
    );
};
