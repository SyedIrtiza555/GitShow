export const rebaseModalStyles = {
  list: "space-y-2 max-h-72 overflow-y-auto pr-1 my-3",
  item: "rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-3 flex items-center gap-2.5",
  select:
    "rounded-xl bg-white dark:bg-slate-800 border border-[var(--gg-hairline)] px-2.5 py-1 text-[12px] font-semibold text-[var(--gg-ink)]",
  moveBtn:
    "h-7 w-7 rounded-full hover:bg-black/6 dark:hover:bg-white/10 flex items-center justify-center text-[var(--gg-ink-secondary)] cursor-pointer",
  rewordInput:
    "mt-2 w-full rounded-xl bg-white dark:bg-slate-800 border border-[var(--gg-hairline)] px-3 py-1.5 text-[12px] text-[var(--gg-ink)] gg-selectable",
  footer: "flex items-center justify-between gap-2 pt-3",
} as const;
