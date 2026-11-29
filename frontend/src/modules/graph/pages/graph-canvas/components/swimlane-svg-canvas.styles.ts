export const swimlaneCanvasStyles = {
  viewport: "flex-1 overflow-auto relative select-none",
  stickyHeaderRow:
    "sticky top-0 z-20 flex items-center backdrop-blur-xl bg-white/82 dark:bg-slate-900/82 border-b border-[var(--gg-hairline)] w-fit min-w-full",
  timeAxisHeader:
    "w-[56px] shrink-0 h-12 flex items-center justify-center text-[11px] font-semibold tracking-wide text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] cursor-pointer transition-colors",
  colHeaderCell:
    "shrink-0 h-12 px-3 flex items-center justify-center gap-2 group relative",
  colTitlePrimary:
    "text-[13px] font-bold tracking-[-0.015em] text-[var(--gg-ink)]",
  colTitleSecondary:
    "text-[12.5px] font-medium tracking-[-0.01em] text-[var(--gg-ink-secondary)]",
  colAddBtn:
    "opacity-0 group-hover:opacity-100 h-5 w-5 rounded-full bg-[var(--gg-tile)] hover:bg-sky-500 hover:text-white text-[var(--gg-ink-secondary)] flex items-center justify-center transition-all cursor-pointer",
  calloutBubble:
    "w-full h-full flex items-center pointer-events-none",
  calloutCard:
    "pointer-events-auto max-w-[162px] rounded-[16px] bg-white/92 dark:bg-slate-800/92 border border-slate-200/85 dark:border-white/10 shadow-sm px-2.5 py-1.5 text-left transition-all hover:scale-[1.02] cursor-pointer",
  calloutCardSelected:
    "ring-2 ring-sky-500/60 bg-white dark:bg-slate-800 shadow-md",
  tagCalloutWrap:
    "w-full h-full flex items-center pointer-events-none",
  tagCard:
    "pointer-events-auto rounded-[14px] bg-gradient-to-b from-white to-slate-100/95 dark:from-slate-800 dark:to-slate-900 border border-slate-300/80 dark:border-white/15 shadow-xs px-3 py-1 text-center min-w-[68px] cursor-pointer hover:border-sky-400 transition-colors",
  inlineWhisper:
    "pointer-events-auto inline-flex items-center gap-1.5 rounded-full bg-white/75 dark:bg-slate-900/75 border border-[var(--gg-hairline)] px-2 py-0.5 text-[11px] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] max-w-[146px] truncate cursor-pointer transition-colors",
  contextMenuBackdrop: "fixed inset-0 z-40",
  contextMenuCard:
    "gg-glass-popover fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-50 w-64 rounded-[24px] p-2 animate-in fade-in zoom-in-95 duration-120",
  contextItem:
    "w-full text-left rounded-xl px-3 py-2 text-[12.5px] text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] flex items-center gap-2.5 cursor-pointer transition-colors",
  contextItemDanger:
    "w-full text-left rounded-xl px-3 py-2 text-[12.5px] text-red-600 dark:text-red-400 hover:bg-red-500/10 flex items-center gap-2.5 cursor-pointer transition-colors",
} as const;
