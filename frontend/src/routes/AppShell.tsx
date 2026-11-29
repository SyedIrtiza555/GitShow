import React, { useEffect, useMemo } from "react";
import { gitClient } from "@/shared/api-client/gitClient";
import { ToastStack } from "@/shared/components/GlassPrimitives";
import { useGlobalShortcuts } from "@/shared/hooks/useGlobalShortcuts";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import {
  BezelLessTitleBar,
  BranchSidebarCard,
  FloatingPillDock,
  GitActionModals,
  WelcomeScreen,
  useAppSettings,
  useGitRepoMutations,
  useRepoSnapshot,
  useStartupPayload,
} from "@/modules/repository";
import {
  GraphCanvasPage,
  InteractiveRebaseModal,
  useGraphUiStore,
} from "@/modules/graph";
import { BlameModal, CommitInspectorCard } from "@/modules/inspector";
import { ChangesWorkspacePage } from "@/modules/staging";
import { ConflictResolverPage } from "@/modules/conflicts";
import {
  CommandPaletteModal,
  ConsoleRunnerPage,
  StashesShelfPage,
  useAutomationUiStore,
} from "@/modules/automation";
import { appShellStyles as styles } from "./app-shell.styles";

export function AppShell() {
  const activeRepoPath = useWorkspaceUiStore((s) => s.activeRepoPath);
  const candidatePath = useWorkspaceUiStore((s) => s.candidatePath);
  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const activeDock = useWorkspaceUiStore((s) => s.activeDock);
  const isSidebarOpen = useWorkspaceUiStore((s) => s.isSidebarOpen);
  const isInspectorOpen = useWorkspaceUiStore((s) => s.isInspectorOpen);
  const selectedCommitHash = useWorkspaceUiStore((s) => s.selectedCommitHash);

  const setActiveRepoPath = useWorkspaceUiStore((s) => s.setActiveRepoPath);
  const setCandidatePath = useWorkspaceUiStore((s) => s.setCandidatePath);
  const setCommitDepth = useWorkspaceUiStore((s) => s.setCommitDepth);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);

  const setDisplayMode = useGraphUiStore((s) => s.setDisplayMode);
  const appendCommandLog = useAutomationUiStore((s) => s.appendCommandLog);
  const appendScriptLine = useAutomationUiStore((s) => s.appendScriptLine);
  const setScriptStatus = useAutomationUiStore((s) => s.setScriptStatus);

  const startupQuery = useStartupPayload();
  const settingsQuery = useAppSettings();
  const snapshotQuery = useRepoSnapshot(activeRepoPath, commitDepth);
  const mut = useGitRepoMutations(activeRepoPath);

  // Hydrate initial repository, theme, depth, and graph view mode once at startup
  useEffect(() => {
    if (!startupQuery.data) return;
    const { initialRepoPath, candidatePath: cand, settings } = startupQuery.data;
    setCandidatePath(cand);
    setCommitDepth(settings.commitDepthLimit || 50);
    setThemeMode(settings.themeMode || "light");
    setDisplayMode(settings.defaultGraphMode || "swimlane");
    if (initialRepoPath && !activeRepoPath) {
      setActiveRepoPath(initialRepoPath);
    }
  }, [
    startupQuery.data,
    activeRepoPath,
    setActiveRepoPath,
    setCandidatePath,
    setCommitDepth,
    setThemeMode,
    setDisplayMode,
  ]);

  // Subscribe to native git.exe and script stream events
  useEffect(() => {
    const offGit = gitClient.onCommandLogged((entry) => appendCommandLog(entry));
    const offOut = gitClient.onScriptOutput((out) => appendScriptLine(out));
    const offStat = gitClient.onScriptStatus((st) =>
      setScriptStatus(st.running, st.statusText),
    );
    return () => {
      offGit();
      offOut();
      offStat();
    };
  }, [appendCommandLog, appendScriptLine, setScriptStatus]);

  const snapshot = snapshotQuery.data ?? null;

  // Auto-surface Conflicts dock tab when merge/rebase conflicts appear
  useEffect(() => {
    if (snapshot && snapshot.workspace.conflictedCount > 0) {
      setActiveDock("conflicts");
    }
  }, [snapshot?.workspace.conflictedCount, snapshot, setActiveDock]);

  const selectedCommit = useMemo(() => {
    if (!snapshot) return null;
    if (!selectedCommitHash) return snapshot.commits[0] ?? null;
    return (
      snapshot.commits.find((c) => c.hash === selectedCommitHash) ??
      snapshot.commits[0] ??
      null
    );
  }, [snapshot, selectedCommitHash]);

  const handlePickFolder = async () => {
    const picked = await gitClient.pickRepositoryFolder();
    if (picked) {
      setActiveRepoPath(picked);
      void settingsQuery.refetch();
    }
  };

  const handleSelectRepo = (path: string) => {
    setActiveRepoPath(path);
    void settingsQuery.refetch();
  };

  useGlobalShortcuts(() => {
    if (activeRepoPath) {
      void mut.invalidateRepo();
    }
  });

  const recentRepos =
    settingsQuery.data?.recentRepositories ??
    startupQuery.data?.settings.recentRepositories ??
    [];

  const currentBranch =
    snapshot?.branches.find((b) => b.isCurrentHead) ?? null;

  return (
    <div className={styles.frame}>
      <BezelLessTitleBar
        isRefreshing={snapshotQuery.isFetching}
        onFetch={() => void mut.fetchRepo()}
        onPickFolder={() => void handlePickFolder()}
        onPull={() => void mut.pullRepo()}
        onPush={() => void mut.pushRepo(currentBranch)}
        onRefresh={() => void mut.invalidateRepo()}
        onSelectRepo={handleSelectRepo}
        recentRepos={recentRepos}
        snapshot={snapshot}
      />

      {!snapshot ? (
        <WelcomeScreen
          candidatePath={candidatePath}
          onPickFolder={() => void handlePickFolder()}
          onSelectRepo={handleSelectRepo}
          recentRepos={recentRepos}
        />
      ) : (
        <>
          <div className={styles.workspaceBody}>
            {isSidebarOpen && (
              <BranchSidebarCard
                onCheckout={(b) => mut.checkout.mutate(b)}
                onMerge={(b) =>
                  mut.mergeBranch.mutate({ sourceRef: b, noFastForward: true })
                }
                onSelectWorktree={handleSelectRepo}
                snapshot={snapshot}
              />
            )}

            {activeDock === "graph" && (
              <>
                <GraphCanvasPage snapshot={snapshot} />
                {isInspectorOpen && (
                  <CommitInspectorCard
                    commit={selectedCommit}
                    snapshot={snapshot}
                  />
                )}
              </>
            )}

            {activeDock === "changes" && (
              <ChangesWorkspacePage snapshot={snapshot} />
            )}

            {activeDock === "conflicts" && (
              <ConflictResolverPage snapshot={snapshot} />
            )}

            {activeDock === "stashes" && (
              <StashesShelfPage
                onSelectWorktree={handleSelectRepo}
                snapshot={snapshot}
              />
            )}

            {activeDock === "console" && (
              <ConsoleRunnerPage snapshot={snapshot} />
            )}
          </div>

          <FloatingPillDock snapshot={snapshot} />
        </>
      )}

      <GitActionModals onOpenRepo={handleSelectRepo} snapshot={snapshot} />
      <InteractiveRebaseModal
        onCompleted={() => void mut.invalidateRepo()}
        repoPath={activeRepoPath}
      />
      <BlameModal repoPath={activeRepoPath} />
      <CommandPaletteModal
        onPickFolder={() => void handlePickFolder()}
        onSelectRepo={handleSelectRepo}
        recentRepos={recentRepos}
        snapshot={snapshot}
      />
      <ToastStack />
    </div>
  );
}
