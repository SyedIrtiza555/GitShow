export const rebaseModalStyles = {
  list: "space-y-1.5 max-h-72 overflow-y-auto pr-1 my-3",
  item: "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-2.5 flex items-center gap-2",
  select:
    "rounded-md bg-[var(--gg-glass-strong)] border border-[var(--gg-border)] px-2 py-1 text-[11.5px] font-semibold text-[var(--gg-ink)]",
  moveBtn:
    "h-6.5 w-6.5 rounded-md hover:bg-[var(--gg-tile-hover)] flex items-center justify-center text-[var(--gg-ink-secondary)] cursor-pointer",
  rewordInput:
    "mt-2 w-full rounded-md bg-[var(--gg-glass-strong)] border border-[var(--gg-border)] px-2.5 py-1.5 text-[12px] text-[var(--gg-ink)] gg-selectable",
  footer: "flex items-center justify-between gap-2 pt-2.5",
} as const;
