import React, { useEffect, useRef } from "react";
import { AlertTriangleIcon, FolderOpenIcon, RefreshCwIcon } from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { switchActiveRepositoryWithCache } from "@/shared/cache/hydrateUiStores";
import { normalizeRepoKey } from "@/shared/cache/stateCache";
import { PillButton, ToastStack } from "@/shared/components/GlassPrimitives";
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
import { BuffMapWorkspacePage } from "@/modules/buffmap";
import { AgentsWorkspacePage } from "@/modules/agents";
import { PackagesWorkspacePage } from "@/modules/packages";
import { SystemVaultPage } from "@/modules/vault";
import { AssistantDrawer } from "@/modules/assistant";
import { appShellStyles as styles } from "./app-shell.styles";

function WorkspaceSkeleton({
  repoPath,
  onCancel,
}: {
  repoPath: string;
  onCancel: () => void;
}) {
  return (
    <div className={styles.skeletonWrap} role="status">
      <div className="w-10 shrink-0 bg-[var(--gg-canvas)] border-r border-[var(--gg-hairline)] py-2 flex flex-col items-center gap-1.5">
        {[1, 2, 3, 4, 5].map((n) => (
          <div className="h-7 w-7 rounded-md gg-skeleton" key={n} />
        ))}
      </div>
      <div className={styles.skeletonSidebar}>
        <div className="h-7 rounded-md gg-skeleton" />
        <div className="space-y-1.5 mt-1">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div className="h-7 rounded-md gg-skeleton" key={i} />
          ))}
        </div>
      </div>

      <div className={styles.skeletonCanvas}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-7 w-28 rounded-full gg-skeleton shrink-0" />
            {repoPath && (
              <span className="text-[11.5px] text-[var(--gg-ink-muted)] gg-mono truncate">
                Opening {repoPath}…
              </span>
            )}
          </div>
          {repoPath && (
            <PillButton onClick={onCancel} size="xs">
              Switch Repository
            </PillButton>
          )}
        </div>
        <div className="flex-1 flex flex-col gap-2 pt-1">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((row) => (
            <div className="h-9 w-full rounded-2xl gg-skeleton" key={row} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  const activeWorkspace = useWorkspaceUiStore((s) => s.activeWorkspace);
  const activeRepoPath = useWorkspaceUiStore((s) => s.activeRepoPath);
  const candidatePath = useWorkspaceUiStore((s) => s.candidatePath);
  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const activeDock = useWorkspaceUiStore((s) => s.activeDock);
  const isSidebarOpen = useWorkspaceUiStore((s) => s.isSidebarOpen);
  const isZenMode = useWorkspaceUiStore((s) => s.isZenMode);

  const setCandidatePath = useWorkspaceUiStore((s) => s.setCandidatePath);
  const setCommitDepth = useWorkspaceUiStore((s) => s.setCommitDepth);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const setAnimationsEnabled = useWorkspaceUiStore(
    (s) => s.setAnimationsEnabled,
  );
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);

  const appendCommandLog = useAutomationUiStore((s) => s.appendCommandLog);
  const appendScriptLine = useAutomationUiStore((s) => s.appendScriptLine);
  const setScriptStatus = useAutomationUiStore((s) => s.setScriptStatus);

  const startupQuery = useStartupPayload();
  const settingsQuery = useAppSettings();
  const snapshotQuery = useRepoSnapshot(activeRepoPath, commitDepth);
  const mut = useGitRepoMutations(activeRepoPath);

  const reconciledStartupRef = useRef(false);
  const userSwitchedRepoRef = useRef(false);

  useEffect(() => {
    if (!startupQuery.data || reconciledStartupRef.current) return;
    const { initialRepoPath, candidatePath: cand, settings } = startupQuery.data;
    if (cand) {
      setCandidatePath(cand);
    }

    const isFreshBackendPayload = startupQuery.dataUpdatedAt > 1_000;
    if (isFreshBackendPayload) {
      reconciledStartupRef.current = true;
      setCommitDepth(settings.commitDepthLimit || 50);
      setThemeMode(settings.themeMode || "light");
      setAnimationsEnabled(settings.animationsEnabled ?? true);

      const isExplicitCliOverride =
        Boolean(initialRepoPath) &&
        Boolean(settings.lastOpenedRepository) &&
        normalizeRepoKey(initialRepoPath) !==
          normalizeRepoKey(settings.lastOpenedRepository);

      if (
        initialRepoPath &&
        !userSwitchedRepoRef.current &&
        (!activeRepoPath || isExplicitCliOverride)
      ) {
        switchActiveRepositoryWithCache(initialRepoPath);
      }
    } else if (initialRepoPath && !activeRepoPath) {
      switchActiveRepositoryWithCache(initialRepoPath);
    }
  }, [
    startupQuery.data,
    startupQuery.dataUpdatedAt,
    activeRepoPath,
    setCandidatePath,
    setCommitDepth,
    setThemeMode,
    setAnimationsEnabled,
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

  const conflictTrackingRef = useRef<{ repoKey: string; count: number }>({
    repoKey: "",
    count: 0,
  });

  useEffect(() => {
    if (!snapshot) return;
    const repoKey = normalizeRepoKey(snapshot.repoPath);
    const nextCount = snapshot.workspace.conflictedCount;
    const prev = conflictTrackingRef.current;
    const isRepoSwitch = prev.repoKey !== repoKey;

    conflictTrackingRef.current = { repoKey, count: nextCount };

    if (nextCount > 0 && (isRepoSwitch || prev.count === 0)) {
      setActiveDock("conflicts");
    } else if (
      nextCount === 0 &&
      activeDock === "conflicts" &&
      !snapshot.operation.active
    ) {
      setActiveDock("graph");
    }
  }, [
    snapshot?.repoPath,
    snapshot?.workspace.conflictedCount,
    snapshot?.operation.active,
    snapshot,
    activeDock,
    setActiveDock,
  ]);

  const handlePickFolder = async () => {
    const picked = await gitClient.pickRepositoryFolder();
    if (picked) {
      userSwitchedRepoRef.current = true;
      switchActiveRepositoryWithCache(picked);
      void settingsQuery.refetch();
    }
  };

  const handleSelectRepo = (path: string) => {
    userSwitchedRepoRef.current = true;
    switchActiveRepositoryWithCache(path);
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
    !snapshot &&
    (startupQuery.isLoading ||
      (Boolean(activeRepoPath) && snapshotQuery.isLoading));

  const loadErrorMessage =
    snapshotQuery.error instanceof Error
      ? snapshotQuery.error.message
      : "Could not open this Git repository.";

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

      <div
        className={
          isZenMode && activeWorkspace === "code" && snapshot
            ? styles.workspaceBodyZen
            : styles.workspaceBody
        }
      >
        {!(isZenMode && activeWorkspace === "code" && snapshot) && (
          <FloatingPillDock snapshot={snapshot} />
        )}

        {activeWorkspace === "specs" ? (
          <BuffMapWorkspacePage
            onPickFolder={() => void handlePickFolder()}
            repoPath={activeRepoPath}
          />
        ) : activeWorkspace === "agents" ? (
          <AgentsWorkspacePage />
        ) : activeWorkspace === "runtime" ? (
          <PackagesWorkspacePage />
        ) : activeWorkspace === "vault" ? (
          <SystemVaultPage />
        ) : isInitialLoading ? (
          <WorkspaceSkeleton
            onCancel={() => handleSelectRepo("")}
            repoPath={activeRepoPath}
          />
        ) : !snapshot && activeRepoPath && snapshotQuery.isError ? (
          <main className={styles.errorCard} role="alert">
            <div className="h-11 w-11 rounded-2xl bg-red-500/12 text-red-500 flex items-center justify-center">
              <AlertTriangleIcon className="h-5 w-5" />
            </div>
            <div className="max-w-md space-y-1">
              <h2 className="text-[16px] font-semibold text-[var(--gg-ink)]">
                Unable to Open Repository
              </h2>
              <p className="text-[12.5px] text-[var(--gg-ink-secondary)] break-all">
                {loadErrorMessage}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              <PillButton
                onClick={() => void snapshotQuery.refetch()}
                variant="primary"
              >
                <RefreshCwIcon className="h-3.5 w-3.5" />
                Retry
              </PillButton>
              <PillButton onClick={() => void handlePickFolder()}>
                <FolderOpenIcon className="h-3.5 w-3.5" />
                Choose Folder…
              </PillButton>
              <PillButton onClick={() => handleSelectRepo("")} variant="ghost">
                Back to Welcome
              </PillButton>
            </div>
          </main>
        ) : !snapshot ? (
          <WelcomeScreen
            candidatePath={candidatePath}
            onPickFolder={() => void handlePickFolder()}
            onSelectRepo={handleSelectRepo}
            recentRepos={recentRepos}
          />
        ) : (
          <>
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
          </>
        )}

        <AssistantDrawer />
      </div>

      {/* Persistent Darkened Center-Peek Commit & Smart Per-File Unified Diff Modal */}
      {activeWorkspace === "code" && snapshot && (
        <CommitCenterPeekModal snapshot={snapshot} />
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
