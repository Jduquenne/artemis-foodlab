import { useState } from "react";
import { formatDateMedium } from "../../../core/utils/dateUtils";
import { LEGAL_DOCUMENTS, LegalDocument } from "./legalContent";

export interface LegalDocumentViewProps {
  initialDoc?: LegalDocument["id"];
}

export const LegalDocumentView = ({ initialDoc = "privacy" }: LegalDocumentViewProps) => {
  const [activeId, setActiveId] = useState<LegalDocument["id"]>(initialDoc);
  const doc = LEGAL_DOCUMENTS.find((d) => d.id === activeId) ?? LEGAL_DOCUMENTS[0];

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <div className="px-5 pt-4 shrink-0">
        <div className="flex gap-1 rounded-xl bg-muted p-1">
          {LEGAL_DOCUMENTS.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setActiveId(d.id)}
              className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                d.id === activeId
                  ? "bg-surface text-slate-800 shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-5 flex flex-col gap-4 overflow-y-auto min-h-0">
        <div className="flex flex-col gap-1">
          <h3 className="text-base font-black text-slate-900">{doc.title}</h3>
          <p className="text-xs text-slate-400">Dernière mise à jour : {formatDateMedium(doc.updatedAt)}</p>
        </div>

        {doc.intro && <p className="text-sm text-slate-600 leading-relaxed">{doc.intro}</p>}

        {doc.sections.map((section) => (
          <section key={section.heading} className="flex flex-col gap-1.5">
            <h4 className="text-xs font-black text-slate-500 uppercase tracking-wide">{section.heading}</h4>
            {section.body.map((paragraph, i) => (
              <p key={`${section.heading}-${i}`} className="text-sm text-slate-600 leading-relaxed">
                {paragraph}
              </p>
            ))}
          </section>
        ))}
      </div>
    </div>
  );
};
