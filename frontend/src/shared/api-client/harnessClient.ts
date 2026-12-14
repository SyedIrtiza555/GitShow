import type {
  IAgentProfile,
  IAssistantConfig,
  IAssistantModelOption,
  IAssistantTurnRequest,
  IAssistantTurnResponse,
  IBuffWorkspaceDetail,
  IGlobalBuffProfile,
  IJunctionSyncResult,
  IPackageActionRequest,
  IPackageActionResult,
  IPackageItem,
  IPackageSettings,
  IPackageSnapshot,
  IPathDoctorReport,
  ISwarmStageEvent,
} from "@/shared/types/harness.types";

interface IHarnessWailsBindings {
  // Packages
  GetPackageState(rescan: boolean): Promise<IPackageSnapshot>;
  SavePackageSettings(next: IPackageSettings): Promise<IPackageSnapshot>;
  ResetPackageSettings(): Promise<IPackageSnapshot>;
  RestorePackageBackup(backupName: string): Promise<IPackageSnapshot>;
  RefreshSystemPath(): Promise<IPackageSnapshot>;
  RunPackageAction(req: IPackageActionRequest): Promise<IPackageActionResult>;
  CancelPackageAction(): Promise<boolean>;
  RunPathDoctor(): Promise<IPathDoctorReport>;
  SearchPackages(query: string, manager: string): Promise<IPackageItem[]>;

  // Agents
  ScanAgents(): Promise<IAgentProfile[]>;
  ReadAgentSpecFile(path: string): Promise<string>;
  WriteAgentSpecFile(
    path: string,
    content: string,
    createBackup: boolean,
    allowProtected: boolean,
  ): Promise<string>;
  ToggleAgentSpecItem(path: string): Promise<string>;
  SyncSkillJunction(
    sourcePath: string,
    skillName: string,
    targetAgentIDs: string[],
    dryRun: boolean,
  ): Promise<IJunctionSyncResult>;
  CollectAgentContextBundle(
    agentID: string,
    maxCharsPerFile: number,
  ): Promise<string>;

  // Buff Map
  ScanBuffWorkspace(repoPath: string): Promise<IBuffWorkspaceDetail>;
  InitBuffWorkspace(
    repoPath: string,
    projectName: string,
    goal: string,
  ): Promise<IBuffWorkspaceDetail>;
  SaveBuffWorkspaceFile(
    repoPath: string,
    relPath: string,
    content: string,
  ): Promise<string>;
  BuildBuffContextPack(repoPath: string, specID: string): Promise<string>;
  GetGlobalBuffProfile(): Promise<IGlobalBuffProfile>;
  SaveGlobalBuffProfile(fileName: string, content: string): Promise<string>;

  // Assistant & Buff Swarm Planner
  GetAssistantConfig(): Promise<IAssistantConfig>;
  SaveAssistantConfig(next: IAssistantConfig): Promise<IAssistantConfig>;
  FetchAssistantModels(): Promise<IAssistantModelOption[]>;
  RunAssistantTurn(req: IAssistantTurnRequest): Promise<IAssistantTurnResponse>;
  CancelAssistantTurn(): Promise<boolean>;
}

function getApp(): IHarnessWailsBindings | null {
  const w = window as unknown as {
    go?: { main?: { App?: IHarnessWailsBindings } };
  };
  return w.go?.main?.App ?? null;
}

function getRuntime() {
  const w = window as unknown as {
    runtime?: {
      EventsOn?: (
        name: string,
        cb: (...args: unknown[]) => void,
      ) => (() => void) | void;
      EventsOff?: (name: string) => void;
    };
  };
  return w.runtime ?? null;
}

export function packageIdentity(pkg: { manager: string; id: string }): string {
  return `${pkg.manager.toLowerCase()}::${pkg.id.toLowerCase()}`;
}

