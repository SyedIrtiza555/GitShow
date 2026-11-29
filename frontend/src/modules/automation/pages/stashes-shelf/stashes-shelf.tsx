import React from "react";
import { ArchiveIcon, LayersIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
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
      {/* Stash Shelf Bento Card */}
      <section className={styles.card}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ArchiveIcon className="h-4 w-4 text-violet-500" />
            <h2 className="text-[15px] font-semibold text-[var(--gg-ink)]">
              Stash Shelf ({snapshot.stashes.length})
            </h2>
          </div>
          <PillButton
            onClick={() =>
              openModal({
                kind: "stashSave",
                untrackCount: snapshot.workspace.untrackedCount,
              })
            }
            size="sm"
            variant="primary"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Save Stash
          </PillButton>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
          {snapshot.stashes.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-[13px] text-[var(--gg-ink-muted)] px-6">
              No stashes saved yet. Shelve uncommitted edits anytime without
              polluting branch history.
            </div>
          ) : (
            snapshot.stashes.map((st) => (
              <div className={styles.itemRow} key={st.selector}>
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-semibold gg-mono text-violet-600 dark:text-violet-400">
                    {st.selector} · {st.relativeTime}
                  </div>
                  <div className="text-[13px] font-medium text-[var(--gg-ink)] truncate mt-0.5">
                    {st.summary}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <PillButton
                    onClick={() => {
                      selectCommit(st.hash, "diff");
                      setActiveDock("graph");
                    }}
                    size="xs"
                  >
                    Inspect
                  </PillButton>
                  <PillButton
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
                    Apply
                  </PillButton>
                  <PillButton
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
                    variant="primary"
                  >
                    Pop
                  </PillButton>
                  <PillButton
                    onClick={() =>
                      openModal({
                        kind: "confirmDropStash",
                        selector: st.selector,
                        summary: st.summary,
                      })
                    }
                    size="xs"
                    variant="danger"
                  >
                    <Trash2Icon className="h-3 w-3" />
                  </PillButton>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Linked Worktrees Bento Card */}
      <section className={styles.card}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <LayersIcon className="h-4 w-4 text-sky-500" />
            <h2 className="text-[15px] font-semibold text-[var(--gg-ink)]">
              Git Worktrees ({snapshot.worktrees.length})
            </h2>
          </div>
          <PillButton
            onClick={() =>
              openModal({
                kind: "addWorktree",
                defaultParentDir: snapshot.repoPath,
              })
            }
            size="sm"
          >
            <PlusIcon className="h-3.5 w-3.5" />
            Add Worktree
          </PillButton>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
          {snapshot.worktrees.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-[13px] text-[var(--gg-ink-muted)] px-6">
              Linked worktrees let you check out hotfix or release branches in a
              parallel folder simultaneously.
            </div>
          ) : (
            snapshot.worktrees.map((wt) => (
              <div className={styles.itemRow} key={wt.path}>
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-[var(--gg-ink)] truncate">
                    {wt.name}{" "}
                    {wt.isCurrent && (
                      <span className="text-[11px] text-sky-500 font-medium">
                        (Active)
                      </span>
                    )}
                  </div>
                  <div className="text-[11.5px] text-[var(--gg-ink-secondary)] truncate">
                    {wt.branch} · {wt.shortSha}
                  </div>
                  <div className="text-[10.5px] text-[var(--gg-ink-muted)] truncate gg-mono">
                    {wt.path}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!wt.isCurrent && (
                    <PillButton
                      onClick={() => onSelectWorktree(wt.path)}
                      size="xs"
                      variant="primary"
                    >
                      Open
                    </PillButton>
                  )}
                  {!wt.isMain && !wt.isCurrent && (
                    <PillButton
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
                      variant="danger"
                    >
                      Remove
                    </PillButton>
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
