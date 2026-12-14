import { type QueryClient, useQuery } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { stateCache } from "@/shared/cache/stateCache";
import type { ICommitNode } from "@/shared/types/git.types";
import { inspectorKeys } from "./inspectorKeys";

export function useCommitDetailsQuery(
  repoPath: string,
  commitHash: string | null,
  isStash: boolean,
) {
  const cached =
    repoPath && commitHash && !isStash
      ? stateCache.getCommitDetails(repoPath, commitHash)
      : null;

  return useQuery({
    queryKey: inspectorKeys.details(repoPath, commitHash ?? ""),
    queryFn: async () => {
      const details = await gitClient.getCommitDetails(repoPath, commitHash!);
      stateCache.setCommitDetails(repoPath, commitHash!, details);
      return details;
    },
    enabled: Boolean(repoPath && commitHash && !isStash),
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.updatedAt,
    staleTime: 5 * 60_000,
  });
}

export function useCommitDiffQuery(
  repoPath: string,
  commitHash: string | null,
  isStash: boolean,
  stashSelector: string,
) {
  const cached =
    repoPath && commitHash
      ? stateCache.getCommitDiff(repoPath, commitHash, isStash)
      : null;

  return useQuery({
    queryKey: inspectorKeys.diff(repoPath, commitHash ?? "", isStash),
    queryFn: async () => {
      const diff = isStash
        ? await gitClient.getStashDiff(repoPath, stashSelector)
        : await gitClient.getCommitDiff(repoPath, commitHash!);
      stateCache.setCommitDiff(repoPath, commitHash!, isStash, diff);
      return diff;
    },
    enabled: Boolean(repoPath && commitHash),
    initialData: cached?.data,
    initialDataUpdatedAt: cached?.updatedAt,
    staleTime: 5 * 60_000,
  });
}

export function prefetchCommitInspection(
  qc: QueryClient,
  repoPath: string,
  commit: ICommitNode | null,
): void {
  if (!repoPath || !commit) return;

  if (!commit.isStash) {
    void qc.prefetchQuery({
      queryKey: inspectorKeys.details(repoPath, commit.hash),
      queryFn: async () => {
        const details = await gitClient.getCommitDetails(repoPath, commit.hash);
        stateCache.setCommitDetails(repoPath, commit.hash, details);
        return details;
      },
      staleTime: 5 * 60_000,
    });
  }

  void qc.prefetchQuery({
    queryKey: inspectorKeys.diff(repoPath, commit.hash, commit.isStash),
    queryFn: async () => {
      const diff = commit.isStash
        ? await gitClient.getStashDiff(repoPath, commit.stashSelector)
        : await gitClient.getCommitDiff(repoPath, commit.hash);
      stateCache.setCommitDiff(repoPath, commit.hash, commit.isStash, diff);
      return diff;
    },
    staleTime: 5 * 60_000,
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
    staleTime: 5 * 60_000,
  });
}
