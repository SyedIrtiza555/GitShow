import type {
  ICommitNode,
  ICurveConnector,
  IRailSegment,
  IWorktreeItem,
  SwimlaneRole,
} from "@/shared/types/git.types";
import {
  type CommitAgentKind,
  type CommitEnvironmentKind,
  detectCommitAgent,
  detectCommitEnvironment,
} from "./commitClassifier";

const ROLE_COLOR_INDEX: Record<SwimlaneRole, number> = {
  production: 0,
  release: 1,
  stash: 2,
  develop: 3,
  feature: 4,
  hotfix: 6,
};

/**
 * Filters commits by search query, branch/role, AI agent attribution, environment, and file history.
 */
export function filterCommits(
  commits: ICommitNode[],
  rawQuery: string,
  branchFilter: string | null,
  fileHistorySet: Set<string> | null,
  agentFilter: CommitAgentKind | null = null,
  envFilter: CommitEnvironmentKind | null = null,
  worktrees: IWorktreeItem[] = [],
): ICommitNode[] {
  const q = rawQuery.trim().toLowerCase();

  return commits.filter((c) => {
    if (fileHistorySet && !fileHistorySet.has(c.hash)) {
      return false;
    }

    if (branchFilter) {
      if (branchFilter.startsWith("role:")) {
        const role = branchFilter.slice("role:".length) as SwimlaneRole;
        if (c.swimlaneRole !== role) {
          return false;
        }
      } else if (branchFilter.startsWith("branch:")) {
        const branchName = branchFilter.slice("branch:".length).toLowerCase();
        const matchesLabel =
          c.swimlaneBranchLabel.toLowerCase() === branchName;
        const matchesBadge = c.badges.some(
          (b) =>
            b.label.toLowerCase() === branchName ||
            b.label.toLowerCase() === `origin/${branchName}`,
        );
        if (!matchesLabel && !matchesBadge) {
          return false;
        }
      }
    }

    if (agentFilter) {
      const detected = detectCommitAgent(c, worktrees);
      if (detected.kind !== agentFilter) {
        return false;
      }
    }

    if (envFilter) {
      if (detectCommitEnvironment(c) !== envFilter) {
        return false;
      }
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

function allocateLane(
  activeHashes: string[],
  laneColors: number[],
  laneDashed: boolean[],
  closedThisRow: Set<number>,
  preferredColor: number,
  isDashed: boolean,
): number {
  for (let i = 0; i < activeHashes.length; i++) {
    if (activeHashes[i] === "" && !closedThisRow.has(i)) {
      laneColors[i] = preferredColor;
      laneDashed[i] = isDashed;
      return i;
    }
  }
  activeHashes.push("");
  laneColors.push(preferredColor);
  laneDashed.push(isDashed);
  return activeHashes.length - 1;
}

export function ensureCompactGraphLayout(
  commits: ICommitNode[],
  forceRecompute = false,
): ICommitNode[] {
  if (commits.length === 0) return commits;

  const needsLayout =
    forceRecompute ||
    commits.some(
      (c, idx) =>
        idx < commits.length - 1 &&
        c.parentHashes.length > 0 &&
        c.rails.length === 0 &&
        c.connectors.length === 0,
    );

  if (!needsLayout) return commits;

  const visibleSet = new Set(commits.map((c) => c.hash));
  const byHash = new Map(commits.map((c) => [c.hash, c]));

  const activeHashes: string[] = [];
  const laneColors: number[] = [];
  const laneDashed: boolean[] = [];

  const laidOut: ICommitNode[] = [];

  for (let row = 0; row < commits.length; row++) {
    const commit = commits[row];
    const enteringHashes = [...activeHashes];
    const enteringColors = [...laneColors];
    const enteringDashed = [...laneDashed];
    const closedThisRow = new Set<number>();
    const rails: IRailSegment[] = [];
    const connectors: ICurveConnector[] = [];

    const matchingLanes: number[] = [];
    for (let i = 0; i < activeHashes.length; i++) {
      if (activeHashes[i] === commit.hash) {
        matchingLanes.push(i);
      }
    }

    let nodeLane: number;
    let nodeColor = ROLE_COLOR_INDEX[commit.swimlaneRole] ?? 0;
    let hasTopRail = false;
    let topDashed = false;

    if (matchingLanes.length > 0) {
      const primaryIdx = Math.max(
        0,
        matchingLanes.findIndex((ln) => !laneDashed[ln]),
      );
      nodeLane = matchingLanes[primaryIdx];
      nodeColor = ROLE_COLOR_INDEX[commit.swimlaneRole] ?? laneColors[nodeLane];
      laneColors[nodeLane] = nodeColor;
      hasTopRail = true;
      topDashed = laneDashed[nodeLane];

      for (let i = 0; i < matchingLanes.length; i++) {
        if (i === primaryIdx) continue;
        const extraLane = matchingLanes[i];
        connectors.push({
          fromLane: extraLane,
          toLane: nodeLane,
          colorIndex: laneColors[extraLane],
          direction: "convergeFromTop",
          isDashed: laneDashed[extraLane],
        });
        activeHashes[extraLane] = "";
        laneDashed[extraLane] = false;
        closedThisRow.add(extraLane);
      }
    } else {
      nodeLane = allocateLane(
        activeHashes,
        laneColors,
        laneDashed,
        closedThisRow,
        nodeColor,
        commit.isStash,
      );
    }

    for (let ln = 0; ln < enteringHashes.length; ln++) {
      if (ln === nodeLane) continue;
      const h = enteringHashes[ln];
      if (!h || h === commit.hash) continue;
      rails.push({
        lane: ln,
        colorIndex: enteringColors[ln],
        topHalf: true,
        bottomHalf: true,
        isDashed: enteringDashed[ln],
      });
    }

    let hasBottomRail = false;
    const visibleParents = commit.parentHashes.filter((p) => visibleSet.has(p));

    if (visibleParents.length === 0) {
      activeHashes[nodeLane] = "";
      laneDashed[nodeLane] = false;
      closedThisRow.add(nodeLane);
    } else {
      const firstParent = visibleParents[0];
      const existingFirstLane = activeHashes.findIndex(
        (h, i) => i !== nodeLane && h === firstParent,
      );

      if (existingFirstLane >= 0) {
        connectors.push({
          fromLane: nodeLane,
          toLane: existingFirstLane,
          colorIndex: nodeColor,
          direction: "mergeToBottom",
          isDashed: commit.isStash,
        });
        activeHashes[nodeLane] = "";
        laneDashed[nodeLane] = false;
        closedThisRow.add(nodeLane);
      } else {
        activeHashes[nodeLane] = firstParent;
        laneDashed[nodeLane] = commit.isStash;
        hasBottomRail = true;
      }

      for (let pIdx = 1; pIdx < visibleParents.length; pIdx++) {
        const mergeParent = visibleParents[pIdx];
        const existingMergeLane = activeHashes.findIndex(
          (h) => h === mergeParent,
        );
        if (existingMergeLane >= 0) {
          connectors.push({
            fromLane: nodeLane,
            toLane: existingMergeLane,
            colorIndex: laneColors[existingMergeLane],
            direction: "mergeToBottom",
            isDashed: commit.isStash,
          });
        } else {
          const parentCommit = byHash.get(mergeParent);
          const mergeColor = parentCommit
            ? (ROLE_COLOR_INDEX[parentCommit.swimlaneRole] ?? 1)
            : 1;
          const newLane = allocateLane(
            activeHashes,
            laneColors,
            laneDashed,
            closedThisRow,
            mergeColor,
            commit.isStash,
          );
          activeHashes[newLane] = mergeParent;
          connectors.push({
            fromLane: nodeLane,
            toLane: newLane,
            colorIndex: mergeColor,
            direction: "mergeToBottom",
            isDashed: commit.isStash,
          });
        }
      }
    }

    if (hasTopRail || hasBottomRail) {
      rails.push({
        lane: nodeLane,
        colorIndex: nodeColor,
        topHalf: hasTopRail,
        bottomHalf: hasBottomRail,
        isDashed: hasTopRail ? topDashed : commit.isStash,
      });
    }

    let maxUsedLane = nodeLane;
    for (let i = 0; i < activeHashes.length; i++) {
      if (activeHashes[i] !== "" && i > maxUsedLane) maxUsedLane = i;
    }
    for (const r of rails) {
      if (r.lane > maxUsedLane) maxUsedLane = r.lane;
    }
    for (const c of connectors) {
      if (c.fromLane > maxUsedLane) maxUsedLane = c.fromLane;
      if (c.toLane > maxUsedLane) maxUsedLane = c.toLane;
    }

    laidOut.push({
      ...commit,
      rowIndex: row,
      nodeLane,
      nodeColorIndex: nodeColor,
      laneSpan: maxUsedLane + 1,
      rails,
      connectors,
      graphColumnWidth: Math.max(48, 28 + (maxUsedLane + 1) * 16),
    });
  }

  return laidOut;
}
