import { create } from "zustand";
import type { GraphDisplayMode } from "@/shared/types/git.types";

export type CalloutDensity = "minimal" | "smart" | "all";

export interface IGraphDragItem {
  kind: "branch" | "commit";
  label: string;
  sha: string;
}

export const ZOOM_PRESETS = [0.5, 0.75, 1, 1.25, 1.5] as const;
export const MIN_ZOOM = 0.45;
export const MAX_ZOOM = 1.6;

function clampZoom(z: number): number {
  return Math.round(Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z)) * 100) / 100;
}

export interface IGraphUiState {
  displayMode: GraphDisplayMode;
  chronologicalOrder: boolean;
  showAllGitFlowLanes: boolean;
  calloutDensity: CalloutDensity;
  zoomLevel: number;
  isViewPopoverOpen: boolean;
  searchQuery: string;
  hoveredHash: string | null;
  activeDrag: IGraphDragItem | null;
  contextCommitHash: string | null;

  setDisplayMode: (mode: GraphDisplayMode) => void;
  toggleChronologicalOrder: () => void;
  toggleAllGitFlowLanes: () => void;
  setCalloutDensity: (density: CalloutDensity) => void;
  setZoomLevel: (zoom: number) => void;
  stepZoom: (delta: number) => void;
  resetZoom: () => void;
  setViewPopoverOpen: (open: boolean) => void;
  toggleViewPopover: () => void;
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
  zoomLevel: 1,
  isViewPopoverOpen: false,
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
  setZoomLevel: (zoom) => set({ zoomLevel: clampZoom(zoom) }),
  stepZoom: (delta) =>
    set((s) => ({ zoomLevel: clampZoom(s.zoomLevel + delta) })),
  resetZoom: () => set({ zoomLevel: 1 }),
  setViewPopoverOpen: (isViewPopoverOpen) => set({ isViewPopoverOpen }),
  toggleViewPopover: () =>
    set((s) => ({ isViewPopoverOpen: !s.isViewPopoverOpen })),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setHoveredHash: (hoveredHash) => set({ hoveredHash }),
  setActiveDrag: (activeDrag) => set({ activeDrag }),
  setContextCommitHash: (contextCommitHash) => set({ contextCommitHash }),
  reset: () => set({ ...INITIAL_STATE }),
}));
