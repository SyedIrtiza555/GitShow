export const centerPeekStyles = {
  backdrop:
    "fixed inset-0 z-40 bg-slate-950/52 dark:bg-black/72 backdrop-blur-[5px] flex items-center justify-center p-4 sm:p-7",
  panel:
    "gg-peek-panel w-full max-w-4xl h-[84vh] rounded-[28px] flex flex-col overflow-hidden",
  topBar:
    "px-5 py-3 border-b border-[var(--gg-hairline)] flex items-center justify-between gap-3 shrink-0",
  navStepper:
    "inline-flex items-center rounded-full bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-0.5 gap-0.5",
  stepBtn:
    "h-7 px-2.5 rounded-full text-[11.5px] font-medium text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-black/5 dark:hover:bg-white/10 disabled:opacity-35 disabled:pointer-events-none flex items-center gap-1 cursor-pointer transition-colors",
  metaSection:
    "px-5 py-3.5 border-b border-[var(--gg-hairline)] space-y-2.5 shrink-0",
  avatar:
    "h-8 w-8 rounded-full bg-gradient-to-br from-sky-500 to-indigo-500 text-white text-[11.5px] font-semibold flex items-center justify-center shrink-0",
  subjectTitle:
    "text-[17px] font-semibold tracking-[-0.02em] leading-snug text-[var(--gg-ink)] gg-selectable",
  bodyNote:
    "rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3.5 py-2.5 text-[12px] leading-relaxed text-[var(--gg-ink-secondary)] whitespace-pre-wrap max-h-28 overflow-y-auto gg-selectable",
  macroStatBar:
    "px-5 py-2.5 bg-[var(--gg-tile)]/65 border-b border-[var(--gg-hairline)] flex flex-wrap items-center justify-between gap-3 shrink-0",
  filterBox:
    "flex items-center rounded-full bg-white/80 dark:bg-slate-900/70 border border-[var(--gg-hairline)] px-3 py-1 gap-1.5 w-48 sm:w-56",
  filterInput:
    "w-full bg-transparent text-[11.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  scrollViewport: "flex-1 overflow-y-auto px-5 py-4 space-y-3",
  fileCard:
    "rounded-[20px] bg-[var(--gg-tile)] border border-[var(--gg-hairline)] overflow-hidden",
  fileCardHeader:
    "w-full px-3.5 py-2.5 flex items-center justify-between gap-2 hover:bg-[var(--gg-tile-hover)] transition-colors cursor-pointer",
  statusBadgeBase:
    "h-5 min-w-[20px] px-1.5 rounded-md text-[10px] font-bold flex items-center justify-center shrink-0",
  hunkHeader:
    "px-3.5 py-1 bg-sky-500/[0.07] dark:bg-sky-400/[0.08] border-y border-[var(--gg-hairline)] text-[11px] gg-mono text-sky-700 dark:text-sky-300 flex items-center justify-between gap-2",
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
    "w-9 shrink-0 pr-2 text-right text-[10.5px] text-[var(--gg-ink-muted)] select-none opacity-65",
  collapsedNotice:
    "px-4 py-3 text-[12px] text-[var(--gg-ink-secondary)] flex items-center justify-between gap-2 border-t border-[var(--gg-hairline)]",
} as const;
