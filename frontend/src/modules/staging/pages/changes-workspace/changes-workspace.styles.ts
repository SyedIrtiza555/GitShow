export const changesWorkspaceStyles = {
  grid: "flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden",
  leftColumn:
    "gg-glass-card lg:col-span-5 rounded-[26px] p-4 flex flex-col gap-3 overflow-hidden",
  rightColumn:
    "gg-glass-card lg:col-span-7 rounded-[26px] p-4 flex flex-col gap-3 overflow-hidden",
  sectionHeader:
    "flex items-center justify-between text-[11.5px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)] px-1",
  fileList: "flex-1 overflow-y-auto space-y-1.5 pr-0.5",
  fileItem:
    "w-full rounded-2xl px-3 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer text-left",
  fileItemActive: "bg-sky-500/12 dark:bg-sky-400/15 text-[var(--gg-ink)]",
  fileItemIdle:
    "bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] text-[var(--gg-ink)]",
  composerCard:
    "rounded-[22px] bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-3 space-y-2.5 shrink-0",
  composerInput:
    "w-full rounded-xl bg-white dark:bg-slate-900 border border-[var(--gg-hairline)] px-3 py-2 text-[12.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:ring-2 focus:ring-sky-500/40 resize-none gg-selectable",
  hunkCard:
    "rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] overflow-hidden",
  hunkBar:
    "px-3 py-2 border-b border-[var(--gg-hairline)] flex items-center justify-between gap-2 text-[11.5px]",
  diffLine:
    "w-full text-left px-3 py-0.5 gg-mono text-[11.5px] flex items-center gap-2 whitespace-pre transition-colors",
  lineAdd:
    "bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 cursor-pointer",
  lineDel:
    "bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 cursor-pointer",
  lineSelected: "ring-1 ring-inset ring-sky-500 bg-sky-500/20",
  lineContext: "text-[var(--gg-ink-secondary)]",
} as const;
