import React from "react";
import { cn } from "@/shared/utils/cn";
import { SWIMLANE_ROLE_META } from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { ICommitNode, ICurveConnector } from "@/shared/types/git.types";
import { useGraphUiStore } from "../../../stores/graph.store";
import { compactListStyles as styles } from "./compact-graph-list.styles";

export interface ICompactGraphListProps {
  commits: ICommitNode[];
  onCheckout: (refOrSha: string) => void;
}

const COMPACT_ROW_H = 40;
const LANE_W = 16;
const MARGIN_X = 14;
const PALETTE = [
  "#0EA5E9",
  "#10B981",
  "#8B5CF6",
  "#F59E0B",
  "#EC4899",
  "#14B8A6",
  "#EF4444",
  "#6366F1",
];

function laneX(lane: number): number {
  return MARGIN_X + lane * LANE_W;
}

function laneColor(idx: number): string {
  return PALETTE[((idx % PALETTE.length) + PALETTE.length) % PALETTE.length];
}

function buildCompactCurve(conn: ICurveConnector): string {
  const fx = laneX(conn.fromLane);
  const tx = laneX(conn.toLane);
  const mid = COMPACT_ROW_H * 0.5;
  if (conn.direction === "convergeFromTop") {
    return `M ${fx} 0 C ${fx} 13, ${tx} 7, ${tx} ${mid}`;
  }
  return `M ${fx} ${mid} C ${fx} 33, ${tx} 27, ${tx} ${COMPACT_ROW_H}`;
}

export function CompactGraphList({
  commits,
  onCheckout,
}: ICompactGraphListProps) {
  const selectedCommitHash = useWorkspaceUiStore((s) => s.selectedCommitHash);
  const selectCommit = useWorkspaceUiStore((s) => s.selectCommit);
  const setContextCommitHash = useGraphUiStore((s) => s.setContextCommitHash);

  return (
    <div className={styles.viewport}>
      {commits.map((commit) => {
        const isSelected = selectedCommitHash === commit.hash;
        const svgWidth = Math.max(48, Math.ceil(commit.graphColumnWidth || 48));
        const cx = laneX(commit.nodeLane);
        const cy = COMPACT_ROW_H * 0.5;
        const roleMeta = SWIMLANE_ROLE_META[commit.swimlaneRole];
        const color = roleMeta?.color ?? laneColor(commit.nodeColorIndex);

        return (
          <button
            className={cn(
              styles.row,
              isSelected ? styles.rowSelected : styles.rowIdle,
            )}
            key={commit.hash}
            onClick={() => selectCommit(commit.hash)}
            onContextMenu={(e) => {
              e.preventDefault();
              selectCommit(commit.hash);
              setContextCommitHash(commit.hash);
            }}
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
              {commit.rails.map((r, i) => (
                <line
                  key={i}
                  stroke={laneColor(r.colorIndex)}
                  strokeDasharray={r.isDashed ? "3 3" : undefined}
                  strokeWidth={2}
                  x1={laneX(r.lane)}
                  x2={laneX(r.lane)}
                  y1={r.topHalf ? 0 : cy}
                  y2={r.bottomHalf ? COMPACT_ROW_H : cy}
                />
              ))}
              {commit.connectors.map((c, i) => (
                <path
                  d={buildCompactCurve(c)}
                  fill="none"
                  key={i}
                  stroke={laneColor(c.colorIndex)}
                  strokeDasharray={c.isDashed ? "3 3" : undefined}
                  strokeWidth={2}
                />
              ))}
              <circle
                cx={cx}
                cy={cy}
                fill={color}
                r={5.5}
                stroke="#FFFFFF"
                strokeWidth={2}
              />
            </svg>

            {commit.badges.map((b) =>
              b.kind === "tag" ? (
                <span className={styles.tagPill} key={b.rawRef}>
                  Tag {b.label}
                </span>
              ) : b.kind === "localBranch" || b.kind === "head" ? (
                <span
                  className={cn(styles.rolePill, roleMeta.pillBg, roleMeta.pillText)}
                  key={b.rawRef + b.label}
                >
                  {b.label}
                </span>
              ) : null,
            )}

            <span className={styles.subject}>{commit.subject}</span>
            <span className={styles.meta}>
              {commit.authorName} · {commit.relativeTime}
            </span>
            <span className={styles.sha}>{commit.shortHash}</span>
          </button>
        );
      })}
    </div>
  );
}
