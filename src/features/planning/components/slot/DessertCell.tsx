import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, Copy, Users, Minus, Plus, Check, Loader2, Shuffle, Snowflake } from 'lucide-react';
import { useHasMealChoices } from '../../../../shared/hooks/useHasMealChoices';
import { ItemAction, ItemActionsMenu } from './ItemActionsMenu';
import { IS_TOUCH } from '../../../../shared/utils/deviceUtils';
import { MealPhoto } from './MealPhoto';
import { usePendingKey } from '../../../../shared/hooks/usePendingKey';
import { buildRecipeDetailUrl } from '../../../../core/logic/recipe/recipeScalingLogic';
import { plannedPortions } from '../../../../core/logic/recipe/portionsPerPersonLogic';
import { plannableRecipe } from '../../../../core/domain/recipePredicates';
import { usePlannableSnapshot } from '../../../../shared/hooks/useCatalogueSnapshot';

export interface DessertCellProps {
    slotId: string;
    recipeId: string;
    onRemove: () => void;
    isAddMode?: boolean;
    onCopy?: () => void;
    isCopySource?: boolean;
    hideActions?: boolean;
    persons?: number;
    isPersonsCustom?: boolean;
    onSetPersons?: (n: number) => Promise<boolean>;
    onChooseFood?: () => void;
    inFreezer: boolean;
}

export const DessertCell = ({ slotId, recipeId, onRemove, isAddMode, onCopy, isCopySource, hideActions, persons, isPersonsCustom, onSetPersons, onChooseFood, inFreezer }: DessertCellProps) => {
    const plannable = usePlannableSnapshot();
    const recipe = plannable[recipeId];
    const navigate = useNavigate();
    const [isEditingPersons, setIsEditingPersons] = useState(false);
    const [draft, setDraft] = useState(persons ?? 1);
    const removePending = usePendingKey(`planning-dessert-remove:${slotId}:${recipeId}`);
    const savingPersons = usePendingKey(`planning-dessert-persons:${slotId}:${recipeId}`);
    const hasFoodChoice = useHasMealChoices(recipeId, undefined, inFreezer);

    if (!recipe?.assets?.mealPhoto) return null;

    const hasRecipePage = Boolean(recipe.assets.mealPhoto || recipe.assets.instructionsPhoto);
    const canNavigate = hasRecipePage && !isAddMode && !hideActions && !isEditingPersons;

    const handleClick = () => {
        if (canNavigate) navigate(buildRecipeDetailUrl(recipeId, plannedPortions(persons, plannableRecipe(recipe))));
    };

    const openEditor = () => {
        setDraft(persons ?? 1);
        setIsEditingPersons(true);
    };

    const actions: ItemAction[] = [];
    if (!isAddMode && !hideActions && !isEditingPersons) {
        if (hasFoodChoice && onChooseFood) actions.push({ id: 'food-choice', label: 'Choix du repas', icon: Shuffle, onSelect: onChooseFood });
        if (onSetPersons) actions.push({ id: 'persons', label: 'Personnes', icon: Users, onSelect: openEditor });
        if (onCopy) actions.push({ id: 'copy', label: 'Copier', icon: Copy, onSelect: onCopy });
        actions.push({ id: 'remove', label: 'Retirer', icon: X, onSelect: onRemove, danger: true });
    }

    const confirmPersons = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (onSetPersons && await onSetPersons(draft)) setIsEditingPersons(false);
    };

    const cancelPersons = (e: React.MouseEvent) => {
        e.stopPropagation();
        setIsEditingPersons(false);
    };

    return (
        <div
            onClick={handleClick}
            className={`relative flex-1 min-h-0 rounded-lg overflow-hidden group ${isCopySource ? 'ring-2 ring-violet-500' : ''} ${canNavigate ? 'cursor-pointer' : ''}`}
        >
            <MealPhoto asset={recipe.assets.mealPhoto} name={recipe.name} showName={false} />

            <ItemActionsMenu actions={actions} pending={removePending} compact className="top-0.5 right-0.5" />

            {inFreezer && (
                <div className="absolute top-0.5 left-0.5 p-0.5 bg-cyan-500/80 text-white rounded z-10 shadow-sm pointer-events-none">
                    <Snowflake size={8} />
                </div>
            )}

            {!isAddMode && !hideActions && onSetPersons && !isEditingPersons && (
                <button
                    aria-label="Modifier le nombre de personnes"
                    onPointerDown={(e) => { e.stopPropagation(); openEditor(); }}
                    onClick={(e) => e.stopPropagation()}
                    className={`absolute bottom-0.5 left-0.5 flex items-center gap-0.5 text-[9px] font-black px-1 py-0.5 rounded-md z-10 shadow transition-opacity ${isPersonsCustom ? 'bg-orange-500 text-white' : 'bg-black/40 text-white'} ${IS_TOUCH ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                >
                    <Users size={8} />
                    {persons ?? 1}
                </button>
            )}

            {isEditingPersons && (
                <div
                    className="absolute inset-0 z-20 bg-surface/95 rounded-lg flex flex-col items-center justify-center gap-1 px-1"
                    onPointerDown={(e) => e.stopPropagation()}
                >
                    <span className="text-[8px] font-black uppercase tracking-widest text-slate-500">Pers.</span>
                    <div className="flex items-center gap-0.5">
                        <button
                            onClick={(e) => { e.stopPropagation(); setDraft(v => Math.max(1, v - 1)); }}
                            disabled={savingPersons}
                            className="w-5 h-5 flex items-center justify-center rounded bg-muted text-slate-600 hover:bg-slate-200 disabled:opacity-50"
                        >
                            <Minus size={10} />
                        </button>
                        <span className="text-base font-black text-slate-900 w-6 text-center">{draft}</span>
                        <button
                            onClick={(e) => { e.stopPropagation(); setDraft(v => Math.min(10, v + 1)); }}
                            disabled={savingPersons}
                            className="w-5 h-5 flex items-center justify-center rounded bg-muted text-slate-600 hover:bg-slate-200 disabled:opacity-50"
                        >
                            <Plus size={10} />
                        </button>
                    </div>
                    <div className="flex gap-1">
                        <button onClick={confirmPersons} disabled={savingPersons} className="p-1 bg-orange-500 text-white rounded-md disabled:opacity-60">
                            {savingPersons ? <Loader2 size={10} className="animate-spin" /> : <Check size={10} />}
                        </button>
                        <button onClick={cancelPersons} disabled={savingPersons} className="p-1 bg-strong text-slate-600 rounded-md disabled:opacity-60">
                            <X size={10} />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
