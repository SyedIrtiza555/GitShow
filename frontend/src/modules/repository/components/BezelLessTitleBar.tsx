import React from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  FolderOpenIcon,
  GitBranchIcon,
  MoonIcon,
  PanelLeftIcon,
  PlusCircleIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  SunIcon,
  TagIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { DEMO_REPO_PATH } from "@/shared/api-client/demoSnapshot";
import { PillButton } from "@/shared/components/GlassPrimitives";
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
}: IBezelLessTitleBarProps) {
  const themeMode = useWorkspaceUiStore((s) => s.themeMode);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const toggleSidebar = useWorkspaceUiStore((s) => s.toggleSidebar);
  const setCommandPaletteOpen = useWorkspaceUiStore(
    (s) => s.setCommandPaletteOpen,
  );
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const isRepoMenuOpen = useRepositoryUiStore((s) => s.isRepoMenuOpen);
  const setRepoMenuOpen = useRepositoryUiStore((s) => s.setRepoMenuOpen);

  const currentBranch =
    snapshot?.branches.find((b) => b.isCurrentHead) ?? null;

  const handleToggleTheme = () => {
    const next = themeMode === "light" ? "dark" : "light";
    setThemeMode(next);
    void gitClient.setThemeMode(next);
  };

  return (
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
          <PanelLeftIcon className="h-4 w-4" />
        </button>

        <div className="relative">
          <button
            className={styles.repoPill}
            onClick={() => setRepoMenuOpen(!isRepoMenuOpen)}
            type="button"
          >
            <FolderOpenIcon className="h-3.5 w-3.5 text-sky-500 shrink-0" />
            <span className="truncate">
              {snapshot ? snapshot.repoName : "GitGraph v4"}
            </span>
            <ChevronDownIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] shrink-0" />
          </button>

          {isRepoMenuOpen && (
            <div className={styles.repoDropdown}>
              <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]">
                Workspace
              </div>
              <button
                className={styles.repoItem}
                onClick={() => {
                  setRepoMenuOpen(false);
                  onPickFolder();
                }}
                type="button"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--gg-ink)]">
                  <FolderOpenIcon className="h-4 w-4 text-sky-500" />
                  Open local repository…
                </span>
              </button>
              <button
                className={styles.repoItem}
                onClick={() => {
                  setRepoMenuOpen(false);
                  openModal({ kind: "initRepo", initialFolder: "" });
                }}
                type="button"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--gg-ink)]">
                  <PlusCircleIcon className="h-4 w-4 text-emerald-500" />
                  Initialize new git repo…
                </span>
              </button>
              <button
                className={styles.repoItem}
                onClick={() => {
                  setRepoMenuOpen(false);
                  onSelectRepo(DEMO_REPO_PATH);
                }}
                type="button"
              >
                <span className="flex items-center gap-2 text-[12.5px] font-medium text-[var(--gg-ink)]">
                  <SparklesIcon className="h-4 w-4 text-pink-500" />
                  Git-Flow Showcase Diagram
                </span>
              </button>

              {recentRepos.length > 0 && (
                <>
                  <div className="my-1.5 border-t border-[var(--gg-hairline)]" />
                  <div className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]">
                    Recent Repositories
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {recentRepos.map((rp) => (
                      <button
                        className={styles.repoItem}
                        key={rp}
                        onClick={() => {
                          setRepoMenuOpen(false);
                          onSelectRepo(rp);
                        }}
                        type="button"
                      >
                        <div className="min-w-0">
                          <div className="text-[12.5px] font-medium text-[var(--gg-ink)] truncate">
                            {extractRepoName(rp)}
                          </div>
                          <div className="text-[11px] text-[var(--gg-ink-muted)] truncate">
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

        {snapshot && (
          <div className={styles.branchCapsule}>
            <GitBranchIcon className="h-3.5 w-3.5" />
            <span className="truncate max-w-[150px]">
              {snapshot.head.badgeText}
            </span>
          </div>
        )}

        {snapshot && snapshot.release.kind !== "none" && (
          <div className={styles.releaseCapsule}>
            <TagIcon className="h-3 w-3" />
            <span>{snapshot.release.label}</span>
          </div>
        )}
      </div>

      <div className={styles.centerCluster}>
        <button
          className={styles.searchPill}
          onClick={() => setCommandPaletteOpen(true)}
          type="button"
        >
          <SearchIcon className="h-3.5 w-3.5" />
          <span>Jump or run action…</span>
          <span className={styles.kbdBadge}>Ctrl K</span>
        </button>
      </div>

      <div className={styles.rightCluster}>
        {snapshot && (
          <>
            <PillButton onClick={onFetch} size="xs" title="Fetch & Prune remotes">
              <RefreshCwIcon
                className={isRefreshing ? "h-3.5 w-3.5 animate-spin" : "h-3.5 w-3.5"}
              />
              <span className="hidden lg:inline">Fetch</span>
            </PillButton>
            <PillButton onClick={onPull} size="xs" title="Fast-forward Pull">
              <ArrowDownIcon className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">
                Pull
                {currentBranch && currentBranch.behindCount > 0
                  ? ` (${currentBranch.behindCount})`
                  : ""}
              </span>
            </PillButton>
            <PillButton
              onClick={onPush}
              size="xs"
              title="Push current branch"
              variant={
                currentBranch && currentBranch.aheadCount > 0
                  ? "primary"
                  : "subtle"
              }
            >
              <ArrowUpIcon className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">
                Push
                {currentBranch && currentBranch.aheadCount > 0
                  ? ` (${currentBranch.aheadCount})`
                  : ""}
              </span>
            </PillButton>
          </>
        )}

        <button
          aria-label="Refresh repository"
          className={styles.iconBtn}
          onClick={onRefresh}
          title="Refresh snapshot (F5)"
          type="button"
        >
          <RefreshCwIcon
            className={isRefreshing ? "h-4 w-4 animate-spin" : "h-4 w-4"}
          />
        </button>

        <button
          aria-label="Toggle light or dark aesthetic"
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
            <MoonIcon className="h-4 w-4" />
          ) : (
            <SunIcon className="h-4 w-4" />
          )}
        </button>
      </div>
    </header>
  );
}
