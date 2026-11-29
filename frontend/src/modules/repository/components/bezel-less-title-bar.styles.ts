export const titleBarStyles = {
  shell:
    "gg-drag-region gg-glass-card h-9 px-3 rounded-full flex items-center justify-between gap-2 shrink-0 relative z-40 transition-all duration-200",
  leftCluster: "gg-no-drag flex items-center gap-2 min-w-0",
  trafficGroup: "flex items-center gap-1.5 pr-1",
  trafficRed:
    "h-2.5 w-2.5 rounded-full bg-[#FF5F56] hover:brightness-95 border border-black/8 transition-transform hover:scale-110 cursor-pointer",
  trafficYellow:
    "h-2.5 w-2.5 rounded-full bg-[#FFBD2E] hover:brightness-95 border border-black/8 transition-transform hover:scale-110 cursor-pointer",
  trafficGreen:
    "h-2.5 w-2.5 rounded-full bg-[#27C93F] hover:brightness-95 border border-black/8 transition-transform hover:scale-110 cursor-pointer",
  compactPill:
    "inline-flex items-center gap-1.5 rounded-full hover:bg-[var(--gg-tile)] px-2.5 py-1 text-[12px] font-medium text-[var(--gg-ink)] transition-colors active:scale-[0.97] cursor-pointer max-w-[240px]",
  menuTrigger:
    "inline-flex items-center gap-1 rounded-full hover:bg-[var(--gg-tile)] px-2.5 py-1 text-[12px] font-medium text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] transition-colors active:scale-[0.97] cursor-pointer",
  syncDot:
    "inline-flex items-center gap-1 rounded-full bg-sky-500/12 text-sky-600 dark:text-sky-300 px-2 py-0.5 text-[10.5px] font-semibold",
  rightCluster: "gg-no-drag flex items-center gap-1",
  cmdKPill:
    "hidden sm:inline-flex items-center gap-1.5 rounded-full bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border border-[var(--gg-hairline)] px-2.5 py-0.5 text-[11.5px] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] transition-colors active:scale-[0.97] cursor-pointer",
  kbdTag:
    "rounded bg-black/5 dark:bg-white/10 px-1 py-0 text-[10px] font-medium gg-mono text-[var(--gg-ink-muted)]",
  iconBtn:
    "h-7 w-7 rounded-full flex items-center justify-center text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors active:scale-[0.95] cursor-pointer",
  menuBackdrop: "fixed inset-0 z-30",
  dropdown:
    "gg-glass-popover absolute left-0 top-9 w-72 rounded-[22px] p-2 z-50",
  menuSectionLabel:
    "px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]",
  menuItem:
    "w-full text-left rounded-xl px-2.5 py-1.5 hover:bg-[var(--gg-tile)] transition-colors flex items-center justify-between gap-2 text-[12px] font-medium text-[var(--gg-ink)] cursor-pointer",
  menuDivider: "my-1 border-t border-[var(--gg-hairline)]",
} as const;
