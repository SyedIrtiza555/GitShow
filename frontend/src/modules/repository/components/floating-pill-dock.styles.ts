export const floatingDockStyles = {
  rail:
    "w-10 shrink-0 bg-[var(--gg-canvas)] border-r border-[var(--gg-hairline)] py-2 flex flex-col items-center justify-between select-none z-20",
  group: "flex flex-col items-center gap-1 w-full px-1",
  divider: "w-5 border-t border-[var(--gg-hairline)] my-1",
  railBtn:
    "relative h-8 w-8 rounded-md flex items-center justify-center transition-colors duration-120 cursor-pointer",
  railActive:
    "bg-[var(--gg-tile)] text-[var(--gg-accent-text)] before:content-[''] before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-[2px] before:rounded-r before:bg-[var(--gg-accent-indicator)]",
  railIdle:
    "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)]",
  badgeDot:
    "absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 px-1 rounded-full bg-[var(--gg-accent-solid)] text-[var(--gg-accent-contrast)] text-[9.5px] font-bold flex items-center justify-center leading-none tabular-nums",
  conflictDot:
    "absolute -top-0.5 -right-0.5 min-w-[14px] h-3.5 px-1 rounded-full bg-red-500 text-white text-[9.5px] font-bold flex items-center justify-center leading-none tabular-nums",
  livePulse:
    "absolute top-1 right-1 h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse",
  primaryBtn:
    "gg-orb-button h-7.5 w-7.5 rounded-md flex items-center justify-center transition-colors cursor-pointer",
} as const;
