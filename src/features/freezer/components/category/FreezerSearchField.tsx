import { Search, X } from "lucide-react";

export interface FreezerSearchFieldProps {
  open: boolean;
  value: string;
  onOpen: () => void;
  onChange: (value: string) => void;
  onClose: () => void;
}

export const FreezerSearchField = ({ open, value, onOpen, onChange, onClose }: FreezerSearchFieldProps) => {
  if (!open) {
    return (
      <button
        type="button"
        aria-label="Rechercher dans le congélateur"
        title="Rechercher dans le congélateur"
        onClick={onOpen}
        className="shrink-0 p-2 rounded-xl text-slate-400 hover:text-orange-600 hover:bg-muted transition-colors"
      >
        <Search className="w-4.5 h-4.5" />
      </button>
    );
  }

  return (
    <div className="relative shrink-0 w-44 sm:w-60">
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
      <input
        type="text"
        autoFocus
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => { if (e.key === "Escape") onClose(); }}
        placeholder="Aliment, plat…"
        aria-label="Rechercher dans le congélateur"
        className="w-full pl-8 pr-8 py-1.5 text-sm border border-slate-200 rounded-xl bg-surface placeholder-slate-400 focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
      />
      <button
        type="button"
        aria-label="Fermer la recherche"
        onClick={onClose}
        className="absolute right-1 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-orange-600"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
