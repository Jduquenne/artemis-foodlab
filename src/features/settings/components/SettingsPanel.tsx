import { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Link } from "react-router-dom";
import { SettingsSectionDef } from "../settingsSections";

export interface SettingsPanelProps {
  section: SettingsSectionDef;
  children: ReactNode;
}

export const SettingsPanel = ({ section, children }: SettingsPanelProps) => (
  <section className="flex-1 min-h-0 flex flex-col bg-surface border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
    <header className="shrink-0 px-5 pt-4 pb-3 border-b border-slate-100">
      <Link to="/settings" className="md:hidden tablet:hidden -ml-1 mb-2 inline-flex items-center gap-0.5 text-sm font-bold text-orange-600">
        <ChevronLeft className="w-4 h-4" />
        Réglages
      </Link>
      <h2 className="text-lg font-black text-slate-900">{section.label}</h2>
      <p className="mt-0.5 text-xs text-slate-500">{section.description}</p>
    </header>
    <div className="flex-1 min-h-0 flex flex-col overflow-y-auto">{children}</div>
  </section>
);
