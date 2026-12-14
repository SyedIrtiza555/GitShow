import { type QueryClient, useQuery } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { stateCache } from "@/shared/cache/stateCache";
import type { IChangedFileEntry, IWorkingFileDiff } from "@/shared/types/git.types";
import { stagingKeys } from "./stagingKeys";

export function useWorkingFileDiffQuery(
  repoPath: string,
  filePath: string | null,
  staged: boolean,
  isUntracked: boolean,
) {
  const cached =
    repoPath && filePath
      ? stateCache.getWorkingDiff(repoPath, filePath, staged)
      : null;

  return useQuery({
    queryKey: stagingKeys.workingDiff(
      repoPath,
      filePath ?? "",
      staged,
      isUntracked,
    ),
    queryFn: async () => {
      const diff = await gitClient.getWorkingFileDiff(
        repoPath,
        filePath!,
        staged,
        isUntracked,
      );
      stateCache.setWorkingDiff(repoPath, filePath!, staged, diff);
      return diff;
    },
    enabled: Boolean(repoPath && filePath),
    initialData: cached?.data,
    // Revalidate working tree diff every time it is stale while showing cached hunks immediately
    initialDataUpdatedAt: cached ? cached.updatedAt : undefined,
    placeholderData: (prevData: IWorkingFileDiff | undefined) => {
      if (prevData && filePath && prevData.filePath === filePath) {
        return prevData;
      }
      return undefined;
    },
  });
}

export function prefetchWorkingFileDiffs(
  qc: QueryClient,
  repoPath: string,
  files: IChangedFileEntry[],
): void {
  if (!repoPath || files.length === 0) return;
  for (const f of files.slice(0, 4)) {
    const staged = !f.hasUnstaged && f.hasStaged;
    void qc.prefetchQuery({
      queryKey: stagingKeys.workingDiff(
        repoPath,
        f.rawPath,
        staged,
        f.isUntracked,
      ),
      queryFn: async () => {
        const diff = await gitClient.getWorkingFileDiff(
          repoPath,
          f.rawPath,
          staged,
          f.isUntracked,
        );
        stateCache.setWorkingDiff(repoPath, f.rawPath, staged, diff);
        return diff;
      },
      staleTime: 8_000,
    });
  }
}
