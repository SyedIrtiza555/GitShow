export const repoKeys = {
  all: ["repository"] as const,
  startup: () => [...repoKeys.all, "startup"] as const,
  settings: () => [...repoKeys.all, "settings"] as const,
  snapshots: () => [...repoKeys.all, "snapshot"] as const,
  snapshot: (repoPath: string, depth: number) =>
    [...repoKeys.snapshots(), repoPath, depth] as const,
  fileHistory: (repoPath: string, filePath: string) =>
    [...repoKeys.all, "fileHistory", repoPath, filePath] as const,
} as const;
