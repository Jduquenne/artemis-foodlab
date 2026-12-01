import { Bell, CalendarDays, LucideIcon, Palette, ScrollText, Soup, UserCircle, Users } from "lucide-react";

export type SettingsSectionId = "account" | "profiles" | "accompaniments" | "display" | "planning" | "notifications" | "legal";

export interface SettingsSectionDef {
  id: SettingsSectionId;
  label: string;
  description: string;
  icon: LucideIcon;
}

export interface SettingsGroup {
  title: string;
  sections: readonly SettingsSectionDef[];
}

const ACCOUNT_SECTION: SettingsSectionDef = { id: "account", label: "Mon compte", description: "E-mail, nom, lieu d'achat, mot de passe et déconnexion.", icon: UserCircle };

export const SETTINGS_GROUPS: readonly SettingsGroup[] = [
  {
    title: "Compte",
    sections: [ACCOUNT_SECTION],
  },
  {
    title: "Foyer",
    sections: [
      { id: "profiles", label: "Profils", description: "Les personnes du foyer, leurs objectifs et leurs choix par défaut.", icon: Users },
      { id: "accompaniments", label: "Accompagnements", description: "Ce qui accompagne certains plats chez vous, au choix de chaque profil.", icon: Soup },
    ],
  },
  {
    title: "Cet appareil",
    sections: [
      { id: "display", label: "Affichage", description: "Thème et horaires des repas, enregistrés sur cet appareil.", icon: Palette },
      { id: "planning", label: "Planning", description: "Comportement du menu de la semaine sur cet appareil.", icon: CalendarDays },
      { id: "notifications", label: "Notifications", description: "Ce que l'app te signale. Appliqué immédiatement.", icon: Bell },
    ],
  },
  {
    title: "Informations",
    sections: [
      { id: "legal", label: "Informations légales", description: "Confidentialité et mentions légales.", icon: ScrollText },
    ],
  },
];

export const DEFAULT_SETTINGS_SECTION = ACCOUNT_SECTION;

export const settingsSectionOf = (id: string): SettingsSectionDef | null =>
  SETTINGS_GROUPS.flatMap((group) => group.sections).find((section) => section.id === id) ?? null;
