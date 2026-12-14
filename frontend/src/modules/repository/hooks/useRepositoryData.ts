import {
  keepPreviousData,
  type QueryClient,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { normalizeRepoKey, stateCache } from "@/shared/cache/stateCache";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IBranchHealthItem, IRepoSnapshot } from "@/shared/types/git.types";
import { repoKeys } from "./repoKeys";

export function useStartupPayload() {
  const cached = stateCache.getStartupPayload();
  return useQuery({
    queryKey: repoKeys.startup(),
    queryFn: async () => {
      const payload = await gitClient.getStartupPayload();
      stateCache.setStartupPayload(payload);
      return payload;
    },
    initialData: cached?.data,
    // Force one background reconciliation on launch even when initialData is present
    initialDataUpdatedAt: cached ? 1 : undefined,
    staleTime: 60_000,
  });
}

export function useAppSettings() {
  const cached = stateCache.getSettings();
  return useQuery({
    queryKey: repoKeys.settings(),
    queryFn: async () => {
      const settings = await gitClient.getSettings();
      stateCache.setSettings(settings);
      return settings;
    },
    initialData: cached?.data,
    initialDataUpdatedAt: cached ? 1 : undefined,
    staleTime: 30_000,
  });
}

export function useRepoSnapshot(repoPath: string, depth: number) {
  const exactCached = repoPath
    ? stateCache.getRepoSnapshot(repoPath, depth)
    : null;
  const hasExactMatch = Boolean(exactCached && exactCached.depth === depth);

  return useQuery({
    queryKey: repoKeys.snapshot(repoPath, depth),
    queryFn: async () => {
      const snap = await gitClient.openRepository(repoPath, depth);
      stateCache.setRepoSnapshot(repoPath, depth, snap);
      return snap;
    },
    enabled: Boolean(repoPath),
    initialData: hasExactMatch ? exactCached?.snapshot : undefined,
    // Mark cached disk snapshot slightly stale so UI paints in 0ms AND refreshes silently
    initialDataUpdatedAt: hasExactMatch ? 1 : undefined,
    placeholderData: (prevData: IRepoSnapshot | undefined) => {
      // Keep previous snapshot ONLY if we are still viewing the same repository (e.g. changing depth)
      if (
        prevData &&
        repoPath &&
        normalizeRepoKey(prevData.repoPath) === normalizeRepoKey(repoPath)
      ) {
        return prevData;
      }
      // Or use any cached depth snapshot for the newly selected repository for 0ms switching!
      return stateCache.getRepoSnapshot(repoPath)?.snapshot;
    },
  });
}

export function prefetchRepoSnapshot(
  qc: QueryClient,
  repoPath: string,
  depth: number,
): void {
  if (!repoPath) return;
  void qc.prefetchQuery({
    queryKey: repoKeys.snapshot(repoPath, depth),
    queryFn: async () => {
      const snap = await gitClient.openRepository(repoPath, depth);
      stateCache.setRepoSnapshot(repoPath, depth, snap);
      return snap;
    },
    staleTime: 20_000,
  });
}

export function useFileHistoryHashes(
  repoPath: string,
  filePath: string | null,
) {
  return useQuery({
    queryKey: repoKeys.fileHistory(repoPath, filePath ?? ""),
    queryFn: () => gitClient.getFileHistoryHashes(repoPath, filePath!),
    enabled: Boolean(repoPath && filePath),
    placeholderData: keepPreviousData,
  });
}

export function useGitRepoMutations(repoPath: string) {
  const qc = useQueryClient();
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const invalidateRepo = async () => {
    await qc.invalidateQueries({ queryKey: repoKeys.all });
  };

  const handleAction = async (
    promise: Promise<{ ok: boolean; message: string; command: string }>,
  ) => {
    const res = await promise;
    pushToast(
      res.message,
      res.ok ? "success" : "error",
      res.command || undefined,
    );
    await invalidateRepo();
    return res;
  };

  const handleTurn = async (
    promise: Promise<{ ok: boolean; summary: string; detail: string }>,
  ) => {
    const res = await promise;
    pushToast(
      res.summary,
      res.ok ? "success" : "error",
      res.detail || undefined,
    );
    await invalidateRepo();
    return res;
  };

  const checkout = useMutation({
    mutationFn: (refOrSha: string) => gitClient.checkout(repoPath, refOrSha),
    onSuccess: (res) => {
      pushToast(res.message, res.ok ? "success" : "error", res.command);
      void invalidateRepo();
    },
  });

  const createBranch = useMutation({
    mutationFn: (args: {
      branchName: string;
      startPoint: string;
      checkout: boolean;
    }) =>
      gitClient.createBranch(
        repoPath,
        args.branchName,
        args.startPoint,
        args.checkout,
      ),
    onSuccess: (res) => {
      pushToast(res.message, res.ok ? "success" : "error", res.command);
      void invalidateRepo();
    },
  });

  const mergeBranch = useMutation({
    mutationFn: (args: { sourceRef: string; noFastForward: boolean }) =>
      gitClient.mergeBranch(repoPath, args.sourceRef, noFastForward(args)),
    onSuccess: (res) => {
      pushToast(res.message, res.ok ? "success" : "error", res.command);
      void invalidateRepo();
    },
  });

  const rebaseOnto = useMutation({
    mutationFn: (targetRef: string) => gitClient.rebaseOnto(repoPath, targetRef),
    onSuccess: (res) => {
      pushToast(res.message, res.ok ? "success" : "error", res.command);
      void invalidateRepo();
    },
  });

  const createTag = useMutation({
    mutationFn: (args: {
      tagName: string;
      targetSha: string;
      message: string;
      pushToRemote: boolean;
    }) =>
      gitClient.createTag(
        repoPath,
        args.tagName,
        args.targetSha,
        args.message,
        args.pushToRemote,
      ),
    onSuccess: (res) => {
      pushToast(res.message, res.ok ? "success" : "error", res.command);
      void invalidateRepo();
    },
  });

  return {
    invalidateRepo,
    handleAction,
    handleTurn,
    checkout,
    createBranch,
    mergeBranch,
    rebaseOnto,
    createTag,
    fetchRepo: () => handleTurn(gitClient.fetchAndPrune(repoPath)),
    pullRepo: () => handleTurn(gitClient.pullFastForward(repoPath)),
    pushRepo: (branch: IBranchHealthItem | null) =>
      handleTurn(gitClient.pushCurrentBranch(repoPath, branch)),
    forcePushRepo: () => handleTurn(gitClient.forcePushWithLease(repoPath)),
    quickCommitAll: (msg: string, amend: boolean) =>
      handleTurn(gitClient.stageAllAndCommit(repoPath, msg, amend)),
  };
}

function noFastForward(args: { noFastForward: boolean }): boolean {
  return args.noFastForward;
}
