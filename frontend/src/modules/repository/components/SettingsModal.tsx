import React from "react";
import { gitClient } from "@/shared/api-client/gitClient";
import { GlassModal, SegmentedPill } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { ThemeMode } from "@/shared/types/git.types";
import { settingsModalStyles as styles } from "./settings-modal.styles";

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string }> = [
  { value: "light", label: "Frosted Pearl" },
  { value: "dark", label: "Midnight Glass" },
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
      subtitle="Customize motion, appearance, and commit history depth"
      title="Settings"
    >
      <div className={styles.sectionList}>
        {/* Motion Toggle */}
        <div className={styles.groupBox}>
          <div className={styles.groupLabel}>Motion & Feedback</div>
          <div className={styles.row}>
            <div className="min-w-0 pr-2">
              <div className={styles.rowTitle}>Animations</div>
              <div className={styles.rowDesc}>
                Animate popovers, hover cards, and live repository transitions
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
