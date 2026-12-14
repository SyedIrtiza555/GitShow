export const commandPaletteStyles = {
  backdrop:
    "fixed inset-0 z-50 bg-black/45 flex items-start justify-center pt-16 sm:pt-20 p-4",
  panel:
    "gg-glass-popover w-full max-w-xl rounded-xl overflow-hidden shadow-[var(--gg-shadow-peek)]",
  commandRoot: "flex flex-col w-full",
  searchBar:
    "px-3.5 py-3 border-b border-[var(--gg-hairline)] flex items-center gap-2.5",
  input:
    "w-full bg-transparent text-[13.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none gg-selectable",
  kbd: "rounded border border-[var(--gg-hairline)] bg-[var(--gg-tile)] px-1.5 py-0.5 text-[10px] gg-mono text-[var(--gg-ink-muted)] shrink-0",
  list: "max-h-80 overflow-y-auto p-1.5 scroll-py-1.5",
  empty: "py-8 text-center text-[12.5px] text-[var(--gg-ink-muted)]",
  group:
    "[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:pt-2 [&_[cmdk-group-heading]]:pb-1 [&_[cmdk-group-heading]]:text-[10.5px] [&_[cmdk-group-heading]]:font-semibold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-[var(--gg-ink-muted)]",
  item: "w-full text-left rounded-lg px-2.5 py-2 flex items-center justify-between gap-3 cursor-pointer select-none transition-colors text-[var(--gg-ink-secondary)] data-[selected=true]:bg-[var(--gg-tile)] data-[selected=true]:text-[var(--gg-ink)]",
  footer:
    "px-3.5 py-2 border-t border-[var(--gg-hairline)] flex items-center justify-between text-[11px] text-[var(--gg-ink-muted)] bg-[var(--gg-tile)]/40",
} as const;
