import { useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { ThawReminder, bagLabel, thawDoneId } from '../../../core/logic/freezer/thawLogic';
import { removeBagFromFoodItem } from '../../../core/services/freezerService';
import { ConfirmActionModal } from '../../../shared/components/ui/ConfirmActionModal';
import { usePendingKey } from '../../../shared/hooks/usePendingKey';
import { useThawDoneStore } from '../../../shared/store/useThawDoneStore';
import { withPending } from '../../../shared/utils/withPending';

export interface ThawReminderRowProps {
    reminder: ThawReminder;
    date: Date;
}

export const ThawReminderRow = ({ reminder, date }: ThawReminderRowProps) => {
    const markDone = useThawDoneStore((s) => s.markDone);
    const pending = usePendingKey(`thaw-out:${reminder.key}`);
    const [confirming, setConfirming] = useState(false);
    const doneId = thawDoneId(date, reminder.key);

    const takeOutBag = async (): Promise<boolean> => {
        if (reminder.kind !== 'food') return false;
        const { categoryId, itemId, oldestBag } = reminder;
        const removed = await withPending(`thaw-out:${reminder.key}`, () => removeBagFromFoodItem(categoryId, itemId, oldestBag.id).then(() => true)).catch(() => false);
        if (removed) markDone(doneId);
        return removed === true;
    };

    return (
        <li className="flex items-center gap-2 pl-3 pr-1.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/30">
            <span className="flex-1 min-w-0">
                <span className="block text-sm font-bold text-slate-800 truncate">{reminder.name}</span>
                <span className="block text-xs text-slate-500 truncate">
                    {reminder.kind === 'batch' ? 'Lot prévu' : `Au congélateur · ${reminder.categoryName}`} · pour {reminder.recipeNames.join(', ')}
                </span>
            </span>
            <span className="shrink-0 text-xs font-black text-sky-700 dark:text-sky-400 tabular-nums">{reminder.amount}</span>
            <button
                type="button"
                disabled={pending}
                onClick={() => (reminder.kind === 'batch' ? markDone(doneId) : setConfirming(true))}
                className="shrink-0 flex items-center gap-1 px-2 py-1.5 rounded-lg border border-sky-200 dark:border-sky-800 text-xs font-bold text-sky-700 dark:text-sky-400 hover:bg-sky-100 dark:hover:bg-sky-900/40 transition-colors disabled:opacity-60"
            >
                {pending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                Sorti
            </button>
            {confirming && reminder.kind === 'food' && (
                <ConfirmActionModal
                    title="Sortir du congélateur"
                    intro={`${reminder.name} : sac de ${bagLabel(reminder.oldestBag)} (${reminder.categoryName}), le plus ancien.`}
                    consequence="Ce sac est retiré du congélateur."
                    confirmLabel="Retirer le sac"
                    onConfirm={takeOutBag}
                    onCancel={() => setConfirming(false)}
                />
            )}
        </li>
    );
};
