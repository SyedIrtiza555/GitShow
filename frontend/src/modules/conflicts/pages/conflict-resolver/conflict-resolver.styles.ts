export const conflictResolverStyles = {
  grid: "flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-3 overflow-hidden",
  fileColumn:
    "gg-glass-card lg:col-span-4 rounded-[26px] p-4 flex flex-col gap-3 overflow-hidden",
  pickerColumn:
    "gg-glass-card lg:col-span-8 rounded-[26px] p-4 flex flex-col gap-3 overflow-hidden",
  fileBtn:
    "w-full rounded-2xl px-3 py-2.5 text-left transition-colors cursor-pointer",
  fileBtnActive:
    "bg-red-500/12 text-red-700 dark:text-red-300 border border-red-500/20",
  fileBtnIdle: "bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)]",
  sideBySideGrid: "grid grid-cols-1 md:grid-cols-2 gap-3",
  sideCard:
    "rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-3 overflow-x-auto",
  codeBlock: "gg-mono text-[11.5px] whitespace-pre text-[var(--gg-ink)] mt-1.5",
} as const;
