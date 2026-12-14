import React, { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CheckSquareIcon,
  ChevronDownIcon,
  Code2Icon,
  CopyIcon,
  FlameIcon,
  FolderIcon,
  FolderOpenIcon,
  GitBranchPlusIcon,
  GitCommitHorizontalIcon,
  GitMergeIcon,
  LayersIcon,
  Maximize2Icon,
  MinusIcon,
  MoonIcon,
  NetworkIcon,
  PanelLeftIcon,
  PlusCircleIcon,
  RefreshCwIcon,
  RocketIcon,
  SearchIcon,
  SettingsIcon,
  ShieldAlertIcon,
  SparklesIcon,
  SquareIcon,
  SunIcon,
  TagIcon,
  TerminalIcon,
  TerminalSquareIcon,
  WavesIcon,
  XIcon,
} from "lucide-react";
import { useGraphUiStore } from "@/modules/graph";
import { gitClient } from "@/shared/api-client/gitClient";
import { DEMO_REPO_PATH } from "@/shared/api-client/demoSnapshot";
import { IconButton, RadixTooltip } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { extractRepoName } from "@/shared/utils/format";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { prefetchRepoSnapshot } from "../hooks/useRepositoryData";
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

type TopMenuId =
  | "file"
  | "edit"
  | "view"
  | "go"
  | "localGit"
  | "remoteGit"
  | "help";

