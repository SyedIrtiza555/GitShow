export const floatingHudStyles = {
  anchor:
    "absolute top-3 right-3 z-30 flex flex-col items-end gap-2 pointer-events-none",
  pillBar:
    "gg-glass-popover pointer-events-auto rounded-full p-1 flex items-center gap-1",
  modeBtn:
    "h-7 px-2.5 rounded-full text-[11.5px] font-medium flex items-center gap-1.5 transition-all duration-150 active:scale-[0.97] cursor-pointer",
  modeActive:
    "bg-sky-500 text-white shadow-xs",
  modeIdle:
    "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)]",
  divider: "h-4 w-px bg-[var(--gg-hairline)] mx-0.5",
  zoomCluster: "flex items-center gap-0.5",
  iconBtn:
    "h-7 w-7 rounded-full flex items-center justify-center text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors active:scale-[0.95] cursor-pointer",
  zoomReadout:
    "h-7 px-2 rounded-full text-[11.5px] font-semibold text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors cursor-pointer min-w-[48px] text-center",
  zenActiveBtn:
    "h-7 px-2.5 rounded-full bg-sky-500 text-white text-[11.5px] font-semibold flex items-center gap-1.5 shadow-xs active:scale-[0.97] cursor-pointer",
  popoverPanel:
    "gg-glass-popover pointer-events-auto w-72 rounded-[24px] p-3.5 space-y-3",
  sectionTitle:
    "text-[10.5px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)] mb-1.5",
  presetRow: "grid grid-cols-5 gap-1",
  presetChip:
    "h-7 rounded-full text-[11px] font-medium transition-colors cursor-pointer flex items-center justify-center",
  presetChipActive:
    "bg-sky-500 text-white",
  presetChipIdle:
    "bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)]",
  searchWrap:
    "flex items-center rounded-full bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3 py-1.5 gap-1.5",
  searchInput:
    "w-full bg-transparent text-[12px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  toggleRow:
    "w-full rounded-xl bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] px-3 py-2 flex items-center justify-between text-[12px] font-medium text-[var(--gg-ink)] cursor-pointer transition-colors",
} as const;
