import { EmptyMealDiagnosis, RelaxedFilter } from "../../../../core/domain/menuGenerator";

export interface EmptyMealDiagnosisViewProps {
  diagnosis: EmptyMealDiagnosis;
  onRelax: (filter: RelaxedFilter) => void;
}

const recipes = (count: number): string => `${count} recette${count > 1 ? "s" : ""}`;

export const EmptyMealDiagnosisView = ({ diagnosis, onRelax }: EmptyMealDiagnosisViewProps) => {
  if (diagnosis.total === 0) return <p className="text-[11px] text-slate-500">Aucun plat de ce type de repas dans le catalogue.</p>;

  return (
    <div className="flex flex-col gap-1">
      <p className="text-[11px] text-slate-500">Sur {recipes(diagnosis.total)} possibles pour ce repas :</p>
      <ul className="flex flex-col gap-0.5">
        {diagnosis.causes.map((cause) => (
          <li key={cause.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-600">
            <span>
              <span className="font-semibold text-slate-700">{cause.label}</span> en retire {cause.removes}
              {cause.unlocks > 0 && <span className="font-semibold text-green-600"> · {recipes(cause.unlocks)} si on l&apos;assouplit</span>}
            </span>
            {cause.unlocks > 0 && cause.id !== "rejected" && (
              <button
                type="button"
                onClick={() => onRelax({ id: cause.id, label: cause.label })}
                className="px-2 py-0.5 rounded-lg border border-orange-300 text-[11px] font-bold text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors"
              >
                Assouplir pour ce repas
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
