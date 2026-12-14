import type {
  DockSection,
  IAppSettings,
  ICommandLogEntry,
  ICommitDetails,
  IDiffLineItem,
  IRepoScript,
  IRepoSnapshot,
  IScriptOutputEvent,
  IStartupPayload,
  IWorkingFileDiff,
  ThemeMode,
} from "@/shared/types/git.types";

const GLOBAL_UI_KEY = "gitshow:v4:ui-global:v1";
const REPO_UI_KEY = "gitshow:v4:ui-repos:v1";
const STARTUP_CACHE_KEY = "gitshow:v4:app-startup:v1";
const SNAPSHOTS_CACHE_KEY = "gitshow:v4:app-snapshots:v1";
const SCRIPTS_CACHE_KEY = "gitshow:v4:app-scripts:v1";

const MAX_REPO_UI_ENTRIES = 12;
const MAX_PERSISTED_SNAPSHOTS = 6;
const MAX_PERSISTED_COMMITS_PER_SNAPSHOT = 120;
const MAX_PERSISTED_SCRIPT_LINES = 120;
const MAX_PERSISTED_COMMAND_LOG = 60;
const MAX_MEMORY_DIFFS = 36;

export interface IGlobalUiCache {
  activeRepoPath: string;
  candidatePath: string;
  commitDepth: number;
  themeMode: ThemeMode;
  animationsEnabled: boolean;
  isSidebarOpen: boolean;
  inspectorTab: "overview" | "diff";
  showWorktreesSection: boolean;
  commandLog: ICommandLogEntry[];
}

export interface IPerRepoUiCache {
  activeDock: DockSection;
  selectedCommitHash: string | null;
  selectedBranchFilter: string | null;
  searchQuery: string;
  branchFilter: string;
  selectedFilePath: string | null;
  diffScope: "unstaged" | "staged";
  commitMessage: string;
  amendCommit: boolean;
  scriptLines: IScriptOutputEvent[];
  scriptStatusText: string;
  updatedAt: number;
}

interface ICachedSnapshotEntry {
  repoKey: string;
  depth: number;
  snapshot: IRepoSnapshot;
  updatedAt: number;
}

interface ICachedStartupBundle {
  startup?: IStartupPayload;
  settings?: IAppSettings;
  updatedAt: number;
}

interface ICachedScriptsEntry {
  repoKey: string;
  scripts: IRepoScript[];
  updatedAt: number;
}

interface IStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const memoryFallbackMap = new Map<string, string>();
const memoryFallbackStorage: IStorageLike = {
  getItem: (key) => memoryFallbackMap.get(key) ?? null,
  setItem: (key, value) => {
    memoryFallbackMap.set(key, value);
  },
  removeItem: (key) => {
    memoryFallbackMap.delete(key);
  },
};

function getStorage(): IStorageLike {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Fall back to memory map in sandboxed/headless contexts
  }
  return memoryFallbackStorage;
}

export function normalizeRepoKey(repoPath: string): string {
  const clean = repoPath.trim().replace(/\\/g, "/").replace(/\/+$/, "");
  return /^[a-zA-Z]:/.test(clean) ? clean.toLowerCase() : clean;
}

