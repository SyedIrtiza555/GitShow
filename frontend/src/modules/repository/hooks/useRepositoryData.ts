import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IBranchHealthItem } from "@/shared/types/git.types";
import { repoKeys } from "./repoKeys";

export function useStartupPayload() {
  return useQuery({
    queryKey: repoKeys.startup(),
    queryFn: () => gitClient.getStartupPayload(),
    staleTime: Infinity,
  });
}

export function useAppSettings() {
  return useQuery({
    queryKey: repoKeys.settings(),
    queryFn: () => gitClient.getSettings(),
  });
}

export function useRepoSnapshot(repoPath: string, depth: number) {
  return useQuery({
    queryKey: repoKeys.snapshot(repoPath, depth),
    queryFn: () => gitClient.openRepository(repoPath, depth),
    enabled: Boolean(repoPath),
  });
}

export function useFileHistoryHashes(repoPath: string, filePath: string | null) {
  return useQuery({
    queryKey: repoKeys.fileHistory(repoPath, filePath ?? ""),
    queryFn: () => gitClient.getFileHistoryHashes(repoPath, filePath!),
    enabled: Boolean(repoPath && filePath),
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
    pushToast(res.message, res.ok ? "success" : "error", res.command || undefined);
    await invalidateRepo();
    return res;
  };

  const handleTurn = async (
    promise: Promise<{ ok: boolean; summary: string; detail: string }>,
  ) => {
    const res = await promise;
    pushToast(res.summary, res.ok ? "success" : "error", res.detail || undefined);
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
      gitClient.mergeBranch(repoPath, args.sourceRef, args.noFastForward),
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
