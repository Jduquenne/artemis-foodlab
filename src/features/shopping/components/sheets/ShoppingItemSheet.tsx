import { ReactNode } from 'react';
import { Link2Off, Loader2, Package, Pencil, Trash2 } from 'lucide-react';
import { RecipeToFix } from '../../../../core/logic/shopping/shoppingUnlinkedLogic';
import { LocatedFreezerBag } from '../../../../core/domain/freezer';
import { ConsolidatedIngredient, IngredientSource } from '../../../../core/domain/shopping';
import { groupAndSortSources } from '../../../../core/logic/shopping/shoppingRecipeCards';
import { shoppingItemSummary } from '../../../../core/logic/shopping/shoppingRowLabel';
import { usePendingKey } from '../../../../shared/hooks/usePendingKey';
import { SourceGroupRow } from '../SourceGroupRow';
import { FreezerBagsSection } from './FreezerBagsSection';
import { PlaceToggleRow } from './PlaceToggleRow';
import { Sheet } from '../../../../shared/components/ui/Sheet';

export interface ShoppingItemSheetProps {
    item: ConsolidatedIngredient;
    stock: number;
    sourceChecked: Set<string>;
    placeName: string | null;
    atPlace: boolean;
    freezerBags: LocatedFreezerBag[];
    selectedBagIds: string[];
    priceSection?: ReactNode;
    onToggleAtPlace: (key: string) => void;
    onToggleSource: (ingredientKey: string, sources: IngredientSource[], checked: boolean) => void;
    onToggleBag: (bagId: string) => void;
    onEditExtra: (extraId: string) => void;
    onDeleteExtra: (extraId: string) => Promise<boolean>;
    unlinked: boolean;
    recipesToFix: RecipeToFix[];
    onFixRecipe: ((code: string) => void) | null;
    onOpenStock: (() => void) | null;
    onClose: () => void;
}

export const ShoppingItemSheet = ({
    item,
    stock,
    sourceChecked,
    placeName,
    atPlace,
    freezerBags,
    selectedBagIds,
    priceSection,
    onToggleAtPlace,
    onToggleSource,
    onToggleBag,
    onEditExtra,
    onDeleteExtra,
    unlinked,
    recipesToFix,
    onFixRecipe,
    onOpenStock,
    onClose,
}: ShoppingItemSheetProps) => {
    const extraId = item.origin === 'extra' ? item.extraId : null;
    const deletePending = usePendingKey(`shopping-extra-delete:${extraId ?? ''}`);
    const groups = groupAndSortSources(item.sources);
    const canFlagPlace = !!placeName && (!!item.foodId || extraId !== null);

    return (
        <Sheet dismissable title={item.name} subtitle={shoppingItemSummary(item, stock, sourceChecked)} onClose={onClose}>
            {item.preparation && (
                <p className="text-sm text-slate-600">
                    <span className="font-semibold text-slate-400">Préparation :</span> {item.preparation}
                </p>
            )}
            {item.origin === 'meal' && item.toSpecify && (
                <p className="text-sm text-amber-600 bg-amber-50 dark:bg-amber-900/20 rounded-2xl px-3.5 py-2.5">
                    À préciser : l'aliment n'a pas été choisi pour ce repas.
                </p>
            )}
            {unlinked && (
                <div className="flex flex-col gap-2 text-sm text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-900/20 rounded-2xl px-3.5 py-2.5">
                    <p className="flex items-start gap-2">
                        <Link2Off className="w-4 h-4 mt-0.5 shrink-0" />
                        <span>Cet ingrédient n'est relié à aucun aliment du catalogue : pas de coche par repas, pas de stock ni de prix.</span>
                    </p>
                    {onFixRecipe && recipesToFix.map((recipe) => (
                        <button
                            key={recipe.code}
                            type="button"
                            onClick={() => onFixRecipe(recipe.code)}
                            className="self-start text-xs font-bold text-orange-600 hover:text-orange-700 underline underline-offset-2"
                        >
                            Corriger « {recipe.name} » dans le Recipe Builder
                        </button>
                    ))}
                </div>
            )}
            {onOpenStock && (
                <button
                    type="button"
                    onClick={onOpenStock}
                    className="flex items-center justify-center gap-2 py-3 rounded-2xl border border-slate-200 bg-surface text-slate-700 font-bold"
                >
                    <Package className="w-4 h-4" />
                    {stock > 0 ? "Modifier ce que j'ai déjà" : "J'en ai déjà…"}
                </button>
            )}
            {freezerBags.length > 0 && (
                <FreezerBagsSection bags={freezerBags} selectedBagIds={selectedBagIds} onToggleBag={onToggleBag} />
            )}
            {groups.length > 0 && (
                <section className="flex flex-col gap-1">
                    <h3 className="text-[11px] font-extrabold text-slate-400 uppercase tracking-widest">Pour quels repas · coche ce qui est déjà pris</h3>
                    {groups.map((group) => (
                        <SourceGroupRow
                            key={group[0]?.recipeId}
                            ingredientKey={item.key}
                            group={group}
                            sourceChecked={sourceChecked}
                            onToggleSource={onToggleSource}
                        />
                    ))}
                </section>
            )}
            {priceSection}
            {canFlagPlace && placeName && (
                <PlaceToggleRow itemKey={item.key} placeName={placeName} flagged={atPlace} onToggle={onToggleAtPlace} />
            )}
            {extraId !== null && (
                <div className="grid grid-cols-2 gap-2">
                    <button
                        type="button"
                        onClick={() => onEditExtra(extraId)}
                        className="flex items-center justify-center gap-2 py-3 rounded-2xl border border-slate-200 bg-surface text-slate-700 font-bold"
                    >
                        <Pencil className="w-4 h-4" />
                        Modifier
                    </button>
                    <button
                        type="button"
                        disabled={deletePending}
                        onClick={() => onDeleteExtra(extraId).then((deleted) => { if (deleted) onClose(); }, () => undefined)}
                        className="flex items-center justify-center gap-2 py-3 rounded-2xl border border-slate-200 bg-surface text-red-600 font-bold disabled:opacity-60"
                    >
                        {deletePending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                        Supprimer
                    </button>
                </div>
            )}
        </Sheet>
    );
};
