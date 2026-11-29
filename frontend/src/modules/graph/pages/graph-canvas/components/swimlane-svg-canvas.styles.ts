export const swimlaneCanvasStyles = {
  viewport: "flex-1 overflow-auto relative select-none cursor-grab active:cursor-grabbing",
  stickyHeaderRow:
    "sticky top-0 z-20 flex items-center backdrop-blur-xl bg-white/84 dark:bg-slate-900/84 border-b border-[var(--gg-hairline)] w-fit min-w-full",
  timeAxisHeader:
    "shrink-0 h-10 flex items-center justify-center text-[11px] font-semibold tracking-wide text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] cursor-pointer transition-colors",
  colHeaderCell:
    "shrink-0 h-10 px-2 flex items-center justify-center gap-1.5 group relative",
  colTitlePrimary:
    "text-[12.5px] font-bold tracking-[-0.015em] text-[var(--gg-ink)] truncate",
  colTitleSecondary:
    "text-[12px] font-medium tracking-[-0.01em] text-[var(--gg-ink-secondary)] truncate",
  colAddBtn:
    "opacity-0 group-hover:opacity-100 h-5 w-5 rounded-full bg-[var(--gg-tile)] hover:bg-sky-500 hover:text-white text-[var(--gg-ink-secondary)] flex items-center justify-center transition-all cursor-pointer shrink-0",
  calloutBubble: "w-full h-full flex items-center pointer-events-none",
  calloutCard:
    "pointer-events-auto max-w-[162px] rounded-[16px] bg-white/92 dark:bg-slate-800/92 border border-slate-200/85 dark:border-white/10 shadow-xs px-2.5 py-1.5 text-left transition-all duration-150 hover:scale-[1.02] active:scale-[0.98] cursor-pointer",
  calloutCardSelected:
    "ring-2 ring-sky-500/60 bg-white dark:bg-slate-800 shadow-md",
  tagCalloutWrap: "w-full h-full flex items-center pointer-events-none",
  tagCard:
    "pointer-events-auto rounded-[14px] bg-gradient-to-b from-white to-slate-100/95 dark:from-slate-800 dark:to-slate-900 border border-slate-300/80 dark:border-white/15 shadow-xs px-3 py-1 text-center min-w-[68px] cursor-pointer hover:border-sky-400 active:scale-[0.97] transition-all",
  inlineWhisper:
    "pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/78 dark:bg-slate-900/78 border border-[var(--gg-hairline)] px-2 py-0.5 text-[10.5px] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] max-w-[146px] truncate cursor-pointer transition-colors",
  contextMenuBackdrop: "fixed inset-0 z-40",
  contextMenuCard:
    "gg-glass-popover fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-64 rounded-[24px] p-2",
  contextItem:
    "w-full text-left rounded-xl px-3 py-2 text-[12.5px] text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] flex items-center gap-2.5 cursor-pointer transition-colors",
  contextItemDanger:
    "w-full text-left rounded-xl px-3 py-2 text-[12.5px] text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center gap-2.5 cursor-pointer transition-colors",
} as const;
