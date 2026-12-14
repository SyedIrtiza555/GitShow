export const settingsModalStyles = {
  sectionList: "space-y-3",
  groupBox:
    "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-3 space-y-2.5",
  groupLabel:
    "text-[10.5px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]",
  row: "flex items-center justify-between gap-3",
  rowTitle: "text-[12.5px] font-medium text-[var(--gg-ink)]",
  rowDesc: "text-[11.5px] text-[var(--gg-ink-secondary)] mt-0.5",
  switchTrack:
    "relative inline-flex h-5.5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-150",
  switchThumb:
    "pointer-events-none inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow-xs transition-transform duration-150",
} as const;
