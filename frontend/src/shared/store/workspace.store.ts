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
  activeDock: DockSection;
  isSidebarOpen: boolean;
  isInspectorOpen: boolean;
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
  setActiveDock: (dock: DockSection) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setInspectorOpen: (open: boolean) => void;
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
  activeDock: "graph" as DockSection,
  isSidebarOpen: true,
  isInspectorOpen: true,
  isQuickOrbOpen: false,
  isCommandPaletteOpen: false,
  selectedCommitHash: null as string | null,
  inspectorTab: "overview" as "overview" | "diff",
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

  setActiveDock: (activeDock) =>
    set({ activeDock, isQuickOrbOpen: false }),

  toggleSidebar: () => set((s) => ({ isSidebarOpen: !s.isSidebarOpen })),
  setSidebarOpen: (isSidebarOpen) => set({ isSidebarOpen }),
  setInspectorOpen: (isInspectorOpen) => set({ isInspectorOpen }),
  setQuickOrbOpen: (isQuickOrbOpen) => set({ isQuickOrbOpen }),
  toggleQuickOrb: () => set((s) => ({ isQuickOrbOpen: !s.isQuickOrbOpen })),
  setCommandPaletteOpen: (isCommandPaletteOpen) => set({ isCommandPaletteOpen }),

  selectCommit: (selectedCommitHash, tab) =>
    set((s) => ({
      selectedCommitHash,
      isInspectorOpen: selectedCommitHash !== null ? true : s.isInspectorOpen,
      inspectorTab: tab ?? s.inspectorTab,
    })),

  setInspectorTab: (inspectorTab) => set({ inspectorTab }),
  setFileHistoryPath: (fileHistoryPath) => set({ fileHistoryPath }),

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
    }, 3600);
  },

  dismissToast: (id) =>
    set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  reset: () => set({ ...INITIAL_STATE }),
}));
