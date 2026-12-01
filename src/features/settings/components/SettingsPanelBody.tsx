import { ReactNode } from "react";

export interface SettingsPanelBodyProps {
  children: ReactNode;
}

export const SettingsPanelBody = ({ children }: SettingsPanelBodyProps) => (
  <div className="flex-1 min-h-0 overflow-y-auto">
    <div className="p-5 flex flex-col gap-6 max-w-xl">{children}</div>
  </div>
);
