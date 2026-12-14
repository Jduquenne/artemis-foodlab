import { create } from "zustand";
import { persist } from "zustand/middleware";
import { keepThawDoneFrom } from "../../core/logic/freezer/thawLogic";

interface ThawDoneState {
  done: string[];
  markDone: (id: string) => void;
}

export const useThawDoneStore = create<ThawDoneState>()(
  persist(
    (set) => ({
      done: [],
      markDone: (id) => set((state) => ({ done: [...keepThawDoneFrom(state.done, new Date()), id] })),
    }),
    { name: "cipe_thaw_done", version: 1 }
  )
);
