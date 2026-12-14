import { useAutomationUiStore } from "@/modules/automation";
import { useConflictsUiStore } from "@/modules/conflicts";
import { useGraphUiStore } from "@/modules/graph";
import { useRepositoryUiStore } from "@/modules/repository";
import { useStagingUiStore } from "@/modules/staging";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { normalizeRepoKey, stateCache } from "./stateCache";

let subscribersInstalled = false;
let isSwitchingRepo = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

function snapshotCurrentStoresToCache(): void {
  if (isSwitchingRepo) return;

  const ws = useWorkspaceUiStore.getState();
  const graph = useGraphUiStore.getState();
  const repoUi = useRepositoryUiStore.getState();
  const staging = useStagingUiStore.getState();
  const auto = useAutomationUiStore.getState();

  stateCache.saveGlobalUi({
    activeRepoPath: ws.activeRepoPath,
    candidatePath: ws.candidatePath,
    commitDepth: ws.commitDepth,
    themeMode: ws.themeMode,
    animationsEnabled: ws.animationsEnabled,
    isSidebarOpen: ws.isSidebarOpen,
    inspectorTab: ws.inspectorTab,
    showWorktreesSection: repoUi.showWorktreesSection,
    commandLog: auto.commandLog,
  });

  if (ws.activeRepoPath) {
    stateCache.saveRepoUi(ws.activeRepoPath, {
      activeDock: ws.activeDock === "conflicts" ? "graph" : ws.activeDock,
      selectedCommitHash: ws.selectedCommitHash,
      selectedBranchFilter: graph.selectedBranchFilter,
      searchQuery: graph.searchQuery,
      branchFilter: repoUi.branchFilter,
      selectedFilePath: staging.selectedFilePath,
      diffScope: staging.diffScope,
      commitMessage: staging.commitMessage,
      amendCommit: staging.amendCommit,
      scriptLines: auto.scriptLines,
      scriptStatusText: auto.isScriptRunning ? "Idle" : auto.scriptStatusText,
    });
  }
}

function schedulePersist(): void {
  if (isSwitchingRepo) return;
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
  }
  persistTimer = setTimeout(() => {
    persistTimer = null;
    snapshotCurrentStoresToCache();
  }, 80);
}

export function flushUiStorePersistence(): void {
  if (persistTimer !== null) {
    clearTimeout(persistTimer);
    persistTimer = null;
  }
  snapshotCurrentStoresToCache();
}

export function switchActiveRepositoryWithCache(nextRepoPath: string): void {
  const prevRepoPath = useWorkspaceUiStore.getState().activeRepoPath;
  if (
    prevRepoPath &&
    nextRepoPath &&
    normalizeRepoKey(prevRepoPath) === normalizeRepoKey(nextRepoPath)
  ) {
    if (prevRepoPath !== nextRepoPath) {
      useWorkspaceUiStore.setState({ activeRepoPath: nextRepoPath });
    }
    return;
  }

  flushUiStorePersistence();

  isSwitchingRepo = true;
  try {
    const targetUi = stateCache.loadRepoUi(nextRepoPath);
    const autoState = useAutomationUiStore.getState();

    useWorkspaceUiStore.setState({
      activeRepoPath: nextRepoPath,
      activeDock: targetUi.activeDock,
      selectedCommitHash: targetUi.selectedCommitHash,
      isCenterPeekOpen: false,
      fileHistoryPath: null,
      isQuickOrbOpen: false,
      isZenMode: false,
      activeModal: { kind: "none" },
    });

    useGraphUiStore.setState({
      selectedBranchFilter: targetUi.selectedBranchFilter,
      searchQuery: targetUi.searchQuery,
      isBranchMenuOpen: false,
      hoveredHash: null,
      contextCommitHash: null,
      contextMenuAnchor: null,
    });

    useRepositoryUiStore.setState({
      branchFilter: targetUi.branchFilter,
      isRepoMenuOpen: false,
      isActionsMenuOpen: false,
    });

    useStagingUiStore.setState({
      selectedFilePath: targetUi.selectedFilePath,
      diffScope: targetUi.diffScope,
      selectedLinesByHunk: {},
      commitMessage: targetUi.commitMessage,
      amendCommit: targetUi.amendCommit,
    });

    useConflictsUiStore.setState({
      selectedConflictPath: null,
    });

    if (!autoState.isScriptRunning) {
      useAutomationUiStore.setState({
        scriptLines: targetUi.scriptLines,
        scriptStatusText: targetUi.scriptStatusText || "Idle",
      });
    }
  } finally {
    isSwitchingRepo = false;
  }

  snapshotCurrentStoresToCache();
}

export function hydrateUiStoresFromCache(): void {
  const globalUi = stateCache.loadGlobalUi();
  const cachedSettings = stateCache.getSettings()?.data;
  const cachedStartup = stateCache.getStartupPayload()?.data;

  const activeRepoPath =
    globalUi.activeRepoPath ?? cachedStartup?.initialRepoPath ?? "";
  const candidatePath =
    globalUi.candidatePath ?? cachedStartup?.candidatePath ?? "";
  const commitDepth =
    globalUi.commitDepth ?? cachedSettings?.commitDepthLimit ?? 50;
  const themeMode =
    globalUi.themeMode ?? cachedSettings?.themeMode ?? "light";
  const animationsEnabled =
    globalUi.animationsEnabled ?? cachedSettings?.animationsEnabled ?? true;
  const isSidebarOpen = globalUi.isSidebarOpen ?? true;
  const inspectorTab = globalUi.inspectorTab ?? "diff";
  const showWorktreesSection = globalUi.showWorktreesSection ?? true;

  if (typeof document !== "undefined") {
    document.documentElement.classList.toggle("dark", themeMode === "dark");
  }

  const repoUi = stateCache.loadRepoUi(activeRepoPath);

  isSwitchingRepo = true;
  try {
    useWorkspaceUiStore.setState({
      activeRepoPath,
      candidatePath,
      commitDepth,
      themeMode,
      animationsEnabled,
      isSidebarOpen,
      inspectorTab,
      activeDock: repoUi.activeDock,
      selectedCommitHash: repoUi.selectedCommitHash,
    });

    useGraphUiStore.setState({
      selectedBranchFilter: repoUi.selectedBranchFilter,
      searchQuery: repoUi.searchQuery,
    });

    useRepositoryUiStore.setState({
      branchFilter: repoUi.branchFilter,
      showWorktreesSection,
    });

    useStagingUiStore.setState({
      selectedFilePath: repoUi.selectedFilePath,
      diffScope: repoUi.diffScope,
      commitMessage: repoUi.commitMessage,
      amendCommit: repoUi.amendCommit,
    });

    useAutomationUiStore.setState({
      commandLog: globalUi.commandLog ?? [],
      scriptLines: repoUi.scriptLines,
      scriptStatusText: repoUi.scriptStatusText || "Idle",
    });
  } finally {
    isSwitchingRepo = false;
  }

  installUiStorePersistenceSubscribers();
}

export function installUiStorePersistenceSubscribers(): void {
  if (subscribersInstalled) return;
  subscribersInstalled = true;

  useWorkspaceUiStore.subscribe(schedulePersist);
  useGraphUiStore.subscribe(schedulePersist);
  useRepositoryUiStore.subscribe(schedulePersist);
  useStagingUiStore.subscribe(schedulePersist);
  useAutomationUiStore.subscribe(schedulePersist);

  if (typeof window !== "undefined") {
    window.addEventListener("beforeunload", flushUiStorePersistence);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden") {
        flushUiStorePersistence();
      }
    });
  }
}
