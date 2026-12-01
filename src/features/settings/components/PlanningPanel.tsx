import { DessertMovePreference } from "../../../core/domain/planning";
import { usePlanningPreferencesStore } from "../../../shared/store/usePlanningPreferencesStore";
import { SettingsField } from "./SettingsField";
import { SettingsSegmented } from "./SettingsSegmented";

const DESSERT_MOVE_OPTIONS: readonly { id: DessertMovePreference; label: string }[] = [
  { id: "ask", label: "Demander" },
  { id: "move", label: "Déplacer" },
  { id: "keep", label: "Laisser" },
];

export const PlanningPanel = () => {
  const dessertMove = usePlanningPreferencesStore((s) => s.dessertMove);
  const setDessertMove = usePlanningPreferencesStore((s) => s.setDessertMove);

  return (
    <div className="p-5 flex flex-col max-w-xl">
      <SettingsField
        label="Desserts quand je déplace un repas"
        description="Les desserts suivent le repas, restent sur place, ou l'app te demande à chaque fois."
      >
        <SettingsSegmented options={DESSERT_MOVE_OPTIONS} value={dessertMove} onChange={setDessertMove} ariaLabel="Desserts quand je déplace un repas" />
      </SettingsField>
    </div>
  );
};
