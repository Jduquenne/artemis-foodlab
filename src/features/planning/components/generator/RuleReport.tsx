import { useState } from "react";
import { ChevronDown, ListChecks } from "lucide-react";
import { RuleCheck } from "../../../../core/domain/menuGenerator";
import { ruleReportSummary, sortedRuleChecks } from "../../../../core/logic/menuGenerator/ruleReportLogic";
import { RuleStatusIcon } from "./RuleStatusIcon";

export interface RuleReportProps {
  checks: RuleCheck[];
}

const MAX_MISSES = 4;

export const RuleReport = ({ checks }: RuleReportProps) => {
  const summary = ruleReportSummary(checks);
  const [open, setOpen] = useState(summary.partly + summary.missed > 0);
  if (checks.length === 0) return null;
  const parts = [
    `${summary.respected} respectée${summary.respected > 1 ? "s" : ""}`,
    ...(summary.partly > 0 ? [`${summary.partly} en partie`] : []),
    ...(summary.missed > 0 ? [`${summary.missed} non respectée${summary.missed > 1 ? "s" : ""}`] : []),
  ];

  return (
    <div className="shrink-0 rounded-xl border border-slate-200 bg-surface">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-3 py-2 text-left"
      >
        <ListChecks size={14} className={`shrink-0 ${summary.missed > 0 ? "text-red-500" : summary.partly > 0 ? "text-amber-500" : "text-green-600"}`} />
        <span className="flex-1 min-w-0 text-xs font-bold text-slate-700">Règles : {parts.join(" · ")}</span>
        <ChevronDown size={14} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <ul className="max-h-40 overflow-y-auto border-t border-slate-100 px-3 py-2 flex flex-col gap-1.5">
          {sortedRuleChecks(checks).map((check) => (
            <li key={check.id} className="flex items-start gap-2">
              <RuleStatusIcon status={check.status} />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700">{check.label}</p>
                {check.misses.length > 0 && (
                  <p className="text-[11px] text-slate-500">
                    Non respectée : {check.misses.slice(0, MAX_MISSES).join(" · ")}
                    {check.misses.length > MAX_MISSES ? ` · +${check.misses.length - MAX_MISSES}` : ""}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
