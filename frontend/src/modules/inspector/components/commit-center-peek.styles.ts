export const centerPeekStyles = {
  backdrop:
    "fixed inset-0 z-40 bg-black/55 flex items-center justify-center p-4 sm:p-6",
  panel:
    "gg-peek-panel w-full max-w-4xl h-[85vh] rounded-xl flex flex-col overflow-hidden",
  topBar:
    "px-4 py-2.5 border-b border-[var(--gg-hairline)] flex items-center justify-between gap-3 shrink-0",
  navStepper:
    "inline-flex items-center rounded-md bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-0.5 gap-0.5",
  stepBtn:
    "h-6.5 px-2 rounded text-[11.5px] font-medium text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile-hover)] disabled:opacity-35 disabled:pointer-events-none flex items-center gap-1 cursor-pointer transition-colors",
  metaSection:
    "px-4 py-3 border-b border-[var(--gg-hairline)] space-y-2 shrink-0",
  avatar:
    "h-7 w-7 rounded-md bg-[var(--gg-accent-soft)] border border-[var(--gg-accent-border)]/50 text-[var(--gg-accent-text)] text-[11px] font-semibold flex items-center justify-center shrink-0",
  subjectTitle:
    "text-[16px] font-semibold tracking-[-0.015em] leading-snug text-[var(--gg-ink)] gg-selectable",
  bodyNote:
    "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3 py-2 text-[12px] leading-relaxed text-[var(--gg-ink-secondary)] whitespace-pre-wrap max-h-28 overflow-y-auto gg-selectable",
  macroStatBar:
    "px-4 py-2 bg-[var(--gg-tile)] border-b border-[var(--gg-hairline)] flex flex-wrap items-center justify-between gap-3 shrink-0",
  filterBox:
    "flex items-center rounded-md bg-[var(--gg-glass-strong)] border border-[var(--gg-border)] px-2.5 h-7 gap-1.5 w-48 sm:w-56",
  filterInput:
    "w-full bg-transparent text-[11.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  scrollViewport: "flex-1 overflow-y-auto px-4 py-3 space-y-2.5",
  fileCard:
    "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] overflow-hidden",
  fileCardHeader:
    "w-full px-3 py-2 flex items-center justify-between gap-2 hover:bg-[var(--gg-tile-hover)] transition-colors cursor-pointer",
  statusBadgeBase:
    "h-5 min-w-[20px] px-1.5 rounded text-[10px] font-bold flex items-center justify-center shrink-0",
  hunkHeader:
    "px-3 py-1 bg-[var(--gg-accent-soft)] border-y border-[var(--gg-hairline)] text-[11px] gg-mono text-[var(--gg-accent-text)] flex items-center justify-between gap-2",
  diffTable: "overflow-x-auto py-1 gg-mono text-[11.5px] leading-[1.55] gg-selectable",
  lineRowBase: "flex items-start px-3 min-w-fit whitespace-pre",
  lineAdd:
    "bg-emerald-500/[0.11] text-emerald-900 dark:text-emerald-200",
  lineDel:
    "bg-red-500/[0.11] text-red-900 dark:text-red-200",
  lineCtx: "text-[var(--gg-ink-secondary)]",
  wordChangedAdd:
    "bg-emerald-500/30 dark:bg-emerald-400/30 rounded-[3px] px-0.5",
  wordChangedDel:
    "bg-red-500/28 dark:bg-red-400/30 rounded-[3px] px-0.5",
  lineNoGutter:
    "w-9 shrink-0 pr-2 text-right text-[10.5px] text-[var(--gg-ink-muted)] select-none opacity-75",
  collapsedNotice:
    "px-3.5 py-2.5 text-[12px] text-[var(--gg-ink-secondary)] flex items-center justify-between gap-2 border-t border-[var(--gg-hairline)]",
} as const;
