export const welcomeScreenStyles = {
  page: "flex-1 min-h-0 bg-[var(--gg-glass)] flex items-center justify-center p-6 overflow-y-auto",
  bentoWrap:
    "w-full max-w-2xl rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-canvas)] grid grid-cols-1 md:grid-cols-12 overflow-hidden",
  heroCard:
    "md:col-span-7 p-6 md:border-r border-b md:border-b-0 border-[var(--gg-hairline)] flex flex-col justify-between gap-6",
  eyebrow:
    "inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--gg-accent-text)] w-fit",
  heroTitle:
    "text-[20px] font-semibold tracking-[-0.02em] leading-[1.25] text-[var(--gg-ink)] mt-2",
  heroCopy:
    "text-[12.5px] leading-relaxed text-[var(--gg-ink-secondary)] mt-1.5",
  actionRow: "flex flex-wrap items-center gap-2",
  recentsCard:
    "md:col-span-5 p-5 bg-[var(--gg-glass)] flex flex-col gap-2.5",
  recentsTitle:
    "text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--gg-ink-muted)]",
  recentItem:
    "w-full text-left rounded-md hover:bg-[var(--gg-tile-hover)] border border-transparent hover:border-[var(--gg-hairline)] px-2.5 py-2 transition-colors cursor-pointer",
} as const;
