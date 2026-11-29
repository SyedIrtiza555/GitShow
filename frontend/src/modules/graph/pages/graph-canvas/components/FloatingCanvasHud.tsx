import React from "react";
import {
  ListIcon,
  Maximize2Icon,
  Minimize2Icon,
  MinusIcon,
  NetworkIcon,
  PlusIcon,
  ScanIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { SegmentedPill } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { GraphDisplayMode } from "@/shared/types/git.types";
import {
  useGraphUiStore,
  ZOOM_PRESETS,
  type CalloutDensity,
} from "../../../stores/graph.store";
import { floatingHudStyles as styles } from "./floating-canvas-hud.styles";

export interface IFloatingCanvasHudProps {
  onFitToCanvas: () => void;
}

const DEPTH_OPTIONS = [
  { value: "30", label: "30" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
  { value: "0", label: "All" },
];

const DENSITY_OPTIONS: Array<{ value: CalloutDensity; label: string }> = [
  { value: "minimal", label: "Nodes" },
  { value: "smart", label: "Smart" },
  { value: "all", label: "Cards" },
];

export function FloatingCanvasHud({ onFitToCanvas }: IFloatingCanvasHudProps) {
  const displayMode = useGraphUiStore((s) => s.displayMode);
  const setDisplayMode = useGraphUiStore((s) => s.setDisplayMode);
  const zoomLevel = useGraphUiStore((s) => s.zoomLevel);
  const setZoomLevel = useGraphUiStore((s) => s.setZoomLevel);
  const stepZoom = useGraphUiStore((s) => s.stepZoom);
  const resetZoom = useGraphUiStore((s) => s.resetZoom);
  const showAllGitFlowLanes = useGraphUiStore((s) => s.showAllGitFlowLanes);
  const toggleAllGitFlowLanes = useGraphUiStore((s) => s.toggleAllGitFlowLanes);
  const chronologicalOrder = useGraphUiStore((s) => s.chronologicalOrder);
  const toggleChronologicalOrder = useGraphUiStore(
    (s) => s.toggleChronologicalOrder,
  );
  const calloutDensity = useGraphUiStore((s) => s.calloutDensity);
  const setCalloutDensity = useGraphUiStore((s) => s.setCalloutDensity);
  const searchQuery = useGraphUiStore((s) => s.searchQuery);
  const setSearchQuery = useGraphUiStore((s) => s.setSearchQuery);
  const isViewPopoverOpen = useGraphUiStore((s) => s.isViewPopoverOpen);
  const toggleViewPopover = useGraphUiStore((s) => s.toggleViewPopover);

  const isZenMode = useWorkspaceUiStore((s) => s.isZenMode);
  const toggleZenMode = useWorkspaceUiStore((s) => s.toggleZenMode);
  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const setCommitDepth = useWorkspaceUiStore((s) => s.setCommitDepth);

  const switchMode = (mode: GraphDisplayMode) => {
    setDisplayMode(mode);
    void gitClient.setDefaultGraphMode(mode);
  };

  const pct = Math.round(zoomLevel * 100);

  return (
    <div className={styles.anchor}>
      {/* Floating Top-Right Capsule Pill */}
      <div className={styles.pillBar}>
        <button
          className={cn(
            styles.modeBtn,
            displayMode === "swimlane" ? styles.modeActive : styles.modeIdle,
          )}
          onClick={() => switchMode("swimlane")}
          title="Git-Flow Swimlanes"
          type="button"
        >
          <NetworkIcon className="h-3.5 w-3.5" />
          <span>Swimlanes</span>
        </button>

        <button
          className={cn(
            styles.modeBtn,
            displayMode === "compact" ? styles.modeActive : styles.modeIdle,
          )}
          onClick={() => switchMode("compact")}
          title="Compact Graph Log"
          type="button"
        >
          <ListIcon className="h-3.5 w-3.5" />
          <span>Compact</span>
        </button>

        {displayMode === "swimlane" && (
          <>
            <div className={styles.divider} />
            <div className={styles.zoomCluster}>
              <button
                aria-label="Zoom out"
                className={styles.iconBtn}
                onClick={() => stepZoom(-0.15)}
                title="Zoom out (Ctrl -)"
                type="button"
              >
                <MinusIcon className="h-3.5 w-3.5" />
              </button>
              <button
                className={styles.zoomReadout}
                onClick={resetZoom}
                title="Click to reset zoom to 100% (Ctrl 0)"
                type="button"
              >
                {pct}%
              </button>
              <button
                aria-label="Zoom in"
                className={styles.iconBtn}
                onClick={() => stepZoom(0.15)}
                title="Zoom in (Ctrl +)"
                type="button"
              >
                <PlusIcon className="h-3.5 w-3.5" />
              </button>
              <button
                aria-label="Fit swimlanes to canvas width"
                className={styles.iconBtn}
                onClick={onFitToCanvas}
                title="Fit swimlanes to viewport"
                type="button"
              >
                <ScanIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </>
        )}

        <div className={styles.divider} />

        <button
          aria-label="View & filter options"
          className={cn(
            styles.iconBtn,
            (isViewPopoverOpen || Boolean(searchQuery)) &&
              "text-sky-500 bg-sky-500/10",
          )}
          onClick={toggleViewPopover}
          title="Display & Filter Settings"
          type="button"
        >
          <SlidersHorizontalIcon className="h-3.5 w-3.5" />
        </button>

        {isZenMode ? (
          <button
            className={styles.zenActiveBtn}
            onClick={toggleZenMode}
            title="Exit Zen View (Z or Esc)"
            type="button"
          >
            <Minimize2Icon className="h-3.5 w-3.5" />
            <span>Exit Zen</span>
          </button>
        ) : (
          <button
            aria-label="Enter Zen View"
            className={styles.iconBtn}
            onClick={toggleZenMode}
            title="Zen View — distraction-free canvas (Z)"
            type="button"
          >
            <Maximize2Icon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Progressive Disclosure Display & Zoom Presets Popover */}
      {isViewPopoverOpen && (
        <div className={styles.popoverPanel}>
          <div>
            <div className={styles.sectionTitle}>Filter Commits</div>
            <div className={styles.searchWrap}>
              <SearchIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] shrink-0" />
              <input
                autoFocus
                className={styles.searchInput}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Subject, SHA, tag, author…"
                value={searchQuery}
              />
              {searchQuery && (
                <button
                  className="text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] cursor-pointer"
                  onClick={() => setSearchQuery("")}
                  type="button"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {displayMode === "swimlane" && (
            <>
              <div>
                <div className={styles.sectionTitle}>Zoom Presets</div>
                <div className={styles.presetRow}>
                  {ZOOM_PRESETS.map((z) => {
                    const active = Math.abs(zoomLevel - z) < 0.03;
                    return (
                      <button
                        className={cn(
                          styles.presetChip,
                          active
                            ? styles.presetChipActive
                            : styles.presetChipIdle,
                        )}
                        key={z}
                        onClick={() => setZoomLevel(z)}
                        type="button"
                      >
                        {Math.round(z * 100)}%
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className={styles.sectionTitle}>Canvas Labels</div>
                <SegmentedPill
                  className="w-full justify-between"
                  onChange={setCalloutDensity}
                  options={DENSITY_OPTIONS}
                  value={calloutDensity}
                />
              </div>

              <div className="space-y-1.5">
                <button
                  className={styles.toggleRow}
                  onClick={toggleAllGitFlowLanes}
                  type="button"
                >
                  <span>Git-Flow Columns</span>
                  <span className="text-sky-500 font-semibold">
                    {showAllGitFlowLanes ? "All 5 Lanes" : "Active Only"}
                  </span>
                </button>

                <button
                  className={styles.toggleRow}
                  onClick={toggleChronologicalOrder}
                  type="button"
                >
                  <span>Time Direction</span>
                  <span className="text-sky-500 font-semibold">
                    {chronologicalOrder ? "Chronological ↓" : "Newest First ↑"}
                  </span>
                </button>
              </div>
            </>
          )}

          <div>
            <div className={styles.sectionTitle}>Commit History Depth</div>
            <SegmentedPill
              className="w-full justify-between"
              onChange={(val) => {
                const d = Number(val);
                setCommitDepth(d);
                void gitClient.setCommitDepth(d);
              }}
              options={DEPTH_OPTIONS}
              value={String(commitDepth)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
