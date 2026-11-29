import React, { useEffect } from "react";
import type { VariantProps } from "class-variance-authority";
import { CheckCircle2Icon, InfoIcon, XCircleIcon, XIcon } from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import {
  glassPrimitivesStyles as styles,
  pillButtonVariants,
} from "./glass-primitives.styles";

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
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className={styles.modalBackdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={wide ? styles.modalPanelWide : styles.modalPanel}>
        <div className={styles.modalHeader}>
          <div>
            <h2 className={styles.modalTitle}>{title}</h2>
            {subtitle && <p className={styles.modalSubtitle}>{subtitle}</p>}
          </div>
          <button
            aria-label="Close modal"
            className={styles.closeIconBtn}
            onClick={onClose}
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
    <div className={styles.toastViewport}>
      {toasts.map((t) => (
        <div className={styles.toastItem} key={t.id}>
          {t.tone === "success" ? (
            <CheckCircle2Icon className="h-4 w-4 shrink-0 text-emerald-500 mt-0.5" />
          ) : t.tone === "error" ? (
            <XCircleIcon className="h-4 w-4 shrink-0 text-red-500 mt-0.5" />
          ) : (
            <InfoIcon className="h-4 w-4 shrink-0 text-sky-500 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            <div className="font-medium text-[var(--gg-ink)] leading-snug">
              {t.title}
            </div>
            {t.detail && (
              <div className="text-[11.5px] text-[var(--gg-ink-secondary)] mt-0.5 truncate">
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
