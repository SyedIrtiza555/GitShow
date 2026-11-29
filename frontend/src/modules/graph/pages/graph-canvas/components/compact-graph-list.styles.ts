export const compactListStyles = {
  viewport: "flex-1 overflow-y-auto px-3 py-2 space-y-0.5",
  row: "w-full h-10 rounded-2xl px-2.5 flex items-center gap-3 transition-colors cursor-pointer text-left",
  rowSelected:
    "bg-sky-500/12 dark:bg-sky-400/16 text-[var(--gg-ink)]",
  rowIdle: "hover:bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  rolePill: "px-2 py-0.5 rounded-full text-[10.5px] font-semibold shrink-0",
  tagPill:
    "px-2 py-0.5 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-semibold shrink-0",
  subject: "text-[12.5px] font-medium truncate flex-1",
  meta: "text-[11px] text-[var(--gg-ink-muted)] shrink-0 hidden sm:inline",
  sha: "text-[11px] gg-mono text-[var(--gg-ink-muted)] shrink-0 w-16 text-right",
} as const;
