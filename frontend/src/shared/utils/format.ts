import type { SwimlaneRole } from "@/shared/types/git.types";

export function extractRepoName(fullPath: string): string {
  const clean = fullPath.replace(/[\\/]+$/, "");
  const segments = clean.split(/[\\/]/);
  return segments[segments.length - 1] || fullPath;
}

export function extractAuthorInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "G";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export const SWIMLANE_ROLE_META: Record<
  SwimlaneRole,
  {
    label: string;
    color: string;
    pillBg: string;
    pillText: string;
    dotClass: string;
  }
> = {
  production: {
    label: "Main",
    color: "#009999",
    pillBg: "bg-[var(--gg-accent-soft)]",
    pillText: "text-[var(--gg-accent-text)]",
    dotClass: "bg-[var(--gg-accent-indicator)]",
  },
  develop: {
    label: "Develop",
    color: "#D97706",
    pillBg: "bg-amber-500/12",
    pillText: "text-amber-800 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
  release: {
    label: "Release",
    color: "#059669",
    pillBg: "bg-emerald-500/12",
    pillText: "text-emerald-800 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  hotfix: {
    label: "Hotfix",
    color: "#DC2626",
    pillBg: "bg-red-500/12",
    pillText: "text-red-700 dark:text-red-300",
    dotClass: "bg-red-500",
  },
  feature: {
    label: "Feature",
    color: "#6A7BA0",
    pillBg: "bg-[var(--gg-tile)]",
    pillText: "text-[var(--gg-ink-secondary)]",
    dotClass: "bg-[var(--gray-9)]",
  },
  stash: {
    label: "Stash",
    color: "#7C3AED",
    pillBg: "bg-[var(--gg-tile)]",
    pillText: "text-[var(--gg-ink-secondary)]",
    dotClass: "bg-[var(--gray-8)]",
  },
};
