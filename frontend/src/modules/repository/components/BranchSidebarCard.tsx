import React, { useMemo } from "react";
import {
  Code2Icon,
  FolderIcon,
  GitBranchPlusIcon,
  GitMergeIcon,
  LayersIcon,
  PlusIcon,
  SearchIcon,
  TerminalSquareIcon,
  Trash2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { cn } from "@/shared/utils/cn";
import { SWIMLANE_ROLE_META } from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IBranchHealthItem,
  IRepoSnapshot,
  SwimlaneRole,
} from "@/shared/types/git.types";
import { useRepositoryUiStore } from "../stores/repository.store";
import { branchSidebarStyles as styles } from "./branch-sidebar-card.styles";

export interface IBranchSidebarCardProps {
  snapshot: IRepoSnapshot;
  onCheckout: (branchName: string) => void;
  onMerge: (branchName: string) => void;
  onSelectWorktree: (path: string) => void;
}

const ROLE_ORDER: SwimlaneRole[] = [
  "production",
  "develop",
  "release",
  "hotfix",
  "feature",
];

export function BranchSidebarCard({
  snapshot,
  onCheckout,
  onMerge,
  onSelectWorktree,
}: IBranchSidebarCardProps) {
  const branchFilter = useRepositoryUiStore((s) => s.branchFilter);
  const setBranchFilter = useRepositoryUiStore((s) => s.setBranchFilter);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const selectCommit = useWorkspaceUiStore((s) => s.selectCommit);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const groupedBranches = useMemo(() => {
    const q = branchFilter.trim().toLowerCase();
    const filtered = snapshot.branches.filter((b) =>
      q ? b.localName.toLowerCase().includes(q) : true,
    );

    const map = new Map<SwimlaneRole, IBranchHealthItem[]>();
    for (const r of ROLE_ORDER) map.set(r, []);
    for (const b of filtered) {
      const list = map.get(b.swimlaneRole) ?? [];
      list.push(b);
      map.set(b.swimlaneRole, list);
    }
    return map;
  }, [snapshot.branches, branchFilter]);

  const handleOpenTool = async (tool: "explorer" | "terminal" | "vscode") => {
    const res = await gitClient.openOS(tool, snapshot.repoPath);
    pushToast(res.message, res.ok ? "info" : "error");
  };

  return (
    <aside className={styles.shell}>
      {/* Apple Bento Health Tiles (inspired by Image 2's dual metric cards) */}
      <div className={styles.summaryGrid}>
        <button
          className={styles.metricTile}
          onClick={() => setActiveDock("changes")}
          type="button"
        >
          <span className={styles.metricLabel}>Working Tree</span>
          <span className={styles.metricValue}>
            {snapshot.workspace.totalChangedCount}
          </span>
          <span className={styles.metricSub}>
            {snapshot.workspace.isClean
              ? "Clean · Synced"
              : `${snapshot.workspace.stagedCount} staged`}
          </span>
        </button>

        <button
          className={styles.metricTile}
          onClick={() => setActiveDock("graph")}
          type="button"
        >
          <span className={styles.metricLabel}>Swimlanes</span>
          <span className={styles.metricValue}>{snapshot.branches.length}</span>
          <span className={styles.metricSub}>
            {snapshot.commits.length} commits loaded
          </span>
        </button>
      </div>

      <div className={styles.filterInputWrap}>
        <SearchIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] mr-2 shrink-0" />
        <input
          aria-label="Filter branches"
          className={styles.filterInput}
          onChange={(e) => setBranchFilter(e.target.value)}
          placeholder="Filter branches…"
          value={branchFilter}
        />
        <button
          aria-label="New branch"
          className="text-[var(--gg-ink-muted)] hover:text-sky-500 transition-colors cursor-pointer"
          onClick={() =>
            openModal({
              kind: "createBranch",
              startPoint: "HEAD",
              startLabel: snapshot.head.displayName,
              suggestedPrefix: "feature/",
            })
          }
          title="Create branch"
          type="button"
        >
          <GitBranchPlusIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className={styles.scrollArea}>
        {ROLE_ORDER.map((role) => {
          const items = groupedBranches.get(role) ?? [];
          if (items.length === 0) return null;
          const meta = SWIMLANE_ROLE_META[role];

          return (
            <div className="space-y-1" key={role}>
              <div className={styles.sectionHeader}>
                <span>{meta.label}</span>
                <span>{items.length}</span>
              </div>
              {items.map((branch) => (
                <div
                  className={cn(
                    styles.branchRow,
                    branch.isCurrentHead
                      ? styles.branchRowActive
                      : styles.branchRowIdle,
                  )}
                  key={branch.localName}
                  onClick={() => selectCommit(branch.fullSha)}
                  onDoubleClick={() => {
                    if (!branch.isCurrentHead) {
                      onCheckout(branch.localName);
                    }
                  }}
                  title="Click to focus tip · Double-click to checkout"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={cn(styles.roleDot, meta.dotClass)} />
                    <div className="min-w-0">
                      <div className="text-[12.5px] font-medium truncate">
                        {branch.localName}
                      </div>
                      <div className="text-[10.5px] text-[var(--gg-ink-muted)] truncate">
                        {branch.statusPillText} · {branch.shortSha}
                      </div>
                    </div>
                  </div>

                  {!branch.isCurrentHead && (
                    <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                      <button
                        aria-label={`Merge ${branch.localName}`}
                        className="p-1 rounded-full hover:bg-black/8 dark:hover:bg-white/10 text-[var(--gg-ink-secondary)] cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          onMerge(branch.localName);
                        }}
                        title={`Merge ${branch.localName} into ${snapshot.head.displayName}`}
                        type="button"
                      >
                        <GitMergeIcon className="h-3 w-3" />
                      </button>
                      <button
                        aria-label={`Delete ${branch.localName}`}
                        className="p-1 rounded-full hover:bg-red-500/15 text-red-500 cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          openModal({
                            kind: "confirmDeleteBranch",
                            branchName: branch.localName,
                          });
                        }}
                        title={`Delete ${branch.localName}`}
                        type="button"
                      >
                        <Trash2Icon className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })}

        {snapshot.worktrees.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className={styles.sectionHeader}>
              <span className="flex items-center gap-1">
                <LayersIcon className="h-3 w-3" /> Worktrees
              </span>
              <button
                className="hover:text-sky-500 cursor-pointer"
                onClick={() =>
                  openModal({
                    kind: "addWorktree",
                    defaultParentDir: snapshot.repoPath,
                  })
                }
                title="Add worktree"
                type="button"
              >
                <PlusIcon className="h-3.5 w-3.5" />
              </button>
            </div>
            {snapshot.worktrees.map((wt) => (
              <button
                className={cn(
                  styles.branchRow,
                  wt.isCurrent ? styles.branchRowActive : styles.branchRowIdle,
                )}
                key={wt.path}
                onClick={() => {
                  if (!wt.isCurrent) onSelectWorktree(wt.path);
                }}
                type="button"
              >
                <div className="min-w-0 text-left">
                  <div className="text-[12px] font-medium truncate">
                    {wt.name}
                  </div>
                  <div className="text-[10.5px] text-[var(--gg-ink-muted)] truncate">
                    {wt.branch}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={styles.footerTools}>
        <button
          className={styles.toolBtn}
          onClick={() => void handleOpenTool("explorer")}
          title="Open in Explorer"
          type="button"
        >
          <FolderIcon className="h-3.5 w-3.5" />
          <span>Files</span>
        </button>
        <button
          className={styles.toolBtn}
          onClick={() => void handleOpenTool("terminal")}
          title="Open in Terminal"
          type="button"
        >
          <TerminalSquareIcon className="h-3.5 w-3.5" />
          <span>Shell</span>
        </button>
        <button
          className={styles.toolBtn}
          onClick={() => void handleOpenTool("vscode")}
          title="Open in VS Code"
          type="button"
        >
          <Code2Icon className="h-3.5 w-3.5" />
          <span>Code</span>
        </button>
      </div>
    </aside>
  );
}
