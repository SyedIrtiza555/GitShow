export const graphCanvasStyles = {
  card: "gg-glass-card relative flex-1 min-w-0 rounded-[26px] flex flex-col overflow-hidden",
  fileFilterBanner:
    "px-4 py-1.5 bg-sky-500/10 border-b border-sky-500/15 flex items-center justify-between text-[11.5px] text-sky-700 dark:text-sky-300 shrink-0 pr-56",
  opBanner:
    "px-4 py-1.5 bg-amber-500/14 border-b border-amber-500/20 flex items-center justify-between gap-2 text-[11.5px] text-amber-800 dark:text-amber-200 shrink-0 pr-56",
  emptyBox:
    "flex-1 flex flex-col items-center justify-center text-center p-8 text-[var(--gg-ink-muted)] text-[13px]",
} as const;
