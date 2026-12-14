import React, { useEffect, useId, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  CornerUpLeftIcon,
  ExternalLinkIcon,
  GitBranchPlusIcon,
  SearchIcon,
  TagIcon,
  XIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import {
  GlassModal,
  IconButton,
  PillButton,
} from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import {
  extractAuthorInitials,
  SWIMLANE_ROLE_META,
} from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useGitRepoMutations } from "@/modules/repository";
import {
  useCommitDetailsQuery,
  useCommitDiffQuery,
  useFileBlameQuery,
} from "../hooks/useInspectorQueries";
import { parseUnifiedFilePatches } from "../utils/unifiedDiffParser";
import { CommitDiffFileCard } from "./CommitDiffFileCard";
import { centerPeekStyles as styles } from "./commit-center-peek.styles";

export interface ICommitCenterPeekModalProps {
  snapshot: IRepoSnapshot;
}

export function CommitCenterPeekModal({
  snapshot,
}: ICommitCenterPeekModalProps) {
  const headingId = useId();
  const isOpen = useWorkspaceUiStore((s) => s.isCenterPeekOpen);
  const selectedCommitHash = useWorkspaceUiStore((s) => s.selectedCommitHash);
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);
  const closeCenterPeek = useWorkspaceUiStore((s) => s.closeCenterPeek);
  const setFileHistoryPath = useWorkspaceUiStore((s) => s.setFileHistoryPath);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const mut = useGitRepoMutations(snapshot.repoPath);

  const [fileFilter, setFileFilter] = useState("");
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [copiedSha, setCopiedSha] = useState(false);

  const commitIndex = useMemo(() => {
    if (!selectedCommitHash) return -1;
    return snapshot.commits.findIndex((c) => c.hash === selectedCommitHash);
  }, [snapshot.commits, selectedCommitHash]);

  const activeCommit =
    commitIndex >= 0 ? snapshot.commits[commitIndex] : null;

  const prevCommit =
    commitIndex > 0 ? snapshot.commits[commitIndex - 1] : null;
  const nextCommit =
    commitIndex >= 0 && commitIndex < snapshot.commits.length - 1
      ? snapshot.commits[commitIndex + 1]
      : null;

  const detailsQuery = useCommitDetailsQuery(
    snapshot.repoPath,
    activeCommit?.hash ?? null,
    Boolean(activeCommit?.isStash),
  );

  const diffQuery = useCommitDiffQuery(
    snapshot.repoPath,
    activeCommit?.hash ?? null,
    Boolean(activeCommit?.isStash),
    activeCommit?.stashSelector ?? "",
  );

  const filePatches = useMemo(
    () =>
      parseUnifiedFilePatches(
        diffQuery.data ?? [],
        detailsQuery.data?.files ?? [],
      ),
    [diffQuery.data, detailsQuery.data?.files],
  );

  useEffect(() => {
    const initial: Record<string, boolean> = {};
    for (const fp of filePatches) {
      if (fp.autoCollapsed) {
        initial[fp.filePath] = true;
      }
    }
    setCollapsedMap(initial);
  }, [activeCommit?.hash, filePatches]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) {
        return;
      }
      if (e.key === "j" || (e.altKey && e.key === "ArrowDown")) {
        if (nextCommit) {
          e.preventDefault();
          openCenterPeek(nextCommit.hash);
        }
      } else if (e.key === "k" || (e.altKey && e.key === "ArrowUp")) {
        if (prevCommit) {
          e.preventDefault();
          openCenterPeek(prevCommit.hash);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, nextCommit, prevCommit, openCenterPeek]);

  if (!isOpen || !activeCommit) return null;

  const roleMeta = SWIMLANE_ROLE_META[activeCommit.swimlaneRole];
  const fullMsg = detailsQuery.data?.fullMessage ?? activeCommit.subject;
  const extraBody = fullMsg.replace(activeCommit.subject, "").trim();

  const visibleFiles = fileFilter.trim()
    ? filePatches.filter((f) =>
        f.filePath.toLowerCase().includes(fileFilter.trim().toLowerCase()),
      )
    : filePatches;

  const totalAdds = filePatches.reduce((acc, f) => acc + f.additions, 0);
  const totalDels = filePatches.reduce((acc, f) => acc + f.deletions, 0);
  const totalDelta = Math.max(1, totalAdds + totalDels);
  const greenBlocks = Math.round((totalAdds / totalDelta) * 8);

  const toggleAllFiles = (collapse: boolean) => {
    const next: Record<string, boolean> = {};
    for (const f of filePatches) {
      next[f.filePath] = collapse;
    }
    setCollapsedMap(next);
  };

  const isLoadingDiff = diffQuery.isLoading || detailsQuery.isLoading;

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeCenterPeek();
      }}
    >
      <div
        aria-labelledby={headingId}
        aria-modal="true"
        className={styles.panel}
        role="dialog"
      >
        {/* 1. Persistent Top Navigation & Quick Action Bar */}
        <div className={styles.topBar}>
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={cn(
                "px-2.5 py-0.5 rounded-full text-[11px] font-semibold shrink-0",
                roleMeta.pillBg,
                roleMeta.pillText,
              )}
            >
              {roleMeta.label}
            </span>

            {activeCommit.badges.map((b) => (
              <span
                className="px-2 py-0.5 rounded-full bg-[var(--gg-tile)] border border-[var(--gg-hairline)] text-[11px] font-medium text-[var(--gg-ink)] truncate max-w-[140px]"
                key={b.rawRef + b.label}
              >
                {b.kind === "tag" ? `Tag ${b.label}` : b.label}
              </span>
            ))}

            <div className={styles.navStepper}>
              <IconButton
                disabled={!prevCommit}
                label="Newer Commit"
                onClick={() => prevCommit && openCenterPeek(prevCommit.hash)}
                shortcut="K"
                size="xs"
              >
                <ArrowUpIcon className="h-3.5 w-3.5" />
              </IconButton>
              <IconButton
                disabled={!nextCommit}
                label="Older Commit"
                onClick={() => nextCommit && openCenterPeek(nextCommit.hash)}
                shortcut="J"
                size="xs"
              >
                <ArrowDownIcon className="h-3.5 w-3.5" />
              </IconButton>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {!activeCommit.isStash && (
              <>
                <IconButton
                  label="Checkout Snapshot"
                  onClick={() => mut.checkout.mutate(activeCommit.hash)}
                  size="sm"
                  tone="subtle"
                >
                  <CornerUpLeftIcon className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton
                  label="Branch from Snapshot"
                  onClick={() =>
                    openModal({
                      kind: "createBranch",
                      startPoint: activeCommit.hash,
                      startLabel: activeCommit.shortHash,
                      suggestedPrefix: "feature/",
                    })
                  }
                  size="sm"
                  tone="subtle"
                >
                  <GitBranchPlusIcon className="h-3.5 w-3.5" />
                </IconButton>
                <IconButton
                  label="Create Tag Here"
                  onClick={() =>
                    openModal({
                      kind: "createTag",
                      targetSha: activeCommit.hash,
                      shortSha: activeCommit.shortHash,
                      hasRemote: snapshot.remotes.length > 0,
                    })
                  }
                  size="sm"
                  tone="subtle"
                >
                  <TagIcon className="h-3.5 w-3.5" />
                </IconButton>
              </>
            )}

            <PillButton
              onClick={() => {
                void gitClient.copyText(activeCommit.hash).then(() => {
                  setCopiedSha(true);
                  pushToast(`Copied ${activeCommit.shortHash}`, "info");
                  setTimeout(() => setCopiedSha(false), 1200);
                });
              }}
              size="xs"
            >
              {copiedSha ? (
                <CheckIcon className="h-3 w-3 text-emerald-500" />
              ) : (
                <CopyIcon className="h-3 w-3" />
              )}
              <span className="gg-mono">{activeCommit.shortHash}</span>
            </PillButton>

            {snapshot.remoteWeb.hasWebUrl && !activeCommit.isStash && (
              <IconButton
                label={`Open on ${snapshot.remoteWeb.providerName}`}
                onClick={() =>
                  void gitClient.openCommitOnRemote(
                    snapshot.remoteWeb,
                    activeCommit.hash,
                  )
                }
                size="sm"
                tone="subtle"
              >
                <ExternalLinkIcon className="h-3.5 w-3.5" />
              </IconButton>
            )}

            <IconButton
              label="Close Inspector"
              onClick={closeCenterPeek}
              shortcut="Esc"
              size="sm"
            >
              <XIcon className="h-4 w-4" />
            </IconButton>
          </div>
        </div>

        {/* 2. Commit Headline, Author & Extended Body */}
        <div className={styles.metaSection}>
          <h2 className={styles.subjectTitle} id={headingId}>
            {activeCommit.subject}
          </h2>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="h-7 w-7 rounded-full bg-sky-500/14 border border-sky-500/25 text-sky-700 dark:text-sky-300 text-[11px] font-semibold flex items-center justify-center shrink-0">
                {extractAuthorInitials(activeCommit.authorName)}
              </div>
              <div className="text-[12.5px] text-[var(--gg-ink-secondary)] truncate">
                <strong className="font-semibold text-[var(--gg-ink)]">
                  {activeCommit.authorName}
                </strong>{" "}
                · {detailsQuery.data?.dateText ?? activeCommit.relativeTime}
              </div>
            </div>
          </div>

          {extraBody && <div className={styles.bodyNote}>{extraBody}</div>}
        </div>

        {/* 3. Global Diffstat Macro Summary Bar */}
        <div className={styles.macroStatBar}>
          <div className="flex items-center gap-3">
            <span className="text-[12px] font-semibold text-[var(--gg-ink)] tabular-nums">
              {filePatches.length} {filePatches.length === 1 ? "file" : "files"}{" "}
              changed
            </span>

            <div className="flex items-center gap-1.5 text-[12px] font-semibold tabular-nums">
              <span className="text-emerald-600 dark:text-emerald-400">
                +{totalAdds}
              </span>
              <span className="text-red-500 dark:text-red-400">
                -{totalDels}
              </span>
              <div
                aria-hidden="true"
                className="hidden sm:inline-flex items-center gap-0.5 ml-1"
              >
                {Array.from({ length: 8 }, (_, idx) => (
                  <span
                    className={cn(
                      "h-2 w-2 rounded-[2px]",
                      totalAdds + totalDels === 0
                        ? "bg-slate-300 dark:bg-slate-700"
                        : idx < greenBlocks
                          ? "bg-emerald-500"
                          : "bg-red-500",
                    )}
                    key={idx}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className={styles.filterBox}>
              <SearchIcon className="h-3 w-3 text-[var(--gg-ink-muted)] shrink-0" />
              <input
                aria-label="Filter changed files in commit"
                className={styles.filterInput}
                onChange={(e) => setFileFilter(e.target.value)}
                placeholder="Filter files in commit…"
                value={fileFilter}
              />
              {fileFilter && (
                <button
                  aria-label="Clear file filter"
                  className="text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] cursor-pointer"
                  onClick={() => setFileFilter("")}
                  type="button"
                >
                  <XIcon className="h-3 w-3" />
                </button>
              )}
            </div>

            <IconButton
              label="Expand All File Diffs"
              onClick={() => toggleAllFiles(false)}
              size="sm"
              tone="subtle"
            >
              <ChevronsUpDownIcon className="h-3.5 w-3.5" />
            </IconButton>
            <IconButton
              label="Collapse All File Diffs"
              onClick={() => toggleAllFiles(true)}
              size="sm"
              tone="subtle"
            >
              <ChevronsDownUpIcon className="h-3.5 w-3.5" />
            </IconButton>
          </div>
        </div>

        {/* 4. Smart Per-File Collapsible Unified Diff Stream */}
        <div className={styles.scrollViewport}>
          {isLoadingDiff ? (
            <div aria-busy="true" className="space-y-3" role="status">
              {[1, 2, 3].map((n) => (
                <div className={styles.fileCard} key={n}>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <div className="h-4 w-56 rounded-full gg-skeleton" />
                    <div className="h-4 w-20 rounded-full gg-skeleton" />
                  </div>
                  <div className="px-4 pb-4 space-y-2">
                    <div className="h-3.5 w-full rounded-md gg-skeleton" />
                    <div className="h-3.5 w-5/6 rounded-md gg-skeleton" />
                    <div className="h-3.5 w-3/4 rounded-md gg-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : visibleFiles.length === 0 ? (
            <div
              className="py-12 text-center text-[13px] text-[var(--gg-ink-muted)]"
              role="status"
            >
              {fileFilter
                ? "No changed files in this commit match your filter."
                : "No file diff hunks recorded for this commit."}
            </div>
          ) : (
            visibleFiles.map((file) => {
              const isCollapsed = Boolean(collapsedMap[file.filePath]);
              return (
                <CommitDiffFileCard
                  commitHash={activeCommit.hash}
                  file={file}
                  isCollapsed={isCollapsed}
                  isStash={Boolean(activeCommit.isStash)}
                  key={file.filePath}
                  onExpand={() =>
                    setCollapsedMap((prev) => ({
                      ...prev,
                      [file.filePath]: false,
                    }))
                  }
                  onFilterFileHistory={setFileHistoryPath}
                  onOpenBlame={(filePath, rev) =>
                    openModal({ kind: "blame", filePath, rev })
                  }
                  onToggleCollapse={() =>
                    setCollapsedMap((prev) => ({
                      ...prev,
                      [file.filePath]: !isCollapsed,
                    }))
                  }
                />
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export function BlameModal({ repoPath }: { repoPath: string }) {
  const modal = useWorkspaceUiStore((s) => s.activeModal);
  const closeModal = useWorkspaceUiStore((s) => s.closeModal);
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);

  const isOpen = modal.kind === "blame";
  const filePath = modal.kind === "blame" ? modal.filePath : "";
  const rev = modal.kind === "blame" ? modal.rev : "HEAD";

  const blameQuery = useFileBlameQuery(repoPath, rev, filePath, isOpen);

  return (
    <GlassModal
      onClose={closeModal}
      open={isOpen}
      subtitle={`${filePath} @ ${rev.slice(0, 7)}`}
      title="Line Blame"
      wide
    >
      <div className="max-h-96 overflow-auto rounded-2xl bg-[var(--gg-tile)] border border-[var(--gg-hairline)] p-2 gg-mono text-[11.5px] space-y-0.5 gg-selectable">
        {blameQuery.isLoading ? (
          <div aria-busy="true" className="space-y-2 p-3" role="status">
            {[1, 2, 3, 4, 5].map((i) => (
              <div className="h-4 w-full rounded-md gg-skeleton" key={i} />
            ))}
          </div>
        ) : (blameQuery.data ?? []).length === 0 ? (
          <div
            className="py-8 text-center text-[var(--gg-ink-muted)]"
            role="status"
          >
            No blame lines available in current mode.
          </div>
        ) : (
          (blameQuery.data ?? []).map((line) => (
            <div
              className="flex items-center gap-2.5 px-2 py-0.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/5"
              key={line.lineNo}
            >
              <button
                className="w-16 shrink-0 text-left text-sky-500 hover:underline cursor-pointer"
                onClick={() => {
                  closeModal();
                  openCenterPeek(line.hash, "diff");
                }}
                type="button"
              >
                {line.shortHash}
              </button>
              <span className="w-24 shrink-0 truncate text-[var(--gg-ink-muted)]">
                {line.author}
              </span>
              <span className="w-8 shrink-0 text-right text-[var(--gg-ink-muted)] tabular-nums">
                {line.lineNo}
              </span>
              <span className="whitespace-pre text-[var(--gg-ink)]">
                {line.content}
              </span>
            </div>
          ))
        )}
      </div>
    </GlassModal>
  );
}
