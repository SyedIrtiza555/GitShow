export const conflictResolverStyles = {
  grid: "flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden bg-[var(--gg-glass)]",
  fileColumn:
    "lg:col-span-4 bg-[var(--gg-canvas)] border-b lg:border-b-0 lg:border-r border-[var(--gg-hairline)] p-3.5 flex flex-col gap-2.5 overflow-hidden",
  pickerColumn:
    "lg:col-span-8 bg-[var(--gg-glass)] p-3.5 flex flex-col gap-2.5 overflow-hidden",
  fileBtn:
    "w-full rounded-md px-2.5 py-2 text-left transition-colors cursor-pointer border",
  fileBtnActive:
    "bg-red-500/12 text-red-700 dark:text-red-300 border-red-500/25",
  fileBtnIdle:
    "bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border-[var(--gg-hairline)]",
  sideBySideGrid: "grid grid-cols-1 md:grid-cols-2 gap-2.5",
  sideCard:
    "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-2.5 overflow-x-auto",
  codeBlock: "gg-mono text-[11.5px] whitespace-pre text-[var(--gg-ink)] mt-1.5",
} as const;
