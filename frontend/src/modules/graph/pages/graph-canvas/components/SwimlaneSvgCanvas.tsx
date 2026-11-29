import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
  EyeIcon,
  GitBranchPlusIcon,
  GitCommitHorizontalIcon,
  GitMergeIcon,
  PlusIcon,
  RotateCcwIcon,
  SparklesIcon,
  TagIcon,
  Undo2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { cn } from "@/shared/utils/cn";
import { SWIMLANE_ROLE_META } from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  ICommitNode,
  IRepoSnapshot,
  SwimlaneRole,
} from "@/shared/types/git.types";
import { useGraphUiStore } from "../../../stores/graph.store";
import {
  computeSwimlaneLayout,
  NODE_RADIUS,
  TAG_GUTTER_WIDTH,
  TIME_AXIS_WIDTH,
  type IPositionedSwimlaneEdge,
  type IPositionedSwimlaneNode,
} from "../../../utils/swimlaneGeometry";
import { CommitNodeHoverCard } from "./CommitNodeHoverCard";
import { swimlaneCanvasStyles as styles } from "./swimlane-svg-canvas.styles";

export interface ISwimlaneSvgCanvasProps {
  snapshot: IRepoSnapshot;
  commits: ICommitNode[];
  viewportRef: React.RefObject<HTMLDivElement | null>;
  onLayoutWidthChange?: (baseWidth: number) => void;
  onCheckout: (refOrSha: string) => void;
  onMerge: (sourceRef: string) => void;
  onRebase: (targetRef: string) => void;
  onCherryPick: (sha: string) => void;
  onRevert: (sha: string, isMerge: boolean) => void;
  onResetSoftMixed: (sha: string, mode: "soft" | "mixed") => void;
}

const ARROW_ROLES: Array<{ role: SwimlaneRole; hex: string }> = [
  { role: "feature", hex: "#EC4899" },
  { role: "develop", hex: "#F59E0B" },
  { role: "release", hex: "#10B981" },
  { role: "hotfix", hex: "#EF4444" },
  { role: "production", hex: "#0EA5E9" },
  { role: "stash", hex: "#8B5CF6" },
];

const HOVER_STAGE_W = 326;
const HOVER_STAGE_H = 224;

