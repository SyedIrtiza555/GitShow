import type {
  IActionResult,
  IAppSettings,
  IBlameLine,
  IBranchHealthItem,
  ICommandLogEntry,
  ICommitDetails,
  IConflictFileDetails,
  IDiffHunk,
  IDiffLineItem,
  IRebasePlanInfo,
  IRebaseTodoEntry,
  IRemoteWebInfo,
  IRepoScript,
  IRepoSnapshot,
  IScriptOutputEvent,
  IScriptStatusEvent,
  IStartupPayload,
  ITurnResult,
  IWorkingFileDiff,
  GraphDisplayMode,
  ThemeMode,
} from "@/shared/types/git.types";
import {
  DEMO_GITFLOW_SNAPSHOT,
  DEMO_REPO_PATH,
  getDemoCommitDetails,
  getDemoCommitDiff,
} from "./demoSnapshot";

interface IWailsAppBindings {
  WindowMinimise(): Promise<void>;
  WindowToggleMaximise(): Promise<boolean>;
  WindowIsMaximised(): Promise<boolean>;
  WindowClose(): Promise<void>;

  GetStartupPayload(): Promise<IStartupPayload>;
  PickRepositoryFolder(): Promise<string>;
  GetSettings(): Promise<IAppSettings>;
  SetCommitDepth(depth: number): Promise<IAppSettings>;
  SetThemeMode(mode: string): Promise<IAppSettings>;
  SetDefaultGraphMode(mode: string): Promise<IAppSettings>;
  SetAnimationsEnabled(enabled: boolean): Promise<IAppSettings>;
  RemoveRecentRepository(repoPath: string): Promise<IAppSettings>;
  SetWindowTitle(repoName: string): Promise<void>;
  CopyToClipboard(text: string): Promise<boolean>;
  OpenExternalURL(targetURL: string): Promise<IActionResult>;
  OpenCommitOnRemote(info: IRemoteWebInfo, sha: string): Promise<IActionResult>;
  OpenBranchPROnRemote(
    info: IRemoteWebInfo,
    branchName: string,
  ): Promise<IActionResult>;

  OpenRepository(folderPath: string, depthLimit: number): Promise<IRepoSnapshot>;
  RefreshRepository(repoPath: string, depthLimit: number): Promise<IRepoSnapshot>;
  InitializeRepository(folderPath: string): Promise<IActionResult>;
  GetCommitDetails(repoPath: string, commitHash: string): Promise<ICommitDetails>;
  GetCommitDiff(
    repoPath: string,
    commitHash: string,
    maxLines: number,
  ): Promise<IDiffLineItem[]>;
  GetStashDiff(
    repoPath: string,
    selector: string,
    maxLines: number,
  ): Promise<IDiffLineItem[]>;
  GetHeadCommitMessage(repoPath: string): Promise<string>;
  GetFileHistoryHashes(repoPath: string, filePath: string): Promise<string[]>;
  GetFileBlame(
    repoPath: string,
    rev: string,
    filePath: string,
  ): Promise<IBlameLine[]>;

  FetchAndPrune(repoPath: string): Promise<ITurnResult>;
  PullFastForward(repoPath: string): Promise<ITurnResult>;
  StageAllAndCommit(
    repoPath: string,
    commitMessage: string,
    amend: boolean,
  ): Promise<ITurnResult>;
  CommitStaged(
    repoPath: string,
    commitMessage: string,
    amend: boolean,
  ): Promise<ITurnResult>;
  PushCurrentBranch(
    repoPath: string,
    currentBranch: IBranchHealthItem | null,
  ): Promise<ITurnResult>;
  ForcePushWithLease(repoPath: string): Promise<ITurnResult>;

  StageFiles(repoPath: string, paths: string[]): Promise<IActionResult>;
  UnstageFiles(repoPath: string, paths: string[]): Promise<IActionResult>;
  StageAll(repoPath: string): Promise<IActionResult>;
  UnstageAll(repoPath: string): Promise<IActionResult>;
  DiscardFiles(
    repoPath: string,
    trackedPaths: string[],
    untrackedPaths: string[],
  ): Promise<IActionResult>;
  GetWorkingFileDiff(
    repoPath: string,
    filePath: string,
    staged: boolean,
    isUntracked: boolean,
  ): Promise<IWorkingFileDiff>;
  ApplyHunkPatch(
    repoPath: string,
    rawPatch: string,
    reverse: boolean,
  ): Promise<IActionResult>;
  ApplyLinePatch(
    repoPath: string,
    filePath: string,
    hunk: IDiffHunk,
    selectedLineIndices: number[],
    reverse: boolean,
  ): Promise<IActionResult>;

