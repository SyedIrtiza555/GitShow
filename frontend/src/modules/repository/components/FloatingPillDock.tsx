import React from "react";
import {
  AlertTriangleIcon,
  ArchiveIcon,
  CheckSquareIcon,
  FlameIcon,
  GitBranchPlusIcon,
  GitCommitHorizontalIcon,
  GitMergeIcon,
  NetworkIcon,
  PlusIcon,
  RocketIcon,
  TagIcon,
  TerminalIcon,
} from "lucide-react";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { DockSection, IRepoSnapshot } from "@/shared/types/git.types";
import { floatingDockStyles as styles } from "./floating-pill-dock.styles";

export interface IFloatingPillDockProps {
  snapshot: IRepoSnapshot;
}

export function FloatingPillDock({ snapshot }: IFloatingPillDockProps) {
  const activeDock = useWorkspaceUiStore((s) => s.activeDock);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const isQuickOrbOpen = useWorkspaceUiStore((s) => s.isQuickOrbOpen);
  const toggleQuickOrb = useWorkspaceUiStore((s) => s.toggleQuickOrb);
  const openModal = useWorkspaceUiStore((s) => s.openModal);

  const changedCount = snapshot.workspace.totalChangedCount;
  const conflictCount = snapshot.workspace.conflictedCount;
  const stashCount = snapshot.stashes.length;

  const renderDockButton = (
    section: DockSection,
    label: string,
    icon: React.ReactNode,
    badge?: number,
    isAlert?: boolean,
  ) => {
    const active = activeDock === section;
    return (
      <button
        className={cn(styles.navItem, active ? styles.navActive : styles.navIdle)}
        key={section}
        onClick={() => setActiveDock(section)}
        type="button"
      >
        {icon}
        <span className={styles.navLabel}>{label}</span>
        {badge !== undefined && badge > 0 && (
          <span className={isAlert ? styles.conflictBadge : styles.countBadge}>
            {badge > 99 ? "99+" : badge}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className={styles.outerAnchor}>
      {isQuickOrbOpen && (
        <div className={styles.orbPopover}>
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]">
            Git-Flow Quick Actions
          </div>

          <button
            className={styles.orbItem}
            onClick={() => openModal({ kind: "quickCommit" })}
            type="button"
          >
            <div className={cn(styles.orbIconWrap, "bg-sky-500/12 text-sky-600 dark:text-sky-400")}>
              <GitCommitHorizontalIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
                Quick Commit
              </div>
              <div className="text-[11px] text-[var(--gg-ink-secondary)]">
                Stage all & commit to {snapshot.head.displayName}
              </div>
            </div>
          </button>

          <button
            className={styles.orbItem}
            onClick={() =>
              openModal({
                kind: "createBranch",
                startPoint: "HEAD",
                startLabel: snapshot.head.displayName,
                suggestedPrefix: "feature/",
              })
            }
            type="button"
          >
            <div className={cn(styles.orbIconWrap, "bg-pink-500/12 text-pink-600 dark:text-pink-400")}>
              <GitBranchPlusIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
                New Feature Branch
              </div>
              <div className="text-[11px] text-[var(--gg-ink-secondary)]">
                Start feature/* swimlane from {snapshot.head.displayName}
              </div>
            </div>
          </button>

          <button
            className={styles.orbItem}
            onClick={() =>
              openModal({
                kind: "createBranch",
                startPoint: "HEAD",
                startLabel: snapshot.head.displayName,
                suggestedPrefix: "release/",
              })
            }
            type="button"
          >
            <div className={cn(styles.orbIconWrap, "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400")}>
              <RocketIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
                Start Release Branch
              </div>
              <div className="text-[11px] text-[var(--gg-ink-secondary)]">
                Branch release/* for milestone QA
              </div>
            </div>
          </button>

          <button
            className={styles.orbItem}
            onClick={() =>
              openModal({
                kind: "createBranch",
                startPoint: "HEAD",
                startLabel: snapshot.head.displayName,
                suggestedPrefix: "hotfix/",
              })
            }
            type="button"
          >
            <div className={cn(styles.orbIconWrap, "bg-red-500/12 text-red-600 dark:text-red-400")}>
              <FlameIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
                Start Hotfix
              </div>
              <div className="text-[11px] text-[var(--gg-ink-secondary)]">
                Urgent production fix on hotfix/*
              </div>
            </div>
          </button>

          <button
            className={styles.orbItem}
            onClick={() => openModal({ kind: "mergeBranch" })}
            type="button"
          >
            <div className={cn(styles.orbIconWrap, "bg-amber-500/14 text-amber-600 dark:text-amber-400")}>
              <GitMergeIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
                Merge into {snapshot.head.displayName}
              </div>
              <div className="text-[11px] text-[var(--gg-ink-secondary)]">
                Merge a branch with optional --no-ff arc
              </div>
            </div>
          </button>

          <button
            className={styles.orbItem}
            onClick={() =>
              openModal({
                kind: "createTag",
                targetSha: snapshot.head.fullSha,
                shortSha: snapshot.head.shortSha,
                hasRemote: snapshot.remotes.length > 0,
              })
            }
            type="button"
          >
            <div className={cn(styles.orbIconWrap, "bg-sky-500/12 text-sky-600 dark:text-sky-400")}>
              <TagIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
                Tag Milestone
              </div>
              <div className="text-[11px] text-[var(--gg-ink-secondary)]">
                Attach a version tag callout at HEAD
              </div>
            </div>
          </button>

          <button
            className={styles.orbItem}
            onClick={() =>
              openModal({
                kind: "stashSave",
                untrackCount: snapshot.workspace.untrackedCount,
              })
            }
            type="button"
          >
            <div className={cn(styles.orbIconWrap, "bg-violet-500/12 text-violet-600 dark:text-violet-400")}>
              <ArchiveIcon className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
                Stash Working Tree
              </div>
              <div className="text-[11px] text-[var(--gg-ink-secondary)]">
                Shelve local edits cleanly
              </div>
            </div>
          </button>
        </div>
      )}

      <nav aria-label="Workspace navigation dock" className={styles.dockPill}>
        {renderDockButton(
          "graph",
          "Swimlanes",
          <NetworkIcon className="h-4 w-4" />,
        )}
        {renderDockButton(
          "changes",
          "Changes",
          <CheckSquareIcon className="h-4 w-4" />,
          changedCount,
        )}
        {conflictCount > 0 &&
          renderDockButton(
            "conflicts",
            "Conflicts",
            <AlertTriangleIcon className="h-4 w-4 text-red-500" />,
            conflictCount,
            true,
          )}

        <button
          aria-label="Open quick Git-Flow actions"
          className={styles.orbButton}
          onClick={toggleQuickOrb}
          title="Quick Git-Flow Actions"
          type="button"
        >
          <PlusIcon
            className={cn(
              "h-6 w-6 transition-transform duration-200",
              isQuickOrbOpen && "rotate-45",
            )}
          />
        </button>

        {renderDockButton(
          "stashes",
          "Stashes",
          <ArchiveIcon className="h-4 w-4" />,
          stashCount,
        )}
        {renderDockButton(
          "console",
          "Console",
          <TerminalIcon className="h-4 w-4" />,
        )}
      </nav>
    </div>
  );
}
