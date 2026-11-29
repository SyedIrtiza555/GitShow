import { create } from "zustand";

export interface IRepositoryUiState {
  branchFilter: string;
  isRepoMenuOpen: boolean;
  isActionsMenuOpen: boolean;
  showWorktreesSection: boolean;
  setBranchFilter: (filter: string) => void;
  setRepoMenuOpen: (open: boolean) => void;
  setActionsMenuOpen: (open: boolean) => void;
  closeTopMenus: () => void;
  toggleWorktreesSection: () => void;
  reset: () => void;
}

const INITIAL_STATE = {
  branchFilter: "",
  isRepoMenuOpen: false,
  isActionsMenuOpen: false,
  showWorktreesSection: true,
};

export const useRepositoryUiStore = create<IRepositoryUiState>()((set) => ({
  ...INITIAL_STATE,
  setBranchFilter: (branchFilter) => set({ branchFilter }),
  setRepoMenuOpen: (isRepoMenuOpen) =>
    set({ isRepoMenuOpen, isActionsMenuOpen: false }),
  setActionsMenuOpen: (isActionsMenuOpen) =>
    set({ isActionsMenuOpen, isRepoMenuOpen: false }),
  closeTopMenus: () =>
    set({ isRepoMenuOpen: false, isActionsMenuOpen: false }),
  toggleWorktreesSection: () =>
    set((s) => ({ showWorktreesSection: !s.showWorktreesSection })),
  reset: () => set({ ...INITIAL_STATE }),
}));
