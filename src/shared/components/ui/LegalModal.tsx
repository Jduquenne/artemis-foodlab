import { X } from "lucide-react";
import { LegalDocument } from "./legalContent";
import { LegalDocumentView } from "./LegalDocumentView";
import { useModalDismiss } from "../../hooks/useModalDismiss";

export interface LegalModalProps {
  onClose: () => void;
  initialDoc?: LegalDocument["id"];
}

export const LegalModal = ({ onClose, initialDoc = "privacy" }: LegalModalProps) => {
  const backdrop = useModalDismiss(onClose);

  return (
    <div className="fixed inset-0 z-100 bg-black/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-4" {...backdrop}>
      <div className="bg-surface w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[90dvh]">
        <div className="p-5 border-b border-slate-200 flex justify-between items-center shrink-0">
          <h2 className="text-lg font-black text-slate-900">Informations légales</h2>
          <button aria-label="Fermer" onClick={onClose} className="p-2 hover:bg-black/5 rounded-full transition-colors">
            <X size={20} className="text-slate-400" />
          </button>
        </div>
        <LegalDocumentView initialDoc={initialDoc} />
      </div>
    </div>
  );
};
