import React, { useEffect } from "react";
import { gitClient } from "@/shared/api-client/gitClient";
import { ToastStack } from "@/shared/components/GlassPrimitives";
import { useGlobalShortcuts } from "@/shared/hooks/useGlobalShortcuts";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import {
  BezelLessTitleBar,
  BranchSidebarCard,
  FloatingPillDock,
  GitActionModals,
  SettingsModal,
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
import { BlameModal, CommitCenterPeekModal } from "@/modules/inspector";
import { ChangesWorkspacePage } from "@/modules/staging";
import { ConflictResolverPage } from "@/modules/conflicts";
import {
  CommandPaletteModal,
  ConsoleRunnerPage,
  StashesShelfPage,
  useAutomationUiStore,
} from "@/modules/automation";
import { appShellStyles as styles } from "./app-shell.styles";

function WorkspaceSkeleton() {
  return (
    <div className={styles.skeletonWrap} role="status">
      <div className={styles.skeletonSidebar}>
        <div className="grid grid-cols-2 gap-2">
          <div className="h-16 rounded-2xl gg-skeleton" />
          <div className="h-16 rounded-2xl gg-skeleton" />
        </div>
        <div className="h-8 rounded-full gg-skeleton" />
        <div className="space-y-2 mt-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div className="h-10 rounded-2xl gg-skeleton" key={i} />
          ))}
        </div>
      </div>

      <div className={styles.skeletonCanvas}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-6">
            {[1, 2, 3, 4, 5].map((col) => (
              <div className="h-4 w-24 rounded-full gg-skeleton" key={col} />
            ))}
          </div>
          <div className="h-7 w-48 rounded-full gg-skeleton" />
        </div>
        <div className="flex-1 grid grid-cols-5 gap-6 pt-4">
          {[1, 2, 3, 4, 5].map((lane) => (
            <div className="flex flex-col items-center gap-10" key={lane}>
              <div className="h-5 w-5 rounded-full gg-skeleton" />
              <div className="h-12 w-32 rounded-2xl gg-skeleton" />
              <div className="h-5 w-5 rounded-full gg-skeleton" />
              <div className="h-5 w-5 rounded-full gg-skeleton" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const activeRepoPath = useWorkspaceUiStore((s) => s.activeRepoPath);
  const candidatePath = useWorkspaceUiStore((s) => s.candidatePath);
  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const activeDock = useWorkspaceUiStore((s) => s.activeDock);
  const isSidebarOpen = useWorkspaceUiStore((s) => s.isSidebarOpen);
  const isZenMode = useWorkspaceUiStore((s) => s.isZenMode);

  const setActiveRepoPath = useWorkspaceUiStore((s) => s.setActiveRepoPath);
  const setCandidatePath = useWorkspaceUiStore((s) => s.setCandidatePath);
  const setCommitDepth = useWorkspaceUiStore((s) => s.setCommitDepth);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const setAnimationsEnabled = useWorkspaceUiStore(
    (s) => s.setAnimationsEnabled,
  );
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);

  const setDisplayMode = useGraphUiStore((s) => s.setDisplayMode);
  const appendCommandLog = useAutomationUiStore((s) => s.appendCommandLog);
  const appendScriptLine = useAutomationUiStore((s) => s.appendScriptLine);
  const setScriptStatus = useAutomationUiStore((s) => s.setScriptStatus);

  const startupQuery = useStartupPayload();
  const settingsQuery = useAppSettings();
  const snapshotQuery = useRepoSnapshot(activeRepoPath, commitDepth);
  const mut = useGitRepoMutations(activeRepoPath);

  useEffect(() => {
    if (!startupQuery.data) return;
    const { initialRepoPath, candidatePath: cand, settings } = startupQuery.data;
    setCandidatePath(cand);
    setCommitDepth(settings.commitDepthLimit || 50);
    setThemeMode(settings.themeMode || "light");
    setAnimationsEnabled(settings.animationsEnabled ?? true);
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
    setAnimationsEnabled,
    setDisplayMode,
  ]);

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

  useEffect(() => {
    if (snapshot && snapshot.workspace.conflictedCount > 0) {
      setActiveDock("conflicts");
    }
  }, [snapshot?.workspace.conflictedCount, snapshot, setActiveDock]);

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

  const isInitialLoading =
    startupQuery.isLoading || (Boolean(activeRepoPath) && snapshotQuery.isLoading);

  return (
    <div className={isZenMode && snapshot ? styles.frameZen : styles.frame}>
      {isZenMode && snapshot ? (
        <div className={styles.zenDragStrip} />
      ) : (
        <BezelLessTitleBar
          isRefreshing={snapshotQuery.isFetching}
          onFetch={() => void mut.fetchRepo()}
          onForcePush={() => void mut.forcePushRepo()}
          onPickFolder={() => void handlePickFolder()}
          onPull={() => void mut.pullRepo()}
          onPush={() => void mut.pushRepo(currentBranch)}
          onRefresh={() => void mut.invalidateRepo()}
          onSelectRepo={handleSelectRepo}
          recentRepos={recentRepos}
          snapshot={snapshot}
        />
      )}

      {isInitialLoading ? (
        <WorkspaceSkeleton />
      ) : !snapshot ? (
        <WelcomeScreen
          candidatePath={candidatePath}
          onPickFolder={() => void handlePickFolder()}
          onSelectRepo={handleSelectRepo}
          recentRepos={recentRepos}
        />
      ) : (
        <>
          <div
            className={
              isZenMode ? styles.workspaceBodyZen : styles.workspaceBody
            }
          >
            {isSidebarOpen && !isZenMode && (
              <BranchSidebarCard
                onCheckout={(b) => mut.checkout.mutate(b)}
                onMerge={(b) =>
                  mut.mergeBranch.mutate({ sourceRef: b, noFastForward: true })
                }
                onSelectWorktree={handleSelectRepo}
                snapshot={snapshot}
              />
            )}

            {activeDock === "graph" && <GraphCanvasPage snapshot={snapshot} />}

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

          {!isZenMode && <FloatingPillDock snapshot={snapshot} />}

          {/* Persistent Darkened Center-Peek Commit & Smart Per-File Unified Diff Modal */}
          <CommitCenterPeekModal snapshot={snapshot} />
        </>
      )}

      <GitActionModals onOpenRepo={handleSelectRepo} snapshot={snapshot} />
      <SettingsModal />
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
