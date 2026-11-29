export const graphCanvasStyles = {
  card: "gg-glass-card flex-1 min-w-0 rounded-[26px] flex flex-col overflow-hidden",
  topBar:
    "px-4 py-3 border-b border-[var(--gg-hairline)] flex flex-wrap items-center justify-between gap-2.5 shrink-0",
  leftControls: "flex items-center gap-2 flex-wrap",
  rightControls: "flex items-center gap-2 flex-wrap",
  searchBox:
    "flex items-center rounded-full bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3 py-1 gap-1.5 w-44 sm:w-56",
  searchInput:
    "w-full bg-transparent text-[12px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  fileFilterBanner:
    "px-4 py-2 bg-sky-500/10 border-b border-sky-500/15 flex items-center justify-between text-[12px] text-sky-700 dark:text-sky-300",
  opBanner:
    "px-4 py-2 bg-amber-500/14 border-b border-amber-500/20 flex items-center justify-between gap-2 text-[12px] text-amber-800 dark:text-amber-200",
  emptyBox:
    "flex-1 flex flex-col items-center justify-center text-center p-8 text-[var(--gg-ink-muted)] text-[13px]",
} as const;
