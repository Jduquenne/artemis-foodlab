import { ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { SETTINGS_GROUPS, SettingsSectionId } from "../settingsSections";

export interface SettingsNavProps {
  highlighted: SettingsSectionId;
}

export const SettingsNav = ({ highlighted }: SettingsNavProps) => (
  <nav aria-label="Rubriques des réglages" className="flex flex-col gap-4 md:gap-3 md:p-2 md:bg-surface md:border md:border-slate-200 md:rounded-2xl md:shadow-sm tablet:gap-3 tablet:p-2 tablet:bg-surface tablet:border tablet:border-slate-200 tablet:rounded-2xl tablet:shadow-sm">
    {SETTINGS_GROUPS.map((group) => (
      <div key={group.title} className="flex flex-col gap-1">
        <p className="px-3 md:pt-1 tablet:pt-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">{group.title}</p>
        <ul className="flex flex-col bg-surface border border-slate-200 rounded-2xl shadow-sm overflow-hidden divide-y divide-slate-100 md:bg-transparent md:border-0 md:rounded-none md:shadow-none md:divide-y-0 md:gap-0.5 tablet:bg-transparent tablet:border-0 tablet:rounded-none tablet:shadow-none tablet:divide-y-0 tablet:gap-0.5">
          {group.sections.map(({ id, label, icon: Icon }) => {
            const active = id === highlighted;
            return (
              <li key={id}>
                <Link
                  to={`/settings/${id}`}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 px-4 py-3.5 text-sm font-semibold text-slate-700 hover:bg-subtle transition-colors md:px-3 md:py-2 md:rounded-xl tablet:px-3 tablet:py-2 tablet:rounded-xl ${
                    active ? "md:bg-orange-50 md:text-orange-600 md:hover:bg-orange-50 md:dark:bg-orange-900/30 tablet:bg-orange-50 tablet:text-orange-600 tablet:dark:bg-orange-900/30" : ""
                  }`}
                >
                  <Icon className={`w-4.5 h-4.5 shrink-0 ${active ? "text-slate-400 md:text-orange-500 tablet:text-orange-500" : "text-slate-400"}`} />
                  <span className="flex-1 min-w-0 truncate">{label}</span>
                  <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 md:hidden tablet:hidden" />
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    ))}
    <p className="px-3 pb-1 text-xs text-slate-400">
      Artemis Foodlab · <span className="font-mono">v{__APP_VERSION__}</span>
    </p>
  </nav>
);
