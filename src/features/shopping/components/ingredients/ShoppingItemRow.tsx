import { ChevronRight, Loader2, MapPin, Snowflake } from 'lucide-react';
import { ConsolidatedIngredient } from '../../../../core/domain/shopping';
import { shoppingRowQuantity } from '../../../../core/logic/shopping/shoppingRowLabel';
import { useAnyPendingKey } from '../../../../shared/hooks/useAnyPendingKey';
import { CheckToggleIcon } from '../../../../shared/components/ui/CheckToggleIcon';

export interface ShoppingItemRowProps {
    item: ConsolidatedIngredient;
    isChecked: boolean;
    isDone: boolean;
    stock: number;
    sourceChecked: Set<string>;
    placeMark: string | null;
    freezerMark: string | null;
    onToggle: (key: string) => void;
    onOpenDetail: (key: string) => void;
}

export const ShoppingItemRow = ({
    item,
    isChecked,
    isDone,
    stock,
    sourceChecked,
    placeMark,
    freezerMark,
    onToggle,
    onOpenDetail,
}: ShoppingItemRowProps) => {
    const pending = useAnyPendingKey([`shopping-check:${item.key}`, `shopping-stock:${item.key}`]);
    const quantity = shoppingRowQuantity(item, stock, sourceChecked);

    return (
        <div className={`flex items-stretch border-t border-slate-200 first:border-t-0 ${isDone ? 'opacity-50' : ''}`}>
            <button
                type="button"
                onClick={() => { if (!pending) onToggle(item.key); }}
                aria-pressed={isChecked}
                className="flex-1 min-w-0 flex items-center gap-3 pl-3 pr-1.5 py-2 min-h-13 text-left hover:bg-subtle-tint transition-colors lg:min-h-10 lg:py-1.5"
            >
                {pending
                    ? <Loader2 className="w-5 h-5 animate-spin text-orange-400 shrink-0" />
                    : <CheckToggleIcon checked={isDone} className="w-5 h-5" checkedClassName="text-orange-500" />}
                <span className={`flex-1 min-w-0 text-[15px] font-semibold text-slate-900 truncate lg:text-sm ${isDone ? 'line-through' : ''}`}>
                    {item.name}
                </span>
                {freezerMark && (
                    <span title={`Au congélateur : ${freezerMark}`} className="shrink-0 max-w-28 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-900/20 text-[11px] font-bold text-cyan-600">
                        <Snowflake className="w-3 h-3 shrink-0" />
                        <span className="truncate">{freezerMark}</span>
                    </span>
                )}
                {placeMark && (
                    <span title={`À acheter à ${placeMark}`} className="shrink-0 max-w-28 flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-orange-50 dark:bg-orange-900/20 text-[11px] font-bold text-orange-600">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{placeMark}</span>
                    </span>
                )}
                {quantity.main && (
                    <span className={`shrink-0 text-[15px] font-bold tabular-nums lg:text-sm ${quantity.positive ? 'text-green-600' : 'text-slate-900'}`}>
                        {quantity.main}
                    </span>
                )}
            </button>
            <button
                type="button"
                onClick={() => onOpenDetail(item.key)}
                aria-label={`Détail — ${item.name}`}
                className="w-10 shrink-0 grid place-items-center text-slate-400 hover:text-orange-500 hover:bg-subtle-tint transition-colors"
            >
                <ChevronRight className="w-4.5 h-4.5" />
            </button>
        </div>
    );
};
