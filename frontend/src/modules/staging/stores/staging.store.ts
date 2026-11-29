import { create } from "zustand";

export interface IStagingUiState {
  selectedFilePath: string | null;
  diffScope: "unstaged" | "staged";
  selectedLinesByHunk: Record<number, number[]>;
  commitMessage: string;
  amendCommit: boolean;

  selectFile: (filePath: string | null, scope?: "unstaged" | "staged") => void;
  toggleLineSelection: (hunkIdx: number, lineIdx: number) => void;
  clearLineSelection: () => void;
  setCommitMessage: (msg: string) => void;
  setAmendCommit: (amend: boolean) => void;
  reset: () => void;
}

const INITIAL_STATE = {
  selectedFilePath: null as string | null,
  diffScope: "unstaged" as "unstaged" | "staged",
  selectedLinesByHunk: {} as Record<number, number[]>,
  commitMessage: "",
  amendCommit: false,
};

export const useStagingUiStore = create<IStagingUiState>()((set) => ({
  ...INITIAL_STATE,
  selectFile: (selectedFilePath, scope) =>
    set((s) => ({
      selectedFilePath,
      diffScope: scope ?? s.diffScope,
      selectedLinesByHunk: {},
    })),
  toggleLineSelection: (hunkIdx, lineIdx) =>
    set((s) => {
      const prev = s.selectedLinesByHunk[hunkIdx] ?? [];
      const exists = prev.includes(lineIdx);
      const next = exists
        ? prev.filter((i) => i !== lineIdx)
        : [...prev, lineIdx];
      return {
        selectedLinesByHunk: {
          ...s.selectedLinesByHunk,
          [hunkIdx]: next,
        },
      };
    }),
  clearLineSelection: () => set({ selectedLinesByHunk: {} }),
  setCommitMessage: (commitMessage) => set({ commitMessage }),
  setAmendCommit: (amendCommit) => set({ amendCommit }),
  reset: () => set({ ...INITIAL_STATE }),
}));
