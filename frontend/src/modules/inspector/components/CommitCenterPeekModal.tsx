import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  ChevronsDownUpIcon,
  ChevronsUpDownIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileSearchIcon,
  GitBranchPlusIcon,
  HistoryIcon,
  SearchIcon,
  TagIcon,
  XIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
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
import {
  parseUnifiedFilePatches,
  type UnifiedFileStatus,
} from "../utils/unifiedDiffParser";
import { GlassModal } from "@/shared/components/GlassPrimitives";
import { centerPeekStyles as styles } from "./commit-center-peek.styles";

export interface ICommitCenterPeekModalProps {
  snapshot: IRepoSnapshot;
}

function statusPillClasses(status: UnifiedFileStatus): {
  label: string;
  cls: string;
} {
  switch (status) {
    case "added":
      return {
        label: "A",
        cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
      };
    case "deleted":
      return {
        label: "D",
        cls: "bg-red-500/15 text-red-600 dark:text-red-300",
      };
    case "renamed":
      return {
        label: "R",
        cls: "bg-amber-500/16 text-amber-700 dark:text-amber-300",
      };
    case "binary":
      return {
        label: "BIN",
        cls: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
      };
    default:
      return {
        label: "M",
        cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
      };
  }
}

export function CommitCenterPeekModal({
  snapshot,
}: ICommitCenterPeekModalProps) {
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

  // Initialize default auto-collapse states whenever the inspected commit changes
  useEffect(() => {
    const initial: Record<string, boolean> = {};
    for (const fp of filePatches) {
      if (fp.autoCollapsed) {
        initial[fp.filePath] = true;
      }
    }
    setCollapsedMap(initial);
  }, [activeCommit?.hash, filePatches]);

  // Persistent J / K keyboard navigation while Center-Peek is open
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
  const extraBody = fullMsg
    .replace(activeCommit.subject, "")
    .trim();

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
        aria-label="Commit Center-Peek Inspector"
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

            {/* Persistent Prev / Next Commit Stepper */}
            <div className={styles.navStepper}>
              <button
                className={styles.stepBtn}
                disabled={!prevCommit}
                onClick={() => prevCommit && openCenterPeek(prevCommit.hash)}
                title="Newer commit (K)"
                type="button"
              >
                <ArrowUpIcon className="h-3 w-3" />
                <span>Newer</span>
              </button>
              <button
                className={styles.stepBtn}
                disabled={!nextCommit}
                onClick={() => nextCommit && openCenterPeek(nextCommit.hash)}
                title="Older commit (J)"
                type="button"
              >
                <ArrowDownIcon className="h-3 w-3" />
                <span>Older</span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!activeCommit.isStash && (
              <>
                <PillButton
                  onClick={() => mut.checkout.mutate(activeCommit.hash)}
                  size="xs"
                >
                  Checkout
                </PillButton>
                <PillButton
                  onClick={() =>
                    openModal({
                      kind: "createBranch",
                      startPoint: activeCommit.hash,
                      startLabel: activeCommit.shortHash,
                      suggestedPrefix: "feature/",
                    })
                  }
                  size="xs"
                >
                  <GitBranchPlusIcon className="h-3 w-3" />
                  <span className="hidden sm:inline">Branch</span>
                </PillButton>
                <PillButton
                  onClick={() =>
                    openModal({
                      kind: "createTag",
                      targetSha: activeCommit.hash,
                      shortSha: activeCommit.shortHash,
                      hasRemote: snapshot.remotes.length > 0,
                    })
                  }
                  size="xs"
                >
                  <TagIcon className="h-3 w-3" />
                  <span className="hidden sm:inline">Tag</span>
                </PillButton>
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
              <PillButton
                onClick={() =>
                  void gitClient.openCommitOnRemote(
                    snapshot.remoteWeb,
                    activeCommit.hash,
                  )
                }
                size="xs"
                title={`Open on ${snapshot.remoteWeb.providerName}`}
              >
                <ExternalLinkIcon className="h-3 w-3" />
              </PillButton>
            )}

            <button
              aria-label="Close Center-Peek (Esc)"
              className="h-8 w-8 rounded-full flex items-center justify-center text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)] transition-colors cursor-pointer"
              onClick={closeCenterPeek}
              title="Close (Esc)"
              type="button"
            >
              <XIcon className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* 2. Commit Headline, Author & Extended Body */}
        <div className={styles.metaSection}>
          <h2 className={styles.subjectTitle}>{activeCommit.subject}</h2>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className={styles.avatar}>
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
            <span className="text-[12px] font-semibold text-[var(--gg-ink)]">
              {filePatches.length} {filePatches.length === 1 ? "file" : "files"}{" "}
              changed
            </span>

            <div className="flex items-center gap-1.5 text-[12px] font-semibold">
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
                className={styles.filterInput}
                onChange={(e) => setFileFilter(e.target.value)}
                placeholder="Filter files in commit…"
                value={fileFilter}
              />
              {fileFilter && (
                <button
                  className="text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] cursor-pointer"
                  onClick={() => setFileFilter("")}
                  type="button"
                >
                  <XIcon className="h-3 w-3" />
                </button>
              )}
            </div>

            <PillButton
              onClick={() => toggleAllFiles(false)}
              size="xs"
              title="Expand all file diffs"
            >
              <ChevronsUpDownIcon className="h-3 w-3" />
              <span className="hidden md:inline">Expand</span>
            </PillButton>
            <PillButton
              onClick={() => toggleAllFiles(true)}
              size="xs"
              title="Collapse all file diffs"
            >
              <ChevronsDownUpIcon className="h-3 w-3" />
              <span className="hidden md:inline">Collapse</span>
            </PillButton>
          </div>
        </div>

        {/* 4. Smart Per-File Collapsible Unified Diff Stream */}
        <div className={styles.scrollViewport}>
          {isLoadingDiff ? (
            <div className="space-y-3" role="status">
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
            <div className="py-12 text-center text-[13px] text-[var(--gg-ink-muted)]">
              {fileFilter
                ? "No changed files in this commit match your filter."
                : "No file diff hunks recorded for this commit."}
            </div>
          ) : (
            visibleFiles.map((file) => {
              const isCollapsed = Boolean(collapsedMap[file.filePath]);
              const badge = statusPillClasses(file.status);

              return (
                <div className={styles.fileCard} key={file.filePath}>
                  {/* Per-File Collapsible Header */}
                  <div
                    className={styles.fileCardHeader}
                    onClick={() =>
                      setCollapsedMap((prev) => ({
                        ...prev,
                        [file.filePath]: !isCollapsed,
                      }))
                    }
                    role="button"
                    tabIndex={0}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {isCollapsed ? (
                        <ChevronRightIcon className="h-4 w-4 text-[var(--gg-ink-muted)] shrink-0" />
                      ) : (
                        <ChevronDownIcon className="h-4 w-4 text-[var(--gg-ink-muted)] shrink-0" />
                      )}
                      <span className={cn(styles.statusBadgeBase, badge.cls)}>
                        {badge.label}
                      </span>
                      <span className="text-[12.5px] font-semibold gg-mono text-[var(--gg-ink)] truncate">
                        {file.status === "renamed"
                          ? `${file.oldPath} → ${file.filePath}`
                          : file.filePath}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[11.5px] font-semibold text-emerald-600 dark:text-emerald-400">
                        +{file.additions}
                      </span>
                      <span className="text-[11.5px] font-semibold text-red-500 dark:text-red-400">
                        -{file.deletions}
                      </span>

                      {!activeCommit.isStash && (
                        <>
                          <button
                            className="p-1 rounded-full hover:bg-black/8 dark:hover:bg-white/10 text-[var(--gg-ink-secondary)] cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              setFileHistoryPath(file.filePath);
                            }}
                            title="Filter swimlanes by this file's history"
                            type="button"
                          >
                            <HistoryIcon className="h-3.5 w-3.5" />
                          </button>
                          {!file.isBinary && (
                            <button
                              className="p-1 rounded-full hover:bg-black/8 dark:hover:bg-white/10 text-[var(--gg-ink-secondary)] cursor-pointer"
                              onClick={(e) => {
                                e.stopPropagation();
                                openModal({
                                  kind: "blame",
                                  filePath: file.filePath,
                                  rev: activeCommit.hash,
                                });
                              }}
                              title="Inspect git blame for this file"
                              type="button"
                            >
                              <FileSearchIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Unified Diff Body or Progressive Disclosure Banner */}
                  {isCollapsed ? (
                    file.collapseReason ? (
                      <div className={styles.collapsedNotice}>
                        <span>{file.collapseReason}</span>
                        <PillButton
                          onClick={() =>
                            setCollapsedMap((prev) => ({
                              ...prev,
                              [file.filePath]: false,
                            }))
                          }
                          size="xs"
                        >
                          Show Diff
                        </PillButton>
                      </div>
                    ) : null
                  ) : file.isBinary ? (
                    <div className={styles.collapsedNotice}>
                      <span>Binary file modified — text diff not shown.</span>
                    </div>
                  ) : (
                    <div>
                      {file.hunks.map((hunk, hIdx) => (
                        <div key={hIdx}>
                          <div className={styles.hunkHeader}>
                            <span>{hunk.header}</span>
                            {hunk.scopeHint && (
                              <span className="text-[var(--gg-ink-muted)] truncate">
                                {hunk.scopeHint}
                              </span>
                            )}
                          </div>

                          <div className={styles.diffTable}>
                            {hunk.lines.map((ln, lIdx) => (
                              <div
                                className={cn(
                                  styles.lineRowBase,
                                  ln.kind === "addition"
                                    ? styles.lineAdd
                                    : ln.kind === "deletion"
                                      ? styles.lineDel
                                      : styles.lineCtx,
                                )}
                                key={lIdx}
                              >
                                <span className={styles.lineNoGutter}>
                                  {ln.oldLineNo ?? ""}
                                </span>
                                <span className={styles.lineNoGutter}>
                                  {ln.newLineNo ?? ""}
                                </span>
                                <span className="w-4 shrink-0 font-bold select-none opacity-75">
                                  {ln.prefix}
                                </span>
                                <span>
                                  {ln.segments
                                    ? ln.segments.map((seg, sIdx) => (
                                        <span
                                          className={
                                            seg.changed
                                              ? ln.kind === "addition"
                                                ? styles.wordChangedAdd
                                                : styles.wordChangedDel
                                              : undefined
                                          }
                                          key={sIdx}
                                        >
                                          {seg.text}
                                        </span>
                                      ))
                                    : ln.content}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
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
          <div className="space-y-2 p-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div className="h-4 w-full rounded-md gg-skeleton" key={i} />
            ))}
          </div>
        ) : (blameQuery.data ?? []).length === 0 ? (
          <div className="py-8 text-center text-[var(--gg-ink-muted)]">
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
              <span className="w-8 shrink-0 text-right text-[var(--gg-ink-muted)]">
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
