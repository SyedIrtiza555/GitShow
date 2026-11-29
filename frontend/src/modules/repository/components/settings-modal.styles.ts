export const settingsModalStyles = {
  sectionList: "space-y-4",
  groupBox:
    "rounded-[22px] bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-3.5 space-y-3",
  groupLabel:
    "text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]",
  row: "flex items-center justify-between gap-3",
  rowTitle: "text-[13px] font-medium text-[var(--gg-ink)]",
  rowDesc: "text-[11.5px] text-[var(--gg-ink-secondary)] mt-0.5",
  switchTrack:
    "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none",
  switchThumb:
    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200",
} as const;
