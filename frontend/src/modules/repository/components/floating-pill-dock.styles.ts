export const floatingDockStyles = {
  outerAnchor:
    "fixed bottom-4 left-1/2 -translate-x-1/2 z-40 flex flex-col items-center pointer-events-none",
  dockPill:
    "gg-dock-shell pointer-events-auto rounded-full px-3 py-2 flex items-center gap-1.5 sm:gap-2.5",
  navItem:
    "relative flex flex-col items-center justify-center min-w-[60px] px-2.5 py-1.5 rounded-2xl transition-all duration-150 cursor-pointer",
  navActive:
    "bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  navIdle:
    "text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
  navLabel: "text-[10.5px] font-medium mt-0.5 tracking-[-0.01em]",
  countBadge:
    "absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-sky-500 text-white text-[10px] font-semibold flex items-center justify-center leading-none",
  conflictBadge:
    "absolute top-1 right-2 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-semibold flex items-center justify-center leading-none",
  orbButton:
    "gg-orb-button pointer-events-auto mx-1.5 h-12 w-12 rounded-full flex items-center justify-center text-white transition-all duration-200 cursor-pointer shrink-0",
  orbPopover:
    "gg-glass-popover pointer-events-auto mb-3 w-72 rounded-[26px] p-2.5 animate-in fade-in slide-in-from-bottom-2 duration-150",
  orbItem:
    "w-full text-left rounded-2xl px-3 py-2.5 hover:bg-[var(--gg-tile)] transition-colors flex items-center gap-3 cursor-pointer",
  orbIconWrap:
    "h-8 w-8 rounded-xl flex items-center justify-center shrink-0",
} as const;