export function SwimlaneSvgCanvas({
  snapshot,
  commits,
  viewportRef,
  onLayoutWidthChange,
  onCheckout,
  onMerge,
  onRebase,
  onCherryPick,
  onRevert,
  onResetSoftMixed,
}: ISwimlaneSvgCanvasProps) {
  const showAllGitFlowLanes = useGraphUiStore((s) => s.showAllGitFlowLanes);
  const chronologicalOrder = useGraphUiStore((s) => s.chronologicalOrder);
  const toggleChronologicalOrder = useGraphUiStore(
    (s) => s.toggleChronologicalOrder,
  );
  const calloutDensity = useGraphUiStore((s) => s.calloutDensity);
  const zoomLevel = useGraphUiStore((s) => s.zoomLevel);
  const stepZoom = useGraphUiStore((s) => s.stepZoom);
  const hoveredHash = useGraphUiStore((s) => s.hoveredHash);
  const setHoveredHash = useGraphUiStore((s) => s.setHoveredHash);
  const contextCommitHash = useGraphUiStore((s) => s.contextCommitHash);
  const setContextCommitHash = useGraphUiStore((s) => s.setContextCommitHash);

  const selectedCommitHash = useWorkspaceUiStore((s) => s.selectedCommitHash);
  const animationsEnabled = useWorkspaceUiStore((s) => s.animationsEnabled);
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const [enteringHashes, setEnteringHashes] = useState<Set<string>>(new Set());
  const [enteringEdgeIds, setEnteringEdgeIds] = useState<Set<string>>(
    new Set(),
  );
  const [ghostNodes, setGhostNodes] = useState<IPositionedSwimlaneNode[]>([]);
  const [ghostEdges, setGhostEdges] = useState<IPositionedSwimlaneEdge[]>([]);

  const prevRepoRef = useRef<string>(snapshot.repoPath);
  const prevNodesRef = useRef<IPositionedSwimlaneNode[]>([]);
  const prevEdgesRef = useRef<IPositionedSwimlaneEdge[]>([]);
  const animTimerRef = useRef<number | null>(null);

  const hideHoverTimerRef = useRef<number | null>(null);
  const panDragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    scrollLeft: number;
    scrollTop: number;
  }>({ active: false, startX: 0, startY: 0, scrollLeft: 0, scrollTop: 0 });

  const clearHoverTimer = () => {
    if (hideHoverTimerRef.current !== null) {
      window.clearTimeout(hideHoverTimerRef.current);
      hideHoverTimerRef.current = null;
    }
  };

  const enterNodeHover = (hash: string) => {
    clearHoverTimer();
    setHoveredHash(hash);
  };

  const scheduleLeaveHover = () => {
    clearHoverTimer();
    hideHoverTimerRef.current = window.setTimeout(() => {
      setHoveredHash(null);
    }, 170);
  };

  useEffect(() => {
    return () => clearHoverTimer();
  }, []);

  const layout = useMemo(
    () =>
      computeSwimlaneLayout(commits, snapshot.swimlaneColumns, {
        showAllGitFlowLanes,
        chronologicalOrder,
      }),
    [commits, snapshot.swimlaneColumns, showAllGitFlowLanes, chronologicalOrder],
  );

  useEffect(() => {
    onLayoutWidthChange?.(layout.totalWidth);
  }, [layout.totalWidth, onLayoutWidthChange]);

  // Live Git & Undo Choreography: detect added/removed nodes & edges on the same repo
  useEffect(() => {
    const repoChanged = prevRepoRef.current !== snapshot.repoPath;
    if (repoChanged || !animationsEnabled) {
      prevRepoRef.current = snapshot.repoPath;
      prevNodesRef.current = layout.nodes;
      prevEdgesRef.current = layout.edges;
      setEnteringHashes(new Set());
      setEnteringEdgeIds(new Set());
      setGhostNodes([]);
      setGhostEdges([]);
      return;
    }

    const prevNodes = prevNodesRef.current;
    const prevEdges = prevEdgesRef.current;

    if (prevNodes.length > 0) {
      const prevHashSet = new Set(prevNodes.map((n) => n.commit.hash));
      const nextHashSet = new Set(layout.nodes.map((n) => n.commit.hash));
      const prevEdgeSet = new Set(prevEdges.map((e) => e.id));

      const addedNodes = layout.nodes
        .filter((n) => !prevHashSet.has(n.commit.hash))
        .map((n) => n.commit.hash);
      const addedEdges = layout.edges
        .filter((e) => !prevEdgeSet.has(e.id))
        .map((e) => e.id);
      const removedNodes = prevNodes.filter(
        (n) => !nextHashSet.has(n.commit.hash),
      );
      const removedEdges = prevEdges.filter(
        (e) =>
          !nextHashSet.has(e.childHash) || !nextHashSet.has(e.parentHash),
      );

      if (
        addedNodes.length > 0 ||
        addedEdges.length > 0 ||
        removedNodes.length > 0
      ) {
        if (animTimerRef.current !== null) {
          window.clearTimeout(animTimerRef.current);
        }
        setEnteringHashes(new Set(addedNodes));
        setEnteringEdgeIds(new Set(addedEdges));
        setGhostNodes(removedNodes);
        setGhostEdges(removedEdges);

        animTimerRef.current = window.setTimeout(() => {
          setEnteringHashes(new Set());
          setEnteringEdgeIds(new Set());
          setGhostNodes([]);
          setGhostEdges([]);
        }, 720);
      }
    }

    prevNodesRef.current = layout.nodes;
    prevEdgesRef.current = layout.edges;
  }, [snapshot.repoPath, layout.nodes, layout.edges, animationsEnabled]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current !== null) {
        window.clearTimeout(animTimerRef.current);
      }
    };
  }, []);

  // Pad bottom/right canvas slightly when a bottom/right commit is hovered so its radial card never clips
  const canvasBaseWidth = Math.max(layout.totalWidth + 80, 720);
  const canvasBaseHeight = layout.totalHeight + 140;
  const scaledWidth = Math.round(canvasBaseWidth * zoomLevel);
  const scaledHeight = Math.round(canvasBaseHeight * zoomLevel);

  const hoveredNode = useMemo(
    () => layout.nodes.find((n) => n.commit.hash === hoveredHash) ?? null,
    [layout.nodes, hoveredHash],
  );

  const contextCommit = useMemo(
    () => commits.find((c) => c.hash === contextCommitHash) ?? null,
    [commits, contextCommitHash],
  );

  // Ctrl/Cmd + Wheel Zoom
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault();
      stepZoom(e.deltaY < 0 ? 0.08 : -0.08);
    }
  };

  // Smooth Click-and-Drag Panning on empty canvas space
  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("button")) return;
    const el = viewportRef.current;
    if (!el) return;
    panDragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      scrollLeft: el.scrollLeft,
      scrollTop: el.scrollTop,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const drag = panDragRef.current;
    const el = viewportRef.current;
    if (!drag.active || !el) return;
    el.scrollLeft = drag.scrollLeft - (e.clientX - drag.startX);
    el.scrollTop = drag.scrollTop - (e.clientY - drag.startY);
  };

  const stopPan = () => {
    panDragRef.current.active = false;
  };

  return (
    <div
      className={styles.viewport}
      onMouseDown={handleMouseDown}
      onMouseLeave={stopPan}
      onMouseMove={handleMouseMove}
      onMouseUp={stopPan}
      onWheel={handleWheel}
      ref={viewportRef}
    >
      {/* Sticky Frosted Column Headers scaled cleanly with zoomLevel */}
      <div className={styles.stickyHeaderRow}>
        <button
          className={styles.timeAxisHeader}
          onClick={toggleChronologicalOrder}
          title={
            chronologicalOrder
              ? "Time flows top-to-bottom (click for Newest First)"
              : "Newest commits at top (click for Chronological Time ↓)"
          }
          type="button"
        >
          <svg
            aria-hidden="true"
            className="pointer-events-none shrink-0"
            height={1}
            width={Math.max(36, Math.round(TIME_AXIS_WIDTH * zoomLevel))}
          />
          <span className="absolute flex items-center gap-0.5">
            <span>Time</span>
            {chronologicalOrder ? (
              <ArrowDownIcon className="h-3 w-3" />
            ) : (
              <ArrowUpIcon className="h-3 w-3" />
            )}
          </span>
        </button>

        {layout.columns.map((pc) => {
          const isPrimarySpine =
            pc.column.role === "production" || pc.column.role === "develop";
          const meta = SWIMLANE_ROLE_META[pc.column.role];
          const colScaledW = Math.max(64, Math.round(pc.width * zoomLevel));

          return (
            <div className={styles.colHeaderCell} key={pc.column.id}>
              <svg
                aria-hidden="true"
                className="pointer-events-none shrink-0"
                height={1}
                width={Math.max(1, colScaledW - 16)}
              />
              <div className="absolute inset-0 flex items-center justify-center gap-1.5 px-2">
                <span className={cn("h-2 w-2 rounded-full shrink-0", meta.dotClass)} />
                <span
                  className={
                    isPrimarySpine
                      ? styles.colTitlePrimary
                      : styles.colTitleSecondary
                  }
                >
                  {pc.column.title}
                </span>
                {pc.column.commitCount > 0 && zoomLevel >= 0.7 && (
                  <span className="rounded-full bg-[var(--gg-tile)] px-1.5 py-0 text-[9.5px] font-semibold text-[var(--gg-ink-muted)]">
                    {pc.column.commitCount}
                  </span>
                )}
                {pc.column.defaultPrefix && pc.column.role !== "production" && (
                  <button
                    aria-label={`Create ${pc.column.title} branch`}
                    className={styles.colAddBtn}
                    onClick={() =>
                      openModal({
                        kind: "createBranch",
                        startPoint: "HEAD",
                        startLabel: snapshot.head.displayName,
                        suggestedPrefix: pc.column.defaultPrefix,
                      })
                    }
                    title={`New ${pc.column.defaultPrefix} branch`}
                    type="button"
                  >
                    <PlusIcon className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>
          );
        })}

        <svg
          aria-hidden="true"
          className="shrink-0 pointer-events-none"
          height={1}
          width={Math.round((TAG_GUTTER_WIDTH + 80) * zoomLevel)}
        />
      </div>

      {/* Vector Swimlane Canvas scaled crisply via SVG width/height + viewBox */}
      <svg
        className="block"
        height={scaledHeight}
        viewBox={`0 0 ${canvasBaseWidth} ${canvasBaseHeight}`}
        width={scaledWidth}
      >
        <defs>
          {ARROW_ROLES.map(({ role, hex }) => (
            <marker
              id={`gg-arrow-${role}`}
              key={role}
              markerHeight={6}
              markerUnits="strokeWidth"
              markerWidth={6}
              orient="auto"
              refX={4.5}
              refY={3}
              viewBox="0 0 6 6"
            >
              <path d="M 0 0.6 L 5.4 3 L 0 5.4 z" fill={hex} />
            </marker>
          ))}
          <marker
            id="gg-time-arrow"
            markerHeight={7}
            markerUnits="strokeWidth"
            markerWidth={7}
            orient="auto"
            refX={5}
            refY={3.5}
            viewBox="0 0 7 7"
          >
            <path d="M 0 0.5 L 6.2 3.5 L 0 6.5 z" fill="#94A3B8" />
          </marker>
        </defs>

        {/* 1. Left Vertical Time Axis Arrow */}
        <g aria-hidden="true" opacity={0.58}>
          <line
            stroke="#94A3B8"
            strokeWidth={2}
            x1={20}
            x2={36}
            y1={20}
            y2={20}
          />
          <line
            markerEnd="url(#gg-time-arrow)"
            stroke="#94A3B8"
            strokeLinecap="round"
            strokeWidth={2}
            x1={28}
            x2={28}
            y1={chronologicalOrder ? 20 : layout.totalHeight - 24}
            y2={chronologicalOrder ? layout.totalHeight - 24 : 26}
          />
          <text
            fill="#64748B"
            fontSize={11}
            fontStyle="italic"
            fontWeight={600}
            transform="rotate(-90 16 92)"
            x={16}
            y={92}
          >
            Time
          </text>
        </g>

        {/* 2. Continuous Vertical Swimlane Guide Rails */}
        {layout.columns.map((pc) => {
          const isPrimary =
            pc.column.role === "production" || pc.column.role === "develop";
          return pc.railXs.map((rx, subIdx) => (
            <line
              key={`${pc.column.id}-rail-${subIdx}`}
              opacity={isPrimary ? 0.4 : 0.22}
              stroke="#94A3B8"
              strokeDasharray={pc.column.role === "stash" ? "4 4" : undefined}
              strokeWidth={isPrimary ? 2.1 : 1.5}
              x1={rx}
              x2={rx}
              y1={12}
              y2={layout.totalHeight - 16}
            />
          ));
        })}

        {/* 3. Directed Causal, Branch-Out & Merge Bezier Arrows */}
        {layout.edges.map((edge) => {
          const isHighlighted =
            hoveredHash === edge.childHash ||
            hoveredHash === edge.parentHash ||
            selectedCommitHash === edge.childHash;
          const isEntering = animationsEnabled && enteringEdgeIds.has(edge.id);

          return (
            <path
              className={isEntering ? "gg-edge-enter" : undefined}
              d={edge.pathD}
              fill="none"
              key={edge.id}
              markerEnd={`url(#gg-arrow-${edge.role})`}
              opacity={
                hoveredHash
                  ? isHighlighted
                    ? 1
                    : 0.35
                  : 0.85
              }
              stroke={edge.colorHex}
              strokeDasharray={edge.isDashed ? "4 3" : undefined}
              strokeLinecap="round"
              strokeWidth={isHighlighted ? 2.8 : edge.isCrossLane ? 2.1 : 2}
            />
          );
        })}

        {/* 3b. Retracting Ghost Edges on Undo / Reset / Rebase */}
        {animationsEnabled &&
          ghostEdges.map((edge) => (
            <path
              className="gg-ghost-node pointer-events-none"
              d={edge.pathD}
              fill="none"
              key={`ghost-${edge.id}`}
              stroke={edge.colorHex}
              strokeDasharray="4 4"
              strokeLinecap="round"
              strokeWidth={2}
            />
          ))}

        {/* 3c. Retracting Ghost Nodes on Undo / Reset / Rebase */}
        {animationsEnabled &&
          ghostNodes.map((gNode) => (
            <g
              className="gg-ghost-node pointer-events-none"
              key={`ghost-node-${gNode.commit.hash}`}
              transform={`translate(${gNode.x}, ${gNode.y})`}
            >
              <circle
                cx={0}
                cy={0}
                fill={gNode.colorHex}
                opacity={0.75}
                r={NODE_RADIUS}
                stroke="#FFFFFF"
                strokeDasharray="3 2"
                strokeWidth={2}
              />
            </g>
          ))}

        {/* 4. Callout Speech Bubbles, Right-Side Tag Cards & Colored Commit Nodes */}
        {layout.nodes.map((node) => {
          const isSelected = selectedCommitHash === node.commit.hash;
          const isHovered = hoveredHash === node.commit.hash;
          const isEntering =
            animationsEnabled && enteringHashes.has(node.commit.hash);
          const showFullCard =
            calloutDensity === "all" ||
            (calloutDensity === "smart" && node.isMilestone);
          const showWhisper =
            calloutDensity === "smart" && !node.isMilestone && !isHovered;

          const cardW = 164;
          const cardH = 52;
          const relCardX =
            node.calloutSide === "right"
              ? 18
              : Math.max(44 - node.x, -18 - cardW);
          const relCardY = -cardH * 0.5;

          const relPointerStartX = node.calloutSide === "right" ? 11 : -11;
          const relPointerEndX =
            node.calloutSide === "right" ? relCardX + 2 : relCardX + cardW - 2;

          return (
            <g
              className={animationsEnabled ? "gg-animated-node" : undefined}
              key={node.commit.hash}
              onMouseEnter={() => enterNodeHover(node.commit.hash)}
              onMouseLeave={scheduleLeaveHover}
              transform={`translate(${node.x}, ${node.y})`}
            >
              {showFullCard && !isHovered && (
                <line
                  opacity={0.42}
                  stroke={node.colorHex}
                  strokeWidth={1.5}
                  x1={relPointerStartX}
                  x2={relPointerEndX}
                  y1={0}
                  y2={0}
                />
              )}

              {/* Static Callout Note (hidden on the active hovered node so the Radial Hover Card shines unobstructed!) */}
              {showFullCard && !isHovered && (
                <foreignObject
                  height={cardH + 8}
                  width={cardW}
                  x={relCardX}
                  y={relCardY - 4}
                >
                  <div
                    className={cn(
                      styles.calloutBubble,
                      node.calloutSide === "left"
                        ? "justify-end"
                        : "justify-start",
                    )}
                  >
                    <button
                      className={cn(
                        styles.calloutCard,
                        isSelected && styles.calloutCardSelected,
                      )}
                      onClick={() => openCenterPeek(node.commit.hash, "diff")}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextCommitHash(node.commit.hash);
                      }}
                      type="button"
                    >
                      <div className="flex items-center gap-1 mb-0.5 overflow-hidden">
                        {node.commit.isHeadCommit && (
                          <span className="rounded-full bg-sky-500 text-white px-1.5 py-0 text-[9.5px] font-semibold shrink-0">
                            HEAD
                          </span>
                        )}
                        {node.branchBadges.slice(0, 1).map((b) => (
                          <span
                            className="rounded-full bg-[var(--gg-tile)] px-1.5 py-0 text-[9.5px] font-semibold text-[var(--gg-ink)] truncate"
                            key={b.rawRef}
                          >
                            {b.label}
                          </span>
                        ))}
                        <span className="ml-auto text-[9.5px] gg-mono text-[var(--gg-ink-muted)] shrink-0">
                          {node.commit.shortHash}
                        </span>
                      </div>
                      <div className="text-[11px] font-medium leading-tight text-[var(--gg-ink)] line-clamp-2">
                        {node.commit.subject}
                      </div>
                    </button>
                  </div>
                </foreignObject>
              )}

              {showWhisper && (
                <foreignObject
                  height={26}
                  width={150}
                  x={
                    node.calloutSide === "right"
                      ? 15
                      : Math.max(44 - node.x, -165)
                  }
                  y={-13}
                >
                  <div
                    className={cn(
                      "w-full h-full flex items-center pointer-events-none",
                      node.calloutSide === "left"
                        ? "justify-end"
                        : "justify-start",
                    )}
                  >
                    <button
                      className={styles.inlineWhisper}
                      onClick={() => openCenterPeek(node.commit.hash, "diff")}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        setContextCommitHash(node.commit.hash);
                      }}
                      type="button"
                    >
                      <span className="gg-mono text-[10px] opacity-75">
                        {node.commit.shortHash}
                      </span>
                      <span className="truncate">{node.commit.subject}</span>
                    </button>
                  </div>
                </foreignObject>
              )}

              {/* Right-hand Tag Callout Card */}
              {node.tags.length > 0 && (
                <>
                  <path
                    d="M 12 0 L 26 -5 L 26 5 Z"
                    fill="#94A3B8"
                    opacity={0.55}
                  />
                  <foreignObject height={44} width={106} x={26} y={-22}>
                    <div className={styles.tagCalloutWrap}>
                      <button
                        className={styles.tagCard}
                        onClick={() => openCenterPeek(node.commit.hash, "diff")}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          setContextCommitHash(node.commit.hash);
                        }}
                        type="button"
                      >
                        <div className="text-[9.5px] uppercase tracking-wider text-[var(--gg-ink-muted)] leading-tight">
                          Tag
                        </div>
                        <div className="text-[12px] font-bold text-[var(--gg-ink)] leading-tight truncate">
                          {node.tags.join(", ")}
                        </div>
                      </button>
                    </div>
                  </foreignObject>
                </>
              )}

              {/* Invisible larger hit target around commit node for effortless hover & click */}
              <circle
                className="cursor-pointer"
                cx={0}
                cy={0}
                fill="transparent"
                onClick={() => openCenterPeek(node.commit.hash, "diff")}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextCommitHash(node.commit.hash);
                }}
                r={17}
              />

              {/* Live Ripple Halo on newly committed / merged / cherry-picked node */}
              {isEntering && (
                <circle
                  className="gg-node-ripple pointer-events-none"
                  cx={0}
                  cy={0}
                  fill="none"
                  r={NODE_RADIUS + 3}
                  stroke={node.colorHex}
                  strokeWidth={2.5}
                />
              )}

              {/* Outer Halo */}
              {(isSelected || isHovered || node.commit.isHeadCommit) && (
                <circle
                  className="pointer-events-none"
                  cx={0}
                  cy={0}
                  fill={node.colorHex}
                  fillOpacity={isHovered ? 0.32 : isSelected ? 0.26 : 0.16}
                  r={isHovered ? 16.5 : isSelected ? 15 : 13}
                />
              )}

              {/* Colored Circular Commit Node */}
              <circle
                className={cn(
                  "cursor-pointer",
                  isEntering && "gg-node-enter",
                )}
                cx={0}
                cy={0}
                fill={node.colorHex}
                onClick={() => openCenterPeek(node.commit.hash, "diff")}
                onContextMenu={(e) => {
                  e.preventDefault();
                  setContextCommitHash(node.commit.hash);
                }}
                r={isHovered ? NODE_RADIUS + 1.5 : NODE_RADIUS}
                stroke="#FFFFFF"
                strokeDasharray={node.commit.isStash ? "3 2" : undefined}
                strokeWidth={2.5}
              />

              {node.commit.isHeadCommit && (
                <circle
                  className="pointer-events-none"
                  cx={0}
                  cy={0}
                  fill="#FFFFFF"
                  r={3}
                />
              )}
            </g>
          );
        })}

        {/* 5. Top-Layer Radial Satellite Commit Hover Card (rendered last so it floats above all SVG lanes & nodes!) */}
        {hoveredNode && (() => {
          const preferLeft =
            hoveredNode.x + 18 + HOVER_STAGE_W > canvasBaseWidth - 12;
          const stageX = preferLeft
            ? Math.max(12, hoveredNode.x - HOVER_STAGE_W - 12)
            : hoveredNode.x + 14;
          const stageY = Math.max(
            6,
            Math.min(
              canvasBaseHeight - HOVER_STAGE_H - 8,
              hoveredNode.y - 68,
            ),
          );

          return (
            <foreignObject
              height={HOVER_STAGE_H}
              width={HOVER_STAGE_W}
              x={stageX}
              y={stageY}
            >
              <CommitNodeHoverCard
                commit={hoveredNode.commit}
                onMouseEnter={clearHoverTimer}
                onMouseLeave={scheduleLeaveHover}
                onOpenContextActions={(hash) => {
                  clearHoverTimer();
                  setHoveredHash(null);
                  setContextCommitHash(hash);
                }}
              />
            </foreignObject>
          );
        })()}
      </svg>

      {/* Context Action Sheet */}
      {contextCommit && (
        <>
          <div
            className={styles.contextMenuBackdrop}
            onClick={() => setContextCommitHash(null)}
          />
          <div className={styles.contextMenuCard}>
            <div className="px-3 py-1.5 border-b border-[var(--gg-hairline)] mb-1">
              <div className="text-[11px] gg-mono text-sky-500 font-semibold">
                {contextCommit.shortHash} · {contextCommit.swimlaneRole}
              </div>
              <div className="text-[12px] font-medium text-[var(--gg-ink)] truncate">
                {contextCommit.subject}
              </div>
            </div>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                openCenterPeek(contextCommit.hash, "diff");
              }}
              type="button"
            >
              <EyeIcon className="h-3.5 w-3.5 text-sky-500" />
              <span>Center-Peek Details & Diffs</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                onCheckout(contextCommit.hash);
              }}
              type="button"
            >
              <CheckIcon className="h-3.5 w-3.5 text-sky-500" />
              <span>Checkout commit</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                openModal({
                  kind: "createBranch",
                  startPoint: contextCommit.hash,
                  startLabel: contextCommit.shortHash,
                  suggestedPrefix: "feature/",
                });
              }}
              type="button"
            >
              <GitBranchPlusIcon className="h-3.5 w-3.5 text-pink-500" />
              <span>Branch from here…</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                onMerge(contextCommit.hash);
              }}
              type="button"
            >
              <GitMergeIcon className="h-3.5 w-3.5 text-amber-500" />
              <span>Merge into {snapshot.head.displayName}</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                onRebase(contextCommit.hash);
              }}
              type="button"
            >
              <SparklesIcon className="h-3.5 w-3.5 text-emerald-500" />
              <span>Rebase onto here</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                openModal({
                  kind: "interactiveRebase",
                  baseSha: contextCommit.hash,
                });
              }}
              type="button"
            >
              <GitCommitHorizontalIcon className="h-3.5 w-3.5 text-violet-500" />
              <span>Interactive rebase from here…</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                onCherryPick(contextCommit.hash);
              }}
              type="button"
            >
              <SparklesIcon className="h-3.5 w-3.5 text-sky-500" />
              <span>Cherry-pick commit</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                openModal({
                  kind: "createTag",
                  targetSha: contextCommit.hash,
                  shortSha: contextCommit.shortHash,
                  hasRemote: snapshot.remotes.length > 0,
                });
              }}
              type="button"
            >
              <TagIcon className="h-3.5 w-3.5 text-emerald-500" />
              <span>Create tag here…</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                onRevert(contextCommit.hash, contextCommit.isMergeCommit);
              }}
              type="button"
            >
              <Undo2Icon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
              <span>Revert commit</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                onResetSoftMixed(contextCommit.hash, "mixed");
              }}
              type="button"
            >
              <RotateCcwIcon className="h-3.5 w-3.5 text-amber-500" />
              <span>Reset HEAD here (--mixed)</span>
            </button>

            <button
              className={styles.contextItemDanger}
              onClick={() => {
                setContextCommitHash(null);
                openModal({
                  kind: "confirmResetHard",
                  targetSha: contextCommit.hash,
                  shortSha: contextCommit.shortHash,
                  subject: contextCommit.subject,
                });
              }}
              type="button"
            >
              <RotateCcwIcon className="h-3.5 w-3.5" />
              <span>Reset HEAD here (--hard)…</span>
            </button>

            <button
              className={styles.contextItem}
              onClick={() => {
                setContextCommitHash(null);
                void gitClient.copyText(contextCommit.hash).then(() => {
                  pushToast(`Copied ${contextCommit.shortHash}`, "info");
                });
              }}
              type="button"
            >
              <CopyIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)]" />
              <span>Copy full SHA</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
