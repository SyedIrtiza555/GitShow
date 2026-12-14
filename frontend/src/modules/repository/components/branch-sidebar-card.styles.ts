export const branchSidebarStyles = {
  shell:
    "hidden md:flex w-[224px] shrink-0 bg-[var(--gg-canvas)] border-r border-[var(--gg-hairline)] flex-col overflow-hidden",
  filterInputWrap:
    "h-9 px-2.5 border-b border-[var(--gg-hairline)] flex items-center gap-1.5 shrink-0",
  filterInput:
    "w-full bg-transparent text-[11.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  scrollArea: "flex-1 overflow-y-auto p-2 space-y-3",
  sectionHeader:
    "flex items-center justify-between px-1.5 pb-0.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]",
  branchRow:
    "group w-full rounded-md px-2 py-1 flex items-center justify-between gap-1.5 transition-colors",
  branchRowActive:
    "bg-[var(--gg-accent-soft)] text-[var(--gg-ink)]",
  branchRowIdle:
    "hover:bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  roleDot: "h-1.5 w-1.5 rounded-full shrink-0",
  footerTools:
    "h-8 px-2 border-t border-[var(--gg-hairline)] flex items-center justify-around gap-1 shrink-0",
} as const;
