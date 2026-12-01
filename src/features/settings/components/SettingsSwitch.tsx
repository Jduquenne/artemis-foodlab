export interface SettingsSwitchProps {
  enabled: boolean;
  onChange: (enabled: boolean) => void;
  ariaLabel: string;
}

export const SettingsSwitch = ({ enabled, onChange, ariaLabel }: SettingsSwitchProps) => (
  <button
    type="button"
    role="switch"
    aria-checked={enabled}
    aria-label={ariaLabel}
    onClick={() => onChange(!enabled)}
    className={`relative block w-11 h-6 rounded-full transition-colors duration-200 ${enabled ? "bg-orange-500" : "bg-strong"}`}
  >
    <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${enabled ? "translate-x-5" : "translate-x-0"}`} />
  </button>
);
