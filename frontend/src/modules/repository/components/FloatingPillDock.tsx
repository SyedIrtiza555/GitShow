import React from "react";
import {
  AlertTriangleIcon,
  ArchiveIcon,
  BotIcon,
  CheckSquareIcon,
  GitBranchIcon,
  GitCommitHorizontalIcon,
  LayersIcon,
  NetworkIcon,
  PackageIcon,
  PanelLeftIcon,
  SettingsIcon,
  ShieldIcon,
  SparklesIcon,
  TerminalIcon,
} from "lucide-react";
import { useAutomationUiStore } from "@/modules/automation";
import { RadixTooltip } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { DockSection, IRepoSnapshot } from "@/shared/types/git.types";
import type { UseCaseWorkspace } from "@/shared/types/harness.types";
import { floatingDockStyles as styles } from "./floating-pill-dock.styles";

export interface IFloatingPillDockProps {
  snapshot: IRepoSnapshot | null;
}

export function FloatingPillDock({ snapshot }: IFloatingPillDockProps) {
  const activeWorkspace = useWorkspaceUiStore((s) => s.activeWorkspace);
  const setActiveWorkspace = useWorkspaceUiStore((s) => s.setActiveWorkspace);
  const activeDock = useWorkspaceUiStore((s) => s.activeDock);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const isSidebarOpen = useWorkspaceUiStore((s) => s.isSidebarOpen);
  const toggleSidebar = useWorkspaceUiStore((s) => s.toggleSidebar);
  const isAssistantOpen = useWorkspaceUiStore((s) => s.isAssistantOpen);
  const toggleAssistant = useWorkspaceUiStore((s) => s.toggleAssistant);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const isScriptRunning = useAutomationUiStore((s) => s.isScriptRunning);

  const changedCount = snapshot?.workspace.totalChangedCount ?? 0;
  const conflictCount = snapshot?.workspace.conflictedCount ?? 0;
  const stashCount = snapshot?.stashes.length ?? 0;

  const renderWorkspaceItem = (
    ws: UseCaseWorkspace,
    label: string,
    shortcut: string,
    icon: React.ReactNode,
    badge?: number,
    isAlert?: boolean,
  ) => {
    const active = activeWorkspace === ws;
    return (
      <RadixTooltip key={ws} label={label} shortcut={shortcut} side="right">
        <button
          aria-current={active ? "page" : undefined}
          aria-label={label}
          className={cn(
            styles.railBtn,
            active ? styles.railActive : styles.railIdle,
          )}
          onClick={() => setActiveWorkspace(ws)}
          type="button"
        >
          {icon}
          {badge !== undefined && badge > 0 && (
            <span className={isAlert ? styles.conflictDot : styles.badgeDot}>
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </button>
      </RadixTooltip>
    );
  };

  const renderGitSubItem = (
    section: DockSection,
    label: string,
    shortcut: string | undefined,
    icon: React.ReactNode,
    badge?: number,
    isAlert?: boolean,
    showLivePulse?: boolean,
  ) => {
    const active = activeWorkspace === "code" && activeDock === section;
    return (
      <RadixTooltip
        key={section}
        label={label}
        shortcut={shortcut}
        side="right"
      >
        <button
          aria-current={active ? "page" : undefined}
          aria-label={badge && badge > 0 ? `${label} (${badge})` : label}
          className={cn(
            styles.railBtn,
            active ? styles.railActive : styles.railIdle,
          )}
          onClick={() => {
            setActiveWorkspace("code");
            setActiveDock(section);
          }}
          type="button"
        >
          {icon}
          {showLivePulse && (
            <span aria-hidden="true" className={styles.livePulse} />
          )}
          {badge !== undefined && badge > 0 && (
            <span className={isAlert ? styles.conflictDot : styles.badgeDot}>
              {badge > 99 ? "99+" : badge}
            </span>
          )}
        </button>
      </RadixTooltip>
    );
  };

  return (
    <aside aria-label="Unified workspace activity bar" className={styles.rail}>
      <div className={styles.group}>
        {/* 5 Use-Case Workspaces */}
        {renderWorkspaceItem(
          "code",
          "1. Code & Git",
          "Ctrl+1",
          <GitBranchIcon className="h-4 w-4" />,
          conflictCount > 0 ? conflictCount : undefined,
          conflictCount > 0,
        )}
        {renderWorkspaceItem(
          "specs",
          "2. Context & Specs (Buff Map)",
          "Ctrl+2",
          <LayersIcon className="h-4 w-4" />,
        )}
        {renderWorkspaceItem(
          "agents",
          "3. AI Harnesses & Junctions",
          "Ctrl+3",
          <BotIcon className="h-4 w-4" />,
        )}
        {renderWorkspaceItem(
          "runtime",
          "4. Machine & Runtime Packages",
          "Ctrl+4",
          <PackageIcon className="h-4 w-4" />,
        )}
        {renderWorkspaceItem(
          "vault",
          "5. System & Vault",
          "Ctrl+5",
          <ShieldIcon className="h-4 w-4" />,
        )}

        {/* Repo-Specific Git Sub-Views */}
        {activeWorkspace === "code" && snapshot && (
          <>
            <div className={styles.divider} />
            <RadixTooltip
              label="Branches Explorer"
              shortcut="Ctrl+B"
              side="right"
            >
              <button
                aria-label="Toggle Branches Explorer"
                aria-pressed={isSidebarOpen}
                className={cn(
                  styles.railBtn,
                  isSidebarOpen
                    ? "text-[var(--gg-ink)] bg-[var(--gg-tile)]"
                    : styles.railIdle,
                )}
                onClick={toggleSidebar}
                type="button"
              >
                <PanelLeftIcon className="h-4 w-4" />
              </button>
            </RadixTooltip>

            {renderGitSubItem(
              "graph",
              "Snapshot Graph",
              "Alt+1",
              <NetworkIcon className="h-4 w-4" />,
            )}
            {renderGitSubItem(
              "changes",
              "Working Changes",
              "Alt+2",
              <CheckSquareIcon className="h-4 w-4" />,
              changedCount,
            )}
            {conflictCount > 0 &&
              renderGitSubItem(
                "conflicts",
                "Resolve Conflicts",
                undefined,
                <AlertTriangleIcon className="h-4 w-4 text-red-500" />,
                conflictCount,
                true,
              )}
            {renderGitSubItem(
              "stashes",
              "Stashes & Worktrees",
              "Alt+3",
              <ArchiveIcon className="h-4 w-4" />,
              stashCount,
            )}
            {renderGitSubItem(
              "console",
              "Tasks & Git Stream",
              "Alt+4",
              <TerminalIcon className="h-4 w-4" />,
              undefined,
              false,
              isScriptRunning,
            )}
          </>
        )}
      </div>

      <div className={styles.group}>
        <RadixTooltip
          label="Buff Assistant Drawer"
          shortcut="Ctrl+J"
          side="right"
        >
          <button
            aria-label="Toggle Buff Assistant Drawer"
            aria-pressed={isAssistantOpen}
            className={cn(
              styles.railBtn,
              isAssistantOpen ? styles.railActive : styles.railIdle,
            )}
            onClick={toggleAssistant}
            type="button"
          >
            <SparklesIcon className="h-4 w-4" />
          </button>
        </RadixTooltip>

        {activeWorkspace === "code" && snapshot && (
          <RadixTooltip label="Save Snapshot (Commit)" side="right">
            <button
              aria-label="Save Snapshot"
              className={styles.primaryBtn}
              onClick={() => openModal({ kind: "quickCommit" })}
              type="button"
            >
              <GitCommitHorizontalIcon className="h-4 w-4" />
            </button>
          </RadixTooltip>
        )}

        <RadixTooltip label="Quick Git Settings" side="right">
          <button
            aria-label="Quick Git Settings"
            className={cn(styles.railBtn, styles.railIdle)}
            onClick={() => openModal({ kind: "settings" })}
            type="button"
          >
            <SettingsIcon className="h-4 w-4" />
          </button>
        </RadixTooltip>
      </div>
    </aside>
  );
}
