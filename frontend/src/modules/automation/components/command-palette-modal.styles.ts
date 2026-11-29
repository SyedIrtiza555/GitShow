export const commandPaletteStyles = {
  backdrop:
    "fixed inset-0 z-50 bg-slate-950/28 dark:bg-black/60 backdrop-blur-md flex items-start justify-center pt-20 p-4",
  panel:
    "gg-glass-popover w-full max-w-xl rounded-[28px] overflow-hidden animate-in fade-in zoom-in-95 duration-120",
  searchBar:
    "px-4 py-3.5 border-b border-[var(--gg-hairline)] flex items-center gap-2.5",
  input:
    "w-full bg-transparent text-[14px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  list: "max-h-80 overflow-y-auto p-2 space-y-0.5",
  item: "w-full text-left rounded-2xl px-3.5 py-2.5 hover:bg-[var(--gg-tile)] flex items-center justify-between gap-2 cursor-pointer transition-colors",
} as const;
