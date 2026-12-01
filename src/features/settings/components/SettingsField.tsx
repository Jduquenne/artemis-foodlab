import { ReactNode } from "react";

export interface SettingsFieldProps {
  label: string;
  description?: string;
  children: ReactNode;
}

export const SettingsField = ({ label, description, children }: SettingsFieldProps) => (
  <div className="flex flex-col gap-2 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
    <div className="min-w-0">
      <p className="text-sm font-semibold text-slate-800">{label}</p>
      {description && <p className="mt-0.5 text-xs text-slate-400">{description}</p>}
    </div>
    <div className="shrink-0 self-start sm:self-auto">{children}</div>
  </div>
);
