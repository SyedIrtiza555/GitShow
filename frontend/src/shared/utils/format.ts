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
  feature: {
    label: "Feature",
    color: "#EC4899",
    pillBg: "bg-pink-500/12 dark:bg-pink-400/15",
    pillText: "text-pink-600 dark:text-pink-300",
    dotClass: "bg-pink-500",
  },
  develop: {
    label: "Develop",
    color: "#F59E0B",
    pillBg: "bg-amber-500/14 dark:bg-amber-400/15",
    pillText: "text-amber-700 dark:text-amber-300",
    dotClass: "bg-amber-500",
  },
  release: {
    label: "Release",
    color: "#10B981",
    pillBg: "bg-emerald-500/12 dark:bg-emerald-400/15",
    pillText: "text-emerald-700 dark:text-emerald-300",
    dotClass: "bg-emerald-500",
  },
  hotfix: {
    label: "Hotfix",
    color: "#EF4444",
    pillBg: "bg-red-500/12 dark:bg-red-400/15",
    pillText: "text-red-600 dark:text-red-300",
    dotClass: "bg-red-500",
  },
  production: {
    label: "Main",
    color: "#0EA5E9",
    pillBg: "bg-sky-500/12 dark:bg-sky-400/15",
    pillText: "text-sky-700 dark:text-sky-300",
    dotClass: "bg-sky-500",
  },
  stash: {
    label: "Stash",
    color: "#8B5CF6",
    pillBg: "bg-violet-500/12 dark:bg-violet-400/15",
    pillText: "text-violet-700 dark:text-violet-300",
    dotClass: "bg-violet-500",
  },
};