export const harnessClient = {
  // --- Packages & PATH Doctor ---
  async getPackageState(rescan = false): Promise<IPackageSnapshot> {
    const app = getApp();
    if (app) return app.GetPackageState(rescan);
    return {
      generatedAt: new Date().toISOString().slice(0, 19).replace("T", " "),
      dataDir: "./data/packages",
      settings: {
        schemaVersion: 4,
        defaultScopeFilter: "ALL",
        defaultCategoryFilter: "ALL",
        confirmMutatingActions: true,
        dryRunMode: false,
        scanWingetApps: true,
        hideSystemRedistributables: true,
        wingetMaxItems: 120,
        cacheStartupScan: true,
        logActionHistory: true,
        autoRefreshPath: true,
        maxBackups: 5,
        pinnedPackages: [],
        hiddenPackages: [],
        enabledProviders: { system: true, winget: true, npm: true, uv: true },
      },
      managers: [],
      packages: [],
      discovery: [],
      history: [],
      backups: [],
    };
  },

  async savePackageSettings(
    next: IPackageSettings,
  ): Promise<IPackageSnapshot> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.SavePackageSettings(next);
  },

  async resetPackageSettings(): Promise<IPackageSnapshot> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.ResetPackageSettings();
  },

  async restorePackageBackup(backupName: string): Promise<IPackageSnapshot> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.RestorePackageBackup(backupName);
  },

  async refreshSystemPath(): Promise<IPackageSnapshot> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.RefreshSystemPath();
  },

  async runPackageAction(
    req: IPackageActionRequest,
  ): Promise<IPackageActionResult> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.RunPackageAction(req);
  },

  async cancelPackageAction(): Promise<boolean> {
    const app = getApp();
    if (!app) return false;
    return app.CancelPackageAction();
  },

  async runPathDoctor(): Promise<IPathDoctorReport> {
    const app = getApp();
    if (app) return app.RunPathDoctor();
    return {
      checkedAt: "preview",
      totalPathDirs: 0,
      deadPathDirs: [],
      duplicateDirs: [],
      missingBinDirs: [],
      shadowedBins: [],
    };
  },

  async searchPackages(
    query: string,
    manager: string,
  ): Promise<IPackageItem[]> {
    const app = getApp();
    if (!app) return [];
    return app.SearchPackages(query, manager);
  },

  onPackageOutput(cb: (chunk: string) => void): () => void {
    const rt = getRuntime();
    if (!rt?.EventsOn) return () => {};
    const off = rt.EventsOn("package:output", (...args: unknown[]) => {
      if (typeof args[0] === "string") cb(args[0]);
    });
    return () => {
      if (typeof off === "function") off();
      else rt.EventsOff?.("package:output");
    };
  },

  // --- Agents & Zero-Token Junction Sync ---
  async scanAgents(): Promise<IAgentProfile[]> {
    const app = getApp();
    if (!app) return [];
    return app.ScanAgents();
  },

  async readAgentSpecFile(path: string): Promise<string> {
    const app = getApp();
    if (!app) return "";
    return app.ReadAgentSpecFile(path);
  },

  async writeAgentSpecFile(
    path: string,
    content: string,
    createBackup = true,
    allowProtected = false,
  ): Promise<string> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.WriteAgentSpecFile(path, content, createBackup, allowProtected);
  },

  async toggleAgentSpecItem(path: string): Promise<string> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.ToggleAgentSpecItem(path);
  },

  async syncSkillJunction(
    sourcePath: string,
    skillName: string,
    targetAgentIDs: string[],
    dryRun: boolean,
  ): Promise<IJunctionSyncResult> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.SyncSkillJunction(sourcePath, skillName, targetAgentIDs, dryRun);
  },

  async collectAgentContextBundle(
    agentID: string,
    maxCharsPerFile = 1800,
  ): Promise<string> {
    const app = getApp();
    if (!app) return "";
    return app.CollectAgentContextBundle(agentID, maxCharsPerFile);
  },

  // --- Buff Low-Token Map & Context Packer ---
  async scanBuffWorkspace(repoPath: string): Promise<IBuffWorkspaceDetail> {
    const app = getApp();
    if (!app) {
      return {
        repoPath,
        projectName: repoPath.split(/[\\/]/).pop() || "Workspace",
        hasBuff: false,
        hasLat: false,
        gate: "UNMAPPED",
        track: "-",
        branch: "-",
        goal: "",
        activeSpecs: [],
        nextGate: "INIT",
        coreItems: [],
        coreDone: 0,
        coreTotal: 0,
        safetyFloor: [],
        cutList: [],
        chunks: [],
        stateRaw: "",
        mapRaw: "",
        archRaw: "",
        latNodes: [],
        latAnchorCount: 0,
        totalRepoFiles: 0,
        totalRepoTokens: 0,
        avgChunkTokens: 0,
        avgSavingsPercent: 0,
        findings: [],
      };
    }
    return app.ScanBuffWorkspace(repoPath);
  },

  async initBuffWorkspace(
    repoPath: string,
    projectName: string,
    goal: string,
  ): Promise<IBuffWorkspaceDetail> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.InitBuffWorkspace(repoPath, projectName, goal);
  },

  async saveBuffWorkspaceFile(
    repoPath: string,
    relPath: string,
    content: string,
  ): Promise<string> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.SaveBuffWorkspaceFile(repoPath, relPath, content);
  },

  async buildBuffContextPack(
    repoPath: string,
    specID: string,
  ): Promise<string> {
    const app = getApp();
    if (!app) return "";
    return app.BuildBuffContextPack(repoPath, specID);
  },

  async getGlobalBuffProfile(): Promise<IGlobalBuffProfile> {
    const app = getApp();
    if (!app) {
      return {
        buffHome: "~/.buff",
        codingStylePath: "~/.buff/coding-style.md",
        codingStyle: "",
        codingHabitsPath: "~/.buff/coding-habits.md",
        codingHabits: "",
      };
    }
    return app.GetGlobalBuffProfile();
  },

  async saveGlobalBuffProfile(
    fileName: string,
    content: string,
  ): Promise<string> {
    const app = getApp();
    if (!app) throw new Error("Wails backend unavailable");
    return app.SaveGlobalBuffProfile(fileName, content);
  },

  // --- Assistant & Buff Swarm Planner ---
  async getAssistantConfig(): Promise<IAssistantConfig> {
    const app = getApp();
    if (app) return app.GetAssistantConfig();
    return {
      provider: "local",
      apiKey: "",
      baseUrl: "",
      model: "buff-local-deterministic",
      swarmMode: true,
    };
  },

  async saveAssistantConfig(next: IAssistantConfig): Promise<IAssistantConfig> {
    const app = getApp();
    if (!app) return next;
    return app.SaveAssistantConfig(next);
  },

  async fetchAssistantModels(): Promise<IAssistantModelOption[]> {
    const app = getApp();
    if (!app) {
      return [
        {
          id: "buff-local-deterministic",
          label: "Buff Local Deterministic (0 Tokens)",
        },
      ];
    }
    return app.FetchAssistantModels();
  },

  async runAssistantTurn(
    req: IAssistantTurnRequest,
  ): Promise<IAssistantTurnResponse> {
    const app = getApp();
    if (!app) {
      return {
        reply:
          "Browser preview mode — run the Wails desktop binary for live local Buff & Swarm execution.",
        modelUsed: "preview",
        provider: "local",
        contextTokensEst: 0,
        repoTokensEst: 0,
        savingsPercent: 95,
        stages: [],
      };
    }
    return app.RunAssistantTurn(req);
  },

  async cancelAssistantTurn(): Promise<boolean> {
    const app = getApp();
    if (!app) return false;
    return app.CancelAssistantTurn();
  },

  onAssistantStage(cb: (ev: ISwarmStageEvent) => void): () => void {
    const rt = getRuntime();
    if (!rt?.EventsOn) return () => {};
    const off = rt.EventsOn("assistant:stage", (...args: unknown[]) => {
      if (args[0] && typeof args[0] === "object") {
        cb(args[0] as ISwarmStageEvent);
      }
    });
    return () => {
      if (typeof off === "function") off();
      else rt.EventsOff?.("assistant:stage");
    };
  },
};
