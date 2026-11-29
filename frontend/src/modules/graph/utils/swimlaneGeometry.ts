import type {
  ICommitNode,
  IRefBadge,
  ISwimlaneColumn,
  SwimlaneRole,
} from "@/shared/types/git.types";

export const TIME_AXIS_WIDTH = 56;
export const SWIMLANE_ROW_PITCH = 74;
export const SWIMLANE_TOP_PAD = 42;
export const SWIMLANE_BOTTOM_PAD = 48;
export const SUBLANE_GAP = 44;
export const BASE_COL_WIDTH = 186;
export const TAG_GUTTER_WIDTH = 132;
export const NODE_RADIUS = 8.5;

export interface IPositionedSwimlaneColumn {
  column: ISwimlaneColumn;
  x: number;
  width: number;
  centerX: number;
  railXs: number[];
}

export interface IPositionedSwimlaneNode {
  commit: ICommitNode;
  rowOrder: number;
  x: number;
  y: number;
  colorHex: string;
  tags: string[];
  branchBadges: IRefBadge[];
  calloutSide: "left" | "right";
  isMilestone: boolean;
}

export interface IPositionedSwimlaneEdge {
  id: string;
  parentHash: string;
  childHash: string;
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  pathD: string;
  colorHex: string;
  role: SwimlaneRole;
  isCrossLane: boolean;
  isMergeEdge: boolean;
  isDashed: boolean;
}

export interface ISwimlaneLayout {
  totalWidth: number;
  totalHeight: number;
  columns: IPositionedSwimlaneColumn[];
  nodes: IPositionedSwimlaneNode[];
  edges: IPositionedSwimlaneEdge[];
}

export interface ISwimlaneLayoutOptions {
  showAllGitFlowLanes: boolean;
  chronologicalOrder: boolean;
}

export function filterCommitsByQuery(
  commits: ICommitNode[],
  rawQuery: string,
  fileHistorySet: Set<string> | null,
): ICommitNode[] {
  const q = rawQuery.trim().toLowerCase();
  return commits.filter((c) => {
    if (fileHistorySet && !fileHistorySet.has(c.hash)) {
      return false;
    }
    if (!q) return true;
    return (
      c.subject.toLowerCase().includes(q) ||
      c.shortHash.toLowerCase().includes(q) ||
      c.hash.toLowerCase().startsWith(q) ||
      c.authorName.toLowerCase().includes(q) ||
      c.swimlaneBranchLabel.toLowerCase().includes(q) ||
      c.badges.some((b) => b.label.toLowerCase().includes(q))
    );
  });
}

