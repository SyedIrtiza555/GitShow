export const automationKeys = {
  all: ["automation"] as const,
  scripts: (repoPath: string) =>
    [...automationKeys.all, "scripts", repoPath] as const,
} as const;