const TOP_MENUS: Array<{ id: TopMenuId; label: string }> = [
  { id: "file", label: "File" },
  { id: "edit", label: "Edit" },
  { id: "view", label: "View" },
  { id: "go", label: "Go" },
  { id: "localGit", label: "Local Git" },
  { id: "remoteGit", label: "Remote Git" },
  { id: "help", label: "Help" },
];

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
  const qc = useQueryClient();
  const [openMenu, setOpenMenu] = useState<TopMenuId | null>(null);

  const themeMode = useWorkspaceUiStore((s) => s.themeMode);
  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const toggleSidebar = useWorkspaceUiStore((s) => s.toggleSidebar);
  const toggleZenMode = useWorkspaceUiStore((s) => s.toggleZenMode);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);
  const setFileHistoryPath = useWorkspaceUiStore((s) => s.setFileHistoryPath);
  const setCommandPaletteOpen = useWorkspaceUiStore(
    (s) => s.setCommandPaletteOpen,
  );
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const riverMode = useGraphUiStore((s) => s.riverMode);
  const toggleRiverMode = useGraphUiStore((s) => s.toggleRiverMode);
  const setSearchQuery = useGraphUiStore((s) => s.setSearchQuery);
  const setSelectedBranchFilter = useGraphUiStore(
    (s) => s.setSelectedBranchFilter,
  );
  const setAgentFilter = useGraphUiStore((s) => s.setAgentFilter);
  const setEnvFilter = useGraphUiStore((s) => s.setEnvFilter);

  const isRepoMenuOpen = useRepositoryUiStore((s) => s.isRepoMenuOpen);
  const setRepoMenuOpen = useRepositoryUiStore((s) => s.setRepoMenuOpen);
  const closeTopMenus = useRepositoryUiStore((s) => s.closeTopMenus);

  const closeAllMenus = () => {
    setOpenMenu(null);
    closeTopMenus();
  };

  useEffect(() => {
    if (openMenu === null && !isRepoMenuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setOpenMenu(null);
        closeTopMenus();
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [openMenu, isRepoMenuOpen, closeTopMenus]);

  const currentBranch =
    snapshot?.branches.find((b) => b.isCurrentHead) ?? null;

  const handleToggleTheme = () => {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    void gitClient.setThemeMode(next);
  };

  const handleOpenOS = async (tool: "explorer" | "terminal" | "vscode") => {
    closeAllMenus();
    if (!snapshot) return;
    const res = await gitClient.openOS(tool, snapshot.repoPath);
    pushToast(res.message, res.ok ? "info" : "error");
  };

  const handleBootstrapVSCode = async () => {
    closeAllMenus();
    if (!snapshot) return;
    const res = await gitClient.bootstrapVSCode(snapshot.repoPath);
    pushToast(res.message, res.ok ? "success" : "info");
  };

  const hasSyncDelta = Boolean(
    currentBranch?.aheadCount || currentBranch?.behindCount,
  );

  const renderMenuDropdown = (menuId: TopMenuId) => {
    switch (menuId) {
      case "file":
        return (
          <div className={styles.dropdown} role="menu">
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                onPickFolder();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <FolderOpenIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Open Repository…
              </span>
            </button>
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                openModal({ kind: "initRepo", initialFolder: "" });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <PlusCircleIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Initialize Repository…
              </span>
            </button>

            {snapshot && (
              <>
                <div className={styles.menuDivider} />
                <button
                  className={styles.menuItem}
                  onClick={() => void handleOpenOS("explorer")}
                  role="menuitem"
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <FolderIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                    Reveal in Explorer
                  </span>
                </button>
                <button
                  className={styles.menuItem}
                  onClick={() => void handleOpenOS("terminal")}
                  role="menuitem"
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
                  role="menuitem"
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <Code2Icon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                    Open in VS Code
                  </span>
                </button>
                <button
                  className={styles.menuItem}
                  onClick={() => void handleBootstrapVSCode()}
                  role="menuitem"
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <Code2Icon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                    Bootstrap .vscode Config
                  </span>
                </button>
              </>
            )}

            {recentRepos.length > 0 && (
              <>
                <div className={styles.menuDivider} />
                <div className={styles.menuSectionLabel}>Recent</div>
                <div className="max-h-40 overflow-y-auto">
                  {recentRepos.map((rp) => (
                    <button
                      className={styles.menuItem}
                      key={rp}
                      onClick={() => {
                        closeAllMenus();
                        onSelectRepo(rp);
                      }}
                      onMouseEnter={() =>
                        prefetchRepoSnapshot(qc, rp, commitDepth)
                      }
                      role="menuitem"
                      type="button"
                    >
                      <span className="truncate font-medium">
                        {extractRepoName(rp)}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className={styles.menuDivider} />
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                void gitClient.windowClose();
              }}
              role="menuitem"
              type="button"
            >
              <span>Exit</span>
            </button>
          </div>
        );

      case "edit":
        return (
          <div className={styles.dropdown} role="menu">
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                void gitClient.copyText(snapshot.head.fullSha).then(() => {
                  pushToast(`Copied ${snapshot.head.shortSha}`, "info");
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <CopyIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Copy HEAD Commit SHA
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                void gitClient.stageAll(snapshot.repoPath).then((res) => {
                  pushToast(res.message, res.ok ? "success" : "error");
                  onRefresh();
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <CheckSquareIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Stage All Modified Files
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                void gitClient.unstageAll(snapshot.repoPath).then((res) => {
                  pushToast(res.message, res.ok ? "success" : "error");
                  onRefresh();
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <MinusIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Unstage All Files
              </span>
            </button>
            <div className={styles.menuDivider} />
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                openModal({ kind: "settings" });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <SettingsIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Preferences…
              </span>
            </button>
          </div>
        );

      case "view":
        return (
          <div className={styles.dropdown} role="menu">
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                toggleSidebar();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <PanelLeftIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Toggle Explorer Sidebar
              </span>
              <span className={styles.menuKbd}>Ctrl+B</span>
            </button>
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                toggleRiverMode();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <WavesIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                {riverMode ? "Switch to Multi-Color Lanes" : "Switch to Calm River Mode"}
              </span>
            </button>
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                toggleZenMode();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <Maximize2Icon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Zen Focus Mode
              </span>
              <span className={styles.menuKbd}>Z</span>
            </button>
            <div className={styles.menuDivider} />
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                handleToggleTheme();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                {themeMode === "light" ? (
                  <MoonIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                ) : (
                  <SunIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                )}
                {themeMode === "light" ? "Dark Theme" : "Light Theme"}
              </span>
            </button>
          </div>
        );

      case "go":
        return (
          <div className={styles.dropdown} role="menu">
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                setCommandPaletteOpen(true);
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <SearchIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Command Palette…
              </span>
              <span className={styles.menuKbd}>Ctrl+K</span>
            </button>
            <div className={styles.menuDivider} />
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                setActiveDock("graph");
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <NetworkIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Snapshot Graph
              </span>
              <span className={styles.menuKbd}>Alt+1</span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                setActiveDock("changes");
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <CheckSquareIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Working Changes
              </span>
              <span className={styles.menuKbd}>Alt+2</span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                setActiveDock("stashes");
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <ArchiveIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Stashes &amp; Worktrees
              </span>
              <span className={styles.menuKbd}>Alt+3</span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                setActiveDock("console");
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <TerminalIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Tasks &amp; Git Stream
              </span>
              <span className={styles.menuKbd}>Alt+4</span>
            </button>
            {snapshot && snapshot.head.fullSha && (
              <>
                <div className={styles.menuDivider} />
                <button
                  className={styles.menuItem}
                  onClick={() => {
                    closeAllMenus();
                    setActiveDock("graph");
                    openCenterPeek(snapshot.head.fullSha, "diff");
                  }}
                  role="menuitem"
                  type="button"
                >
                  <span className="flex items-center gap-2">
                    <GitCommitHorizontalIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                    Inspect HEAD Snapshot
                  </span>
                </button>
              </>
            )}
          </div>
        );

      case "localGit":
        return (
          <div className={styles.dropdown} role="menu">
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                openModal({ kind: "quickCommit" });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <GitCommitHorizontalIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Save Snapshot (Commit)…
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                openModal({
                  kind: "createBranch",
                  startPoint: "HEAD",
                  startLabel: snapshot.head.displayName,
                  suggestedPrefix: "feature/",
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <GitBranchPlusIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                New Feature Branch…
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                openModal({
                  kind: "createBranch",
                  startPoint: "HEAD",
                  startLabel: snapshot.head.displayName,
                  suggestedPrefix: "release/",
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <RocketIcon className="h-3.5 w-3.5 text-emerald-500" />
                New Release Branch…
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                openModal({
                  kind: "createBranch",
                  startPoint: "HEAD",
                  startLabel: snapshot.head.displayName,
                  suggestedPrefix: "hotfix/",
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <FlameIcon className="h-3.5 w-3.5 text-red-500" />
                New Hotfix Branch…
              </span>
            </button>
            <div className={styles.menuDivider} />
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                openModal({ kind: "mergeBranch" });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <GitMergeIcon className="h-3.5 w-3.5 text-amber-500" />
                Merge Branch…
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                openModal({
                  kind: "createTag",
                  targetSha: snapshot.head.fullSha,
                  shortSha: snapshot.head.shortSha,
                  hasRemote: snapshot.remotes.length > 0,
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <TagIcon className="h-3.5 w-3.5 text-emerald-500" />
                Tag Version…
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                openModal({
                  kind: "stashSave",
                  untrackCount: snapshot.workspace.untrackedCount,
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <ArchiveIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Stash Working Copy…
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                if (!snapshot) return;
                openModal({
                  kind: "addWorktree",
                  defaultParentDir: snapshot.repoPath,
                });
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <LayersIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Add Linked Worktree…
              </span>
            </button>
          </div>
        );

      case "remoteGit":
        return (
          <div className={styles.dropdown} role="menu">
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                onFetch();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <RefreshCwIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Fetch Remote Updates
              </span>
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                onPull();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <ArrowDownIcon className="h-3.5 w-3.5 text-emerald-500" />
                Sync Down (Pull)
              </span>
              {currentBranch && currentBranch.behindCount > 0 && (
                <span className="text-[10.5px] text-emerald-600 dark:text-emerald-400 font-semibold tabular-nums">
                  ↓{currentBranch.behindCount}
                </span>
              )}
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                onPush();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <ArrowUpIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Publish Branch (Push)
              </span>
              {currentBranch && currentBranch.aheadCount > 0 && (
                <span className="text-[10.5px] text-[var(--gg-accent-text)] font-semibold tabular-nums">
                  ↑{currentBranch.aheadCount}
                </span>
              )}
            </button>
            <button
              className={styles.menuItem}
              disabled={!snapshot}
              onClick={() => {
                closeAllMenus();
                onForcePush();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <ShieldAlertIcon className="h-3.5 w-3.5 text-amber-500" />
                Safe Force Push
              </span>
            </button>
            <div className={styles.menuDivider} />
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                onRefresh();
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <RefreshCwIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)]" />
                Refresh Status
              </span>
              <span className={styles.menuKbd}>F5</span>
            </button>
          </div>
        );

      case "help":
        return (
          <div className={styles.dropdown} role="menu">
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                onSelectRepo(DEMO_REPO_PATH);
              }}
              role="menuitem"
              type="button"
            >
              <span className="flex items-center gap-2">
                <SparklesIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                Load Sample Showcase Repo
              </span>
            </button>
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                setSearchQuery("");
                setSelectedBranchFilter(null);
                setAgentFilter(null);
                setEnvFilter(null);
                setFileHistoryPath(null);
                pushToast("Cleared all active graph filters", "info");
              }}
              role="menuitem"
              type="button"
            >
              <span>Reset Active Graph Filters</span>
            </button>
            <button
              className={styles.menuItem}
              onClick={() => {
                closeAllMenus();
                setCommandPaletteOpen(true);
              }}
              role="menuitem"
              type="button"
            >
              <span>Search All Commands…</span>
              <span className={styles.menuKbd}>Ctrl+K</span>
            </button>
          </div>
        );
    }
  };

  return (
    <>
      {(openMenu !== null || isRepoMenuOpen) && (
        <div className={styles.menuBackdrop} onClick={closeAllMenus} />
      )}

      <header
        className={styles.shell}
        onDoubleClick={(e) => {
          if (e.target === e.currentTarget) {
            void gitClient.windowToggleMaximise();
          }
        }}
      >
        {/* Left: Minimal Brand Mark + Hover-Revealed Desktop Menu Bar */}
        <div className={styles.leftCluster}>
          <span aria-hidden="true" className={styles.brandMark}>
            <NetworkIcon className="h-3.5 w-3.5" />
          </span>

          <nav
            aria-label="Application menu bar"
            className={cn(
              styles.menuBar,
              openMenu !== null
                ? styles.menuBarPinnedOpen
                : styles.menuBarHiddenUntilHover,
            )}
          >
            {TOP_MENUS.map((m) => {
              const isOpen = openMenu === m.id;
              return (
                <div className="relative" key={m.id}>
                  <button
                    aria-expanded={isOpen}
                    aria-haspopup="menu"
                    className={
                      isOpen ? styles.menuTriggerActive : styles.menuTrigger
                    }
                    onClick={() => {
                      setRepoMenuOpen(false);
                      setOpenMenu(isOpen ? null : m.id);
                    }}
                    onMouseEnter={() => {
                      if (openMenu !== null && openMenu !== m.id) {
                        setOpenMenu(m.id);
                      }
                    }}
                    type="button"
                  >
                    {m.label}
                  </button>
                  {isOpen && renderMenuDropdown(m.id)}
                </div>
              );
            })}
          </nav>
        </div>

        {/* Center: Minimal Repository & Branch Indicator */}
        <div className="relative justify-self-center">
          <RadixTooltip label="Switch Repository">
            <button
              aria-expanded={isRepoMenuOpen}
              aria-haspopup="menu"
              className={styles.centerTitle}
              onClick={() => {
                setOpenMenu(null);
                setRepoMenuOpen(!isRepoMenuOpen);
              }}
              type="button"
            >
              <span className="font-medium text-[var(--gg-ink)] truncate">
                {snapshot ? snapshot.repoName : "GitShow"}
              </span>
              {snapshot && (
                <>
                  <span className="text-[var(--gg-ink-muted)]">/</span>
                  <span className="gg-mono text-[var(--gg-accent-text)] truncate max-w-[110px]">
                    {snapshot.head.displayName}
                  </span>
                </>
              )}
              {hasSyncDelta && (
                <span className={styles.syncDot}>
                  {currentBranch!.aheadCount > 0
                    ? `↑${currentBranch!.aheadCount}`
                    : ""}
                  {currentBranch!.behindCount > 0
                    ? `↓${currentBranch!.behindCount}`
                    : ""}
                </span>
              )}
              <ChevronDownIcon className="h-3 w-3 text-[var(--gg-ink-muted)] shrink-0" />
            </button>
          </RadixTooltip>

          {isRepoMenuOpen && (
            <div className={styles.centerDropdown} role="menu">
              <button
                className={styles.menuItem}
                onClick={() => {
                  closeAllMenus();
                  onPickFolder();
                }}
                role="menuitem"
                type="button"
              >
                <span className="flex items-center gap-2">
                  <FolderOpenIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                  Open Folder…
                </span>
              </button>
              <button
                className={styles.menuItem}
                onClick={() => {
                  closeAllMenus();
                  onSelectRepo(DEMO_REPO_PATH);
                }}
                role="menuitem"
                type="button"
              >
                <span className="flex items-center gap-2">
                  <SparklesIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                  Sample Repository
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
                          closeAllMenus();
                          onSelectRepo(rp);
                        }}
                        onMouseEnter={() =>
                          prefetchRepoSnapshot(qc, rp, commitDepth)
                        }
                        role="menuitem"
                        type="button"
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium">
                            {extractRepoName(rp)}
                          </div>
                          <div className="text-[10px] text-[var(--gg-ink-muted)] truncate gg-mono">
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

        {/* Right: Minimal Icon Actions + Frameless Window Controls (Zero Apple Traffic Lights) */}
        <div className={styles.rightCluster}>
          <IconButton
            label="Command Palette"
            onClick={() => setCommandPaletteOpen(true)}
            shortcut="Ctrl+K"
            size="xs"
          >
            <SearchIcon className="h-3.5 w-3.5" />
          </IconButton>

          <IconButton
            label={isRefreshing ? "Syncing…" : "Refresh Status"}
            onClick={onRefresh}
            shortcut="F5"
            size="xs"
          >
            <RefreshCwIcon
              className={
                isRefreshing
                  ? "h-3.5 w-3.5 animate-spin text-[var(--gg-accent-text)]"
                  : "h-3.5 w-3.5"
              }
            />
          </IconButton>

          <IconButton
            label={
              themeMode === "light"
                ? "Switch to Dark Theme"
                : "Switch to Light Theme"
            }
            onClick={handleToggleTheme}
            size="xs"
          >
            {themeMode === "light" ? (
              <MoonIcon className="h-3.5 w-3.5" />
            ) : (
              <SunIcon className="h-3.5 w-3.5" />
            )}
          </IconButton>

          <div className={styles.winControlsGroup}>
            <button
              aria-label="Minimize window"
              className={styles.winBtn}
              onClick={() => void gitClient.windowMinimise()}
              type="button"
            >
              <MinusIcon className="h-3.5 w-3.5" />
            </button>
            <button
              aria-label="Maximize window"
              className={styles.winBtn}
              onClick={() => void gitClient.windowToggleMaximise()}
              type="button"
            >
              <SquareIcon className="h-3 w-3" />
            </button>
            <button
              aria-label="Close window"
              className={styles.winCloseBtn}
              onClick={() => void gitClient.windowClose()}
              type="button"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>
    </>
  );
}
