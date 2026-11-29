export type SwimlaneRole =
  | "feature"
  | "develop"
  | "release"
  | "hotfix"
  | "production"
  | "stash";

export type ReleaseKind = "none" | "tag" | "versionedBranch";

export type OperationKind =
  | "none"
  | "merge"
  | "rebase"
  | "cherryPick"
  | "revert";

export type BranchSyncState =
  | "synced"
  | "ahead"
  | "behind"
  | "diverged"
  | "localOnly"
  | "gone";

export type RefBadgeKind =
  | "head"
  | "localBranch"
  | "remoteBranch"
  | "tag"
  | "stash";

export type ConnectorDirection = "convergeFromTop" | "mergeToBottom";

export type DiffLineKind =
  | "context"
  | "header"
  | "hunk"
  | "addition"
  | "deletion";

export type RebaseAction = "pick" | "reword" | "squash" | "fixup" | "drop";

export type ScriptCategory = "test" | "devDebug" | "build" | "utility";

export type TurnPhase = "idle" | "running" | "completed" | "warning" | "error";

export type DockSection =
  | "graph"
  | "changes"
  | "conflicts"
  | "stashes"
  | "console";

export type GraphDisplayMode = "swimlane" | "compact";

export type ThemeMode = "light" | "dark";

export interface IHeadInfo {
  isDetached: boolean;
  isUnborn: boolean;
  displayName: string;
  shortSha: string;
  fullSha: string;
  badgeText: string;
}

export interface IReleaseInfo {
  kind: ReleaseKind;
  label: string;
  isMergedIntoDefault: boolean | null;
  detailText: string;
  mergeBadgeText: string;
}

export interface IChangedFileEntry {
  statusCode: string;
  indexStatus: string;
  worktreeStatus: string;
  filePath: string;
  rawPath: string;
  statusLabel: string;
  isUntracked: boolean;
  hasStaged: boolean;
  hasUnstaged: boolean;
  isConflicted: boolean;
}

export interface IWorkspaceHealth {
  isClean: boolean;
  uncommittedCount: number;
  untrackedCount: number;
  stagedCount: number;
  unstagedCount: number;
  conflictedCount: number;
  totalChangedCount: number;
  summaryText: string;
  files: IChangedFileEntry[];
}

export interface IOperationState {
  kind: OperationKind;
  active: boolean;
  label: string;
}

export interface IBranchHealthItem {
  localName: string;
  upstreamName: string;
  state: BranchSyncState;
  aheadCount: number;
  behindCount: number;
  isCurrentHead: boolean;
  shortSha: string;
  fullSha: string;
  statusPillText: string;
  upstreamDisplay: string;
  swimlaneRole: SwimlaneRole;
}

export interface IRefBadge {
  kind: RefBadgeKind;
  label: string;
  rawRef: string;
  isDetachedHead: boolean;
}

export interface IRailSegment {
  lane: number;
  colorIndex: number;
  topHalf: boolean;
  bottomHalf: boolean;
  isDashed: boolean;
}

export interface ICurveConnector {
  fromLane: number;
  toLane: number;
  colorIndex: number;
  direction: ConnectorDirection;
  isDashed: boolean;
}

export interface ISwimlaneColumn {
  id: string;
  role: SwimlaneRole;
  title: string;
  subtitle: string;
  colorHex: string;
  subLaneCount: number;
  commitCount: number;
  branchNames: string[];
  defaultPrefix: string;
}

export interface ICommitNode {
  hash: string;
  shortHash: string;
  parentHashes: string[];
  subject: string;
  authorName: string;
  authorEmail: string;
  relativeTime: string;
  isoDate: string;
  badges: IRefBadge[];
  isHeadCommit: boolean;
  isMergeCommit: boolean;
  isStash: boolean;
  stashSelector: string;
  isUnpushed: boolean;
  rowIndex: number;
  nodeLane: number;
  nodeColorIndex: number;
  laneSpan: number;
  rails: IRailSegment[];
  connectors: ICurveConnector[];
  graphColumnWidth: number;
  swimlaneRole: SwimlaneRole;
  swimlaneColumnId: string;
  swimlaneSubLane: number;
  swimlaneBranchLabel: string;
}

export interface IStashEntry {
  selector: string;
  hash: string;
  shortHash: string;
  baseHash: string;
  summary: string;
  relativeTime: string;
}

export interface IWorktreeItem {
  path: string;
  name: string;
  headSha: string;
  shortSha: string;
  branch: string;
  isMain: boolean;
  isCurrent: boolean;
  isDetached: boolean;
  isLocked: boolean;
  isPrunable: boolean;
}

export interface IRemoteWebInfo {
  hasWebUrl: boolean;
  provider: string;
  providerName: string;
  webBaseUrl: string;
}

