import { useNotificationSettingsStore } from "../../../shared/store/useNotificationSettingsStore";
import { SettingsField } from "./SettingsField";
import { SettingsPanelBody } from "./SettingsPanelBody";
import { SettingsSwitch } from "./SettingsSwitch";

export const NotificationsPanel = () => {
  const versionCheckEnabled = useNotificationSettingsStore((s) => s.versionCheckEnabled);
  const setVersionCheckEnabled = useNotificationSettingsStore((s) => s.setVersionCheckEnabled);

  return (
    <SettingsPanelBody>
      <SettingsField label="Mise à jour disponible" description="Vérification toutes les 15 minutes.">
        <SettingsSwitch enabled={versionCheckEnabled} onChange={setVersionCheckEnabled} ariaLabel="Mise à jour disponible" />
      </SettingsField>
    </SettingsPanelBody>
  );
};
