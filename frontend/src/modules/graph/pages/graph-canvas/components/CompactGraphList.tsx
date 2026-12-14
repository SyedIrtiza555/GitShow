import React, { useMemo, useState } from "react";
import {
  ArchiveIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  GitCommitHorizontalIcon,
  GripVerticalIcon,
  MoreHorizontalIcon,
  TagIcon,
  Undo2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { IconButton, RadixTooltip } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { SWIMLANE_ROLE_META } from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  ICommitNode,
  ICurveConnector,
  IRepoSnapshot,
} from "@/shared/types/git.types";
import { useGraphUiStore } from "../../../stores/graph.store";
import { detectCommitAgent } from "../../../utils/commitClassifier";
import { ensureCompactGraphLayout } from "../../../utils/graphFilters";
import { renderAgentGlyph } from "./CompactBranchMenu";
import { CommitContextMenu } from "./CommitContextMenu";
import { compactListStyles as styles } from "./compact-graph-list.styles";

export interface ICompactGraphListProps {
  snapshot: IRepoSnapshot;
  commits: ICommitNode[];
  showWipRow?: boolean;
  onCheckout: (refOrSha: string) => void;
  onMerge: (sourceRef: string) => void;
  onRebase: (targetRef: string) => void;
  onCherryPick: (sha: string) => void;
  onRevert: (sha: string, isMerge: boolean) => void;
  onResetSoftMixed: (sha: string, mode: "soft" | "mixed") => void;
  onMoveBranch?: (branchName: string, targetSha: string) => void;
  onReorderCommit?: (draggedSha: string, targetSha: string) => void;
}

type DragPayload =
  | { kind: "branch"; branchName: string; fromHash: string }
  | { kind: "commit"; hash: string };

const COMPACT_ROW_H = 38;
const LANE_W = 15;
const MARGIN_X = 13;

const MULTI_LANE_PALETTE = [
  "#009999",
  "#059669",
  "#7C3AED",
  "#D97706",
  "#0284C7",
  "#DC2626",
  "#4F46E5",
  "#0D9488",
];

function laneX(lane: number): number {
  return MARGIN_X + lane * LANE_W;
}

function laneColor(idx: number, lane: number, riverMode: boolean): string {
  if (riverMode) {
    return lane === 0 ? "var(--gg-accent-indicator)" : "var(--gray-8)";
  }
  return MULTI_LANE_PALETTE[
    ((idx % MULTI_LANE_PALETTE.length) + MULTI_LANE_PALETTE.length) %
      MULTI_LANE_PALETTE.length
  ];
}

function buildCompactCurve(conn: ICurveConnector): string {
  const fx = laneX(conn.fromLane);
  const tx = laneX(conn.toLane);
  const mid = COMPACT_ROW_H * 0.5;
  if (conn.direction === "convergeFromTop") {
    return `M ${fx} 0 C ${fx} 12, ${tx} 6, ${tx} ${mid}`;
  }
  return `M ${fx} ${mid} C ${fx} 32, ${tx} 26, ${tx} ${COMPACT_ROW_H}`;
}