export interface IRepoSnapshot {
  repoPath: string;
  repoName: string;
  head: IHeadInfo;
  remoteDefault: string;
  remoteWeb: IRemoteWebInfo;
  release: IReleaseInfo;
  workspace: IWorkspaceHealth;
  operation: IOperationState;
  branches: IBranchHealthItem[];
  stashes: IStashEntry[];
  worktrees: IWorktreeItem[];
  remotes: string[];
  commits: ICommitNode[];
  swimlaneColumns: ISwimlaneColumn[];
  maxGraphWidth: number;
}

export interface ICommitFileStat {
  filePath: string;
  additions: number;
  deletions: number;
  isBinary: boolean;
  rawSummary: string;
  changePill: string;
}

export interface ICommitDetails {
  hash: string;
  shortHash: string;
  author: string;
  dateText: string;
  fullMessage: string;
  statSummary: string;
  files: ICommitFileStat[];
}

export interface IDiffLineItem {
  text: string;
  kind: DiffLineKind;
}

export interface IDiffHunkLine {
  index: number;
  kind: DiffLineKind;
  prefix: string;
  content: string;
  oldLineNo: number;
  newLineNo: number;
}

export interface IDiffHunk {
  index: number;
  header: string;
  oldStart: number;
  oldLines: number;
  newStart: number;
  newLines: number;
  rawPatch: string;
  lines: IDiffHunkLine[];
}

export interface IWorkingFileDiff {
  filePath: string;
  staged: boolean;
  isBinary: boolean;
  isUntracked: boolean;
  hunks: IDiffHunk[];
}

export interface IConflictBlock {
  index: number;
  startLine: number;
  oursLines: string[];
  theirsLines: string[];
}

export interface IConflictFileDetails {
  filePath: string;
  oursLabel: string;
  theirsLabel: string;
  oursContent: string;
  theirsContent: string;
  workingContent: string;
  conflictCount: number;
  blocks: IConflictBlock[];
}

export interface IRebaseTodoEntry {
  hash: string;
  shortHash: string;
  subject: string;
  message: string;
  author: string;
  isPushed: boolean;
  action: RebaseAction;
  newMessage: string;
}

export interface IRebasePlanInfo {
  baseSha: string;
  baseShortSha: string;
  baseSubject: string;
  containsMerge: boolean;
  hasPushed: boolean;
  entries: IRebaseTodoEntry[];
}

export interface IBlameLine {
  lineNo: number;
  hash: string;
  shortHash: string;
  author: string;
  dateText: string;
  summary: string;
  content: string;
  isGroupStart: boolean;
}

export interface ICommandLogEntry {
  timeText: string;
  commandText: string;
  exitCode: number;
  durationMs: number;
  errorPreview: string;
  statusSummary: string;
  isError: boolean;
}

export interface IRepoScript {
  name: string;
  category: ScriptCategory;
  categoryLabel: string;
  sourceFile: string;
  executable: string;
  arguments: string[];
  displayCommand: string;
}

export interface ITurnResult {
  ok: boolean;
  phase: TurnPhase;
  summary: string;
  detail: string;
}

export interface IActionResult {
  ok: boolean;
  message: string;
  command: string;
}

export interface IAppSettings {
  recentRepositories: string[];
  commitDepthLimit: number;
  lastOpenedRepository: string;
  themeMode: ThemeMode;
  defaultGraphMode: GraphDisplayMode;
  animationsEnabled: boolean;
}

export interface IStartupPayload {
  initialRepoPath: string;
  candidatePath: string;
  settings: IAppSettings;
}

export interface IScriptOutputEvent {
  text: string;
  isError: boolean;
}

export interface IScriptStatusEvent {
  running: boolean;
  statusText: string;
  exitCode: number;
  durationMs: number;
}

export type ActiveModalState =
  | { kind: "none" }
  | { kind: "settings" }
  | {
      kind: "createBranch";
      startPoint: string;
      startLabel: string;
      suggestedPrefix?: string;
    }
  | { kind: "renameBranch"; oldName: string }
  | {
      kind: "createTag";
      targetSha: string;
      shortSha: string;
      hasRemote: boolean;
    }
  | { kind: "mergeBranch"; sourceRef?: string }
  | { kind: "quickCommit" }
  | { kind: "stashSave"; untrackCount: number }
  | { kind: "addWorktree"; defaultParentDir: string }
  | { kind: "initRepo"; initialFolder: string }
  | { kind: "blame"; filePath: string; rev: string }
  | { kind: "interactiveRebase"; baseSha: string }
  | {
      kind: "confirmResetHard";
      targetSha: string;
      shortSha: string;
      subject: string;
    }
  | { kind: "confirmDeleteBranch"; branchName: string; isRemote?: boolean }
  | { kind: "confirmDeleteTag"; tagName: string; hasRemote: boolean }
  | {
      kind: "confirmDiscardFiles";
      trackedPaths: string[];
      untrackedPaths: string[];
      displayLabel: string;
    }
  | { kind: "confirmDropStash"; selector: string; summary: string };

export interface IToastNotice {
  id: string;
  title: string;
  detail?: string;
  tone: "success" | "error" | "info";
}
