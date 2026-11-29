export const commitInspectorStyles = {
  shell:
    "gg-glass-card w-[340px] xl:w-[380px] shrink-0 rounded-[26px] p-4 flex flex-col gap-3 overflow-hidden",
  header: "flex items-start justify-between gap-2",
  avatar:
    "h-9 w-9 rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-white text-[12px] font-semibold flex items-center justify-center shrink-0",
  authorName: "text-[13px] font-semibold text-[var(--gg-ink)] truncate",
  dateSub: "text-[11px] text-[var(--gg-ink-muted)] truncate",
  messageBox:
    "rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-3 text-[12.5px] leading-relaxed text-[var(--gg-ink)] whitespace-pre-wrap max-h-28 overflow-y-auto gg-selectable",
  scrollBody: "flex-1 overflow-y-auto space-y-1.5 pr-0.5",
  fileRow:
    "rounded-2xl bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border border-[var(--gg-hairline)] px-3 py-2 flex items-center justify-between gap-2 transition-colors",
  diffContainer:
    "flex-1 overflow-auto rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-2.5 space-y-0.5 gg-mono text-[11px] gg-selectable",
  diffAdd:
    "bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 px-2 py-0.5 rounded-md whitespace-pre",
  diffDel:
    "bg-red-500/12 text-red-700 dark:text-red-300 px-2 py-0.5 rounded-md whitespace-pre",
  diffHunk: "text-sky-600 dark:text-sky-400 px-2 py-1 font-semibold whitespace-pre",
  diffHeader:
    "text-[var(--gg-ink)] font-semibold px-2 pt-2 pb-0.5 whitespace-pre",
  diffContext: "text-[var(--gg-ink-secondary)] px-2 py-0.5 whitespace-pre",
} as const;
