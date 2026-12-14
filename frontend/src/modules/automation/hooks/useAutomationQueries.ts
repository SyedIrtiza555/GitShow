import { useQuery } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { stateCache } from "@/shared/cache/stateCache";
import { automationKeys } from "./automationKeys";

export function useRepoScriptsQuery(repoPath: string) {
  const cached = repoPath ? stateCache.getRepoScripts(repoPath) : null;

  return useQuery({
    queryKey: automationKeys.scripts(repoPath),
    queryFn: async () => {
      const scripts = await gitClient.detectRepoScripts(repoPath);
      stateCache.setRepoScripts(repoPath, scripts);
      return scripts;
    },
    enabled: Boolean(repoPath),
    initialData: cached?.data,
    initialDataUpdatedAt: cached ? 1 : undefined,
    staleTime: 60_000,
  });
}
