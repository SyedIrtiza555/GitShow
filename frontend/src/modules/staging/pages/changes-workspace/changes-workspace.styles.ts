export const changesWorkspaceStyles = {
  grid: "flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden bg-[var(--gg-glass)]",
  leftColumn:
    "lg:col-span-4 bg-[var(--gg-canvas)] border-b lg:border-b-0 lg:border-r border-[var(--gg-hairline)] p-3 flex flex-col gap-2.5 overflow-hidden",
  rightColumn:
    "lg:col-span-8 bg-[var(--gg-glass)] flex flex-col overflow-hidden",
  rightHeader:
    "h-9 px-3.5 border-b border-[var(--gg-hairline)] flex items-center justify-between gap-2 shrink-0",
  sectionHeader:
    "flex items-center justify-between text-[10.5px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)] px-1",
  fileList: "flex-1 overflow-y-auto space-y-1 pr-0.5",
  fileItem:
    "group w-full rounded-md px-2 py-1.5 flex items-center justify-between gap-2 transition-colors cursor-pointer text-left",
  fileItemActive:
    "bg-[var(--gg-accent-soft)] text-[var(--gg-ink)]",
  fileItemIdle:
    "hover:bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  composerCard:
    "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-2.5 space-y-2 shrink-0",
  composerInput:
    "w-full rounded-md bg-[var(--gg-glass-strong)] border border-[var(--gg-border)] px-2.5 py-1.5 text-[12px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:border-[var(--gg-accent-indicator)] resize-none gg-selectable",
  hunkCard:
    "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] overflow-hidden",
  hunkBar:
    "px-3 py-1.5 border-b border-[var(--gg-hairline)] flex items-center justify-between gap-2 text-[11.5px]",
  diffLine:
    "w-full text-left px-3 py-0.5 gg-mono text-[11.5px] flex items-center gap-2 whitespace-pre transition-colors",
  lineAdd:
    "bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 cursor-pointer",
  lineDel:
    "bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 cursor-pointer",
  lineSelected:
    "ring-1 ring-inset ring-[var(--gg-accent-indicator)] bg-[var(--gg-accent-soft)]",
  lineContext: "text-[var(--gg-ink-secondary)]",
} as const;
