export const commitContextMenuStyles = {
  backdrop: "fixed inset-0 z-40",
  card: "gg-glass-popover fixed z-50 w-56 rounded-xl p-1.5 shadow-[var(--gg-shadow-dock)] focus:outline-none select-none",
  header: "px-2.5 py-1.5 border-b border-[var(--gg-hairline)] mb-1",
  separator: "my-1 h-px bg-[var(--gg-hairline)] mx-1.5",
  item: "w-full text-left rounded-lg px-2.5 py-1.5 text-[12px] text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] focus:bg-[var(--gg-tile)] focus:outline-none flex items-center gap-2 cursor-pointer transition-colors",
  submenuTrigger:
    "w-full text-left rounded-lg px-2.5 py-1.5 text-[12px] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] focus:bg-[var(--gg-tile)] focus:outline-none flex items-center justify-between gap-2 cursor-pointer transition-colors",
  submenuTriggerOpen: "bg-[var(--gg-tile)] text-[var(--gg-ink)]",
  submenuCard:
    "gg-glass-popover absolute z-50 w-56 rounded-xl p-1.5 shadow-[var(--gg-shadow-dock)] select-none",
  itemDanger:
    "w-full text-left rounded-lg px-2.5 py-1.5 text-[12px] text-red-600 dark:text-red-400 hover:bg-red-500/10 focus:bg-red-500/10 focus:outline-none flex items-center gap-2 cursor-pointer transition-colors",
} as const;
