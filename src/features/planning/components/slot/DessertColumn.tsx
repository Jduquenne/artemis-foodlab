import { Plus, Check } from 'lucide-react';
import { DessertCell } from './DessertCell';
import { MAX_DESSERTS_PER_SLOT } from '../../../../core/domain/planningConfig';

export interface DessertColumnProps {
    slotId: string;
    dessertIds: string[];
    isAddMode?: boolean;
    dessertCopyTargetState?: 'selectable' | 'selected';
    copySourceDessertId?: string;
    onAddDessert?: () => void;
    onRemoveDessert?: (id: string) => void;
    onCopyDessert?: (id: string) => void;
    onSelectAsTarget?: () => void;
    recipePersons?: Record<string, number>;
    slotPersons?: number;
    onSetDessertPersons?: (id: string, n: number) => Promise<boolean>;
    onChooseFood?: (id: string) => void;
    freezerRecipeIds?: ReadonlySet<string>;
}

export const DessertColumn = ({
    slotId,
    dessertIds,
    isAddMode,
    dessertCopyTargetState,
    copySourceDessertId,
    onAddDessert,
    onRemoveDessert,
    onCopyDessert,
    onSelectAsTarget,
    recipePersons,
    slotPersons,
    onSetDessertPersons,
    onChooseFood,
    freezerRecipeIds,
}: DessertColumnProps) => {
    const isTargetMode = dessertCopyTargetState === 'selectable' || dessertCopyTargetState === 'selected';
    const addButtonShown = dessertIds.length < MAX_DESSERTS_PER_SLOT && !isAddMode && !isTargetMode && !!onAddDessert;
    const placeholderCount = Math.max(0, MAX_DESSERTS_PER_SLOT - dessertIds.length - (addButtonShown ? 1 : 0));

    return (
        <div
            className={`relative flex flex-row gap-1 w-full shrink-0 h-full ${isTargetMode ? 'cursor-pointer' : ''}`}
            onClick={isTargetMode ? (e) => { e.stopPropagation(); onSelectAsTarget?.(); } : undefined}
        >
            {dessertIds.map(rid => {
                const effectivePersons = recipePersons?.[rid] ?? slotPersons ?? 1;
                const isPersonsCustom = recipePersons?.[rid] !== undefined;
                return (
                    <DessertCell
                        key={rid}
                        slotId={slotId}
                        recipeId={rid}
                        onRemove={() => onRemoveDessert?.(rid)}
                        isAddMode={isAddMode}
                        onCopy={onCopyDessert ? () => onCopyDessert(rid) : undefined}
                        isCopySource={rid === copySourceDessertId}
                        hideActions={isTargetMode}
                        persons={effectivePersons}
                        isPersonsCustom={isPersonsCustom}
                        onSetPersons={onSetDessertPersons ? (n) => onSetDessertPersons(rid, n) : undefined}
                        onChooseFood={onChooseFood ? () => onChooseFood(rid) : undefined}
                        inFreezer={freezerRecipeIds?.has(rid) ?? false}
                    />
                );
            })}
            {addButtonShown && (
                <button
                    onClick={(e) => { e.stopPropagation(); onAddDessert?.(); }}
                    className="flex-1 min-h-0 rounded-lg border border-dashed border-slate-200 flex items-center justify-center hover:bg-orange-50 hover:border-orange-300 transition-colors"
                >
                    <Plus size={12} className="text-slate-400" />
                </button>
            )}
            {Array.from({ length: placeholderCount }).map((_, i) => (
                <div key={`ph-${i}`} className="flex-1 min-h-0 rounded-lg bg-muted/50" />
            ))}
            {isTargetMode && (
                <div className={`absolute inset-0 rounded-lg pointer-events-none flex items-center justify-center ${dessertCopyTargetState === 'selected'
                    ? 'ring-2 ring-violet-500 bg-violet-500/10'
                    : 'ring-2 ring-violet-300'
                }`}>
                    {dessertCopyTargetState === 'selected' && (
                        <div className="bg-violet-500 rounded-full p-1 shadow-lg">
                            <Check size={10} className="text-white" />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};
