export const titleBarStyles = {
  shell:
    "gg-drag-region gg-glass-card h-13 px-4 rounded-[22px] flex items-center justify-between gap-3 shrink-0 relative z-30",
  leftCluster: "gg-no-drag flex items-center gap-3 min-w-0",
  trafficGroup: "flex items-center gap-2 pr-1",
  trafficRed:
    "h-3 w-3 rounded-full bg-[#FF5F56] hover:brightness-95 border border-black/8 transition-transform hover:scale-105 cursor-pointer flex items-center justify-center group",
  trafficYellow:
    "h-3 w-3 rounded-full bg-[#FFBD2E] hover:brightness-95 border border-black/8 transition-transform hover:scale-105 cursor-pointer flex items-center justify-center group",
  trafficGreen:
    "h-3 w-3 rounded-full bg-[#27C93F] hover:brightness-95 border border-black/8 transition-transform hover:scale-105 cursor-pointer flex items-center justify-center group",
  repoPill:
    "inline-flex items-center gap-2 rounded-full bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border border-[var(--gg-hairline)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--gg-ink)] transition-colors cursor-pointer max-w-[220px]",
  branchCapsule:
    "hidden sm:inline-flex items-center gap-1.5 rounded-full bg-sky-500/10 dark:bg-sky-400/15 px-3 py-1 text-[12px] font-medium text-sky-700 dark:text-sky-300",
  releaseCapsule:
    "hidden lg:inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 dark:bg-emerald-400/14 px-2.5 py-1 text-[11.5px] font-medium text-emerald-700 dark:text-emerald-300",
  centerCluster: "gg-no-drag hidden md:flex items-center gap-1.5",
  searchPill:
    "inline-flex items-center gap-2 rounded-full bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border border-[var(--gg-hairline)] px-3.5 py-1.5 text-[12px] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] transition-colors cursor-pointer min-w-[200px]",
  kbdBadge:
    "ml-auto rounded-md bg-black/5 dark:bg-white/10 px-1.5 py-0.5 text-[10.5px] font-medium gg-mono text-[var(--gg-ink-muted)]",
  rightCluster: "gg-no-drag flex items-center gap-1.5",
  iconBtn:
    "h-8 w-8 rounded-full flex items-center justify-center text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors cursor-pointer",
  repoDropdown:
    "gg-glass-popover absolute left-14 top-14 w-80 rounded-[24px] p-2.5 z-50",
  repoItem:
    "w-full text-left rounded-2xl px-3 py-2 hover:bg-[var(--gg-tile)] transition-colors flex items-center justify-between gap-2 cursor-pointer",
} as const;
