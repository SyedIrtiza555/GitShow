export const welcomeScreenStyles = {
  page: "flex-1 flex items-center justify-center p-6 overflow-y-auto",
  bentoWrap: "w-full max-w-3xl grid grid-cols-1 md:grid-cols-12 gap-4",
  heroCard:
    "gg-glass-card md:col-span-7 rounded-[30px] p-7 flex flex-col justify-between gap-6",
  eyebrow:
    "inline-flex items-center gap-2 rounded-full bg-sky-500/12 dark:bg-sky-400/15 px-3 py-1 text-[11.5px] font-semibold text-sky-700 dark:text-sky-300 w-fit",
  heroTitle:
    "text-[28px] font-semibold tracking-[-0.03em] leading-[1.15] text-[var(--gg-ink)] mt-3",
  heroCopy:
    "text-[13.5px] leading-relaxed text-[var(--gg-ink-secondary)] mt-2.5",
  actionRow: "flex flex-wrap items-center gap-2.5",
  recentsCard:
    "gg-glass-card md:col-span-5 rounded-[30px] p-6 flex flex-col gap-3",
  recentsTitle:
    "text-[14px] font-semibold tracking-[-0.01em] text-[var(--gg-ink)]",
  recentItem:
    "w-full text-left rounded-2xl bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] border border-[var(--gg-hairline)] px-3.5 py-2.5 transition-colors cursor-pointer",
} as const;
