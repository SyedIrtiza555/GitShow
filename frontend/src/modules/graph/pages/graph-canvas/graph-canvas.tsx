import React, { useMemo } from "react";
import { FilterXIcon } from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import {
  useFileHistoryHashes,
  useGitRepoMutations,
} from "@/modules/repository";
import { useGraphUiStore } from "../../stores/graph.store";
import { filterCommits } from "../../utils/graphFilters";
import { CompactBranchMenu } from "./components/CompactBranchMenu";
import { CompactGraphList } from "./components/CompactGraphList";
import { graphCanvasStyles as styles } from "./graph-canvas.styles";

export interface IGraphCanvasPageProps {
  snapshot: IRepoSnapshot;
}

export function GraphCanvasPage({ snapshot }: IGraphCanvasPageProps) {
  const searchQuery = useGraphUiStore((s) => s.searchQuery);
  const setSearchQuery = useGraphUiStore((s) => s.setSearchQuery);
  const selectedBranchFilter = useGraphUiStore((s) => s.selectedBranchFilter);
  const setSelectedBranchFilter = useGraphUiStore(
    (s) => s.setSelectedBranchFilter,
  );
  const agentFilter = useGraphUiStore((s) => s.agentFilter);
  const setAgentFilter = useGraphUiStore((s) => s.setAgentFilter);
  const envFilter = useGraphUiStore((s) => s.envFilter);
  const setEnvFilter = useGraphUiStore((s) => s.setEnvFilter);

  const fileHistoryPath = useWorkspaceUiStore((s) => s.fileHistoryPath);
  const setFileHistoryPath = useWorkspaceUiStore((s) => s.setFileHistoryPath);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const mut = useGitRepoMutations(snapshot.repoPath);
  const fileHashesQuery = useFileHistoryHashes(
    snapshot.repoPath,
    fileHistoryPath,
  );

  const fileHistorySet = useMemo(() => {
    if (!fileHistoryPath || !fileHashesQuery.data) return null;
    return new Set(fileHashesQuery.data);
  }, [fileHistoryPath, fileHashesQuery.data]);

  const visibleCommits = useMemo(
    () =>
      filterCommits(
        snapshot.commits,
        searchQuery,
        selectedBranchFilter,
        fileHistorySet,
        agentFilter,
        envFilter,
        snapshot.worktrees,
      ),
    [
      snapshot.commits,
      searchQuery,
      selectedBranchFilter,
      fileHistorySet,
      agentFilter,
      envFilter,
      snapshot.worktrees,
    ],
  );

  const hasActiveFilter = Boolean(
    searchQuery.trim() ||
      selectedBranchFilter ||
      agentFilter ||
      envFilter ||
      fileHistoryPath,
  );

  const handleMoveBranch = (branchName: string, targetSha: string) => {
    if (branchName === snapshot.head.displayName) {
      void mut.handleAction(
        gitClient.resetBranch(snapshot.repoPath, targetSha, "mixed"),
      );
      return;
    }
    void mut.handleAction(
      gitClient.moveBranch(snapshot.repoPath, branchName, targetSha, "mixed"),
    );
  };

  const handleReorderCommit = async (
    draggedSha: string,
    targetSha: string,
  ) => {
    const unpushed = snapshot.commits.filter(
      (c) => c.isUnpushed && !c.isMergeCommit && !c.isStash,
    );
    const oldestUnpushed = unpushed[unpushed.length - 1];
    const baseSha = oldestUnpushed?.parentHashes[0];
    if (!baseSha) {
      pushToast("Cannot reorder root commit without a parent base.", "info");
      return;
    }

    try {
      const plan = await gitClient.prepareInteractiveRebase(
        snapshot.repoPath,
        baseSha,
      );
      const fromIdx = plan.entries.findIndex((e) => e.hash === draggedSha);
      const toIdx = plan.entries.findIndex((e) => e.hash === targetSha);
      if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;

      const reordered = [...plan.entries];
      const [moved] = reordered.splice(fromIdx, 1);
      reordered.splice(toIdx, 0, moved);

      await mut.handleAction(
        gitClient.executeInteractiveRebase(
          snapshot.repoPath,
          baseSha,
          reordered,
        ),
      );
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Could not reorder snapshots.",
        "error",
      );
    }
  };

  return (
    <section className={styles.card}>
      <CompactBranchMenu
        onCheckout={(ref) => mut.checkout.mutate(ref)}
        snapshot={snapshot}
        totalVisibleCount={snapshot.commits.length}
      />

      {snapshot.operation.active && (
        <div className={styles.opBanner}>
          <span className="font-medium truncate">
            {snapshot.operation.label}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            {snapshot.workspace.conflictedCount > 0 && (
              <PillButton
                onClick={() => setActiveDock("conflicts")}
                size="xs"
                variant="primary"
              >
                Resolve ({snapshot.workspace.conflictedCount})
              </PillButton>
            )}
            <PillButton
              onClick={() =>
                void mut.handleAction(
                  gitClient.continueActiveOperation(snapshot.repoPath),
                )
              }
              size="xs"
              variant="success"
            >
              Continue
            </PillButton>
            <PillButton
              onClick={() =>
                void mut.handleAction(
                  gitClient.abortActiveOperation(snapshot.repoPath),
                )
              }
              size="xs"
              variant="danger"
            >
              Abort
            </PillButton>
          </div>
        </div>
      )}

      {fileHistoryPath && (
        <div className={styles.fileFilterBanner}>
          <span>
            File history: <strong className="gg-mono">{fileHistoryPath}</strong>
          </span>
          <button
            className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer"
            onClick={() => setFileHistoryPath(null)}
            type="button"
          >
            <FilterXIcon className="h-3.5 w-3.5" />
            Clear
          </button>
        </div>
      )}

      {visibleCommits.length === 0 ? (
        <div className={styles.emptyBox}>
          <span>
            {snapshot.head.isUnborn
              ? "No snapshots saved yet. Click the + Quick Actions button in the top bar to save your first commit."
              : "No snapshots match the active branch, agent, or environment filter."}
          </span>
          {hasActiveFilter && !snapshot.head.isUnborn && (
            <PillButton
              onClick={() => {
                setSearchQuery("");
                setSelectedBranchFilter(null);
                setAgentFilter(null);
                setEnvFilter(null);
                setFileHistoryPath(null);
              }}
              size="xs"
            >
              Reset filters
            </PillButton>
          )}
        </div>
      ) : (
        <CompactGraphList
          commits={visibleCommits}
          onCheckout={(ref) => mut.checkout.mutate(ref)}
          onCherryPick={(sha) =>
            void mut.handleAction(
              gitClient.cherryPick(snapshot.repoPath, sha, false),
            )
          }
          onMerge={(sourceRef) =>
            mut.mergeBranch.mutate({ sourceRef, noFastForward: true })
          }
          onMoveBranch={handleMoveBranch}
          onRebase={(targetRef) => mut.rebaseOnto.mutate(targetRef)}
          onReorderCommit={(dragSha, dropSha) =>
            void handleReorderCommit(dragSha, dropSha)
          }
          onResetSoftMixed={(sha, mode) =>
            void mut.handleAction(
              gitClient.resetBranch(snapshot.repoPath, sha, mode),
            )
          }
          onRevert={(sha, isMerge) =>
            void mut.handleAction(
              gitClient.revertCommit(snapshot.repoPath, sha, isMerge, false),
            )
          }
          showWipRow={!hasActiveFilter}
          snapshot={snapshot}
        />
      )}
    </section>
  );
}
