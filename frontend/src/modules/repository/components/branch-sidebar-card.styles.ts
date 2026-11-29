export const branchSidebarStyles = {
  shell:
    "gg-glass-card w-[264px] shrink-0 rounded-[26px] p-3.5 flex flex-col gap-3 overflow-hidden",
  summaryGrid: "grid grid-cols-2 gap-2",
  metricTile:
    "rounded-[18px] bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-2.5 flex flex-col justify-between cursor-pointer hover:bg-[var(--gg-tile-hover)] transition-colors",
  metricLabel: "text-[11px] font-medium text-[var(--gg-ink-secondary)]",
  metricValue:
    "text-[18px] font-semibold tracking-[-0.02em] text-[var(--gg-ink)] mt-0.5 tabular-nums",
  metricSub: "text-[10.5px] text-[var(--gg-ink-muted)] mt-0.5 truncate",
  filterInputWrap:
    "relative flex items-center rounded-full bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3 py-1.5",
  filterInput:
    "w-full bg-transparent text-[12px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  scrollArea: "flex-1 overflow-y-auto space-y-3 pr-0.5",
  sectionHeader:
    "flex items-center justify-between px-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]",
  branchRow:
    "group w-full rounded-2xl px-2.5 py-2 flex items-center justify-between gap-2 transition-colors cursor-pointer",
  branchRowActive:
    "bg-sky-500/12 dark:bg-sky-400/15 text-[var(--gg-ink)]",
  branchRowIdle:
    "hover:bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  roleDot: "h-2.5 w-2.5 rounded-full shrink-0",
  footerTools:
    "pt-2 border-t border-[var(--gg-hairline)] flex items-center justify-between gap-1",
  toolBtn:
    "flex-1 h-8 rounded-full bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] text-[11.5px] font-medium text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] flex items-center justify-center gap-1.5 transition-colors cursor-pointer",
} as const;
