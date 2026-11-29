import React from "react";
import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  Code2Icon,
  FolderIcon,
  FolderOpenIcon,
  GitBranchIcon,
  GitBranchPlusIcon,
  GitCommitHorizontalIcon,
  GitMergeIcon,
  MoonIcon,
  PanelLeftIcon,
  PlusCircleIcon,
  RefreshCwIcon,
  SearchIcon,
  SettingsIcon,
  ShieldAlertIcon,
  SparklesIcon,
  SunIcon,
  TagIcon,
  TerminalSquareIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { DEMO_REPO_PATH } from "@/shared/api-client/demoSnapshot";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { extractRepoName } from "@/shared/utils/format";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useRepositoryUiStore } from "../stores/repository.store";
import { titleBarStyles as styles } from "./bezel-less-title-bar.styles";

export interface IBezelLessTitleBarProps {
  snapshot: IRepoSnapshot | null;
  recentRepos: string[];
  isRefreshing: boolean;
  onSelectRepo: (path: string) => void;
  onPickFolder: () => void;
  onRefresh: () => void;
  onFetch: () => void;
  onPull: () => void;
  onPush: () => void;
  onForcePush: () => void;
}

export function BezelLessTitleBar({
  snapshot,
  recentRepos,
  isRefreshing,
  onSelectRepo,
  onPickFolder,
  onRefresh,
  onFetch,
  onPull,
  onPush,
  onForcePush,
}: IBezelLessTitleBarProps) {
  const themeMode = useWorkspaceUiStore((s) => s.themeMode);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const toggleSidebar = useWorkspaceUiStore((s) => s.toggleSidebar);
  const setCommandPaletteOpen = useWorkspaceUiStore(
    (s) => s.setCommandPaletteOpen,
  );
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const isRepoMenuOpen = useRepositoryUiStore((s) => s.isRepoMenuOpen);
  const setRepoMenuOpen = useRepositoryUiStore((s) => s.setRepoMenuOpen);
  const isActionsMenuOpen = useRepositoryUiStore((s) => s.isActionsMenuOpen);
  const setActionsMenuOpen = useRepositoryUiStore((s) => s.setActionsMenuOpen);
  const closeTopMenus = useRepositoryUiStore((s) => s.closeTopMenus);

  const currentBranch =
    snapshot?.branches.find((b) => b.isCurrentHead) ?? null;

  const handleToggleTheme = () => {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    void gitClient.setThemeMode(next);
  };

  const handleOpenOS = async (tool: "explorer" | "terminal" | "vscode") => {
    closeTopMenus();
    if (!snapshot) return;
    const res = await gitClient.openOS(tool, snapshot.repoPath);
    pushToast(res.message, res.ok ? "info" : "error");
  };

  return (
    <>
      {(isRepoMenuOpen || isActionsMenuOpen) && (
        <div className={styles.menuBackdrop} onClick={closeTopMenus} />
      )}

      <header
        className={styles.shell}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) {
            void gitClient.windowToggleMaximise();
          }
        }}
      >
        <div className={styles.leftCluster}>
          <div className={styles.trafficGroup} title="Window controls">
            <button
              aria-label="Close window"
              className={styles.trafficRed}
              onClick={() => void gitClient.windowClose()}
              type="button"
            />
            <button
              aria-label="Minimize window"
              className={styles.trafficYellow}
              onClick={() => void gitClient.windowMinimise()}
              type="button"
            />
            <button
              aria-label="Maximize window"
              className={styles.trafficGreen}
              onClick={() => void gitClient.windowToggleMaximise()}
              type="button"
            />
          </div>

          <button
            aria-label="Toggle branch sidebar"
            className={styles.iconBtn}
            onClick={toggleSidebar}
            title="Toggle sidebar (Ctrl+B)"
            type="button"
          >
            <PanelLeftIcon className="h-3.5 w-3.5" />
          </button>

          {/* Compact Repository Switcher */}
          <div className="relative">
            <button
              className={styles.compactPill}
              onClick={() => setRepoMenuOpen(!isRepoMenuOpen)}
              type="button"
            >
              <FolderOpenIcon className="h-3.5 w-3.5 text-sky-500 shrink-0" />
              <span className="font-semibold truncate">
                {snapshot ? snapshot.repoName : "GitGraph v4"}
              </span>
              {snapshot && (
                <>
                  <span className="text-[var(--gg-ink-muted)]">/</span>
                  <span className="text-sky-600 dark:text-sky-400 truncate max-w-[96px]">
                    {snapshot.head.displayName}
                  </span>
                </>
              )}
              <ChevronDownIcon className="h-3 w-3 text-[var(--gg-ink-muted)] shrink-0" />
            </button>

            {isRepoMenuOpen && (
              <div className={styles.dropdown}>
                <div className={styles.menuSectionLabel}>Repository</div>
                <button
                  className={styles.menuItem}
                  onClick={() => {
                    closeTopMenus();
                    onPickFolder();
                  }}
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <FolderOpenIcon className="h-3.5 w-3.5 text-sky-500" />
                    Open local repository…
                  </span>
                </button>
                <button
                  className={styles.menuItem}
                  onClick={() => {
                    closeTopMenus();
                    openModal({ kind: "initRepo", initialFolder: "" });
                  }}
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <PlusCircleIcon className="h-3.5 w-3.5 text-emerald-500" />
                    Initialize new git repo…
                  </span>
                </button>
                <button
                  className={styles.menuItem}
                  onClick={() => {
                    closeTopMenus();
                    onSelectRepo(DEMO_REPO_PATH);
                  }}
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <SparklesIcon className="h-3.5 w-3.5 text-pink-500" />
                    Git-Flow Showcase Diagram
                  </span>
                </button>

                {recentRepos.length > 0 && (
                  <>
                    <div className={styles.menuDivider} />
                    <div className={styles.menuSectionLabel}>Recent</div>
                    <div className="max-h-44 overflow-y-auto">
                      {recentRepos.map((rp) => (
                        <button
                          className={styles.menuItem}
                          key={rp}
                          onClick={() => {
                            closeTopMenus();
                            onSelectRepo(rp);
                          }}
                          type="button"
                        >
                          <div className="min-w-0">
                            <div className="truncate font-medium">
                              {extractRepoName(rp)}
                            </div>
                            <div className="text-[10.5px] text-[var(--gg-ink-muted)] truncate">
                              {rp}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Unified Compact Actions Dropdown Menu (Progressive Disclosure!) */}
          {snapshot && (
            <div className="relative">
              <button
                className={styles.menuTrigger}
                onClick={() => setActionsMenuOpen(!isActionsMenuOpen)}
                type="button"
              >
                <span>Actions</span>
                {(currentBranch?.aheadCount || currentBranch?.behindCount) ? (
                  <span className={styles.syncDot}>
                    {currentBranch.aheadCount > 0
                      ? `↑${currentBranch.aheadCount}`
                      : ""}
                    {currentBranch.behindCount > 0
                      ? ` ↓${currentBranch.behindCount}`
                      : ""}
                  </span>
                ) : null}
                <ChevronDownIcon className="h-3 w-3 text-[var(--gg-ink-muted)]" />
              </button>

              {isActionsMenuOpen && (
                <div className={styles.dropdown}>
                  <div className={styles.menuSectionLabel}>Remote Sync</div>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      onFetch();
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <RefreshCwIcon className="h-3.5 w-3.5 text-sky-500" />
                      Fetch & Prune
                    </span>
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      onPull();
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <ArrowDownIcon className="h-3.5 w-3.5 text-emerald-500" />
                      Pull (--ff-only)
                    </span>
                    {currentBranch && currentBranch.behindCount > 0 && (
                      <span className="text-[11px] text-emerald-600 font-semibold">
                        ↓{currentBranch.behindCount}
                      </span>
                    )}
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      onPush();
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <ArrowUpIcon className="h-3.5 w-3.5 text-sky-500" />
                      Push Current Branch
                    </span>
                    {currentBranch && currentBranch.aheadCount > 0 && (
                      <span className="text-[11px] text-sky-500 font-semibold">
                        ↑{currentBranch.aheadCount}
                      </span>
                    )}
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      onForcePush();
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <ShieldAlertIcon className="h-3.5 w-3.5 text-amber-500" />
                      Force Push (--force-with-lease)
                    </span>
                  </button>

                  <div className={styles.menuDivider} />
                  <div className={styles.menuSectionLabel}>Git-Flow</div>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      openModal({ kind: "quickCommit" });
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <GitCommitHorizontalIcon className="h-3.5 w-3.5 text-sky-500" />
                      Quick Commit…
                    </span>
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      openModal({
                        kind: "createBranch",
                        startPoint: "HEAD",
                        startLabel: snapshot.head.displayName,
                        suggestedPrefix: "feature/",
                      });
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <GitBranchPlusIcon className="h-3.5 w-3.5 text-pink-500" />
                      New Branch…
                    </span>
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      openModal({ kind: "mergeBranch" });
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <GitMergeIcon className="h-3.5 w-3.5 text-amber-500" />
                      Merge into {snapshot.head.displayName}…
                    </span>
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      openModal({
                        kind: "createTag",
                        targetSha: snapshot.head.fullSha,
                        shortSha: snapshot.head.shortSha,
                        hasRemote: snapshot.remotes.length > 0,
                      });
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <TagIcon className="h-3.5 w-3.5 text-emerald-500" />
                      Create Tag…
                    </span>
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => {
                      closeTopMenus();
                      openModal({
                        kind: "stashSave",
                        untrackCount: snapshot.workspace.untrackedCount,
                      });
                    }}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <ArchiveIcon className="h-3.5 w-3.5 text-violet-500" />
                      Stash Working Tree…
                    </span>
                  </button>

                  <div className={styles.menuDivider} />
                  <div className={styles.menuSectionLabel}>External Tools</div>
                  <button
                    className={styles.menuItem}
                    onClick={() => void handleOpenOS("explorer")}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <FolderIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                      Reveal in File Explorer
                    </span>
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => void handleOpenOS("terminal")}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <TerminalSquareIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                      Open in Terminal
                    </span>
                  </button>
                  <button
                    className={styles.menuItem}
                    onClick={() => void handleOpenOS("vscode")}
                    type="button"
                  >
                    <span className="flex items-center gap-2">
                      <Code2Icon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                      Open in VS Code
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        <div className={styles.rightCluster}>
          {isRefreshing && (
            <span className={styles.syncDot}>
              <RefreshCwIcon className="h-3 w-3 animate-spin" />
              <span className="hidden md:inline">Syncing</span>
            </span>
          )}

          <button
            className={styles.cmdKPill}
            onClick={() => setCommandPaletteOpen(true)}
            title="Command Palette (Ctrl+K)"
            type="button"
          >
            <SearchIcon className="h-3 w-3" />
            <span>Jump</span>
            <span className={styles.kbdTag}>Ctrl K</span>
          </button>

          <button
            aria-label="Refresh snapshot"
            className={styles.iconBtn}
            onClick={onRefresh}
            title="Refresh snapshot (F5)"
            type="button"
          >
            <RefreshCwIcon
              className={isRefreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
            />
          </button>

          <button
            aria-label="Open Settings"
            className={styles.iconBtn}
            onClick={() => openModal({ kind: "settings" })}
            title="Settings (Animations & Views)"
            type="button"
          >
            <SettingsIcon className="h-3.5 w-3.5" />
          </button>

          <button
            aria-label="Switch theme"
            className={styles.iconBtn}
            onClick={handleToggleTheme}
            title={
              themeMode === "light"
                ? "Switch to Midnight Glass"
                : "Switch to Frosted Pearl"
            }
            type="button"
          >
            {themeMode === "light" ? (
              <MoonIcon className="h-3.5 w-3.5" />
            ) : (
              <SunIcon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </header>
    </>
  );
}
