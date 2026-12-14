import React from "react";
import {
  ArchiveIcon,
  ArrowUpRightIcon,
  DownloadIcon,
  EyeIcon,
  FolderOpenIcon,
  LayersIcon,
  PlusIcon,
  Trash2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { IconButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useGitRepoMutations } from "@/modules/repository";
import { stashesShelfStyles as styles } from "./stashes-shelf.styles";

export interface IStashesShelfPageProps {
  snapshot: IRepoSnapshot;
  onSelectWorktree: (path: string) => void;
}

export function StashesShelfPage({
  snapshot,
  onSelectWorktree,
}: IStashesShelfPageProps) {
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const selectCommit = useWorkspaceUiStore((s) => s.selectCommit);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const mut = useGitRepoMutations(snapshot.repoPath);

  return (
    <div className={styles.grid}>
      {/* Left Flush Pane: Stashes */}
      <section className={styles.leftPane}>
        <div className={styles.paneHeader}>
          <div className="flex items-center gap-2">
            <ArchiveIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
            <h2 className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
              Stashes ({snapshot.stashes.length})
            </h2>
          </div>
          <IconButton
            label="Save Stash"
            onClick={() =>
              openModal({
                kind: "stashSave",
                untrackCount: snapshot.workspace.untrackedCount,
              })
            }
            size="xs"
            tone="accent"
          >
            <PlusIcon className="h-3.5 w-3.5" />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {snapshot.stashes.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-[12px] text-[var(--gg-ink-muted)] px-6">
              No stashes saved.
            </div>
          ) : (
            snapshot.stashes.map((st) => (
              <div className={styles.itemRow} key={st.selector}>
                <div className="min-w-0 flex-1">
                  <div className="text-[10.5px] font-semibold gg-mono text-[var(--gg-accent-text)]">
                    {st.selector} · {st.relativeTime}
                  </div>
                  <div className="text-[12.5px] font-medium text-[var(--gg-ink)] truncate mt-0.5">
                    {st.summary}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <IconButton
                    label="Inspect Stash Diff"
                    onClick={() => {
                      selectCommit(st.hash, "diff");
                      setActiveDock("graph");
                    }}
                    size="xs"
                  >
                    <EyeIcon className="h-3.5 w-3.5" />
                  </IconButton>
                  <IconButton
                    label="Apply Stash (Keep Copy)"
                    onClick={() =>
                      void mut.handleAction(
                        gitClient.stashApply(
                          snapshot.repoPath,
                          st.selector,
                          false,
                        ),
                      )
                    }
                    size="xs"
                  >
                    <DownloadIcon className="h-3.5 w-3.5" />
                  </IconButton>
                  <IconButton
                    label="Pop Stash"
                    onClick={() =>
                      void mut.handleAction(
                        gitClient.stashApply(
                          snapshot.repoPath,
                          st.selector,
                          true,
                        ),
                      )
                    }
                    size="xs"
                    tone="accent"
                  >
                    <ArrowUpRightIcon className="h-3.5 w-3.5" />
                  </IconButton>
                  <IconButton
                    label={`Drop ${st.selector}`}
                    onClick={() =>
                      openModal({
                        kind: "confirmDropStash",
                        selector: st.selector,
                        summary: st.summary,
                      })
                    }
                    size="xs"
                    tone="danger"
                  >
                    <Trash2Icon className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Right Flush Pane: Linked Worktrees */}
      <section className={styles.rightPane}>
        <div className={styles.paneHeader}>
          <div className="flex items-center gap-2">
            <LayersIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
            <h2 className="text-[12.5px] font-semibold text-[var(--gg-ink)]">
              Worktrees ({snapshot.worktrees.length})
            </h2>
          </div>
          <IconButton
            label="Add Linked Worktree"
            onClick={() =>
              openModal({
                kind: "addWorktree",
                defaultParentDir: snapshot.repoPath,
              })
            }
            size="xs"
            tone="subtle"
          >
            <PlusIcon className="h-3.5 w-3.5" />
          </IconButton>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {snapshot.worktrees.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-[12px] text-[var(--gg-ink-muted)] px-6">
              No linked worktrees configured.
            </div>
          ) : (
            snapshot.worktrees.map((wt) => (
              <div className={styles.itemRow} key={wt.path}>
                <div className="min-w-0 flex-1">
                  <div className="text-[12.5px] font-semibold text-[var(--gg-ink)] truncate">
                    {wt.name}
                    {wt.isCurrent && (
                      <span className="ml-1.5 text-[10.5px] text-[var(--gg-accent-text)] font-medium">
                        active
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-[var(--gg-ink-secondary)] truncate gg-mono">
                    {wt.branch} · {wt.shortSha}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {!wt.isCurrent && (
                    <IconButton
                      label={`Open ${wt.name}`}
                      onClick={() => onSelectWorktree(wt.path)}
                      size="xs"
                      tone="subtle"
                    >
                      <FolderOpenIcon className="h-3.5 w-3.5" />
                    </IconButton>
                  )}
                  {!wt.isMain && !wt.isCurrent && (
                    <IconButton
                      label={`Remove ${wt.name}`}
                      onClick={() =>
                        void mut.handleAction(
                          gitClient.removeWorktree(
                            snapshot.repoPath,
                            wt.path,
                            false,
                          ),
                        )
                      }
                      size="xs"
                      tone="danger"
                    >
                      <Trash2Icon className="h-3.5 w-3.5" />
                    </IconButton>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
