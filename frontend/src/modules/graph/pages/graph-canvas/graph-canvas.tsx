import React, { useMemo } from "react";
import {
  Columns3Icon,
  FilterXIcon,
  ListIcon,
  MessageSquareTextIcon,
  NetworkIcon,
  SearchIcon,
  XIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import {
  PillButton,
  SegmentedPill,
} from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  GraphDisplayMode,
  IRepoSnapshot,
} from "@/shared/types/git.types";
import {
  useFileHistoryHashes,
  useGitRepoMutations,
} from "@/modules/repository";
import { useGraphUiStore } from "../../stores/graph.store";
import { filterCommitsByQuery } from "../../utils/swimlaneGeometry";
import { SwimlaneSvgCanvas } from "./components/SwimlaneSvgCanvas";
import { CompactGraphList } from "./components/CompactGraphList";
import { graphCanvasStyles as styles } from "./graph-canvas.styles";

export interface IGraphCanvasPageProps {
  snapshot: IRepoSnapshot;
}

const DEPTH_CHOICES = [
  { value: "30", label: "30" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
  { value: "0", label: "All" },
];

export function GraphCanvasPage({ snapshot }: IGraphCanvasPageProps) {
  const displayMode = useGraphUiStore((s) => s.displayMode);
  const setDisplayMode = useGraphUiStore((s) => s.setDisplayMode);
  const showAllGitFlowLanes = useGraphUiStore((s) => s.showAllGitFlowLanes);
  const toggleAllGitFlowLanes = useGraphUiStore((s) => s.toggleAllGitFlowLanes);
  const calloutDensity = useGraphUiStore((s) => s.calloutDensity);
  const setCalloutDensity = useGraphUiStore((s) => s.setCalloutDensity);
  const searchQuery = useGraphUiStore((s) => s.searchQuery);
  const setSearchQuery = useGraphUiStore((s) => s.setSearchQuery);

  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const setCommitDepth = useWorkspaceUiStore((s) => s.setCommitDepth);
  const fileHistoryPath = useWorkspaceUiStore((s) => s.fileHistoryPath);
  const setFileHistoryPath = useWorkspaceUiStore((s) => s.setFileHistoryPath);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);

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

  const handleModeChange = (mode: GraphDisplayMode) => {
    setDisplayMode(mode);
    void gitClient.setDefaultGraphMode(mode);
  };

  return (
    <section className={styles.card}>
      {/* Active Git Operation Banner (Merge / Rebase / Cherry-Pick in progress) */}
      {snapshot.operation.active && (
        <div className={styles.opBanner}>
          <span className="font-medium">{snapshot.operation.label}</span>
          <div className="flex items-center gap-1.5">
            {snapshot.workspace.conflictedCount > 0 && (
              <PillButton
                onClick={() => setActiveDock("conflicts")}
                size="xs"
                variant="primary"
              >
                Resolve Conflicts ({snapshot.workspace.conflictedCount})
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
            Filtering history for <strong className="gg-mono">{fileHistoryPath}</strong>
          </span>
          <button
            className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer"
            onClick={() => setFileHistoryPath(null)}
            type="button"
          >
            <FilterXIcon className="h-3.5 w-3.5" />
            Clear filter
          </button>
        </div>
      )}

      {/* Minimalist Top Bar */}
      <div className={styles.topBar}>
        <div className={styles.leftControls}>
          <SegmentedPill
            onChange={handleModeChange}
            options={[
              {
                value: "swimlane",
                label: "Swimlanes",
                icon: <NetworkIcon className="h-3.5 w-3.5" />,
              },
              {
                value: "compact",
                label: "Compact",
                icon: <ListIcon className="h-3.5 w-3.5" />,
              },
            ]}
            value={displayMode}
          />

          {displayMode === "swimlane" && (
            <>
              <PillButton
                onClick={toggleAllGitFlowLanes}
                size="xs"
                variant={showAllGitFlowLanes ? "primary" : "subtle"}
              >
                <Columns3Icon className="h-3.5 w-3.5" />
                <span>{showAllGitFlowLanes ? "All 5 Lanes" : "Active Lanes"}</span>
              </PillButton>

              <PillButton
                onClick={() =>
                  setCalloutDensity(
                    calloutDensity === "smart" ? "all" : "smart",
                  )
                }
                size="xs"
                variant="subtle"
              >
                <MessageSquareTextIcon className="h-3.5 w-3.5" />
                <span>
                  {calloutDensity === "smart" ? "Smart Notes" : "All Cards"}
                </span>
              </PillButton>
            </>
          )}
        </div>

        <div className={styles.rightControls}>
          <div className={styles.searchBox}>
            <SearchIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] shrink-0" />
            <input
              aria-label="Filter commits"
              className={styles.searchInput}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter commits, tags…"
              value={searchQuery}
            />
            {searchQuery && (
              <button
                aria-label="Clear search"
                className="text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] cursor-pointer"
                onClick={() => setSearchQuery("")}
                type="button"
              >
                <XIcon className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <SegmentedPill
            onChange={(val) => {
              const d = Number(val);
              setCommitDepth(d);
              void gitClient.setCommitDepth(d);
            }}
            options={DEPTH_CHOICES}
            value={String(commitDepth)}
          />
        </div>
      </div>

      {/* Main Graph Body */}
      {visibleCommits.length === 0 ? (
        <div className={styles.emptyBox}>
          {snapshot.head.isUnborn
            ? "This repository has no commits yet. Click the blue + button below to create your initial commit."
            : "No commits match the active search filter."}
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
