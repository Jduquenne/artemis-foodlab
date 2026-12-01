export interface SettingsSegmentedOption<T extends string> {
  id: T;
  label: string;
}

export interface SettingsSegmentedProps<T extends string> {
  options: readonly SettingsSegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
}

export const SettingsSegmented = <T extends string>({ options, value, onChange, ariaLabel }: SettingsSegmentedProps<T>) => (
  <div role="radiogroup" aria-label={ariaLabel} className="flex items-stretch gap-0.5 h-9 p-1 rounded-xl bg-muted">
    {options.map(({ id, label }) => {
      const selected = value === id;
      return (
        <button
          key={id}
          type="button"
          role="radio"
          aria-checked={selected}
          onClick={() => onChange(id)}
          className={`px-3 rounded-lg text-[13px] font-bold whitespace-nowrap transition-colors ${
            selected ? "bg-surface text-orange-600 shadow-sm" : "text-slate-500 hover:text-slate-800"
          }`}
        >
          {label}
        </button>
      );
    })}
  </div>
);
