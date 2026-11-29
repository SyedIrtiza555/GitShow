import { create } from "zustand";

export interface IConflictsUiState {
  selectedConflictPath: string | null;
  setSelectedConflictPath: (path: string | null) => void;
  reset: () => void;
}

export const useConflictsUiStore = create<IConflictsUiState>()((set) => ({
  selectedConflictPath: null,
  setSelectedConflictPath: (selectedConflictPath) =>
    set({ selectedConflictPath }),
  reset: () => set({ selectedConflictPath: null }),
}));
