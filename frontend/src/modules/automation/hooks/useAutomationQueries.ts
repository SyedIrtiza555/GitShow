import { useQuery } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { automationKeys } from "./automationKeys";

export function useRepoScriptsQuery(repoPath: string) {
  return useQuery({
    queryKey: automationKeys.scripts(repoPath),
    queryFn: () => gitClient.detectRepoScripts(repoPath),
    enabled: Boolean(repoPath),
  });
}
