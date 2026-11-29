export const inspectorKeys = {
  all: ["inspector"] as const,
  details: (repoPath: string, hash: string) =>
    [...inspectorKeys.all, "details", repoPath, hash] as const,
  diff: (repoPath: string, hash: string, isStash: boolean) =>
    [...inspectorKeys.all, "diff", repoPath, hash, isStash] as const,
  blame: (repoPath: string, rev: string, filePath: string) =>
    [...inspectorKeys.all, "blame", repoPath, rev, filePath] as const,
} as const;
