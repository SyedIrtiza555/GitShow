export const compactBranchMenuStyles = {
  bar: "px-3 py-1.5 border-b border-[var(--gg-hairline)] flex items-center justify-between gap-2 shrink-0 bg-[var(--gg-glass)]",
  leftCluster: "flex items-center gap-1.5 min-w-0 flex-1",
  menuBtn:
    "h-7 px-2 rounded-md bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border border-[var(--gg-hairline)] inline-flex items-center gap-1.5 text-[11.5px] font-medium text-[var(--gg-ink)] transition-colors cursor-pointer shrink-0",
  menuBtnActive:
    "h-7 px-2 rounded-md bg-[var(--gg-accent-soft)] border border-[var(--gg-accent-border)] inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[var(--gg-accent-text)] transition-colors cursor-pointer shrink-0",
  lensGroup:
    "inline-flex items-center rounded-md bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-0.5 gap-0.5 shrink-0",
  lensBtn:
    "h-6 w-6 rounded flex items-center justify-center transition-colors cursor-pointer",
  lensBtnActive:
    "bg-[var(--gg-accent-solid)] text-[var(--gg-accent-contrast)] font-semibold",
  lensBtnIdle:
    "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile-hover)]",
  rightCluster: "flex items-center gap-1.5 shrink-0",
  searchBox:
    "flex items-center rounded-md bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-2 h-7 gap-1.5 w-36 sm:w-48 focus-within:border-[var(--gg-accent-indicator)] transition-colors",
  searchInput:
    "w-full bg-transparent text-[11.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  backdrop: "fixed inset-0 z-30",
  popover:
    "gg-glass-popover absolute left-0 top-8.5 z-40 w-76 max-h-[66vh] overflow-y-auto rounded-xl p-1.5 space-y-1",
  allRow:
    "w-full rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[12px] font-medium transition-colors cursor-pointer",
  allRowActive:
    "bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] font-semibold",
  allRowIdle: "hover:bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  groupHeader:
    "flex items-center justify-between gap-2 px-2 pt-1.5 pb-0.5",
  groupTrackBtn:
    "flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] transition-colors cursor-pointer",
  groupAddBtn:
    "h-5 w-5 rounded hover:bg-[var(--gg-tile-hover)] text-[var(--gg-ink-muted)] hover:text-[var(--gg-accent-text)] flex items-center justify-center transition-colors cursor-pointer",
  branchItem:
    "group w-full rounded-lg px-2 py-1 flex items-center justify-between gap-2 text-left transition-colors",
  branchItemActive:
    "bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)]",
  branchItemIdle: "hover:bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  checkoutQuickBtn:
    "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 h-5 px-1.5 rounded bg-[var(--gg-glass-strong)] border border-[var(--gg-border)] text-[10px] font-semibold text-[var(--gg-ink-secondary)] hover:text-[var(--gg-accent-text)] transition-opacity cursor-pointer shrink-0",
} as const;