function safeReadJson<T>(key: string): T | null {
  try {
    const raw = getStorage().getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function safeWriteJson(key: string, value: unknown): boolean {
  const storage = getStorage();
  try {
    storage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    // If localStorage quota is tight, evict bulky snapshot cache first and retry once
    if (key !== SNAPSHOTS_CACHE_KEY) {
      try {
        storage.removeItem(SNAPSHOTS_CACHE_KEY);
        storage.setItem(key, JSON.stringify(value));
        return true;
      } catch {
        return false;
      }
    }
    return false;
  }
}

// High-speed session memory caches (unbounded commit count within LRU cap)
const memorySnapshots = new Map<string, ICachedSnapshotEntry>();
const memoryCommitDetails = new Map<
  string,
  { data: ICommitDetails; updatedAt: number }
>();
const memoryCommitDiffs = new Map<
  string,
  { data: IDiffLineItem[]; updatedAt: number }
>();
const memoryWorkingDiffs = new Map<
  string,
  { data: IWorkingFileDiff; updatedAt: number }
>();

function setBoundedMap<V>(map: Map<string, V>, key: string, value: V, max: number) {
  if (map.has(key)) {
    map.delete(key);
  }
  map.set(key, value);
  while (map.size > max) {
    const oldestKey = map.keys().next().value;
    if (oldestKey === undefined) break;
    map.delete(oldestKey);
  }
}

function compactSnapshotForDisk(snapshot: IRepoSnapshot): IRepoSnapshot {
  if (snapshot.commits.length <= MAX_PERSISTED_COMMITS_PER_SNAPSHOT) {
    return snapshot;
  }
  return {
    ...snapshot,
    commits: snapshot.commits.slice(0, MAX_PERSISTED_COMMITS_PER_SNAPSHOT),
  };
}

export const DEFAULT_PER_REPO_UI: Omit<IPerRepoUiCache, "updatedAt"> = {
  activeDock: "graph",
  selectedCommitHash: null,
  selectedBranchFilter: null,
  searchQuery: "",
  branchFilter: "",
  selectedFilePath: null,
  diffScope: "unstaged",
  commitMessage: "",
  amendCommit: false,
  scriptLines: [],
  scriptStatusText: "Idle",
};

export const stateCache = {
  // --- Global UI State ---
  loadGlobalUi(): Partial<IGlobalUiCache> {
    return safeReadJson<Partial<IGlobalUiCache>>(GLOBAL_UI_KEY) ?? {};
  },

  saveGlobalUi(patch: Partial<IGlobalUiCache>): void {
    const prev = this.loadGlobalUi();
    const merged: Partial<IGlobalUiCache> = {
      ...prev,
      ...patch,
    };
    if (merged.commandLog) {
      merged.commandLog = merged.commandLog.slice(0, MAX_PERSISTED_COMMAND_LOG);
    }
    safeWriteJson(GLOBAL_UI_KEY, merged);
  },

  // --- Per-Repository UI State ---
  loadRepoUi(repoPath: string): IPerRepoUiCache {
    const key = normalizeRepoKey(repoPath);
    if (!key) {
      return { ...DEFAULT_PER_REPO_UI, updatedAt: 0 };
    }
    const map = safeReadJson<Record<string, IPerRepoUiCache>>(REPO_UI_KEY) ?? {};
    const found = map[key];
    if (!found) {
      return { ...DEFAULT_PER_REPO_UI, updatedAt: 0 };
    }
    return {
      ...DEFAULT_PER_REPO_UI,
      ...found,
      // Never cold-restore into an orphaned conflicts tab; AppShell promotes if needed
      activeDock:
        found.activeDock === "conflicts" ? "graph" : found.activeDock,
      scriptLines: Array.isArray(found.scriptLines)
        ? found.scriptLines.slice(-MAX_PERSISTED_SCRIPT_LINES)
        : [],
    };
  },

  saveRepoUi(repoPath: string, patch: Partial<Omit<IPerRepoUiCache, "updatedAt">>): void {
    const key = normalizeRepoKey(repoPath);
    if (!key) return;

    const map = safeReadJson<Record<string, IPerRepoUiCache>>(REPO_UI_KEY) ?? {};
    const existing = map[key] ?? { ...DEFAULT_PER_REPO_UI, updatedAt: 0 };
    const nextEntry: IPerRepoUiCache = {
      ...existing,
      ...patch,
      scriptLines: (patch.scriptLines ?? existing.scriptLines ?? []).slice(
        -MAX_PERSISTED_SCRIPT_LINES,
      ),
      updatedAt: Date.now(),
    };
    map[key] = nextEntry;

    // Trim LRU beyond MAX_REPO_UI_ENTRIES
    const entries = Object.entries(map).sort(
      (a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0),
    );
    const trimmed: Record<string, IPerRepoUiCache> = {};
    for (const [k, v] of entries.slice(0, MAX_REPO_UI_ENTRIES)) {
      trimmed[k] = v;
    }
    safeWriteJson(REPO_UI_KEY, trimmed);
  },

  // --- Startup & App Settings Cache ---
  getStartupPayload(): { data: IStartupPayload; updatedAt: number } | null {
    const bundle = safeReadJson<ICachedStartupBundle>(STARTUP_CACHE_KEY);
    if (!bundle?.startup) return null;
    return { data: bundle.startup, updatedAt: bundle.updatedAt || 0 };
  },

  setStartupPayload(startup: IStartupPayload): void {
    const prev = safeReadJson<ICachedStartupBundle>(STARTUP_CACHE_KEY) ?? {
      updatedAt: 0,
    };
    safeWriteJson(STARTUP_CACHE_KEY, {
      ...prev,
      startup,
      settings: startup.settings ?? prev.settings,
      updatedAt: Date.now(),
    });
  },

  getSettings(): { data: IAppSettings; updatedAt: number } | null {
    const bundle = safeReadJson<ICachedStartupBundle>(STARTUP_CACHE_KEY);
    const settings = bundle?.settings ?? bundle?.startup?.settings;
    if (!settings) return null;
    return { data: settings, updatedAt: bundle?.updatedAt || 0 };
  },

  setSettings(settings: IAppSettings): void {
    const prev = safeReadJson<ICachedStartupBundle>(STARTUP_CACHE_KEY) ?? {
      updatedAt: 0,
    };
    safeWriteJson(STARTUP_CACHE_KEY, {
      ...prev,
      settings,
      startup: prev.startup ? { ...prev.startup, settings } : undefined,
      updatedAt: Date.now(),
    });
  },

  // --- Repository Snapshot Cache (Memory + Disk LRU) ---
  getRepoSnapshot(
    repoPath: string,
    depth?: number,
  ): { snapshot: IRepoSnapshot; depth: number; updatedAt: number } | null {
    const repoKey = normalizeRepoKey(repoPath);
    if (!repoKey) return null;

    if (depth !== undefined) {
      const exactMem = memorySnapshots.get(`${repoKey}::${depth}`);
      if (exactMem) return exactMem;
    }

    // Check any depth in memory for instant placeholder fallback
    let newestMem: ICachedSnapshotEntry | null = null;
    for (const entry of memorySnapshots.values()) {
      if (entry.repoKey === repoKey) {
        if (!newestMem || entry.updatedAt > newestMem.updatedAt) {
          newestMem = entry;
        }
      }
    }
    if (newestMem && (depth === undefined || newestMem.depth === depth)) {
      return newestMem;
    }

    const diskList =
      safeReadJson<ICachedSnapshotEntry[]>(SNAPSHOTS_CACHE_KEY) ?? [];
    const exactDisk =
      depth !== undefined
        ? diskList.find((e) => e.repoKey === repoKey && e.depth === depth)
        : undefined;
    if (exactDisk) {
      memorySnapshots.set(`${repoKey}::${exactDisk.depth}`, exactDisk);
      return exactDisk;
    }

    if (newestMem) return newestMem;

    const anyDisk = diskList.find((e) => e.repoKey === repoKey) ?? null;
    if (anyDisk) {
      memorySnapshots.set(`${repoKey}::${anyDisk.depth}`, anyDisk);
    }
    return anyDisk;
  },

  setRepoSnapshot(repoPath: string, depth: number, snapshot: IRepoSnapshot): void {
    const repoKey = normalizeRepoKey(repoPath);
    if (!repoKey) return;
    const now = Date.now();

    const memEntry: ICachedSnapshotEntry = {
      repoKey,
      depth,
      snapshot,
      updatedAt: now,
    };
    setBoundedMap(memorySnapshots, `${repoKey}::${depth}`, memEntry, 16);

    const diskList =
      safeReadJson<ICachedSnapshotEntry[]>(SNAPSHOTS_CACHE_KEY) ?? [];
    const filtered = diskList.filter((e) => e.repoKey !== repoKey);
    const diskEntry: ICachedSnapshotEntry = {
      repoKey,
      depth,
      snapshot: compactSnapshotForDisk(snapshot),
      updatedAt: now,
    };
    const nextList = [diskEntry, ...filtered].slice(0, MAX_PERSISTED_SNAPSHOTS);
    if (!safeWriteJson(SNAPSHOTS_CACHE_KEY, nextList) && nextList.length > 1) {
      // Retry keeping only the active repository snapshot if storage is tight
      safeWriteJson(SNAPSHOTS_CACHE_KEY, [diskEntry]);
    }
  },

  // --- Commit Details, Commit Diffs, Working Diffs & Repo Scripts ---
  getCommitDetails(
    repoPath: string,
    commitHash: string,
  ): { data: ICommitDetails; updatedAt: number } | null {
    if (!repoPath || !commitHash) return null;
    return (
      memoryCommitDetails.get(`${normalizeRepoKey(repoPath)}::${commitHash}`) ??
      null
    );
  },

  setCommitDetails(
    repoPath: string,
    commitHash: string,
    data: ICommitDetails,
  ): void {
    if (!repoPath || !commitHash) return;
    setBoundedMap(
      memoryCommitDetails,
      `${normalizeRepoKey(repoPath)}::${commitHash}`,
      { data, updatedAt: Date.now() },
      MAX_MEMORY_DIFFS,
    );
  },

  getCommitDiff(
    repoPath: string,
    commitHash: string,
    isStash: boolean,
  ): { data: IDiffLineItem[]; updatedAt: number } | null {
    if (!repoPath || !commitHash) return null;
    return (
      memoryCommitDiffs.get(
        `${normalizeRepoKey(repoPath)}::${commitHash}::${isStash ? "s" : "c"}`,
      ) ?? null
    );
  },

  setCommitDiff(
    repoPath: string,
    commitHash: string,
    isStash: boolean,
    data: IDiffLineItem[],
  ): void {
    if (!repoPath || !commitHash) return;
    setBoundedMap(
      memoryCommitDiffs,
      `${normalizeRepoKey(repoPath)}::${commitHash}::${isStash ? "s" : "c"}`,
      { data, updatedAt: Date.now() },
      MAX_MEMORY_DIFFS,
    );
  },

  getWorkingDiff(
    repoPath: string,
    filePath: string,
    staged: boolean,
  ): { data: IWorkingFileDiff; updatedAt: number } | null {
    if (!repoPath || !filePath) return null;
    return (
      memoryWorkingDiffs.get(
        `${normalizeRepoKey(repoPath)}::${filePath}::${staged ? "staged" : "unstaged"}`,
      ) ?? null
    );
  },

  setWorkingDiff(
    repoPath: string,
    filePath: string,
    staged: boolean,
    data: IWorkingFileDiff,
  ): void {
    if (!repoPath || !filePath) return;
    setBoundedMap(
      memoryWorkingDiffs,
      `${normalizeRepoKey(repoPath)}::${filePath}::${staged ? "staged" : "unstaged"}`,
      { data, updatedAt: Date.now() },
      MAX_MEMORY_DIFFS,
    );
  },

  getRepoScripts(
    repoPath: string,
  ): { data: IRepoScript[]; updatedAt: number } | null {
    const repoKey = normalizeRepoKey(repoPath);
    if (!repoKey) return null;
    const list = safeReadJson<ICachedScriptsEntry[]>(SCRIPTS_CACHE_KEY) ?? [];
    const found = list.find((e) => e.repoKey === repoKey);
    if (!found) return null;
    return { data: found.scripts, updatedAt: found.updatedAt };
  },

  setRepoScripts(repoPath: string, scripts: IRepoScript[]): void {
    const repoKey = normalizeRepoKey(repoPath);
    if (!repoKey) return;
    const list = safeReadJson<ICachedScriptsEntry[]>(SCRIPTS_CACHE_KEY) ?? [];
    const filtered = list.filter((e) => e.repoKey !== repoKey);
    safeWriteJson(
      SCRIPTS_CACHE_KEY,
      [
        { repoKey, scripts, updatedAt: Date.now() },
        ...filtered,
      ].slice(0, MAX_REPO_UI_ENTRIES),
    );
  },

  clearAll(): void {
    memorySnapshots.clear();
    memoryCommitDetails.clear();
    memoryCommitDiffs.clear();
    memoryWorkingDiffs.clear();
    memoryFallbackMap.clear();
    const storage = getStorage();
    for (const k of [
      GLOBAL_UI_KEY,
      REPO_UI_KEY,
      STARTUP_CACHE_KEY,
      SNAPSHOTS_CACHE_KEY,
      SCRIPTS_CACHE_KEY,
    ]) {
      try {
        storage.removeItem(k);
      } catch {
        // ignore
      }
    }
  },
};
