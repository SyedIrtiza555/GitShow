export const consoleRunnerStyles = {
  grid: "flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden bg-[var(--gg-glass)]",
  scriptsCard:
    "lg:col-span-7 bg-[var(--gg-glass)] border-b lg:border-b-0 lg:border-r border-[var(--gg-hairline)] p-3 flex flex-col gap-2 overflow-hidden min-h-0",
  logCard:
    "lg:col-span-5 bg-[var(--gg-canvas)] p-3 flex flex-col gap-2 overflow-hidden min-h-0",
  cardHeader: "flex items-center justify-between gap-2 shrink-0 px-0.5",
  scriptChipRow: "flex flex-wrap items-center gap-1 shrink-0",
  scriptChip:
    "inline-flex items-center gap-1.5 h-6.5 px-2 rounded-md text-[11.5px] font-medium bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] text-[var(--gg-ink)] border border-[var(--gg-hairline)] transition-colors duration-150 disabled:opacity-45 disabled:pointer-events-none cursor-pointer",
  terminalShell:
    "flex-1 min-h-0 rounded-lg bg-[#0b0f17] text-[#e2e8f0] border border-slate-800/90 flex flex-col overflow-hidden",
  terminalTitleBar:
    "h-8 px-2.5 bg-[#111827]/95 border-b border-white/[0.07] flex items-center justify-between gap-2 shrink-0",
  terminalStatusCluster: "flex items-center gap-2 min-w-0",
  terminalActionCluster: "flex items-center gap-0.5 shrink-0",
  terminalToolBtn:
    "inline-flex items-center justify-center h-6 w-6 rounded text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer",
  terminalStopBtn:
    "inline-flex items-center justify-center h-6 w-6 rounded bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 transition-colors cursor-pointer",
  terminalViewport:
    "flex-1 min-h-0 overflow-y-auto overflow-x-auto px-3 py-2.5 gg-mono text-[12px] leading-[1.55] gg-selectable space-y-0.5",
  terminalEmpty:
    "h-full flex flex-col items-center justify-center text-center text-slate-400 text-[12px] px-6 gap-1 select-none",
  promptRow:
    "flex items-baseline gap-2 py-0.5 text-[#f8fafc] font-semibold",
  outputRow: "whitespace-pre-wrap break-words",
  urlLink:
    "underline decoration-teal-400/60 underline-offset-2 hover:decoration-teal-300 hover:brightness-110 transition-all cursor-pointer rounded-xs",
  gitEntryCard:
    "group rounded-md bg-white/[0.035] hover:bg-white/[0.06] border border-white/[0.05] px-2.5 py-1.5 flex flex-col gap-1 transition-colors",
} as const;
