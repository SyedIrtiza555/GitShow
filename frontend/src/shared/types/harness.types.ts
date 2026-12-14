export type UseCaseWorkspace = "code" | "specs" | "agents" | "runtime" | "vault";

// --- Use Case 4: Machine & Runtime (Packages + PATH Doctor) ---

export type PackageActionKind = "install" | "update" | "remove";

export interface IPackageItem {
  name: string;
  id: string;
  version: string;
  availableVersion?: string;
  manager: string;
  scope: string;
  category: string;
  location?: string;
  summary?: string;
  installed?: boolean;
}

export interface IManagerInfo {
  id: string;
  name: string;
  available: boolean;
  enabled: boolean;
  version: string;
  scope: string;
  binaryPath: string;
}

export interface IBackupEntry {
  name: string;
  sizeBytes: number;
  timestamp: string;
}

export interface IPackageSettings {
  schemaVersion: number;
  defaultScopeFilter: string;
  defaultCategoryFilter: string;
  confirmMutatingActions: boolean;
  dryRunMode: boolean;
  scanWingetApps: boolean;
  hideSystemRedistributables: boolean;
  wingetMaxItems: number;
  cacheStartupScan: boolean;
  logActionHistory: boolean;
  autoRefreshPath: boolean;
  maxBackups: number;
  pinnedPackages: string[];
  hiddenPackages: string[];
  enabledProviders: Record<string, boolean>;
}

export interface IPackageSnapshot {
  generatedAt: string;
  dataDir: string;
  settings: IPackageSettings;
  managers: IManagerInfo[];
  packages: IPackageItem[];
  discovery: IPackageItem[];
  history: string[];
  backups: IBackupEntry[];
}

export interface IPackageActionRequest {
  action: PackageActionKind;
  manager: string;
  id: string;
  name: string;
  location?: string;
}

export interface IPackageActionResult {
  ok: boolean;
  outcome: string;
  command: string;
  output: string;
  state?: IPackageSnapshot;
}

export interface IShadowedBinary {
  binary: string;
  activePath: string;
  shadowed: string[];
}

export interface IMissingBinDir {
  manager: string;
  expectedPath: string;
  toolCount: number;
}

export interface IPathDoctorReport {
  checkedAt: string;
  totalPathDirs: number;
  deadPathDirs: string[];
  duplicateDirs: string[];
  missingBinDirs: IMissingBinDir[];
  shadowedBins: IShadowedBinary[];
}

// --- Use Case 3: AI Harnesses (Agent Atlas + Zero-Token Junction Sync) ---

export interface ISpecItem {
  id: string;
  category: string;
  name: string;
  path: string;
  itemType: string;
  enabled: boolean;
  readOnly: boolean;
  isJunction: boolean;
  linkTarget?: string;
  sizeBytes: number;
  tokenEstimate: number;
  healthStatus: string;
  healthNote: string;
  summarySnippet: string;
}

export interface IDuplicateGroup {
  canonicalKey: string;
  category: string;
  count: number;
  paths: string[];
}

export interface IAgentProfile {
  agentId: string;
  displayName: string;
  badge: string;
  accentColor: string;
  primaryRoot: string;
  rootPaths: string[];
  installed: boolean;
  totalItems: number;
  totalTokens: number;
  bloatedCount: number;
  duplicateCount: number;
  junctionCount: number;
  counts: Record<string, number>;
  items: ISpecItem[];
  duplicateGroups: IDuplicateGroup[];
}

export interface IJunctionTargetResult {
  agentId: string;
  targetPath: string;
  status: string;
  backupPath?: string;
  message: string;
}

export interface IJunctionSyncResult {
  ok: boolean;
  sourceDir: string;
  skillName: string;
  dryRun: boolean;
  results: IJunctionTargetResult[];
  summary: string;
}

// --- Use Case 2: Context & Specs (Buff Low-Token Map & Context Packer) ---

export interface IBuffCoreItem {
  text: string;
  done: boolean;
}

export interface IBuffChunk {
  id: string;
  capability: string;
  mountedIn: string[];
  codeFiles: string[];
  missingFiles: string[];
  specAnchor: string;
  estTokens: number;
  repoTokens: number;
  savingsPercent: number;
}

export interface ILatNode {
  name: string;
  relPath: string;
  title: string;
  links: string[];
  summary: string;
  tokenEstimate: number;
}

export interface IBuffDoctorFinding {
  severity: "error" | "warning" | "info";
  category: "chunk" | "lat" | "state" | "profile";
  message: string;
  targetPath?: string;
}

export interface IBuffWorkspaceDetail {
  repoPath: string;
  projectName: string;
  hasBuff: boolean;
  hasLat: boolean;
  gate: string;
  track: string;
  branch: string;
  goal: string;
  activeSpecs: string[];
  nextGate: string;
  coreItems: IBuffCoreItem[];
  coreDone: number;
  coreTotal: number;
  safetyFloor: string[];
  cutList: string[];
  chunks: IBuffChunk[];
  stateRaw: string;
  mapRaw: string;
  archRaw: string;
  latNodes: ILatNode[];
  latAnchorCount: number;
  totalRepoFiles: number;
  totalRepoTokens: number;
  avgChunkTokens: number;
  avgSavingsPercent: number;
  findings: IBuffDoctorFinding[];
}

export interface IGlobalBuffProfile {
  buffHome: string;
  codingStylePath: string;
  codingStyle: string;
  codingHabitsPath: string;
  codingHabits: string;
}

// --- Phase 2: App-Wide assistant-ui + Buff Deep-Analyzer & Swarm Planner ---

export type AssistantProviderKind = "groq" | "openrouter" | "ollama" | "local";

export interface IAssistantConfig {
  provider: AssistantProviderKind;
  apiKey: string;
  baseUrl: string;
  model: string;
  swarmMode: boolean;
}

export interface IAssistantModelOption {
  id: string;
  label: string;
}

export interface IAssistantChatMessage {
  role: "user" | "assistant" | "system";
  content: string;
}

export interface IAssistantTurnRequest {
  repoPath: string;
  activeWorkspace: UseCaseWorkspace;
  activeSpecId: string;
  attachedSpecPath: string;
  prompt: string;
  messages: IAssistantChatMessage[];
  swarmPlan: boolean;
}

export interface ISwarmStageEvent {
  stageId: string;
  label: string;
  role: string;
  status: "running" | "done" | "skipped" | "error";
  tokensEst: number;
  summary: string;
}

export interface IHandoffPlan {
  title: string;
  gate: string;
  targetSpecs: string[];
  kept: string[];
  cut: string[];
  safetyFloor: string[];
  filesToRead: string[];
  mountedIn: string[];
  handoffPrompt: string;
}

export interface IAssistantTurnResponse {
  reply: string;
  modelUsed: string;
  provider: string;
  contextTokensEst: number;
  repoTokensEst: number;
  savingsPercent: number;
  stages: ISwarmStageEvent[];
  handoff?: IHandoffPlan;
}
