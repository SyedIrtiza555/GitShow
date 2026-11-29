export const conflictKeys = {
  all: ["conflicts"] as const,
  detail: (repoPath: string, filePath: string) =>
    [...conflictKeys.all, repoPath, filePath] as const,
} as const;
