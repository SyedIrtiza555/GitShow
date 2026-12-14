import { create } from "zustand";
import type { ISwarmStageEvent } from "@/shared/types/harness.types";

export interface IAssistantUiState {
  swarmPlanEnabled: boolean;
  liveStages: ISwarmStageEvent[];
  isRunningTurn: boolean;
  lastSavingsPercent: number | null;
  lastContextTokens: number | null;

  setSwarmPlanEnabled: (enabled: boolean) => void;
  toggleSwarmPlan: () => void;
  startTurn: () => void;
  upsertLiveStage: (ev: ISwarmStageEvent) => void;
  finishTurn: (savingsPercent?: number, contextTokens?: number) => void;
  clearLiveStages: () => void;
}

export const useAssistantUiStore = create<IAssistantUiState>()((set) => ({
  swarmPlanEnabled: true,
  liveStages: [],
  isRunningTurn: false,
  lastSavingsPercent: null,
  lastContextTokens: null,

  setSwarmPlanEnabled: (swarmPlanEnabled) => set({ swarmPlanEnabled }),
  toggleSwarmPlan: () =>
    set((s) => ({ swarmPlanEnabled: !s.swarmPlanEnabled })),
  startTurn: () => set({ isRunningTurn: true, liveStages: [] }),
  upsertLiveStage: (ev) =>
    set((s) => {
      const idx = s.liveStages.findIndex((x) => x.stageId === ev.stageId);
      if (idx >= 0) {
        const next = [...s.liveStages];
        next[idx] = ev;
        return { liveStages: next };
      }
      return { liveStages: [...s.liveStages, ev] };
    }),
  finishTurn: (savingsPercent, contextTokens) =>
    set((s) => ({
      isRunningTurn: false,
      lastSavingsPercent: savingsPercent ?? s.lastSavingsPercent,
      lastContextTokens: contextTokens ?? s.lastContextTokens,
    })),
  clearLiveStages: () => set({ liveStages: [] }),
}));
