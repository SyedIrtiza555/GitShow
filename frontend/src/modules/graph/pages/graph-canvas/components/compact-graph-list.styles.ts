export const compactListStyles = {
  viewport: "flex-1 overflow-y-auto px-2 py-1.5 relative",
  wipRow:
    "group w-full h-[40px] rounded-lg px-2 mb-1 flex items-center justify-between gap-2 bg-[var(--gg-tile)] border border-dashed border-[var(--gg-accent-border)] transition-colors",
  row:
    "group w-full h-[38px] rounded-md px-2 flex items-center justify-between gap-2 transition-colors",
  rowSelected:
    "bg-[var(--gg-accent-soft)] text-[var(--gg-ink)]",
  rowDropTarget:
    "ring-2 ring-inset ring-[var(--gg-accent-indicator)] bg-[var(--gg-accent-soft)]",
  rowIdle: "hover:bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  rowMainBtn:
    "flex-1 min-w-0 h-full flex items-center gap-2 text-left cursor-pointer",
  badgeRow: "flex items-center gap-1 shrink-0",
  rolePill:
    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10.5px] font-semibold border border-[var(--gg-hairline)] shrink-0 gg-mono",
  remotePill:
    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--gg-tile)] border border-[var(--gg-hairline)] text-[10px] font-medium text-[var(--gg-ink-secondary)] shrink-0 gg-mono",
  tagPill:
    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/12 text-emerald-800 dark:text-emerald-300 text-[10.5px] font-semibold shrink-0 gg-mono",
  stashPill:
    "inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--gg-tile)] border border-[var(--gg-border)] text-[var(--gg-ink-secondary)] text-[10.5px] font-semibold shrink-0",
  agentBadge:
    "inline-flex items-center justify-center h-5 w-5 rounded bg-[var(--gg-tile)] border border-[var(--gg-hairline)] text-[var(--gg-accent-text)] shrink-0",
  subject: "text-[12.5px] font-medium truncate flex-1 min-w-0",
  meta: "text-[11px] text-[var(--gg-ink-muted)] shrink-0 hidden sm:inline tabular-nums",
  progressiveActions:
    "hidden group-hover:flex group-focus-within:flex items-center gap-0.5 shrink-0",
} as const;
