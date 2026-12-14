import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { VariantProps } from "class-variance-authority";
import { CheckCircle2Icon, InfoIcon, XCircleIcon, XIcon } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import {
  glassPrimitivesStyles as styles,
  iconButtonVariants,
  pillButtonVariants,
} from "./glass-primitives.styles";

// Shared Radix-style warm tooltip handoff clock:
// First hover waits 420ms; moving across adjacent icon buttons opens in 50ms.
let lastTooltipClosedAt = 0;

export interface IRadixTooltipProps {
  label: string;
  shortcut?: string;
  side?: "top" | "bottom" | "left" | "right";
  delayMs?: number;
  children: React.ReactElement<Record<string, unknown>>;
}

export function RadixTooltip({
  label,
  shortcut,
  side = "bottom",
  delayMs = 420,
  children,
}: IRadixTooltipProps) {
  const tooltipId = useId();
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ left: number; top: number }>({
    left: 0,
    top: 0,
  });
  const anchorRef = useRef<HTMLElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const clearTimer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const updateCoords = (el: HTMLElement) => {
    const rect = el.getBoundingClientRect();
    const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
    const vh = typeof window !== "undefined" ? window.innerHeight : 800;
    const estWidth = Math.min(280, label.length * 6.8 + (shortcut ? 48 : 20));
    if (side === "right") {
      const left = Math.min(vw - estWidth - 8, rect.right + 8);
      const top = Math.max(6, Math.min(vh - 30, rect.top + rect.height / 2 - 13));
      setCoords({ left, top });
      return;
    }
    if (side === "left") {
      const left = Math.max(8, rect.left - estWidth - 8);
      const top = Math.max(6, Math.min(vh - 30, rect.top + rect.height / 2 - 13));
      setCoords({ left, top });
      return;
    }
    const centeredLeft = rect.left + rect.width / 2 - estWidth / 2;
    const left = Math.max(8, Math.min(vw - estWidth - 8, centeredLeft));
    const top = side === "top" ? Math.max(6, rect.top - 32) : rect.bottom + 6;
    setCoords({ left, top });
  };

  const scheduleOpen = (target: HTMLElement) => {
    clearTimer();
    anchorRef.current = target;
    const isWarm = Date.now() - lastTooltipClosedAt < 300;
    const wait = isWarm ? 50 : delayMs;
    timerRef.current = window.setTimeout(() => {
      if (anchorRef.current) {
        updateCoords(anchorRef.current);
      }
      setOpen(true);
    }, wait);
  };

  const closeTooltip = () => {
    clearTimer();
    if (open) {
      lastTooltipClosedAt = Date.now();
      setOpen(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeTooltip();
      }
    };
    const onScrollOrResize = () => closeTooltip();
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [open]);

  useEffect(() => () => clearTimer(), []);

  if (!label) return children;

  const childProps = children.props as {
    onMouseEnter?: (e: React.MouseEvent<HTMLElement>) => void;
    onMouseLeave?: (e: React.MouseEvent<HTMLElement>) => void;
    onFocus?: (e: React.FocusEvent<HTMLElement>) => void;
    onBlur?: (e: React.FocusEvent<HTMLElement>) => void;
    onClick?: (e: React.MouseEvent<HTMLElement>) => void;
  };

  const cloned = React.cloneElement(children, {
    "aria-describedby": open ? tooltipId : undefined,
    onMouseEnter: (e: React.MouseEvent<HTMLElement>) => {
      childProps.onMouseEnter?.(e);
      scheduleOpen(e.currentTarget);
    },
    onMouseLeave: (e: React.MouseEvent<HTMLElement>) => {
      childProps.onMouseLeave?.(e);
      closeTooltip();
    },
    onFocus: (e: React.FocusEvent<HTMLElement>) => {
      childProps.onFocus?.(e);
      if (e.currentTarget.matches(":focus-visible")) {
        scheduleOpen(e.currentTarget);
      }
    },
    onBlur: (e: React.FocusEvent<HTMLElement>) => {
      childProps.onBlur?.(e);
      closeTooltip();
    },
    onClick: (e: React.MouseEvent<HTMLElement>) => {
      closeTooltip();
      childProps.onClick?.(e);
    },
  });

  return (
    <>
      {cloned}
      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className={styles.tooltipBubble}
            id={tooltipId}
            role="tooltip"
            style={{ left: coords.left, top: coords.top }}
          >
            <span>{label}</span>
            {shortcut && <kbd className={styles.tooltipKbd}>{shortcut}</kbd>}
          </div>,
          document.body,
        )}
    </>
  );
}

