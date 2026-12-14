export const gitModalsStyles = {
  fieldGroup: "space-y-1.5 mb-3.5",
  label: "block text-[12px] font-medium text-[var(--gg-ink-secondary)]",
  input:
    "w-full rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-border)] px-3 py-2 text-[12.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:border-[var(--gg-accent-indicator)] gg-selectable",
  presetRow: "flex flex-wrap gap-1.5 mb-3",
  presetChip:
    "px-2.5 py-1 rounded-md text-[11.5px] font-medium bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border border-[var(--gg-hairline)] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] cursor-pointer transition-colors",
  checkRow:
    "flex items-center gap-2 text-[12px] text-[var(--gg-ink-secondary)] cursor-pointer mb-3.5",
  footer: "flex items-center justify-end gap-2 pt-2",
} as const;
