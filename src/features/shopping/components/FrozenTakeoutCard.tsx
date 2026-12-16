import { Snowflake } from 'lucide-react';
import { FrozenTakeout } from '../../../core/domain/shopping';
import { frozenTakeoutMealsLabel } from '../../../core/logic/shopping/shoppingFrozenTakeoutLogic';

export interface FrozenTakeoutCardProps {
    takeouts: FrozenTakeout[];
}

export const FrozenTakeoutCard = ({ takeouts }: FrozenTakeoutCardProps) => (
    <section className="mb-4 bg-surface border border-cyan-200 dark:border-cyan-900/50 rounded-xl shadow-sm overflow-hidden">
        <h3 className="flex items-center gap-2 px-3 py-2 bg-cyan-50 dark:bg-cyan-900/20 text-[11px] font-extrabold text-cyan-600 uppercase tracking-widest">
            <Snowflake className="w-4 h-4 shrink-0" />
            À prendre au congélateur, rien à acheter
        </h3>
        <ul>
            {takeouts.map(takeout => (
                <li key={takeout.key} className="flex items-center gap-3 px-3 py-2 border-t border-slate-200 first:border-t-0">
                    <span className="flex-1 min-w-0 flex flex-col">
                        <span className="text-[15px] font-semibold text-slate-900 truncate lg:text-sm">{takeout.name}</span>
                        <span className="text-xs text-slate-400 truncate">
                            {frozenTakeoutMealsLabel(takeout)}
                        </span>
                    </span>
                    {takeout.amount && (
                        <span className="shrink-0 text-[15px] font-bold text-slate-900 tabular-nums lg:text-sm">{takeout.amount}</span>
                    )}
                </li>
            ))}
        </ul>
    </section>
);
