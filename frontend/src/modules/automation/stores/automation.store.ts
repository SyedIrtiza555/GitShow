import { create } from "zustand";
import type {
  ICommandLogEntry,
  IScriptOutputEvent,
} from "@/shared/types/git.types";

export interface IAutomationUiState {
  paletteQuery: string;
  commandLog: ICommandLogEntry[];
  scriptLines: IScriptOutputEvent[];
  isScriptRunning: boolean;
  scriptStatusText: string;

  setPaletteQuery: (q: string) => void;
  appendCommandLog: (entry: ICommandLogEntry) => void;
  clearCommandLog: () => void;
  appendScriptLine: (line: IScriptOutputEvent) => void;
  clearScriptLines: () => void;
  setScriptStatus: (running: boolean, text: string) => void;
  reset: () => void;
}

const INITIAL_STATE = {
  paletteQuery: "",
  commandLog: [] as ICommandLogEntry[],
  scriptLines: [] as IScriptOutputEvent[],
  isScriptRunning: false,
  scriptStatusText: "Idle",
};

export const useAutomationUiStore = create<IAutomationUiState>()((set) => ({
  ...INITIAL_STATE,
  setPaletteQuery: (paletteQuery) => set({ paletteQuery }),
  appendCommandLog: (entry) =>
    set((s) => ({ commandLog: [entry, ...s.commandLog].slice(0, 150) })),
  clearCommandLog: () => set({ commandLog: [] }),
  appendScriptLine: (line) =>
    set((s) => ({ scriptLines: [...s.scriptLines.slice(-1200), line] })),
  clearScriptLines: () => set({ scriptLines: [] }),
  setScriptStatus: (isScriptRunning, scriptStatusText) =>
    set({ isScriptRunning, scriptStatusText }),
  reset: () => set({ ...INITIAL_STATE }),
}));