  GetConflictDetails(
    repoPath: string,
    filePath: string,
  ): Promise<IConflictFileDetails>;
  ResolveConflictFile(
    repoPath: string,
    filePath: string,
    strategy: "ours" | "theirs" | "both",
  ): Promise<IActionResult>;
  ContinueActiveOperation(repoPath: string): Promise<IActionResult>;

  StashSave(
    repoPath: string,
    message: string,
    includeUntracked: boolean,
  ): Promise<IActionResult>;
  StashApply(
    repoPath: string,
    selector: string,
    pop: boolean,
  ): Promise<IActionResult>;
  StashDrop(repoPath: string, selector: string): Promise<IActionResult>;

  AddWorktree(
    repoPath: string,
    folderPath: string,
    branchName: string,
    createBranch: boolean,
  ): Promise<IActionResult>;
  RemoveWorktree(
    repoPath: string,
    folderPath: string,
    force: boolean,
  ): Promise<IActionResult>;
  PruneWorktrees(repoPath: string): Promise<IActionResult>;

  PrepareInteractiveRebase(
    repoPath: string,
    baseSha: string,
  ): Promise<IRebasePlanInfo>;
  ExecuteInteractiveRebase(
    repoPath: string,
    baseSha: string,
    entries: IRebaseTodoEntry[],
  ): Promise<IActionResult>;
  MoveBranch(
    repoPath: string,
    branchName: string,
    targetSha: string,
    resetMode: string,
  ): Promise<IActionResult>;

  Checkout(repoPath: string, targetRefOrSha: string): Promise<IActionResult>;
  CreateBranch(
    repoPath: string,
    branchName: string,
    startPoint: string,
    checkout: boolean,
  ): Promise<IActionResult>;
  RenameBranch(
    repoPath: string,
    oldName: string,
    newName: string,
  ): Promise<IActionResult>;
  DeleteLocalBranch(
    repoPath: string,
    branchName: string,
    force: boolean,
  ): Promise<IActionResult>;
  DeleteRemoteBranch(repoPath: string, remoteRef: string): Promise<IActionResult>;
  MergeBranch(
    repoPath: string,
    sourceRef: string,
    noFastForward: boolean,
  ): Promise<IActionResult>;
  RebaseOnto(repoPath: string, targetRef: string): Promise<IActionResult>;
  ResetBranch(
    repoPath: string,
    targetSha: string,
    mode: "soft" | "mixed" | "hard",
  ): Promise<IActionResult>;
  RevertCommit(
    repoPath: string,
    targetSha: string,
    isMergeCommit: boolean,
    noCommit: boolean,
  ): Promise<IActionResult>;
  CherryPick(
    repoPath: string,
    targetSha: string,
    noCommit: boolean,
  ): Promise<IActionResult>;
  CreateTag(
    repoPath: string,
    tagName: string,
    targetSha: string,
    message: string,
    pushToRemote: boolean,
  ): Promise<IActionResult>;
  PushTag(repoPath: string, tagName: string): Promise<IActionResult>;
  DeleteTag(
    repoPath: string,
    tagName: string,
    deleteRemote: boolean,
  ): Promise<IActionResult>;
  AbortActiveOperation(repoPath: string): Promise<IActionResult>;

  DetectRepoScripts(repoPath: string): Promise<IRepoScript[]>;
  RunRepoScript(repoPath: string, script: IRepoScript): Promise<number>;
  StopRepoScript(): Promise<void>;

  OpenInExplorer(repoRoot: string, relOrAbsPath: string): Promise<IActionResult>;
  OpenInTerminal(repoRoot: string, relOrAbsPath: string): Promise<IActionResult>;
  OpenInVSCode(repoRoot: string, relOrAbsPath: string): Promise<IActionResult>;
  BootstrapVSCode(repoRoot: string): Promise<IActionResult>;
}

interface IWailsRuntime {
  EventsOn(eventName: string, callback: (...data: unknown[]) => void): () => void;
}

declare global {
  interface Window {
    go?: {
      main?: {
        App?: IWailsAppBindings;
      };
    };
    runtime?: IWailsRuntime;
  }
}

function getApp(): IWailsAppBindings | null {
  return window.go?.main?.App ?? null;
}

function withIpcTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
  label: string,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

const DEFAULT_SETTINGS: IAppSettings = {
  recentRepositories: [],
  commitDepthLimit: 50,
  lastOpenedRepository: "",
  themeMode: "light",
  defaultGraphMode: "swimlane",
  animationsEnabled: true,
};

const DEMO_GUARD_RESULT: IActionResult = {
  ok: false,
  message: "Open a local Git repository folder to run native git.exe mutations.",
  command: "",
};

const DEMO_GUARD_TURN: ITurnResult = {
  ok: false,
  phase: "warning",
  summary: "Demo preview mode",
  detail: "Open a local Git repository folder to run native git.exe commands.",
};

export const gitClient = {
  isDesktopRuntime(): boolean {
    return getApp() !== null;
  },

  isDemoPath(repoPath: string): boolean {
    return repoPath === DEMO_REPO_PATH;
  },

  async windowMinimise(): Promise<void> {
    await getApp()?.WindowMinimise();
  },

  async windowToggleMaximise(): Promise<boolean> {
    return (await getApp()?.WindowToggleMaximise()) ?? false;
  },

  async windowClose(): Promise<void> {
    await getApp()?.WindowClose();
  },

  async getStartupPayload(): Promise<IStartupPayload> {
    const app = getApp();
    if (!app) {
      return {
        initialRepoPath: DEMO_REPO_PATH,
        candidatePath: "",
        settings: DEFAULT_SETTINGS,
      };
    }
    return withIpcTimeout(app.GetStartupPayload(), 6_000, "Startup payload");
  },

  async pickRepositoryFolder(): Promise<string> {
    return (await getApp()?.PickRepositoryFolder()) ?? "";
  },

  async getSettings(): Promise<IAppSettings> {
    const app = getApp();
    if (!app) return DEFAULT_SETTINGS;
    return withIpcTimeout(app.GetSettings(), 5_000, "Load settings");
  },

  async setCommitDepth(depth: number): Promise<IAppSettings> {
    return (await getApp()?.SetCommitDepth(depth)) ?? {
      ...DEFAULT_SETTINGS,
      commitDepthLimit: depth,
    };
  },

  async setThemeMode(mode: ThemeMode): Promise<IAppSettings> {
    return (await getApp()?.SetThemeMode(mode)) ?? {
      ...DEFAULT_SETTINGS,
      themeMode: mode,
    };
  },

  async setDefaultGraphMode(mode: GraphDisplayMode): Promise<IAppSettings> {
    return (await getApp()?.SetDefaultGraphMode(mode)) ?? {
      ...DEFAULT_SETTINGS,
      defaultGraphMode: mode,
    };
  },

  async setAnimationsEnabled(enabled: boolean): Promise<IAppSettings> {
    return (await getApp()?.SetAnimationsEnabled(enabled)) ?? {
      ...DEFAULT_SETTINGS,
      animationsEnabled: enabled,
    };
  },

  async removeRecentRepository(repoPath: string): Promise<IAppSettings> {
    return (await getApp()?.RemoveRecentRepository(repoPath)) ?? DEFAULT_SETTINGS;
  },

  async copyText(text: string): Promise<boolean> {
    const app = getApp();
    if (app) {
      const ok = await app.CopyToClipboard(text);
      if (ok) return true;
    }
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  },

  async openExternalUrl(targetUrl: string): Promise<IActionResult> {
    const clean = targetUrl.trim();
    if (!/^https?:\/\//i.test(clean)) {
      return { ok: false, message: "Invalid URL.", command: "" };
    }
    const app = getApp();
    if (app) {
      return app.OpenExternalURL(clean);
    }
    if (typeof window !== "undefined") {
      window.open(clean, "_blank", "noopener,noreferrer");
      return { ok: true, message: "Opened in browser.", command: "" };
    }
    return DEMO_GUARD_RESULT;
  },

  async openRepository(
    folderPath: string,
    depthLimit: number,
  ): Promise<IRepoSnapshot> {
    if (folderPath === DEMO_REPO_PATH) {
      return DEMO_GITFLOW_SNAPSHOT;
    }
    const app = getApp();
    if (!app) return DEMO_GITFLOW_SNAPSHOT;
    return withIpcTimeout(
      app.OpenRepository(folderPath, depthLimit),
      15_000,
      "Open repository",
    );
  },

  async refreshRepository(
    repoPath: string,
    depthLimit: number,
  ): Promise<IRepoSnapshot> {
    if (repoPath === DEMO_REPO_PATH) {
      return DEMO_GITFLOW_SNAPSHOT;
    }
    const app = getApp();
    if (!app) return DEMO_GITFLOW_SNAPSHOT;
    return withIpcTimeout(
      app.RefreshRepository(repoPath, depthLimit),
      15_000,
      "Refresh repository",
    );
  },

  async initializeRepository(folderPath: string): Promise<IActionResult> {
    return (await getApp()?.InitializeRepository(folderPath)) ?? DEMO_GUARD_RESULT;
  },

  async getCommitDetails(
    repoPath: string,
    commitHash: string,
  ): Promise<ICommitDetails> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) {
      return getDemoCommitDetails(commitHash);
    }
    return withIpcTimeout(
      getApp()!.GetCommitDetails(repoPath, commitHash),
      10_000,
      "Commit details",
    );
  },

  async getCommitDiff(
    repoPath: string,
    commitHash: string,
    maxLines = 3500,
  ): Promise<IDiffLineItem[]> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) {
      return getDemoCommitDiff(commitHash);
    }
    return withIpcTimeout(
      getApp()!.GetCommitDiff(repoPath, commitHash, maxLines),
      12_000,
      "Commit diff",
    );
  },

  async getStashDiff(
    repoPath: string,
    selector: string,
    maxLines = 3500,
  ): Promise<IDiffLineItem[]> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) {
      return getDemoCommitDiff(selector);
    }
    return withIpcTimeout(
      getApp()!.GetStashDiff(repoPath, selector, maxLines),
      12_000,
      "Stash diff",
    );
  },

  async getHeadCommitMessage(repoPath: string): Promise<string> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) {
      return DEMO_GITFLOW_SNAPSHOT.commits[0]?.subject ?? "";
    }
    return getApp()!.GetHeadCommitMessage(repoPath);
  },

  async getFileHistoryHashes(
    repoPath: string,
    filePath: string,
  ): Promise<string[]> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return [];
    return getApp()!.GetFileHistoryHashes(repoPath, filePath);
  },

  async getFileBlame(
    repoPath: string,
    rev: string,
    filePath: string,
  ): Promise<IBlameLine[]> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return [];
    return getApp()!.GetFileBlame(repoPath, rev, filePath);
  },

  async fetchAndPrune(repoPath: string): Promise<ITurnResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_TURN;
    return getApp()!.FetchAndPrune(repoPath);
  },

  async pullFastForward(repoPath: string): Promise<ITurnResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_TURN;
    return getApp()!.PullFastForward(repoPath);
  },

  async stageAllAndCommit(
    repoPath: string,
    commitMessage: string,
    amend: boolean,
  ): Promise<ITurnResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_TURN;
    return getApp()!.StageAllAndCommit(repoPath, commitMessage, amend);
  },

  async commitStaged(
    repoPath: string,
    commitMessage: string,
    amend: boolean,
  ): Promise<ITurnResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_TURN;
    return getApp()!.CommitStaged(repoPath, commitMessage, amend);
  },

  async pushCurrentBranch(
    repoPath: string,
    currentBranch: IBranchHealthItem | null,
  ): Promise<ITurnResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_TURN;
    return getApp()!.PushCurrentBranch(repoPath, currentBranch);
  },

  async forcePushWithLease(repoPath: string): Promise<ITurnResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_TURN;
    return getApp()!.ForcePushWithLease(repoPath);
  },

  async stageFiles(repoPath: string, paths: string[]): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.StageFiles(repoPath, paths);
  },

  async unstageFiles(repoPath: string, paths: string[]): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.UnstageFiles(repoPath, paths);
  },

  async stageAll(repoPath: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.StageAll(repoPath);
  },

  async unstageAll(repoPath: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.UnstageAll(repoPath);
  },

  async discardFiles(
    repoPath: string,
    trackedPaths: string[],
    untrackedPaths: string[],
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.DiscardFiles(repoPath, trackedPaths, untrackedPaths);
  },

  async getWorkingFileDiff(
    repoPath: string,
    filePath: string,
    staged: boolean,
    isUntracked: boolean,
  ): Promise<IWorkingFileDiff> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) {
      return {
        filePath,
        staged,
        isBinary: false,
        isUntracked,
        hunks: [
          {
            index: 0,
            header: "@@ -10,4 +10,6 @@",
            oldStart: 10,
            oldLines: 4,
            newStart: 10,
            newLines: 6,
            rawPatch: "",
            lines: [
              {
                index: 0,
                kind: "context",
                prefix: " ",
                content: "export const SWIMLANE_GAP = 148;",
                oldLineNo: 10,
                newLineNo: 10,
              },
              {
                index: 1,
                kind: "deletion",
                prefix: "-",
                content: "export const NODE_RADIUS = 5;",
                oldLineNo: 11,
                newLineNo: 0,
              },
              {
                index: 2,
                kind: "addition",
                prefix: "+",
                content: "export const NODE_RADIUS = 8;",
                oldLineNo: 0,
                newLineNo: 11,
              },
              {
                index: 3,
                kind: "addition",
                prefix: "+",
                content: "export const CALLOUT_RADIUS = 20;",
                oldLineNo: 0,
                newLineNo: 12,
              },
            ],
          },
        ],
      };
    }
    return getApp()!.GetWorkingFileDiff(repoPath, filePath, staged, isUntracked);
  },

  async applyHunkPatch(
    repoPath: string,
    rawPatch: string,
    reverse: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.ApplyHunkPatch(repoPath, rawPatch, reverse);
  },

  async applyLinePatch(
    repoPath: string,
    filePath: string,
    hunk: IDiffHunk,
    selectedLineIndices: number[],
    reverse: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.ApplyLinePatch(
      repoPath,
      filePath,
      hunk,
      selectedLineIndices,
      reverse,
    );
  },

  async getConflictDetails(
    repoPath: string,
    filePath: string,
  ): Promise<IConflictFileDetails> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) {
      return {
        filePath,
        oursLabel: "Ours (HEAD)",
        theirsLabel: "Theirs (Incoming)",
        oursContent: "",
        theirsContent: "",
        workingContent: "",
        conflictCount: 0,
        blocks: [],
      };
    }
    return getApp()!.GetConflictDetails(repoPath, filePath);
  },

  async resolveConflictFile(
    repoPath: string,
    filePath: string,
    strategy: "ours" | "theirs" | "both",
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.ResolveConflictFile(repoPath, filePath, strategy);
  },

  async continueActiveOperation(repoPath: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.ContinueActiveOperation(repoPath);
  },

  async abortActiveOperation(repoPath: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.AbortActiveOperation(repoPath);
  },

  async stashSave(
    repoPath: string,
    message: string,
    includeUntracked: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.StashSave(repoPath, message, includeUntracked);
  },

  async stashApply(
    repoPath: string,
    selector: string,
    pop: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.StashApply(repoPath, selector, pop);
  },

  async stashDrop(repoPath: string, selector: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.StashDrop(repoPath, selector);
  },

  async addWorktree(
    repoPath: string,
    folderPath: string,
    branchName: string,
    createBranch: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.AddWorktree(repoPath, folderPath, branchName, createBranch);
  },

  async removeWorktree(
    repoPath: string,
    folderPath: string,
    force: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.RemoveWorktree(repoPath, folderPath, force);
  },

  async pruneWorktrees(repoPath: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.PruneWorktrees(repoPath);
  },

  async prepareInteractiveRebase(
    repoPath: string,
    baseSha: string,
  ): Promise<IRebasePlanInfo> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) {
      throw new Error("Interactive rebase requires a local Git repository.");
    }
    return getApp()!.PrepareInteractiveRebase(repoPath, baseSha);
  },

  async executeInteractiveRebase(
    repoPath: string,
    baseSha: string,
    entries: IRebaseTodoEntry[],
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.ExecuteInteractiveRebase(repoPath, baseSha, entries);
  },

  async moveBranch(
    repoPath: string,
    branchName: string,
    targetSha: string,
    resetMode: string,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.MoveBranch(repoPath, branchName, targetSha, resetMode);
  },

  async checkout(repoPath: string, targetRefOrSha: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.Checkout(repoPath, targetRefOrSha);
  },

  async createBranch(
    repoPath: string,
    branchName: string,
    startPoint: string,
    checkout: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.CreateBranch(repoPath, branchName, startPoint, checkout);
  },

  async renameBranch(
    repoPath: string,
    oldName: string,
    newName: string,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.RenameBranch(repoPath, oldName, newName);
  },

  async deleteLocalBranch(
    repoPath: string,
    branchName: string,
    force: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.DeleteLocalBranch(repoPath, branchName, force);
  },

  async deleteRemoteBranch(
    repoPath: string,
    remoteRef: string,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.DeleteRemoteBranch(repoPath, remoteRef);
  },

  async mergeBranch(
    repoPath: string,
    sourceRef: string,
    noFastForward: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.MergeBranch(repoPath, sourceRef, noFastForward);
  },

  async rebaseOnto(repoPath: string, targetRef: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.RebaseOnto(repoPath, targetRef);
  },

  async resetBranch(
    repoPath: string,
    targetSha: string,
    mode: "soft" | "mixed" | "hard",
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.ResetBranch(repoPath, targetSha, mode);
  },

  async revertCommit(
    repoPath: string,
    targetSha: string,
    isMergeCommit: boolean,
    noCommit: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.RevertCommit(repoPath, targetSha, isMergeCommit, noCommit);
  },

  async cherryPick(
    repoPath: string,
    targetSha: string,
    noCommit: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.CherryPick(repoPath, targetSha, noCommit);
  },

  async createTag(
    repoPath: string,
    tagName: string,
    targetSha: string,
    message: string,
    pushToRemote: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.CreateTag(repoPath, tagName, targetSha, message, pushToRemote);
  },

  async pushTag(repoPath: string, tagName: string): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.PushTag(repoPath, tagName);
  },

  async deleteTag(
    repoPath: string,
    tagName: string,
    deleteRemote: boolean,
  ): Promise<IActionResult> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return DEMO_GUARD_RESULT;
    return getApp()!.DeleteTag(repoPath, tagName, deleteRemote);
  },

  async openCommitOnRemote(
    info: IRemoteWebInfo,
    sha: string,
  ): Promise<IActionResult> {
    return (await getApp()?.OpenCommitOnRemote(info, sha)) ?? DEMO_GUARD_RESULT;
  },

  async openBranchPROnRemote(
    info: IRemoteWebInfo,
    branchName: string,
  ): Promise<IActionResult> {
    return (
      (await getApp()?.OpenBranchPROnRemote(info, branchName)) ?? DEMO_GUARD_RESULT
    );
  },

  async detectRepoScripts(repoPath: string): Promise<IRepoScript[]> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return [];
    return getApp()!.DetectRepoScripts(repoPath);
  },

  async runRepoScript(repoPath: string, script: IRepoScript): Promise<number> {
    if (repoPath === DEMO_REPO_PATH || !getApp()) return -1;
    return getApp()!.RunRepoScript(repoPath, script);
  },

  async stopRepoScript(): Promise<void> {
    await getApp()?.StopRepoScript();
  },

  async openOS(
    tool: "explorer" | "terminal" | "vscode",
    repoRoot: string,
    relOrAbsPath = "",
  ): Promise<IActionResult> {
    const app = getApp();
    if (!app || repoRoot === DEMO_REPO_PATH) return DEMO_GUARD_RESULT;
    if (tool === "explorer") return app.OpenInExplorer(repoRoot, relOrAbsPath);
    if (tool === "terminal") return app.OpenInTerminal(repoRoot, relOrAbsPath);
    return app.OpenInVSCode(repoRoot, relOrAbsPath);
  },

  async bootstrapVSCode(repoRoot: string): Promise<IActionResult> {
    const app = getApp();
    if (!app || repoRoot === DEMO_REPO_PATH) return DEMO_GUARD_RESULT;
    return app.BootstrapVSCode(repoRoot);
  },

  onCommandLogged(cb: (entry: ICommandLogEntry) => void): () => void {
    if (!window.runtime?.EventsOn) return () => {};
    return window.runtime.EventsOn("git:command", (data: unknown) => {
      if (data && typeof data === "object") {
        cb(data as ICommandLogEntry);
      }
    });
  },

  onScriptOutput(cb: (out: IScriptOutputEvent) => void): () => void {
    if (!window.runtime?.EventsOn) return () => {};
    return window.runtime.EventsOn("script:output", (data: unknown) => {
      if (data && typeof data === "object") {
        cb(data as IScriptOutputEvent);
      }
    });
  },

  onScriptStatus(cb: (st: IScriptStatusEvent) => void): () => void {
    if (!window.runtime?.EventsOn) return () => {};
    return window.runtime.EventsOn("script:status", (data: unknown) => {
      if (data && typeof data === "object") {
        cb(data as IScriptStatusEvent);
      }
    });
  },
};
