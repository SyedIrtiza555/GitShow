import { useQuery } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { stagingKeys } from "./stagingKeys";

export function useWorkingFileDiffQuery(
  repoPath: string,
  filePath: string | null,
  staged: boolean,
  isUntracked: boolean,
) {
  return useQuery({
    queryKey: stagingKeys.workingDiff(
      repoPath,
      filePath ?? "",
      staged,
      isUntracked,
    ),
    queryFn: () =>
      gitClient.getWorkingFileDiff(repoPath, filePath!, staged, isUntracked),
    enabled: Boolean(repoPath && filePath),
  });
}
