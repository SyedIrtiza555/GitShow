import React, { useMemo } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  CopyIcon,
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
} from "../../../utils/swimlaneGeometry";
import { swimlaneCanvasStyles as styles } from "./swimlane-svg-canvas.styles";

export interface ISwimlaneSvgCanvasProps {
  snapshot: IRepoSnapshot;
  commits: ICommitNode[];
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

export function SwimlaneSvgCanvas({
  snapshot,
  commits,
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
  const hoveredHash = useGraphUiStore((s) => s.hoveredHash);
  const setHoveredHash = useGraphUiStore((s) => s.setHoveredHash);
  const contextCommitHash = useGraphUiStore((s) => s.contextCommitHash);
  const setContextCommitHash = useGraphUiStore((s) => s.setContextCommitHash);

  const selectedCommitHash = useWorkspaceUiStore((s) => s.selectedCommitHash);
  const selectCommit = useWorkspaceUiStore((s) => s.selectCommit);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const layout = useMemo(
    () =>
      computeSwimlaneLayout(commits, snapshot.swimlaneColumns, {
        showAllGitFlowLanes,
        chronologicalOrder,
      }),
    [commits, snapshot.swimlaneColumns, showAllGitFlowLanes, chronologicalOrder],
  );

  const contextCommit = useMemo(
    () => commits.find((c) => c.hash === contextCommitHash) ?? null,
    [commits, contextCommitHash],
  );

  return (
    <div className={styles.viewport}>
      {/* Sticky Frosted Column Headers matching Image 1's named lanes */}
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
          <span>Time</span>
          {chronologicalOrder ? (
            <ArrowDownIcon className="h-3 w-3 ml-0.5" />
          ) : (
            <ArrowUpIcon className="h-3 w-3 ml-0.5" />
          )}
        </button>

        {layout.columns.map((pc) => {
          const isPrimarySpine =
            pc.column.role === "production" || pc.column.role === "develop";
          const meta = SWIMLANE_ROLE_META[pc.column.role];

          return (
            <div
              className={styles.colHeaderCell}
              key={pc.column.id}
            >
              {/* Fixed width spacer via SVG so header column width matches SVG lane width without inline style={{}}! */}
              <svg
                aria-hidden="true"
                className="pointer-events-none shrink-0"
                height={1}
                width={Math.max(1, pc.width - 24)}
              />
              <div className="absolute inset-0 flex items-center justify-center gap-1.5 px-2">
                <span className={cn("h-2.5 w-2.5 rounded-full", meta.dotClass)} />
                <span
                  className={
                    isPrimarySpine
                      ? styles.colTitlePrimary
                      : styles.colTitleSecondary
                  }
                >
                  {pc.column.title}
                </span>
                {pc.column.commitCount > 0 && (
                  <span className="rounded-full bg-[var(--gg-tile)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--gg-ink-muted)] tabular-nums">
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

        {/* Right Tag Gutter Spacer */}
        <svg
          aria-hidden="true"
          className="shrink-0 pointer-events-none"
          height={1}
          width={TAG_GUTTER_WIDTH}
        />
      </div>

      {/* Main Git-Flow Swimlane SVG Canvas */}
      <svg
        className="block"
        height={layout.totalHeight}
        viewBox={`0 0 ${layout.totalWidth} ${layout.totalHeight}`}
        width={layout.totalWidth}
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

        {/* 1. Left Vertical Time Axis Arrow (Image 1 signature) */}
        <g aria-hidden="true" opacity={0.62}>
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
              opacity={isPrimary ? 0.42 : 0.25}
              stroke="#94A3B8"
              strokeDasharray={pc.column.role === "stash" ? "4 4" : undefined}
              strokeWidth={isPrimary ? 2.2 : 1.5}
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

          return (
            <path
              d={edge.pathD}
              fill="none"
              key={edge.id}
              markerEnd={`url(#gg-arrow-${edge.role})`}
              opacity={isHighlighted ? 1 : 0.86}
              stroke={edge.colorHex}
              strokeDasharray={edge.isDashed ? "4 3" : undefined}
              strokeLinecap="round"
              strokeWidth={isHighlighted ? 2.6 : edge.isCrossLane ? 2.1 : 2}
            />
          );
        })}

        {/* 4. Callout Speech Bubbles, Right-Side Tag Cards & Colored Commit Nodes */}
        {layout.nodes.map((node) => {
          const isSelected = selectedCommitHash === node.commit.hash;
          const isHovered = hoveredHash === node.commit.hash;
          const showFullCard =
            calloutDensity === "all" ||
            node.isMilestone ||
            isSelected ||
            isHovered;

          const cardW = 166;
          const cardH = 54;
          const cardX =
            node.calloutSide === "right"
              ? node.x + 18
              : Math.max(44, node.x - 18 - cardW);
          const cardY = node.y - cardH * 0.5;

          const pointerStartX =
            node.calloutSide === "right" ? node.x + 11 : node.x - 11;
          const pointerEndX =
            node.calloutSide === "right" ? cardX + 2 : cardX + cardW - 2;

          return (
            <g
              key={node.commit.hash}
              onMouseEnter={() => setHoveredHash(node.commit.hash)}
              onMouseLeave={() => setHoveredHash(null)}
            >
              {/* Callout pointer tick */}
              {showFullCard && (
                <line
                  opacity={0.45}
                  stroke={node.colorHex}
                  strokeWidth={1.5}
                  x1={pointerStartX}
                  x2={pointerEndX}
                  y1={node.y}
                  y2={node.y}
                />
              )}

              {/* Speech-bubble Callout Card or Whisper Label */}
              {showFullCard ? (
                <foreignObject
                  height={cardH + 8}
                  width={cardW}
                  x={cardX}
                  y={cardY - 4}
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
                      onClick={() => selectCommit(node.commit.hash)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        selectCommit(node.commit.hash);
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
              ) : (
                <foreignObject
                  height={26}
                  width={152}
                  x={
                    node.calloutSide === "right"
                      ? node.x + 15
                      : Math.max(44, node.x - 167)
                  }
                  y={node.y - 13}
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
                      onClick={() => selectCommit(node.commit.hash)}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        selectCommit(node.commit.hash);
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

              {/* Right-hand Tag Callout Card (Image 1's Tag 0.1 / Tag 0.2 / Tag 1.0 boxes!) */}
              {node.tags.length > 0 && (
                <>
                  <path
                    d={`M ${node.x + 12} ${node.y} L ${node.x + 26} ${node.y - 5} L ${node.x + 26} ${node.y + 5} Z`}
                    fill="#94A3B8"
                    opacity={0.55}
                  />
                  <foreignObject
                    height={44}
                    width={106}
                    x={node.x + 26}
                    y={node.y - 22}
                  >
                    <div className={styles.tagCalloutWrap}>
                      <button
                        className={styles.tagCard}
                        onClick={() => selectCommit(node.commit.hash)}
                        onContextMenu={(e) => {
                          e.preventDefault();
                          selectCommit(node.commit.hash);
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

              {/* Outer Halo for HEAD, Selected, or Hovered Commit */}
              {(isSelected || isHovered || node.commit.isHeadCommit) && (
                <circle
                  cx={node.x}
                  cy={node.y}
                  fill={node.colorHex}
                  fillOpacity={isSelected ? 0.28 : 0.18}
                  r={isSelected ? 15.5 : 13.5}
                />
              )}

              {/* Colored Circular Commit Node (Image 1 vivid node style + Apple crisp white rim) */}
              <circle
                className="cursor-pointer"
                cx={node.x}
                cy={node.y}
                fill={node.colorHex}
                onClick={() => selectCommit(node.commit.hash)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  selectCommit(node.commit.hash);
                  setContextCommitHash(node.commit.hash);
                }}
                onDoubleClick={() => onCheckout(node.commit.hash)}
                r={NODE_RADIUS}
                stroke="#FFFFFF"
                strokeDasharray={node.commit.isStash ? "3 2" : undefined}
                strokeWidth={2.5}
              />

              {/* Inner Bullseye Dot for HEAD or Merge Commit */}
              {node.commit.isHeadCommit && (
                <circle
                  className="pointer-events-none"
                  cx={node.x}
                  cy={node.y}
                  fill="#FFFFFF"
                  r={3}
                />
              )}
            </g>
          );
        })}
      </svg>

      {/* Minimalist Centered Context Action Sheet on Right-Click */}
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
