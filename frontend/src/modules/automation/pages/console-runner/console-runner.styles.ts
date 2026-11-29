export const consoleRunnerStyles = {
  grid: "flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden",
  logCard:
    "gg-glass-card lg:col-span-7 rounded-[26px] p-5 flex flex-col gap-3 overflow-hidden",
  scriptsCard:
    "gg-glass-card lg:col-span-5 rounded-[26px] p-5 flex flex-col gap-3 overflow-hidden",
  logStream:
    "flex-1 overflow-y-auto rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-3 space-y-1.5 gg-mono text-[11.5px] gg-selectable",
  scriptChipRow: "flex flex-wrap gap-1.5",
} as const;
