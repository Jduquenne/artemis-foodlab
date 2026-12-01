import { MealTimes } from "../../../core/domain/mealTimes";
import { MealTimesForm } from "../../../shared/components/ui/MealTimesForm";
import { Theme } from "../../../shared/contexts/themeContextValue";
import { useTheme } from "../../../shared/hooks/useTheme";
import { useMealTimesStore } from "../../../shared/store/useMealTimesStore";
import { useNotificationStore } from "../../../shared/store/useNotificationStore";
import { SettingsField } from "./SettingsField";
import { SettingsPanelBody } from "./SettingsPanelBody";
import { SettingsSegmented } from "./SettingsSegmented";

const THEME_OPTIONS: readonly { id: Theme; label: string }[] = [
  { id: "light", label: "Clair" },
  { id: "dark", label: "Sombre" },
];

export const DisplayPanel = () => {
  const { theme, toggle } = useTheme();
  const times = useMealTimesStore((s) => s.times);
  const setTimes = useMealTimesStore((s) => s.setTimes);

  const saveTimes = (next: MealTimes) => {
    setTimes(next);
    useNotificationStore.getState().push({ message: "Horaires des repas enregistrés.", variant: "info", duration: 2500 });
  };

  return (
    <SettingsPanelBody>
      <SettingsField label="Thème">
        <SettingsSegmented options={THEME_OPTIONS} value={theme} onChange={(next) => { if (next !== theme) toggle(); }} ariaLabel="Thème" />
      </SettingsField>

      <div className="flex flex-col gap-3 pt-5 border-t border-slate-100">
        <div>
          <p className="text-sm font-semibold text-slate-800">Horaires des repas</p>
          <p className="mt-0.5 text-xs text-slate-400">Sur l'écran Aujourd'hui, un repas passe en gris une fois son heure de fin passée.</p>
        </div>
        <MealTimesForm times={times} onSave={saveTimes} />
      </div>
    </SettingsPanelBody>
  );
};
