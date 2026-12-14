import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { conflictKeys } from "./conflictKeys";

export function useConflictDetailsQuery(
  repoPath: string,
  filePath: string | null,
) {
  return useQuery({
    queryKey: conflictKeys.detail(repoPath, filePath ?? ""),
    queryFn: () => gitClient.getConflictDetails(repoPath, filePath!),
    enabled: Boolean(repoPath && filePath),
    placeholderData: keepPreviousData,
  });
}
