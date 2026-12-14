import { FrozenBatchLink } from '../../../core/domain/planning';
import { FrozenBatchOption, frozenBatchOptionHint } from '../../../core/logic/freezer/frozenBatchLogic';
import { DecimalInput } from '../../../shared/components/ui/DecimalInput';

export interface FrozenBatchSectionProps {
    options: readonly FrozenBatchOption[];
    link: FrozenBatchLink | null;
    disabled: boolean;
    onSelect: (option: FrozenBatchOption | null) => void;
    onQuantityChange: (quantity: number) => void;
}

const optionClass = (selected: boolean) =>
    `flex flex-col items-start gap-0.5 px-3 py-2 rounded-xl border text-left transition-colors disabled:opacity-50 ${
        selected
            ? 'bg-orange-500 border-orange-400 text-white shadow-sm'
            : 'bg-surface border-slate-200 text-slate-600 hover:bg-muted'
    }`;

const hintClass = (selected: boolean) => `text-[11px] ${selected ? 'text-orange-100' : 'text-slate-400'}`;

export const FrozenBatchSection = ({ options, link, disabled, onSelect, onQuantityChange }: FrozenBatchSectionProps) => {
    const selectedOption = link ? options.find((option) => option.item.id === link.freezerItemId) : undefined;
    return (
        <section className="flex flex-col gap-2">
            <p className="text-xs font-bold text-slate-500">
                Pris au congélateur
                <span className="font-normal text-slate-400"> · ni cuisiné ni acheté</span>
            </p>
            <div role="radiogroup" aria-label="Pris au congélateur" className="grid grid-cols-2 gap-2">
                <button type="button" role="radio" aria-checked={!link} disabled={disabled} onClick={() => onSelect(null)} className={optionClass(!link)}>
                    <span className="text-sm font-bold">Cuisiné</span>
                    <span className={hintClass(!link)}>Courses comme d&apos;habitude</span>
                </button>
                {options.map((option) => {
                    const selected = link?.freezerItemId === option.item.id;
                    return (
                        <button
                            key={option.item.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            disabled={disabled}
                            onClick={() => onSelect(option)}
                            className={optionClass(selected)}
                        >
                            <span className="text-sm font-bold">Du congélateur</span>
                            <span className={hintClass(selected)}>{frozenBatchOptionHint(option)}</span>
                        </button>
                    );
                })}
            </div>
            {link && selectedOption && (
                <label className="flex items-center gap-2">
                    <span className="text-sm text-slate-700">Quantité prise</span>
                    <DecimalInput
                        value={link.quantity}
                        disabled={disabled}
                        integer={selectedOption.item.unit === 'portion'}
                        onValueChange={(quantity) => onQuantityChange(quantity ?? 0)}
                        aria-label="Quantité prise au congélateur"
                        className="w-20 px-2 py-2 bg-surface border border-slate-200 rounded-xl text-sm text-slate-800 text-center focus:outline-none focus:border-orange-400 focus:ring-1 focus:ring-orange-400 disabled:opacity-40"
                    />
                    <span className="text-xs text-slate-400">{selectedOption.item.unit === 'g' ? 'g' : 'portions'}</span>
                </label>
            )}
        </section>
    );
};
