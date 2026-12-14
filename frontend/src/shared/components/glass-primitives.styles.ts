import { cva } from "class-variance-authority";

export const glassPrimitivesStyles = {
  card: "gg-glass-card rounded-xl transition-colors duration-150",
  subTile:
    "rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-hairline)] transition-colors duration-150",
  modalBackdrop:
    "fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4",
  modalPanel:
    "gg-glass-popover w-full max-w-md rounded-xl p-5",
  modalPanelWide:
    "gg-glass-popover w-full max-w-2xl rounded-xl p-5",
  modalHeader: "flex items-start justify-between gap-3 mb-4",
  modalTitle:
    "text-[15.5px] font-semibold tracking-[-0.015em] text-[var(--gg-ink)]",
  modalSubtitle: "text-[12px] text-[var(--gg-ink-secondary)] mt-0.5",
  closeIconBtn:
    "h-7 w-7 rounded-md flex items-center justify-center text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors cursor-pointer",
  input:
    "w-full rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-border)] px-3 py-2 text-[12.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:border-[var(--gg-accent-indicator)] transition-colors gg-selectable",
  textarea:
    "w-full rounded-lg bg-[var(--gg-tile)] border border-[var(--gg-border)] px-3 py-2 text-[12.5px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:border-[var(--gg-accent-indicator)] transition-colors resize-none gg-selectable",
  segmentedTrack:
    "inline-flex items-center rounded-lg bg-[var(--gg-tile)] p-0.5 border border-[var(--gg-hairline)] gap-0.5",
  segmentedItem:
    "px-2.5 py-1 rounded-md text-[12px] font-medium transition-colors duration-150 cursor-pointer flex items-center gap-1.5",
  segmentedActive:
    "bg-[var(--gg-glass-strong)] text-[var(--gg-ink)] border border-[var(--gg-border)] shadow-2xs",
  segmentedIdle:
    "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)]",
  toastViewport:
    "fixed top-14 right-4 z-50 flex flex-col gap-2 pointer-events-none max-w-sm",
  toastItem:
    "gg-glass-popover pointer-events-auto rounded-lg px-3.5 py-2.5 flex items-start gap-2.5 text-[12px]",
  tooltipBubble:
    "gg-tooltip fixed z-[80] pointer-events-none rounded-md px-2.5 py-1 text-[11.5px] font-medium inline-flex items-center gap-1.5 whitespace-nowrap",
  tooltipKbd:
    "rounded px-1 py-0.2 text-[10px] gg-mono opacity-80 border border-current/25",
} as const;

export const pillButtonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all duration-150 active:scale-[0.98] cursor-pointer disabled:opacity-45 disabled:pointer-events-none select-none",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--gg-accent-solid)] hover:bg-[var(--gg-accent-solid-hover)] text-[var(--gg-accent-contrast)] font-semibold border border-[var(--gg-accent-border)]",
        subtle:
          "bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] text-[var(--gg-ink)] border border-[var(--gg-border)]",
        ghost:
          "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)]",
        danger:
          "bg-red-500/12 hover:bg-red-500/20 text-red-700 dark:text-red-300 border border-red-500/25",
        success:
          "bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/25",
      },
      size: {
        xs: "h-6.5 px-2 text-[11.5px]",
        sm: "h-7.5 px-3 text-[12px]",
        md: "h-8.5 px-3.5 text-[12.5px]",
        lg: "h-10 px-4 text-[13px]",
      },
    },
    defaultVariants: {
      variant: "subtle",
      size: "sm",
    },
  },
);

export const iconButtonVariants = cva(
  "inline-flex items-center justify-center rounded-md transition-colors duration-150 active:scale-[0.96] cursor-pointer disabled:opacity-40 disabled:pointer-events-none shrink-0",
  {
    variants: {
      tone: {
        ghost:
          "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)]",
        subtle:
          "bg-[var(--gg-tile)] hover:bg-[var(--gg-tile-hover)] text-[var(--gg-ink)] border border-[var(--gg-hairline)]",
        accent:
          "bg-[var(--gg-accent-solid)] hover:bg-[var(--gg-accent-solid-hover)] text-[var(--gg-accent-contrast)] border border-[var(--gg-accent-border)]",
        active:
          "bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] border border-[var(--gg-accent-border)]",
        danger:
          "text-red-600 dark:text-red-400 hover:bg-red-500/15",
      },
      size: {
        xs: "h-6 w-6",
        sm: "h-7 w-7",
        md: "h-8 w-8",
      },
    },
    defaultVariants: {
      tone: "ghost",
      size: "sm",
    },
  },
);
