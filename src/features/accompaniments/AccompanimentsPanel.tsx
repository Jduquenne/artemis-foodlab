import { useState } from "react";
import { ChevronLeft, Plus } from "lucide-react";
import {
  AccompanimentDraft,
  MAX_ACCOMPANIMENTS,
  draftFromAccompaniment,
  emptyAccompanimentDraft,
} from "../../core/logic/accompaniment/accompanimentFormLogic";
import { useAccompanimentStore } from "../../shared/store/useAccompanimentStore";
import { AccompanimentEditor } from "./components/AccompanimentEditor";
import { AccompanimentRow } from "./components/AccompanimentRow";

export const AccompanimentsPanel = () => {
  const accompaniments = useAccompanimentStore((s) => s.accompaniments);
  const [editing, setEditing] = useState<AccompanimentDraft | null>(null);

  if (editing) {
    return (
      <>
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-slate-100 shrink-0">
          <button
            onClick={() => setEditing(null)}
            aria-label="Retour aux accompagnements"
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-muted transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <p className="flex-1 min-w-0 text-xs font-black text-orange-600 uppercase tracking-widest truncate">
            {editing.id ? editing.name : "Nouvel accompagnement"}
          </p>
        </div>
        <AccompanimentEditor key={editing.id ?? "new"} initial={editing} onDone={() => setEditing(null)} />
      </>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto">
      <div className="p-5 flex flex-col gap-2 max-w-xl">
        {accompaniments.length === 0 && (
          <p className="px-4 py-6 rounded-2xl border border-dashed border-slate-300 text-center text-sm text-slate-400">
            Aucun accompagnement. Exemple : « Soupe », avec une tartine au fromage, une tartine de pâté ou des croûtons.
          </p>
        )}
        {accompaniments.map((accompaniment) => (
          <AccompanimentRow
            key={accompaniment.id}
            accompaniment={accompaniment}
            onOpen={() => setEditing(draftFromAccompaniment(accompaniment))}
          />
        ))}
        {accompaniments.length < MAX_ACCOMPANIMENTS && (
          <button
            type="button"
            onClick={() => setEditing(emptyAccompanimentDraft())}
            className="mt-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-dashed border-orange-300 text-sm font-bold text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-900/20 transition-colors"
          >
            <Plus className="w-4 h-4" /> Nouvel accompagnement
          </button>
        )}
      </div>
    </div>
  );
};
