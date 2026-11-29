import { cva } from "class-variance-authority";

export const glassPrimitivesStyles = {
  card: "gg-glass-card rounded-[26px] transition-all duration-200",
  subTile:
    "rounded-[18px] bg-[var(--gg-tile)] border border-[var(--gg-hairline)] transition-colors duration-150",
  modalBackdrop:
    "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/28 dark:bg-black/60 backdrop-blur-md p-4",
  modalPanel:
    "gg-glass-popover w-full max-w-md rounded-[28px] p-6 animate-in fade-in zoom-in-95 duration-150",
  modalPanelWide:
    "gg-glass-popover w-full max-w-2xl rounded-[28px] p-6 animate-in fade-in zoom-in-95 duration-150",
  modalHeader: "flex items-start justify-between gap-3 mb-4",
  modalTitle:
    "text-[17px] font-semibold tracking-[-0.02em] text-[var(--gg-ink)]",
  modalSubtitle: "text-[12.5px] text-[var(--gg-ink-secondary)] mt-0.5",
  closeIconBtn:
    "h-8 w-8 rounded-full flex items-center justify-center text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer",
  input:
    "w-full rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3.5 py-2.5 text-[13px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:ring-2 focus:ring-sky-500/40 transition-shadow gg-selectable",
  textarea:
    "w-full rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] px-3.5 py-2.5 text-[13px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:ring-2 focus:ring-sky-500/40 transition-shadow resize-none gg-selectable",
  segmentedTrack:
    "inline-flex items-center rounded-full bg-[var(--gg-tile)] p-1 border border-[var(--gg-hairline)] gap-0.5",
  segmentedItem:
    "px-3 py-1 rounded-full text-[12px] font-medium transition-all duration-150 cursor-pointer flex items-center gap-1.5",
  segmentedActive:
    "bg-white dark:bg-slate-800 text-[var(--gg-ink)] shadow-xs",
  segmentedIdle:
    "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)]",
  toastViewport:
    "fixed top-16 right-5 z-50 flex flex-col gap-2 pointer-events-none max-w-sm",
  toastItem:
    "gg-glass-popover pointer-events-auto rounded-2xl px-4 py-3 flex items-start gap-2.5 text-[12.5px] shadow-lg",
} as const;

export const pillButtonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-full font-medium transition-all duration-150 active:scale-[0.97] cursor-pointer disabled:opacity-45 disabled:pointer-events-none select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-sky-500 hover:bg-sky-600 text-white shadow-sm shadow-sky-500/25",
        subtle:
          "bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] text-[var(--gg-ink)] border border-[var(--gg-hairline)]",
        ghost:
          "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-black/5 dark:hover:bg-white/8",
        danger:
          "bg-red-500/12 hover:bg-red-500/20 text-red-600 dark:text-red-400 border border-red-500/20",
        success:
          "bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20",
      },
      size: {
        xs: "h-7 px-2.5 text-[11.5px]",
        sm: "h-8 px-3.5 text-[12.5px]",
        md: "h-9 px-4 text-[13px]",
        lg: "h-11 px-5 text-[13.5px]",
      },
    },
    defaultVariants: {
      variant: "subtle",
      size: "sm",
    },
  },
);