export function computeSwimlaneLayout(
  commits: ICommitNode[],
  rawColumns: ISwimlaneColumn[],
  options: ISwimlaneLayoutOptions,
): ISwimlaneLayout {
  const visibleColumns = rawColumns.filter((col) => {
    if (col.role === "stash") {
      return col.commitCount > 0;
    }
    if (options.showAllGitFlowLanes) {
      return true;
    }
    return (
      col.role === "production" ||
      col.commitCount > 0 ||
      col.branchNames.length > 0
    );
  });

  const safeColumns: ISwimlaneColumn[] =
    visibleColumns.length > 0
      ? visibleColumns
      : [
          {
            id: "col-production",
            role: "production",
            title: "main",
            subtitle: "Production releases",
            colorHex: "#0EA5E9",
            subLaneCount: 1,
            commitCount: commits.length,
            branchNames: ["main"],
            defaultPrefix: "main",
          },
        ];

  let cursorX = TIME_AXIS_WIDTH;
  const positionedCols: IPositionedSwimlaneColumn[] = safeColumns.map((col) => {
    const subCount = Math.max(1, Math.min(4, col.subLaneCount || 1));
    const extraWidth = (subCount - 1) * SUBLANE_GAP;
    const width = BASE_COL_WIDTH + extraWidth;
    const centerX = cursorX + width * 0.5;
    const totalRailsSpan = (subCount - 1) * SUBLANE_GAP;
    const firstRailX = centerX - totalRailsSpan * 0.5;
    const railXs = Array.from(
      { length: subCount },
      (_, idx) => Math.round(firstRailX + idx * SUBLANE_GAP),
    );
    const out: IPositionedSwimlaneColumn = {
      column: col,
      x: cursorX,
      width,
      centerX: Math.round(centerX),
      railXs,
    };
    cursorX += width;
    return out;
  });

  const totalWidth = cursorX + TAG_GUTTER_WIDTH;

  // Order commits either Chronological (oldest at top -> Time flows downward like Image 1)
  // or Reverse-Chronological (HEAD at top).
  const orderedCommits = options.chronologicalOrder
    ? [...commits].reverse()
    : [...commits];

  const colByRole = new Map<SwimlaneRole, IPositionedSwimlaneColumn>();
  for (const pc of positionedCols) {
    colByRole.set(pc.column.role, pc);
  }
  const fallbackCol = positionedCols[positionedCols.length - 1];

  const nodeByHash = new Map<string, IPositionedSwimlaneNode>();

  const nodes: IPositionedSwimlaneNode[] = orderedCommits.map(
    (commit, rowIdx) => {
      const targetCol = colByRole.get(commit.swimlaneRole) ?? fallbackCol;
      const clampedSub = Math.max(
        0,
        Math.min(targetCol.railXs.length - 1, commit.swimlaneSubLane || 0),
      );
      const x = targetCol.railXs[clampedSub];
      const y = SWIMLANE_TOP_PAD + rowIdx * SWIMLANE_ROW_PITCH;

      const tags = commit.badges
        .filter((b) => b.kind === "tag")
        .map((b) => b.label);
      const branchBadges = commit.badges.filter(
        (b) => b.kind === "localBranch" || b.kind === "remoteBranch",
      );

      const isMilestone =
        commit.isHeadCommit ||
        commit.isMergeCommit ||
        commit.isStash ||
        tags.length > 0 ||
        branchBadges.length > 0 ||
        commit.parentHashes.length === 0;

      // Keep callouts out of the right-hand Tag gutter on production commits
      const calloutSide: "left" | "right" =
        commit.swimlaneRole === "production" ||
        commit.swimlaneRole === "hotfix" ||
        commit.swimlaneRole === "stash"
          ? "left"
          : "right";

      const positioned: IPositionedSwimlaneNode = {
        commit,
        rowOrder: rowIdx,
        x,
        y,
        colorHex: targetCol.column.colorHex,
        tags,
        branchBadges,
        calloutSide,
        isMilestone,
      };
      nodeByHash.set(commit.hash, positioned);
      return positioned;
    },
  );

  // Build directed causal edges: ALWAYS Parent (older cause) -> Child (newer commit / merge)
  const edges: IPositionedSwimlaneEdge[] = [];
  for (const childNode of nodes) {
    childNode.commit.parentHashes.forEach((parentHash, pIdx) => {
      const parentNode = nodeByHash.get(parentHash);
      if (!parentNode) return;

      const isMergeParent = pIdx > 0;
      const isCrossLane = Math.abs(parentNode.x - childNode.x) > 2;
      // Color cross-lane branch-outs with child's lane color, and merge-ins with parent's branch color!
      const edgeRole = isMergeParent
        ? parentNode.commit.swimlaneRole
        : childNode.commit.swimlaneRole;
      const edgeColor = isMergeParent
        ? parentNode.colorHex
        : childNode.colorHex;

      const pathD = buildDirectedArrowCurve(
        parentNode.x,
        parentNode.y,
        childNode.x,
        childNode.y,
      );

      edges.push({
        id: `${parentHash.slice(0, 8)}->${childNode.commit.hash.slice(0, 8)}-${pIdx}`,
        parentHash,
        childHash: childNode.commit.hash,
        fromX: parentNode.x,
        fromY: parentNode.y,
        toX: childNode.x,
        toY: childNode.y,
        pathD,
        colorHex: edgeColor,
        role: edgeRole,
        isCrossLane,
        isMergeEdge: isMergeParent,
        isDashed: childNode.commit.isStash || parentNode.commit.isStash,
      });
    });
  }

  const totalHeight = Math.max(
    420,
    SWIMLANE_TOP_PAD +
      Math.max(0, nodes.length - 1) * SWIMLANE_ROW_PITCH +
      SWIMLANE_BOTTOM_PAD,
  );

  return {
    totalWidth,
    totalHeight,
    columns: positionedCols,
    nodes,
    edges,
  };
}

/**
 * Builds a smooth cubic Bezier or straight segment from (fromX, fromY) to (toX, toY),
 * inset at both start and end by node outer radius so arrowheads kiss the node halo cleanly.
 */
export function buildDirectedArrowCurve(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): string {
  const startTrim = NODE_RADIUS + 2;
  const endTrim = NODE_RADIUS + 5.5;

  const dx = toX - fromX;
  const dy = toY - fromY;
  const dist = Math.hypot(dx, dy);
  if (dist < startTrim + endTrim + 2) {
    return `M ${fromX} ${fromY} L ${toX} ${toY}`;
  }

  // Same vertical track: crisp straight vertical arrow
  if (Math.abs(dx) < 2) {
    const signY = dy >= 0 ? 1 : -1;
    const y1 = +(fromY + signY * startTrim).toFixed(1);
    const y2 = +(toY - signY * endTrim).toFixed(1);
    return `M ${fromX} ${y1} L ${toX} ${y2}`;
  }

  // Cross-swimlane branch-out or merge: graceful S-curve / diagonal Bezier
  const ux = dx / dist;
  const uy = dy / dist;
  const sx = +(fromX + ux * startTrim).toFixed(1);
  const sy = +(fromY + uy * startTrim).toFixed(1);
  const ex = +(toX - ux * endTrim).toFixed(1);
  const ey = +(toY - uy * endTrim).toFixed(1);

  const midY = +((sy + ey) * 0.5).toFixed(1);
  const cp1X = +(sx + dx * 0.18).toFixed(1);
  const cp2X = +(ex - dx * 0.18).toFixed(1);

  return `M ${sx} ${sy} C ${cp1X} ${midY}, ${cp2X} ${midY}, ${ex} ${ey}`;
}