export interface IIconButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof iconButtonVariants> {
  label: string;
  shortcut?: string;
  tooltipSide?: "top" | "bottom" | "left" | "right";
}

export function IconButton({
  label,
  shortcut,
  tooltipSide = "bottom",
  tone,
  size,
  className,
  children,
  ...rest
}: IIconButtonProps) {
  return (
    <RadixTooltip label={label} shortcut={shortcut} side={tooltipSide}>
      <button
        aria-label={label}
        className={cn(iconButtonVariants({ tone, size }), className)}
        type="button"
        {...rest}
      >
        {children}
      </button>
    </RadixTooltip>
  );
}

export interface IGlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
}

export function GlassCard({ className, children, ...rest }: IGlassCardProps) {
  return (
    <div className={cn(styles.card, className)} {...rest}>
      {children}
    </div>
  );
}

export interface IPillButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof pillButtonVariants> {}

export function PillButton({
  className,
  variant,
  size,
  children,
  ...rest
}: IPillButtonProps) {
  return (
    <button
      className={cn(pillButtonVariants({ variant, size }), className)}
      type="button"
      {...rest}
    >
      {children}
    </button>
  );
}

export interface ISegmentedOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

export interface ISegmentedPillProps<T extends string> {
  options: Array<ISegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function SegmentedPill<T extends string>({
  options,
  value,
  onChange,
  className,
}: ISegmentedPillProps<T>) {
  return (
    <div className={cn(styles.segmentedTrack, className)} role="tablist">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            aria-selected={active}
            className={cn(
              styles.segmentedItem,
              active ? styles.segmentedActive : styles.segmentedIdle,
            )}
            key={opt.value}
            onClick={() => onChange(opt.value)}
            role="tab"
            type="button"
          >
            {opt.icon}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export interface IGlassModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  wide?: boolean;
  onClose: () => void;
  children: React.ReactNode;
}

export function GlassModal({
  open,
  title,
  subtitle,
  wide = false,
  onClose,
  children,
}: IGlassModalProps) {
  const titleId = useId();
  const subtitleId = useId();
  const panelRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;

    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (panel && !panel.contains(document.activeElement)) {
        closeBtnRef.current?.focus();
      }
    }, 10);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      prevFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.modalBackdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        aria-describedby={subtitle ? subtitleId : undefined}
        aria-labelledby={titleId}
        aria-modal="true"
        className={wide ? styles.modalPanelWide : styles.modalPanel}
        ref={panelRef}
        role="dialog"
      >
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle} id={titleId}>
              {title}
            </h2>
            {subtitle && (
              <p className={styles.modalSubtitle} id={subtitleId}>
                {subtitle}
              </p>
            )}
          </div>
          <button
            aria-label="Close dialog"
            className={styles.closeIconBtn}
            onClick={onClose}
            ref={closeBtnRef}
            type="button"
          >
            <XIcon className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ToastStack() {
  const toasts = useWorkspaceUiStore((s) => s.toasts);
  const dismissToast = useWorkspaceUiStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-label="Notifications"
      aria-live="polite"
      className={styles.toastViewport}
    >
      {toasts.map((t) => (
        <div
          className={styles.toastItem}
          key={t.id}
          role={t.tone === "error" ? "alert" : "status"}
        >
          {t.tone === "success" ? (
            <CheckCircle2Icon className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
          ) : t.tone === "error" ? (
            <XCircleIcon className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          ) : (
            <InfoIcon className="h-4 w-4 shrink-0 text-[var(--gg-accent-text)] mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <div className="font-medium text-[var(--gg-ink)] leading-snug">
              {t.title}
            </div>
            {t.detail && (
              <div className="text-[11px] text-[var(--gg-ink-secondary)] mt-0.5 truncate">
                {t.detail}
              </div>
            )}
          </div>
          <button
            aria-label="Dismiss notification"
            className={styles.closeIconBtn}
            onClick={() => dismissToast(t.id)}
            type="button"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
