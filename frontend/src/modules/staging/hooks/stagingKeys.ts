export const stagingKeys = {
  all: ["staging"] as const,
  workingDiff: (
    repoPath: string,
    filePath: string,
    staged: boolean,
    isUntracked: boolean,
  ) =>
    [...stagingKeys.all, "diff", repoPath, filePath, staged, isUntracked] as const,
} as const;
