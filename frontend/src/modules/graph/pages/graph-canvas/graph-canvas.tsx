import React, { useCallback, useMemo, useRef } from "react";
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
import { filterCommitsByQuery } from "../../utils/swimlaneGeometry";
import { SwimlaneSvgCanvas } from "./components/SwimlaneSvgCanvas";
import { CompactGraphList } from "./components/CompactGraphList";
import { FloatingCanvasHud } from "./components/FloatingCanvasHud";
import { graphCanvasStyles as styles } from "./graph-canvas.styles";

export interface IGraphCanvasPageProps {
  snapshot: IRepoSnapshot;
}

export function GraphCanvasPage({ snapshot }: IGraphCanvasPageProps) {
  const displayMode = useGraphUiStore((s) => s.displayMode);
  const searchQuery = useGraphUiStore((s) => s.searchQuery);
  const setZoomLevel = useGraphUiStore((s) => s.setZoomLevel);

  const fileHistoryPath = useWorkspaceUiStore((s) => s.fileHistoryPath);
  const setFileHistoryPath = useWorkspaceUiStore((s) => s.setFileHistoryPath);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const baseLayoutWidthRef = useRef<number>(960);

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
      filterCommitsByQuery(snapshot.commits, searchQuery, fileHistorySet),
    [snapshot.commits, searchQuery, fileHistorySet],
  );

  const handleFitToCanvas = useCallback(() => {
    const vw = viewportRef.current?.clientWidth ?? 1000;
    const targetZoom = (vw - 24) / Math.max(480, baseLayoutWidthRef.current);
    setZoomLevel(targetZoom);
  }, [setZoomLevel]);

  return (
    <section className={styles.card}>
      {/* Floating Top-Right Widget for Views, Zoom Presets, Filters & Zen Mode */}
      <FloatingCanvasHud onFitToCanvas={handleFitToCanvas} />

      {/* Active Git Operation Banner */}
      {snapshot.operation.active && (
        <div className={styles.opBanner}>
          <span className="font-medium truncate">{snapshot.operation.label}</span>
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

      {/* File History Filter Banner */}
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

      {/* Main Graph Surface */}
      {visibleCommits.length === 0 ? (
        <div className={styles.emptyBox}>
          {snapshot.head.isUnborn
            ? "This repository has no commits yet. Click the blue + button below to create your initial commit."
            : "No commits match the active filter."}
        </div>
      ) : displayMode === "swimlane" ? (
        <SwimlaneSvgCanvas
          commits={visibleCommits}
          onCheckout={(ref) => mut.checkout.mutate(ref)}
          onCherryPick={(sha) =>
            void mut.handleAction(
              gitClient.cherryPick(snapshot.repoPath, sha, false),
            )
          }
          onLayoutWidthChange={(w) => {
            baseLayoutWidthRef.current = w;
          }}
          onMerge={(sourceRef) =>
            mut.mergeBranch.mutate({ sourceRef, noFastForward: true })
          }
          onRebase={(targetRef) => mut.rebaseOnto.mutate(targetRef)}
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
          snapshot={snapshot}
          viewportRef={viewportRef}
        />
      ) : (
        <CompactGraphList
          commits={visibleCommits}
          onCheckout={(ref) => mut.checkout.mutate(ref)}
        />
      )}
    </section>
  );
}
