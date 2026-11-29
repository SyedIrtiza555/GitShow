import { create } from "zustand";
import type {
  ActiveModalState,
  DockSection,
  IToastNotice,
  ThemeMode,
} from "@/shared/types/git.types";

export interface IWorkspaceUiState {
  activeRepoPath: string;
  candidatePath: string;
  commitDepth: number;
  themeMode: ThemeMode;
  animationsEnabled: boolean;
  activeDock: DockSection;
  isSidebarOpen: boolean;
  isZenMode: boolean;
  isCenterPeekOpen: boolean;
  isQuickOrbOpen: boolean;
  isCommandPaletteOpen: boolean;
  selectedCommitHash: string | null;
  inspectorTab: "overview" | "diff";
  fileHistoryPath: string | null;
  activeModal: ActiveModalState;
  toasts: IToastNotice[];

  setActiveRepoPath: (path: string) => void;
  setCandidatePath: (path: string) => void;
  setCommitDepth: (depth: number) => void;
  setThemeMode: (mode: ThemeMode) => void;
  setAnimationsEnabled: (enabled: boolean) => void;
  setActiveDock: (dock: DockSection) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleZenMode: () => void;
  setZenMode: (zen: boolean) => void;
  openCenterPeek: (hash: string, tab?: "overview" | "diff") => void;
  closeCenterPeek: () => void;
  setQuickOrbOpen: (open: boolean) => void;
  toggleQuickOrb: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  selectCommit: (hash: string | null, tab?: "overview" | "diff") => void;
  setInspectorTab: (tab: "overview" | "diff") => void;
  setFileHistoryPath: (path: string | null) => void;
  openModal: (modal: ActiveModalState) => void;
  closeModal: () => void;
  pushToast: (
    title: string,
    tone?: "success" | "error" | "info",
    detail?: string,
  ) => void;
  dismissToast: (id: string) => void;
  reset: () => void;
}

const INITIAL_STATE = {
  activeRepoPath: "",
  candidatePath: "",
  commitDepth: 50,
  themeMode: "light" as ThemeMode,
  animationsEnabled: true,
  activeDock: "graph" as DockSection,
  isSidebarOpen: true,
  isZenMode: false,
  isCenterPeekOpen: false,
  isQuickOrbOpen: false,
  isCommandPaletteOpen: false,
  selectedCommitHash: null as string | null,
  inspectorTab: "diff" as "overview" | "diff",
  fileHistoryPath: null as string | null,
  activeModal: { kind: "none" } as ActiveModalState,
  toasts: [] as IToastNotice[],
};

export const useWorkspaceUiStore = create<IWorkspaceUiState>()((set) => ({
  ...INITIAL_STATE,

  setActiveRepoPath: (activeRepoPath) =>
    set({
      activeRepoPath,
      selectedCommitHash: null,
      isCenterPeekOpen: false,
      fileHistoryPath: null,
      activeDock: "graph",
    }),

  setCandidatePath: (candidatePath) => set({ candidatePath }),
  setCommitDepth: (commitDepth) => set({ commitDepth }),

  setThemeMode: (themeMode) => {
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", themeMode === "dark");
    }
    set({ themeMode });
  },

  setAnimationsEnabled: (animationsEnabled) => set({ animationsEnabled }),

  setActiveDock: (activeDock) =>
    set({ activeDock, isQuickOrbOpen: false, isZenMode: false }),

  toggleSidebar: () =>
    set((s) => ({
      isSidebarOpen: !s.isSidebarOpen,
      isZenMode: false,
    })),
  setSidebarOpen: (isSidebarOpen) => set({ isSidebarOpen }),

  toggleZenMode: () => set((s) => ({ isZenMode: !s.isZenMode })),
  setZenMode: (isZenMode) => set({ isZenMode }),

  openCenterPeek: (hash, tab) =>
    set((s) => ({
      selectedCommitHash: hash,
      isCenterPeekOpen: true,
      inspectorTab: tab ?? s.inspectorTab,
    })),

  closeCenterPeek: () => set({ isCenterPeekOpen: false }),

  setQuickOrbOpen: (isQuickOrbOpen) => set({ isQuickOrbOpen }),
  toggleQuickOrb: () => set((s) => ({ isQuickOrbOpen: !s.isQuickOrbOpen })),
  setCommandPaletteOpen: (isCommandPaletteOpen) => set({ isCommandPaletteOpen }),

  selectCommit: (selectedCommitHash, tab) =>
    set((s) => ({
      selectedCommitHash,
      isCenterPeekOpen: selectedCommitHash !== null,
      inspectorTab: tab ?? s.inspectorTab,
    })),

  setInspectorTab: (inspectorTab) => set({ inspectorTab }),
  setFileHistoryPath: (fileHistoryPath) =>
    set({ fileHistoryPath, isCenterPeekOpen: false }),

  openModal: (activeModal) =>
    set({ activeModal, isQuickOrbOpen: false }),
  closeModal: () => set({ activeModal: { kind: "none" } }),

  pushToast: (title, tone = "info", detail) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    set((s) => ({
      toasts: [...s.toasts.slice(-3), { id, title, tone, detail }],
    }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 3400);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  reset: () => set({ ...INITIAL_STATE }),
}));
