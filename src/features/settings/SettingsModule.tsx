import { lazy, ReactNode, Suspense, useState } from "react";
import { Navigate, useParams } from "react-router-dom";
import { PageHeading } from "../../shared/components/layout/PageHeading";
import { LegalDocumentView } from "../../shared/components/ui/LegalDocumentView";
import { ProfileDot } from "../../shared/components/ui/profiles/ProfileDot";
import { useAuthStore } from "../../shared/store/useAuthStore";
import { useAccompanimentStore } from "../../shared/store/useAccompanimentStore";
import { useProfileStore } from "../../shared/store/useProfileStore";
import { DEFAULT_SETTINGS_SECTION, SettingsSectionId, settingsSectionOf } from "./settingsSections";
import { SettingsNav } from "./components/SettingsNav";
import { SettingsPanel } from "./components/SettingsPanel";
import { DisplayPanel } from "./components/DisplayPanel";
import { PlanningPanel } from "./components/PlanningPanel";
import { NotificationsPanel } from "./components/NotificationsPanel";
import { WindowLauncherPanel } from "./components/WindowLauncherPanel";

const AccountModal = lazy(() => import("../../shared/components/ui/AccountModal").then((m) => ({ default: m.AccountModal })));
const ProfilesModal = lazy(() => import("../../shared/components/ui/profiles/ProfilesModal").then((m) => ({ default: m.ProfilesModal })));
const AccompanimentsModal = lazy(() => import("../accompaniments/AccompanimentsModal").then((m) => ({ default: m.AccompanimentsModal })));

type OpenWindow = "account" | "profiles" | "accompaniments" | "none";

export const SettingsModule = () => {
  const { section: sectionParam } = useParams();
  const [openWindow, setOpenWindow] = useState<OpenWindow>("none");
  const email = useAuthStore((s) => s.user?.email ?? "");
  const profiles = useProfileStore((s) => s.profiles);
  const accompanimentCount = useAccompanimentStore((s) => s.accompaniments.length);

  const selected = sectionParam === undefined ? null : settingsSectionOf(sectionParam);
  if (sectionParam !== undefined && selected === null) return <Navigate to="/settings" replace />;
  const shown = selected ?? DEFAULT_SETTINGS_SECTION;
  const close = () => setOpenWindow("none");

  const panelContent = (id: SettingsSectionId): ReactNode => {
    switch (id) {
      case "account":
        return (
          <WindowLauncherPanel
            summary={<>Connecté avec <span className="font-semibold text-slate-800">{email}</span>.</>}
            actionLabel="Modifier mon compte"
            onOpen={() => setOpenWindow("account")}
          />
        );
      case "profiles":
        return (
          <WindowLauncherPanel
            summary={
              <ul className="flex flex-col gap-2">
                {profiles.map((profile) => (
                  <li key={profile.id} className="flex items-center gap-2">
                    <ProfileDot color={profile.color} />
                    <span className="font-semibold text-slate-800">{profile.name}</span>
                  </li>
                ))}
              </ul>
            }
            actionLabel="Gérer les profils"
            onOpen={() => setOpenWindow("profiles")}
          />
        );
      case "accompaniments":
        return (
          <WindowLauncherPanel
            summary={accompanimentCount === 0 ? "Aucun accompagnement pour l'instant." : `${accompanimentCount} accompagnement${accompanimentCount > 1 ? "s" : ""}.`}
            actionLabel="Gérer les accompagnements"
            onOpen={() => setOpenWindow("accompaniments")}
          />
        );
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

      <Suspense>
        {openWindow === "account" && <AccountModal onClose={close} />}
        {openWindow === "profiles" && <ProfilesModal onClose={close} />}
        {openWindow === "accompaniments" && <AccompanimentsModal onClose={close} />}
      </Suspense>
    </div>
  );
};
