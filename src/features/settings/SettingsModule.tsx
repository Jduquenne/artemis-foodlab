import { ReactNode } from "react";
import { Navigate, useParams } from "react-router-dom";
import { PageHeading } from "../../shared/components/layout/PageHeading";
import { LegalDocumentView } from "../../shared/components/ui/LegalDocumentView";
import { ProfilesPanel } from "../../shared/components/ui/profiles/ProfilesPanel";
import { AccompanimentsPanel } from "../accompaniments/AccompanimentsPanel";
import { DEFAULT_SETTINGS_SECTION, SettingsSectionId, settingsSectionOf } from "./settingsSections";
import { SettingsNav } from "./components/SettingsNav";
import { SettingsPanel } from "./components/SettingsPanel";
import { DisplayPanel } from "./components/DisplayPanel";
import { PlanningPanel } from "./components/PlanningPanel";
import { NotificationsPanel } from "./components/NotificationsPanel";
import { AccountPanel } from "./components/AccountPanel";

export const SettingsModule = () => {
  const { section: sectionParam } = useParams();

  const selected = sectionParam === undefined ? null : settingsSectionOf(sectionParam);
  if (sectionParam !== undefined && selected === null) return <Navigate to="/settings" replace />;
  const shown = selected ?? DEFAULT_SETTINGS_SECTION;

  const panelContent = (id: SettingsSectionId): ReactNode => {
    switch (id) {
      case "account":
        return <AccountPanel />;
      case "profiles":
        return <ProfilesPanel />;
      case "accompaniments":
        return <AccompanimentsPanel />;
      case "display":
        return <DisplayPanel />;
      case "planning":
        return <PlanningPanel />;
      case "notifications":
        return <NotificationsPanel />;
      case "legal":
        return <LegalDocumentView />;
    }
  };

  return (
    <div className="h-full flex flex-col gap-4 overflow-hidden">
      <div className="shrink-0">
        <PageHeading title="Réglages" subtitle="Compte, foyer et préférences de cet appareil" />
      </div>

      <div className="flex-1 min-h-0 flex gap-4">
        <div className={`${selected ? "hidden" : "flex"} md:flex tablet:flex flex-col w-full md:w-60 tablet:w-56 shrink-0 min-h-0 overflow-y-auto pb-4 md:pb-0`}>
          <SettingsNav highlighted={shown.id} />
        </div>

        <div className={`${selected ? "flex" : "hidden"} md:flex tablet:flex flex-1 min-w-0 min-h-0 flex-col`}>
          <SettingsPanel key={shown.id} section={shown}>
            {panelContent(shown.id)}
          </SettingsPanel>
        </div>
      </div>
    </div>
  );
};
