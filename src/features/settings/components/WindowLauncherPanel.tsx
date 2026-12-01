import { ReactNode } from "react";

export interface WindowLauncherPanelProps {
  summary: ReactNode;
  actionLabel: string;
  onOpen: () => void;
}

export const WindowLauncherPanel = ({ summary, actionLabel, onOpen }: WindowLauncherPanelProps) => (
  <div className="p-5 flex flex-col gap-4 max-w-xl">
    <div className="text-sm text-slate-600">{summary}</div>
    <button
      type="button"
      onClick={onOpen}
      className="self-start px-4 py-2.5 rounded-xl bg-orange-500 text-white text-sm font-bold hover:bg-orange-600 transition-colors"
    >
      {actionLabel}
    </button>
  </div>
);
