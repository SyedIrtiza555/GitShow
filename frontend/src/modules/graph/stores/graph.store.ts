import { create } from "zustand";
import type {
  CommitAgentKind,
  CommitEnvironmentKind,
} from "../utils/commitClassifier";

export interface IContextMenuAnchor {
  x: number;
  y: number;
  anchorTop?: number;
  preferAlignEnd?: boolean;
}

export interface IGraphUiState {
  selectedBranchFilter: string | null;
  agentFilter: CommitAgentKind | null;
  envFilter: CommitEnvironmentKind | null;
  riverMode: boolean;
  isBranchMenuOpen: boolean;
  searchQuery: string;
  hoveredHash: string | null;
  contextCommitHash: string | null;
  contextMenuAnchor: IContextMenuAnchor | null;

  setSelectedBranchFilter: (filter: string | null) => void;
  setAgentFilter: (agent: CommitAgentKind | null) => void;
  setEnvFilter: (env: CommitEnvironmentKind | null) => void;
  toggleRiverMode: () => void;
  setBranchMenuOpen: (open: boolean) => void;
  toggleBranchMenu: () => void;
  setSearchQuery: (query: string) => void;
  setHoveredHash: (hash: string | null) => void;
  setContextCommitHash: (
    hash: string | null,
    anchor?: IContextMenuAnchor | null,
  ) => void;
  reset: () => void;
}

const INITIAL_STATE = {
  selectedBranchFilter: null as string | null,
  agentFilter: null as CommitAgentKind | null,
  envFilter: null as CommitEnvironmentKind | null,
  riverMode: true,
  isBranchMenuOpen: false,
  searchQuery: "",
  hoveredHash: null as string | null,
  contextCommitHash: null as string | null,
  contextMenuAnchor: null as IContextMenuAnchor | null,
};

export const useGraphUiStore = create<IGraphUiState>()((set) => ({
  ...INITIAL_STATE,
  setSelectedBranchFilter: (selectedBranchFilter) =>
    set({ selectedBranchFilter }),
  setAgentFilter: (agentFilter) => set({ agentFilter }),
  setEnvFilter: (envFilter) => set({ envFilter }),
  toggleRiverMode: () => set((s) => ({ riverMode: !s.riverMode })),
  setBranchMenuOpen: (isBranchMenuOpen) => set({ isBranchMenuOpen }),
  toggleBranchMenu: () =>
    set((s) => ({ isBranchMenuOpen: !s.isBranchMenuOpen })),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  setHoveredHash: (hoveredHash) => set({ hoveredHash }),
  setContextCommitHash: (contextCommitHash, anchor = null) =>
    set({
      contextCommitHash,
      contextMenuAnchor: contextCommitHash ? anchor : null,
    }),
  reset: () => set({ ...INITIAL_STATE }),
}));
