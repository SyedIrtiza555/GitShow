import { create } from "zustand";

export interface IRepositoryUiState {
  branchFilter: string;
  isRepoMenuOpen: boolean;
  showWorktreesSection: boolean;
  setBranchFilter: (filter: string) => void;
  setRepoMenuOpen: (open: boolean) => void;
  toggleWorktreesSection: () => void;
  reset: () => void;
}

const INITIAL_STATE = {
  branchFilter: "",
  isRepoMenuOpen: false,
  showWorktreesSection: true,
};

export const useRepositoryUiStore = create<IRepositoryUiState>()((set) => ({
  ...INITIAL_STATE,
  setBranchFilter: (branchFilter) => set({ branchFilter }),
  setRepoMenuOpen: (isRepoMenuOpen) => set({ isRepoMenuOpen }),
  toggleWorktreesSection: () =>
    set((s) => ({ showWorktreesSection: !s.showWorktreesSection })),
  reset: () => set({ ...INITIAL_STATE }),
}));
