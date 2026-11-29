import React from "react";
import { gitClient } from "@/shared/api-client/gitClient";
import { GlassModal, SegmentedPill } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { useGraphUiStore, type CalloutDensity } from "@/modules/graph";
import type { GraphDisplayMode, ThemeMode } from "@/shared/types/git.types";
import { settingsModalStyles as styles } from "./settings-modal.styles";

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "light", label: "Frosted Pearl" },
  { value: "dark", label: "Midnight Glass" },
];

const VIEW_OPTIONS: Array<{ value: GraphDisplayMode; label: string }> = [
  { value: "swimlane", label: "Swimlanes" },
  { value: "compact", label: "Compact" },
];

const DENSITY_OPTIONS: Array<{ value: CalloutDensity; label: string }> = [
  { value: "minimal", label: "Nodes" },
  { value: "smart", label: "Smart" },
  { value: "all", label: "Cards" },
];

const DEPTH_OPTIONS = [
  { value: "30", label: "30" },
  { value: "50", label: "50" },
  { value: "100", label: "100" },
  { value: "0", label: "All" },
];

export function SettingsModal() {
  const modal = useWorkspaceUiStore((s) => s.activeModal);
  const closeModal = useWorkspaceUiStore((s) => s.closeModal);
  const themeMode = useWorkspaceUiStore((s) => s.themeMode);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const animationsEnabled = useWorkspaceUiStore((s) => s.animationsEnabled);
  const setAnimationsEnabled = useWorkspaceUiStore(
    (s) => s.setAnimationsEnabled,
  );
  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const setCommitDepth = useWorkspaceUiStore((s) => s.setCommitDepth);

  const displayMode = useGraphUiStore((s) => s.displayMode);
  const setDisplayMode = useGraphUiStore((s) => s.setDisplayMode);
  const calloutDensity = useGraphUiStore((s) => s.calloutDensity);
  const setCalloutDensity = useGraphUiStore((s) => s.setCalloutDensity);
  const chronologicalOrder = useGraphUiStore((s) => s.chronologicalOrder);
  const toggleChronologicalOrder = useGraphUiStore(
    (s) => s.toggleChronologicalOrder,
  );

  const isOpen = modal.kind === "settings";

  const handleToggleAnimations = () => {
    const next = !animationsEnabled;
    setAnimationsEnabled(next);
    void gitClient.setAnimationsEnabled(next);
  };

  return (
    <GlassModal
      onClose={closeModal}
      open={isOpen}
      subtitle="Customize interactive views, live graph choreography, and appearance"
      title="Settings"
    >
      <div className={styles.sectionList}>
        {/* Live Git Choreography Toggle */}
        <div className={styles.groupBox}>
          <div className={styles.groupLabel}>Motion & Live Choreography</div>
          <div className={styles.row}>
            <div className="min-w-0 pr-2">
              <div className={styles.rowTitle}>Animations</div>
              <div className={styles.rowDesc}>
                Animate commit nodes, branch arrows, merges, and undo/reset
                transitions live on the canvas
              </div>
            </div>
            <button
              aria-checked={animationsEnabled}
              aria-label="Toggle Git Graph Animations"
              className={cn(
                styles.switchTrack,
                animationsEnabled
                  ? "bg-sky-500"
                  : "bg-slate-300 dark:bg-slate-700",
              )}
              onClick={handleToggleAnimations}
              role="switch"
              type="button"
            >
              <span
                className={cn(
                  styles.switchThumb,
                  animationsEnabled ? "translate-x-5" : "translate-x-0",
                )}
              />
            </button>
          </div>
        </div>

        {/* Interactive Views Choice */}
        <div className={styles.groupBox}>
          <div className={styles.groupLabel}>Interactive Views</div>

          <div className={styles.row}>
            <div className={styles.rowTitle}>Graph Layout</div>
            <SegmentedPill
              onChange={(mode) => {
                setDisplayMode(mode);
                void gitClient.setDefaultGraphMode(mode);
              }}
              options={VIEW_OPTIONS}
              value={displayMode}
            />
          </div>

          <div className={styles.row}>
            <div className={styles.rowTitle}>Node Labels</div>
            <SegmentedPill
              onChange={setCalloutDensity}
              options={DENSITY_OPTIONS}
              value={calloutDensity}
            />
          </div>

          <div className={styles.row}>
            <div className={styles.rowTitle}>Time Axis</div>
            <SegmentedPill
              onChange={(val) => {
                const wantChrono = val === "chrono";
                if (wantChrono !== chronologicalOrder) {
                  toggleChronologicalOrder();
                }
              }}
              options={[
                { value: "chrono", label: "Chronological ↓" },
                { value: "newest", label: "Newest ↑" },
              ]}
              value={chronologicalOrder ? "chrono" : "newest"}
            />
          </div>
        </div>

        {/* Appearance & History Depth */}
        <div className={styles.groupBox}>
          <div className={styles.groupLabel}>Appearance & History</div>

          <div className={styles.row}>
            <div className={styles.rowTitle}>Theme</div>
            <SegmentedPill
              onChange={(mode) => {
                setThemeMode(mode);
                void gitClient.setThemeMode(mode);
              }}
              options={THEME_OPTIONS}
              value={themeMode}
            />
          </div>

          <div className={styles.row}>
            <div className={styles.rowTitle}>Commit Depth</div>
            <SegmentedPill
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
      </div>
    </GlassModal>
  );
}
