export const stashesShelfStyles = {
  grid: "flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden bg-[var(--gg-glass)]",
  leftPane:
    "lg:col-span-6 bg-[var(--gg-canvas)] border-b lg:border-b-0 lg:border-r border-[var(--gg-hairline)] flex flex-col overflow-hidden",
  rightPane:
    "lg:col-span-6 bg-[var(--gg-glass)] flex flex-col overflow-hidden",
  paneHeader:
    "h-9 px-3.5 border-b border-[var(--gg-hairline)] flex items-center justify-between gap-2 shrink-0",
  itemRow:
    "group rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3 py-2 flex items-center justify-between gap-3",
} as const;
