export const titleBarStyles = {
  shell:
    "group/titlebar gg-drag-region h-8 px-2 bg-[var(--gg-canvas)] border-b border-[var(--gg-hairline)] grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 shrink-0 relative z-40 select-none",
  leftCluster:
    "gg-no-drag justify-self-start flex items-center gap-1 min-w-0 max-w-full",
  brandMark:
    "h-6 w-6 rounded flex items-center justify-center text-[var(--gg-accent-text)] shrink-0",
  menuBar:
    "flex items-center gap-0.5 transition-opacity duration-150",
  menuBarHiddenUntilHover:
    "opacity-0 group-hover/titlebar:opacity-100 focus-within:opacity-100",
  menuBarPinnedOpen: "opacity-100",
  menuTrigger:
    "h-6 px-2 rounded text-[11.5px] font-medium text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors cursor-pointer whitespace-nowrap",
  menuTriggerActive:
    "h-6 px-2 rounded text-[11.5px] font-medium bg-[var(--gg-tile-hover)] text-[var(--gg-ink)] cursor-pointer whitespace-nowrap",
  centerTitle:
    "gg-no-drag inline-flex items-center gap-1.5 px-2 h-6 rounded hover:bg-[var(--gg-tile)] text-[11.5px] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] transition-colors cursor-pointer max-w-[280px] min-w-0",
  syncDot:
    "inline-flex items-center gap-0.5 rounded bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] px-1.5 py-0 text-[10px] font-semibold shrink-0 tabular-nums",
  rightCluster: "gg-no-drag justify-self-end flex items-center gap-0.5 shrink-0",
  winControlsGroup:
    "flex items-center ml-1 pl-1 border-l border-[var(--gg-hairline)]",
  winBtn:
    "h-7 w-8 flex items-center justify-center text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors cursor-pointer",
  winCloseBtn:
    "h-7 w-8 flex items-center justify-center text-[var(--gg-ink-secondary)] hover:bg-red-600 hover:text-white transition-colors cursor-pointer",
  menuBackdrop: "fixed inset-0 z-30",
  dropdown:
    "gg-glass-popover absolute left-0 top-7 w-64 rounded-lg p-1 z-50",
  centerDropdown:
    "gg-glass-popover absolute left-1/2 -translate-x-1/2 top-7 w-68 rounded-lg p-1 z-50",
  menuSectionLabel:
    "px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]",
  menuItem:
    "w-full text-left rounded-md px-2.5 py-1.5 hover:bg-[var(--gg-tile)] transition-colors flex items-center justify-between gap-3 text-[12px] text-[var(--gg-ink)] cursor-pointer",
  menuKbd:
    "text-[10.5px] gg-mono text-[var(--gg-ink-muted)] shrink-0",
  menuDivider: "my-1 border-t border-[var(--gg-hairline)]",
} as const;
