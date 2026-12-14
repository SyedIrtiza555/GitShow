export const graphCanvasStyles = {
  card: "relative flex-1 min-w-0 bg-[var(--gg-glass)] flex flex-col overflow-hidden",
  fileFilterBanner:
    "px-3.5 py-1.5 bg-[var(--gg-accent-soft)] border-b border-[var(--gg-hairline)] flex items-center justify-between text-[11.5px] text-[var(--gg-accent-text)] shrink-0",
  opBanner:
    "px-3.5 py-1.5 bg-amber-500/14 border-b border-amber-500/20 flex items-center justify-between gap-2 text-[11.5px] text-amber-800 dark:text-amber-200 shrink-0",
  emptyBox:
    "flex-1 flex flex-col items-center justify-center text-center p-8 gap-2 text-[var(--gg-ink-muted)] text-[12.5px]",
} as const;
