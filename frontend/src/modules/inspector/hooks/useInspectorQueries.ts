import { useQuery } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { inspectorKeys } from "./inspectorKeys";

export function useCommitDetailsQuery(
  repoPath: string,
  commitHash: string | null,
  isStash: boolean,
) {
  return useQuery({
    queryKey: inspectorKeys.details(repoPath, commitHash ?? ""),
    queryFn: () => gitClient.getCommitDetails(repoPath, commitHash!),
    enabled: Boolean(repoPath && commitHash && !isStash),
  });
}

export function useCommitDiffQuery(
  repoPath: string,
  commitHash: string | null,
  isStash: boolean,
  stashSelector: string,
) {
  return useQuery({
    queryKey: inspectorKeys.diff(repoPath, commitHash ?? "", isStash),
    queryFn: () =>
      isStash
        ? gitClient.getStashDiff(repoPath, stashSelector)
        : gitClient.getCommitDiff(repoPath, commitHash!),
    enabled: Boolean(repoPath && commitHash),
  });
}

export function useFileBlameQuery(
  repoPath: string,
  rev: string,
  filePath: string,
  enabled: boolean,
) {
  return useQuery({
    queryKey: inspectorKeys.blame(repoPath, rev, filePath),
    queryFn: () => gitClient.getFileBlame(repoPath, rev, filePath),
    enabled: Boolean(enabled && repoPath && filePath),
  });
}