export function CompactGraphList({
  snapshot,
  commits,
  showWipRow = false,
  onCheckout,
  onMerge,
  onRebase,
  onCherryPick,
  onRevert,
  onResetSoftMixed,
  onMoveBranch,
  onReorderCommit,
}: ICompactGraphListProps) {
  const selectedCommitHash = useWorkspaceUiStore((s) => s.selectedCommitHash);
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const contextCommitHash = useGraphUiStore((s) => s.contextCommitHash);
  const contextMenuAnchor = useGraphUiStore((s) => s.contextMenuAnchor);
  const setContextCommitHash = useGraphUiStore((s) => s.setContextCommitHash);
  const selectedBranchFilter = useGraphUiStore((s) => s.selectedBranchFilter);
  const agentFilter = useGraphUiStore((s) => s.agentFilter);
  const envFilter = useGraphUiStore((s) => s.envFilter);
  const riverMode = useGraphUiStore((s) => s.riverMode);
  const searchQuery = useGraphUiStore((s) => s.searchQuery);

  const [copiedSha, setCopiedSha] = useState<string | null>(null);
  const [dragPayload, setDragPayload] = useState<DragPayload | null>(null);
  const [dropTargetHash, setDropTargetHash] = useState<string | null>(null);

  const isFiltered = Boolean(
    selectedBranchFilter || agentFilter || envFilter || searchQuery.trim(),
  );
  const laidOutCommits = useMemo(
    () => ensureCompactGraphLayout(commits, isFiltered),
    [commits, isFiltered],
  );

  const contextCommit = useMemo(
    () => laidOutCommits.find((c) => c.hash === contextCommitHash) ?? null,
    [laidOutCommits, contextCommitHash],
  );

  const handleCopySha = (hash: string, shortHash: string) => {
    void gitClient.copyText(hash).then((ok) => {
      if (ok) {
        setCopiedSha(hash);
        pushToast(`Copied ${shortHash}`, "info");
        setTimeout(() => setCopiedSha(null), 1200);
      }
    });
  };

  const canAcceptDrop = (target: ICommitNode): boolean => {
    if (!dragPayload || target.isStash) return false;
    if (dragPayload.kind === "branch") {
      return dragPayload.fromHash !== target.hash && Boolean(onMoveBranch);
    }
    return (
      dragPayload.hash !== target.hash &&
      target.isUnpushed &&
      !target.isMergeCommit &&
      Boolean(onReorderCommit)
    );
  };

  const handleDropOnCommit = (e: React.DragEvent, target: ICommitNode) => {
    e.preventDefault();
    setDropTargetHash(null);
    if (!dragPayload || !canAcceptDrop(target)) {
      setDragPayload(null);
      return;
    }
    if (dragPayload.kind === "branch") {
      onMoveBranch?.(dragPayload.branchName, target.hash);
    } else {
      onReorderCommit?.(dragPayload.hash, target.hash);
    }
    setDragPayload(null);
  };

  const modifiedCount =
    snapshot.workspace.unstagedCount + snapshot.workspace.untrackedCount;
  const stagedCount = snapshot.workspace.stagedCount;

  return (
    <>
      <div
        aria-label="Commit history graph"
        className={styles.viewport}
        role="list"
      >
        {/* Milestone 1: Pinned Work-in-Progress (WIP) Snapshot Row */}
        {showWipRow && !snapshot.workspace.isClean && (
          <div className={styles.wipRow} role="listitem">
            <button
              className={styles.rowMainBtn}
              onClick={() => setActiveDock("changes")}
              type="button"
            >
              <svg
                aria-hidden="true"
                className="shrink-0 overflow-visible"
                height={40}
                viewBox="0 0 48 40"
                width={48}
              >
                <line
                  stroke="var(--gg-accent-indicator)"
                  strokeDasharray="3 3"
                  strokeWidth={2}
                  x1={laneX(0)}
                  x2={laneX(0)}
                  y1={20}
                  y2={40}
                />
                <circle
                  cx={laneX(0)}
                  cy={20}
                  fill="var(--gg-glass-strong)"
                  r={5.5}
                  stroke="var(--gg-accent-indicator)"
                  strokeDasharray="2.5 2"
                  strokeWidth={2}
                />
              </svg>

              <span className="px-1.5 py-0.5 rounded bg-[var(--gg-accent-soft)] border border-[var(--gg-accent-border)] text-[10px] font-semibold text-[var(--gg-accent-text)] gg-mono shrink-0">
                WIP
              </span>

              <span className="text-[12.5px] font-semibold text-[var(--gg-ink)] truncate">
                Working Copy
              </span>

              <span className="text-[11.5px] text-[var(--gg-ink-secondary)] truncate tabular-nums">
                · {modifiedCount} modified
                {stagedCount > 0 ? `, ${stagedCount} staged` : ""}
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <IconButton
                label="Save Snapshot"
                onClick={() => openModal({ kind: "quickCommit" })}
                size="xs"
                tone="accent"
              >
                <GitCommitHorizontalIcon className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton
                label="Stash Edits"
                onClick={() =>
                  openModal({
                    kind: "stashSave",
                    untrackCount: snapshot.workspace.untrackedCount,
                  })
                }
                size="xs"
                tone="subtle"
              >
                <ArchiveIcon className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          </div>
        )}

        {laidOutCommits.map((commit, rowIdx) => {
          const isSelected = selectedCommitHash === commit.hash;
          const isDropTarget = dropTargetHash === commit.hash;
          const svgWidth = Math.max(48, Math.ceil(commit.graphColumnWidth || 48));
          const cx = laneX(commit.nodeLane);
          const cy = COMPACT_ROW_H * 0.5;
          const roleMeta = SWIMLANE_ROLE_META[commit.swimlaneRole];
          const isMainTrunk =
            commit.nodeLane === 0 || commit.swimlaneRole === "production";
          const nodeStrokeColor = riverMode
            ? isMainTrunk
              ? "var(--gg-accent-indicator)"
              : "var(--gray-9)"
            : (roleMeta?.color ?? laneColor(commit.nodeColorIndex, commit.nodeLane, false));

          const agent = detectCommitAgent(commit, snapshot.worktrees);
          const canDragCommit =
            commit.isUnpushed &&
            !commit.isMergeCommit &&
            !commit.isStash &&
            Boolean(onReorderCommit);

          const localNames = new Set(
            commit.badges
              .filter((b) => b.kind === "localBranch" || b.kind === "head")
              .map((b) => b.label.toLowerCase()),
          );

          const visibleBadges = commit.badges.filter((b) => {
            if (b.kind === "remoteBranch") {
              const shortRemote = b.label.replace(/^[^/]+\//, "").toLowerCase();
              return !localNames.has(shortRemote);
            }
            return true;
          });

          return (
            <div
              className={cn(
                styles.row,
                isDropTarget
                  ? styles.rowDropTarget
                  : isSelected
                    ? styles.rowSelected
                    : styles.rowIdle,
              )}
              key={commit.hash}
              onContextMenu={(e) => {
                e.preventDefault();
                setContextCommitHash(commit.hash, {
                  x: e.clientX,
                  y: e.clientY,
                });
              }}
              onDragLeave={() => {
                if (dropTargetHash === commit.hash) {
                  setDropTargetHash(null);
                }
              }}
              onDragOver={(e) => {
                if (canAcceptDrop(commit)) {
                  e.preventDefault();
                  if (dropTargetHash !== commit.hash) {
                    setDropTargetHash(commit.hash);
                  }
                }
              }}
              onDrop={(e) => handleDropOnCommit(e, commit)}
              role="listitem"
            >
              {/* Optional Lightweight Drag Handle for Unpushed Snapshots */}
              {canDragCommit ? (
                <RadixTooltip label="Drag to reorder unpushed snapshot">
                  <span
                    aria-hidden="true"
                    className="opacity-0 group-hover:opacity-70 hover:!opacity-100 w-3.5 flex items-center justify-center text-[var(--gg-ink-muted)] cursor-grab active:cursor-grabbing shrink-0"
                    draggable
                    onDragEnd={() => {
                      setDragPayload(null);
                      setDropTargetHash(null);
                    }}
                    onDragStart={(e) => {
                      e.dataTransfer.effectAllowed = "move";
                      setDragPayload({ kind: "commit", hash: commit.hash });
                    }}
                  >
                    <GripVerticalIcon className="h-3 w-3" />
                  </span>
                </RadixTooltip>
              ) : (
                <span aria-hidden="true" className="w-3.5 shrink-0" />
              )}

              <button
                className={styles.rowMainBtn}
                onClick={() => openCenterPeek(commit.hash, "diff")}
                onDoubleClick={() => onCheckout(commit.hash)}
                type="button"
              >
                <svg
                  aria-hidden="true"
                  className="shrink-0 overflow-visible"
                  height={COMPACT_ROW_H}
                  viewBox={`0 0 ${svgWidth} ${COMPACT_ROW_H}`}
                  width={svgWidth}
                >
                  {/* Connect WIP dashed stem into the very top row's trunk node */}
                  {rowIdx === 0 &&
                    showWipRow &&
                    !snapshot.workspace.isClean &&
                    commit.nodeLane === 0 && (
                      <line
                        stroke="var(--gg-accent-indicator)"
                        strokeDasharray="3 3"
                        strokeWidth={2}
                        x1={laneX(0)}
                        x2={laneX(0)}
                        y1={0}
                        y2={cy}
                      />
                    )}

                  {commit.rails.map((r, i) => {
                    const isPrimaryLane = r.lane === 0;
                    return (
                      <line
                        key={i}
                        stroke={laneColor(r.colorIndex, r.lane, riverMode)}
                        strokeDasharray={r.isDashed ? "3 3" : undefined}
                        strokeOpacity={riverMode && !isPrimaryLane ? 0.55 : 0.9}
                        strokeWidth={riverMode && isPrimaryLane ? 2.5 : 1.65}
                        x1={laneX(r.lane)}
                        x2={laneX(r.lane)}
                        y1={r.topHalf ? 0 : cy}
                        y2={r.bottomHalf ? COMPACT_ROW_H : cy}
                      />
                    );
                  })}

                  {commit.connectors.map((c, i) => {
                    const touchesTrunk = c.fromLane === 0 || c.toLane === 0;
                    return (
                      <path
                        d={buildCompactCurve(c)}
                        fill="none"
                        key={i}
                        stroke={laneColor(
                          c.colorIndex,
                          touchesTrunk ? 1 : c.fromLane,
                          riverMode,
                        )}
                        strokeDasharray={c.isDashed ? "3 3" : undefined}
                        strokeOpacity={riverMode ? 0.58 : 0.88}
                        strokeWidth={1.65}
                      />
                    );
                  })}

                  {commit.isHeadCommit && (
                    <circle
                      cx={cx}
                      cy={cy}
                      fill="var(--gg-accent-indicator)"
                      opacity={0.22}
                      r={8.5}
                    />
                  )}

                  <circle
                    cx={cx}
                    cy={cy}
                    fill={
                      commit.isUnpushed
                        ? "var(--gg-glass-strong)"
                        : nodeStrokeColor
                    }
                    r={commit.isHeadCommit ? 5 : 4.2}
                    stroke={nodeStrokeColor}
                    strokeDasharray={commit.isStash ? "2 2" : undefined}
                    strokeWidth={2}
                  />
                </svg>

                {/* Iconized AI Agent Badge (Progressive Tooltip on Hover) */}
                {agent.kind !== "human" && (
                  <RadixTooltip
                    label={`${agent.label} · ${agent.sourceHint}`}
                  >
                    <span className={styles.agentBadge}>
                      {renderAgentGlyph(agent.kind, "h-3 w-3")}
                    </span>
                  </RadixTooltip>
                )}

                {/* Branch Tip & Tag Pills (Draggable for Local Branches) */}
                {visibleBadges.length > 0 && (
                  <span className={styles.badgeRow}>
                    {visibleBadges.map((b) => {
                      if (b.kind === "tag") {
                        return (
                          <span
                            className={styles.tagPill}
                            key={b.rawRef + b.label}
                          >
                            <TagIcon className="h-2.5 w-2.5 shrink-0" />
                            <span>{b.label}</span>
                          </span>
                        );
                      }
                      if (b.kind === "stash") {
                        return (
                          <span
                            className={styles.stashPill}
                            key={b.rawRef + b.label}
                          >
                            {b.label}
                          </span>
                        );
                      }
                      if (b.kind === "remoteBranch") {
                        if (riverMode) return null;
                        return (
                          <span
                            className={styles.remotePill}
                            key={b.rawRef + b.label}
                          >
                            {b.label}
                          </span>
                        );
                      }
                      const isDraggableBranch =
                        (b.kind === "localBranch" || b.kind === "head") &&
                        !b.isDetachedHead &&
                        Boolean(onMoveBranch);

                      return (
                        <RadixTooltip
                          key={b.rawRef + b.label}
                          label={
                            isDraggableBranch
                              ? `${b.label} · Drag onto another snapshot to move branch`
                              : b.label
                          }
                        >
                          <span
                            className={cn(
                              styles.rolePill,
                              roleMeta.pillBg,
                              roleMeta.pillText,
                              isDraggableBranch && "cursor-grab active:cursor-grabbing",
                            )}
                            draggable={isDraggableBranch}
                            onDragEnd={() => {
                              setDragPayload(null);
                              setDropTargetHash(null);
                            }}
                            onDragStart={(e) => {
                              if (!isDraggableBranch) return;
                              e.stopPropagation();
                              e.dataTransfer.effectAllowed = "move";
                              setDragPayload({
                                kind: "branch",
                                branchName: b.label,
                                fromHash: commit.hash,
                              });
                            }}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full shrink-0",
                                roleMeta.dotClass,
                              )}
                            />
                            <span>{b.label}</span>
                          </span>
                        </RadixTooltip>
                      );
                    })}
                  </span>
                )}

                <span className={styles.subject}>{commit.subject}</span>
                <span className={styles.meta}>{commit.relativeTime}</span>
              </button>

              {/* Progressive Disclosure Row Actions (Visible on Hover or Keyboard Focus) */}
              <div className={styles.progressiveActions}>
                <IconButton
                  label="Inspect Diff"
                  onClick={() => openCenterPeek(commit.hash, "diff")}
                  size="xs"
                >
                  <EyeIcon className="h-3.5 w-3.5" />
                </IconButton>

                <IconButton
                  label={`Copy SHA (${commit.shortHash})`}
                  onClick={() => handleCopySha(commit.hash, commit.shortHash)}
                  size="xs"
                >
                  {copiedSha === commit.hash ? (
                    <CheckIcon className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <CopyIcon className="h-3 w-3" />
                  )}
                </IconButton>

                {!commit.isStash && (
                  <IconButton
                    label="Undo Snapshot (Revert)"
                    onClick={() => onRevert(commit.hash, commit.isMergeCommit)}
                    size="xs"
                  >
                    <Undo2Icon className="h-3.5 w-3.5" />
                  </IconButton>
                )}

                <IconButton
                  label="More Snapshot Actions"
                  onClick={(e) => {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    setContextCommitHash(commit.hash, {
                      x: rect.right,
                      y: rect.bottom + 4,
                      anchorTop: rect.top - 4,
                      preferAlignEnd: true,
                    });
                  }}
                  size="xs"
                >
                  <MoreHorizontalIcon className="h-3.5 w-3.5" />
                </IconButton>
              </div>
            </div>
          );
        })}
      </div>

      {/* Commit Context Action Sheet */}
      <CommitContextMenu
        anchor={contextMenuAnchor}
        commit={contextCommit}
        onCheckout={onCheckout}
        onCherryPick={onCherryPick}
        onClose={() => setContextCommitHash(null)}
        onMerge={onMerge}
        onRebase={onRebase}
        onResetSoftMixed={onResetSoftMixed}
        onRevert={onRevert}
        snapshot={snapshot}
      />
    </>
  );
}
