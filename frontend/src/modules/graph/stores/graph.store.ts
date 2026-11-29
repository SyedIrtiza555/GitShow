import { create } from "zustand";
import type { GraphDisplayMode } from "@/shared/types/git.types";

export type CalloutDensity = "smart" | "all";

export interface IGraphDragItem {
  kind: "branch" | "commit";
  label: string;
  sha: string;
}

export interface IGraphUiState {
  displayMode: GraphDisplayMode;
  chronologicalOrder: boolean;
  showAllGitFlowLanes: boolean;
  calloutDensity: CalloutDensity;
  searchQuery: string;
  hoveredHash: string | null;
  activeDrag: IGraphDragItem | null;
  contextCommitHash: string | null;

  setDisplayMode: (mode: GraphDisplayMode) => void;
  toggleChronologicalOrder: () => void;
  toggleAllGitFlowLanes: () => void;
  setCalloutDensity: (density: CalloutDensity) => void;
  setSearchQuery: (query: string) => void;
  setHoveredHash: (hash: string | null) => void;
  setActiveDrag: (drag: IGraphDragItem | null) => void;
  setContextCommitHash: (hash: string | null) => void;
  reset: () => void;
}

const INITIAL_STATE = {
  displayMode: "swimlane" as GraphDisplayMode,
  chronologicalOrder: true,
  showAllGitFlowLanes: true,
  calloutDensity: "smart" as CalloutDensity,
  searchQuery: "",
  hoveredHash: null as string | null,
  activeDrag: null as IGraphDragItem | null,
  contextCommitHash: null as string | null,
};

export const useGraphUiStore = create<IGraphUiState>()((set) => ({
  ...INITIAL_STATE,
  setDisplayMode: (displayMode) => set({ displayMode }),
  toggleChronologicalOrder: () =>
    set((s) => ({ chronologicalOrder: !s.chronologicalOrder })),
  toggleAllGitFlowLanes: () =>
    set((s) => ({ showAllGitFlowLanes: !s.showAllGitFlowLanes })),
  setCalloutDensity: (calloutDensity) => set({ calloutDensity }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setHoveredHash: (hoveredHash) => set({ hoveredHash }),
  setActiveDrag: (activeDrag) => set({ activeDrag }),
  setContextCommitHash: (contextCommitHash) => set({ contextCommitHash }),
  reset: () => set({ ...INITIAL_STATE }),
}));
