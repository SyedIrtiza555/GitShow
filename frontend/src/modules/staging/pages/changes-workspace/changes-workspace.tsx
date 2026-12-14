import React, { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  GitCommitHorizontalIcon,
  MinusIcon,
  PlusIcon,
  RotateCcwIcon,
  Trash2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { IconButton, RadixTooltip } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useGitRepoMutations } from "@/modules/repository";
import { formatRawHunkHeader } from "@/modules/inspector";
import { stagingKeys } from "../../hooks/stagingKeys";
import {
  prefetchWorkingFileDiffs,
  useWorkingFileDiffQuery,
} from "../../hooks/useStagingQueries";
import { useStagingUiStore } from "../../stores/staging.store";
import { changesWorkspaceStyles as styles } from "./changes-workspace.styles";

export interface IChangesWorkspacePageProps {
  snapshot: IRepoSnapshot;
}

export function ChangesWorkspacePage({ snapshot }: IChangesWorkspacePageProps) {
  const qc = useQueryClient();
  const mut = useGitRepoMutations(snapshot.repoPath);
  const openModal = useWorkspaceUiStore((s) => s.openModal);

  const selectedFilePath = useStagingUiStore((s) => s.selectedFilePath);
  const diffScope = useStagingUiStore((s) => s.diffScope);
  const selectedLinesByHunk = useStagingUiStore((s) => s.selectedLinesByHunk);
  const commitMessage = useStagingUiStore((s) => s.commitMessage);
  const amendCommit = useStagingUiStore((s) => s.amendCommit);
  const selectFile = useStagingUiStore((s) => s.selectFile);
  const toggleLineSelection = useStagingUiStore((s) => s.toggleLineSelection);
  const clearLineSelection = useStagingUiStore((s) => s.clearLineSelection);
  const setCommitMessage = useStagingUiStore((s) => s.setCommitMessage);
  const setAmendCommit = useStagingUiStore((s) => s.setAmendCommit);

  const stagedFiles = snapshot.workspace.files.filter((f) => f.hasStaged);
  const unstagedFiles = snapshot.workspace.files.filter((f) => f.hasUnstaged);

  useEffect(() => {
    prefetchWorkingFileDiffs(qc, snapshot.repoPath, snapshot.workspace.files);
  }, [qc, snapshot.repoPath, snapshot.workspace.files]);

  useEffect(() => {
    const allFiles = snapshot.workspace.files;
    if (allFiles.length === 0) {
      if (selectedFilePath !== null) {
        selectFile(null);
      }
      return;
    }

    const current = selectedFilePath
      ? allFiles.find((f) => f.rawPath === selectedFilePath)
      : undefined;

    if (!current) {
      const nextUnstaged = allFiles.find((f) => f.hasUnstaged);
      const fallback = nextUnstaged ?? allFiles[0];
      selectFile(
        fallback.rawPath,
        fallback.hasUnstaged ? "unstaged" : "staged",
      );
      return;
    }

    if (diffScope === "unstaged" && !current.hasUnstaged) {
      const nextUnstaged = allFiles.find((f) => f.hasUnstaged);
      if (nextUnstaged) {
        selectFile(nextUnstaged.rawPath, "unstaged");
      } else if (current.hasStaged) {
        selectFile(current.rawPath, "staged");
      }
    } else if (diffScope === "staged" && !current.hasStaged) {
      const nextStaged = allFiles.find((f) => f.hasStaged);
      if (nextStaged) {
        selectFile(nextStaged.rawPath, "staged");
      } else if (current.hasUnstaged) {
        selectFile(current.rawPath, "unstaged");
      }
    }
  }, [selectedFilePath, diffScope, snapshot.workspace.files, selectFile]);

  const activeEntry =
    snapshot.workspace.files.find((f) => f.rawPath === selectedFilePath) ??
    null;

  const workingDiffQuery = useWorkingFileDiffQuery(
    snapshot.repoPath,
    activeEntry?.rawPath ?? null,
    diffScope === "staged",
    Boolean(activeEntry?.isUntracked),
  );

  const refreshStaging = async () => {
    clearLineSelection();
    await mut.invalidateRepo();
    await qc.invalidateQueries({ queryKey: stagingKeys.all });
  };

  return (
    <div className={styles.grid}>
      {/* Left Flush Column: Staged, Unstaged & Minimal Commit Composer */}
      <section className={styles.leftColumn}>
        <div className={styles.sectionHeader}>
          <span>Staged ({stagedFiles.length})</span>
          {stagedFiles.length > 0 && (
            <IconButton
              label="Unstage All Files"
              onClick={() =>
                void mut
                  .handleAction(gitClient.unstageAll(snapshot.repoPath))
                  .then(refreshStaging)
              }
              size="xs"
            >
              <MinusIcon className="h-3.5 w-3.5" />
            </IconButton>
          )}
        </div>

        <div className="max-h-36 overflow-y-auto space-y-0.5 pr-0.5">
          {stagedFiles.length === 0 ? (
            <div className="text-[11.5px] text-[var(--gg-ink-muted)] px-1.5 py-1.5">
              None staged
            </div>
          ) : (
            stagedFiles.map((f) => (
              <div
                className={cn(
                  styles.fileItem,
                  selectedFilePath === f.rawPath && diffScope === "staged"
                    ? styles.fileItemActive
                    : styles.fileItemIdle,
                )}
                key={`st-${f.rawPath}`}
              >
                <button
                  className="text-[12px] font-medium truncate gg-mono flex-1 text-left cursor-pointer"
                  onClick={() => selectFile(f.rawPath, "staged")}
                  type="button"
                >
                  {f.filePath}
                </button>
                <IconButton
                  label={`Unstage ${f.filePath}`}
                  onClick={() =>
                    void mut
                      .handleAction(
                        gitClient.unstageFiles(snapshot.repoPath, [f.rawPath]),
                      )
                      .then(refreshStaging)
                  }
                  size="xs"
                >
                  <MinusIcon className="h-3.5 w-3.5" />
                </IconButton>
              </div>
            ))
          )}
        </div>

        <div className={styles.sectionHeader}>
          <span>Modified ({unstagedFiles.length})</span>
          {unstagedFiles.length > 0 && (
            <IconButton
              label="Stage All Files"
              onClick={() =>
                void mut
                  .handleAction(gitClient.stageAll(snapshot.repoPath))
                  .then(refreshStaging)
              }
              size="xs"
            >
              <PlusIcon className="h-3.5 w-3.5" />
            </IconButton>
          )}
        </div>

        <div className={styles.fileList}>
          {unstagedFiles.length === 0 ? (
            <div className="text-[11.5px] text-[var(--gg-ink-muted)] px-1.5 py-3">
              Working tree clean
            </div>
          ) : (
            unstagedFiles.map((f) => (
              <div
                className={cn(
                  styles.fileItem,
                  selectedFilePath === f.rawPath && diffScope === "unstaged"
                    ? styles.fileItemActive
                    : styles.fileItemIdle,
                )}
                key={`un-${f.rawPath}`}
              >
                <button
                  className="min-w-0 flex-1 text-left cursor-pointer"
                  onClick={() => selectFile(f.rawPath, "unstaged")}
                  type="button"
                >
                  <div className="text-[12px] font-medium truncate gg-mono">
                    {f.filePath}
                  </div>
                </button>
                <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                  <IconButton
                    label={`Discard edits in ${f.filePath}`}
                    onClick={() =>
                      openModal({
                        kind: "confirmDiscardFiles",
                        trackedPaths: f.isUntracked ? [] : [f.rawPath],
                        untrackedPaths: f.isUntracked ? [f.rawPath] : [],
                        displayLabel: f.filePath,
                      })
                    }
                    size="xs"
                    tone="danger"
                  >
                    <Trash2Icon className="h-3 w-3" />
                  </IconButton>
                  <IconButton
                    label={`Stage ${f.filePath}`}
                    onClick={() =>
                      void mut
                        .handleAction(
                          gitClient.stageFiles(snapshot.repoPath, [f.rawPath]),
                        )
                        .then(refreshStaging)
                    }
                    size="xs"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Minimal Iconized Commit Composer */}
        <div className={styles.composerCard}>
          <textarea
            aria-label="Snapshot commit message"
            className={styles.composerInput}
            onChange={(e) => setCommitMessage(e.target.value)}
            placeholder={`Snapshot summary on ${snapshot.head.displayName}…`}
            rows={2}
            value={commitMessage}
          />
          <div className="flex items-center justify-between gap-2">
            <RadixTooltip label="Amend previous commit" side="top">
              <button
                aria-label="Amend previous commit"
                aria-pressed={amendCommit}
                className={cn(
                  "h-6.5 px-2 rounded text-[11px] font-medium inline-flex items-center gap-1 border transition-colors cursor-pointer",
                  amendCommit
                    ? "bg-[var(--gg-accent-soft)] border-[var(--gg-accent-border)] text-[var(--gg-accent-text)]"
                    : "bg-[var(--gg-glass-strong)] border-[var(--gg-hairline)] text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)]",
                )}
                onClick={() => {
                  const next = !amendCommit;
                  setAmendCommit(next);
                  if (next && !commitMessage.trim()) {
                    void gitClient
                      .getHeadCommitMessage(snapshot.repoPath)
                      .then((m) => setCommitMessage(m));
                  }
                }}
                type="button"
              >
                <RotateCcwIcon className="h-3 w-3" />
                <span>Amend</span>
              </button>
            </RadixTooltip>

            <div className="flex items-center gap-1">
              <IconButton
                disabled={!commitMessage.trim() || stagedFiles.length === 0}
                label="Commit Staged Only"
                onClick={() => {
                  void mut
                    .handleTurn(
                      gitClient.commitStaged(
                        snapshot.repoPath,
                        commitMessage,
                        amendCommit,
                      ),
                    )
                    .then((r) => {
                      if (r.ok) {
                        setCommitMessage("");
                        setAmendCommit(false);
                      }
                    });
                }}
                size="sm"
                tone="subtle"
                tooltipSide="top"
              >
                <CheckIcon className="h-3.5 w-3.5" />
              </IconButton>

              <RadixTooltip
                label="Stage All & Save Snapshot"
                side="top"
              >
                <button
                  aria-label="Stage all and save snapshot"
                  className="gg-orb-button h-7 px-2.5 rounded-md text-[11.5px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                  disabled={
                    !commitMessage.trim() ||
                    snapshot.workspace.totalChangedCount === 0
                  }
                  onClick={() => {
                    void mut
                      .quickCommitAll(commitMessage, amendCommit)
                      .then((r) => {
                        if (r.ok) {
                          setCommitMessage("");
                          setAmendCommit(false);
                        }
                      });
                  }}
                  type="button"
                >
                  <GitCommitHorizontalIcon className="h-3.5 w-3.5" />
                  <span>Save</span>
                </button>
              </RadixTooltip>
            </div>
          </div>
        </div>
      </section>

      {/* Right Flush Column: Interactive Hunk & Line Staging Diff */}
      <section className={styles.rightColumn}>
        <div className={styles.rightHeader}>
          <span className="text-[12.5px] font-semibold text-[var(--gg-ink)] gg-mono truncate">
            {activeEntry ? activeEntry.filePath : "No file selected"}
          </span>
          {activeEntry && (
            <span className="text-[11px] text-[var(--gg-ink-muted)] uppercase font-semibold shrink-0">
              {diffScope}
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          {workingDiffQuery.isLoading && !workingDiffQuery.data && activeEntry ? (
            <div className="space-y-2.5" role="status">
              {[1, 2].map((idx) => (
                <div className={styles.hunkCard} key={idx}>
                  <div className="px-3 py-2 flex items-center justify-between">
                    <div className="h-4 w-36 rounded gg-skeleton" />
                    <div className="h-5 w-16 rounded gg-skeleton" />
                  </div>
                  <div className="p-3 space-y-1.5">
                    <div className="h-3.5 w-full rounded gg-skeleton" />
                    <div className="h-3.5 w-4/5 rounded gg-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : (workingDiffQuery.data?.hunks ?? []).length === 0 ? (
            <div className="h-full flex items-center justify-center text-[12.5px] text-[var(--gg-ink-muted)]">
              {activeEntry ? "No diff hunks in this scope." : "Working tree clean."}
            </div>
          ) : (
            (workingDiffQuery.data?.hunks ?? []).map((hunk) => {
              const selectedLineIds = selectedLinesByHunk[hunk.index] ?? [];
              const isStagedView = diffScope === "staged";
              const formattedHunk = formatRawHunkHeader(
                hunk.header,
                hunk.oldStart,
                hunk.oldLines,
                hunk.newStart,
                hunk.newLines,
              );

              return (
                <div className={styles.hunkCard} key={hunk.index}>
                  <div className={styles.hunkBar}>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-semibold text-[var(--gg-accent-text)] shrink-0">
                        {formattedHunk.label}
                      </span>
                      {formattedHunk.scopeHint && (
                        <span className="gg-mono text-[11px] text-[var(--gg-ink-muted)] truncate">
                          {formattedHunk.scopeHint}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {selectedLineIds.length > 0 && activeEntry && (
                        <IconButton
                          label={`${isStagedView ? "Unstage" : "Stage"} ${selectedLineIds.length} Selected Line(s)`}
                          onClick={() =>
                            void mut
                              .handleAction(
                                gitClient.applyLinePatch(
                                  snapshot.repoPath,
                                  activeEntry.rawPath,
                                  hunk,
                                  selectedLineIds,
                                  isStagedView,
                                ),
                              )
                              .then(refreshStaging)
                          }
                          size="xs"
                          tone="accent"
                        >
                          <CheckIcon className="h-3 w-3" />
                        </IconButton>
                      )}
                      <IconButton
                        label={isStagedView ? "Unstage Hunk" : "Stage Hunk"}
                        onClick={() =>
                          void mut
                            .handleAction(
                              gitClient.applyHunkPatch(
                                snapshot.repoPath,
                                hunk.rawPatch,
                                isStagedView,
                              ),
                            )
                            .then(refreshStaging)
                        }
                        size="xs"
                        tone="subtle"
                      >
                        {isStagedView ? (
                          <MinusIcon className="h-3.5 w-3.5" />
                        ) : (
                          <PlusIcon className="h-3.5 w-3.5" />
                        )}
                      </IconButton>
                    </div>
                  </div>

                  <div className="overflow-x-auto py-1">
                    {hunk.lines.map((line) => {
                      const canSelect =
                        line.kind === "addition" || line.kind === "deletion";
                      const isLineSelected = selectedLineIds.includes(
                        line.index,
                      );

                      return (
                        <button
                          className={cn(
                            styles.diffLine,
                            line.kind === "addition"
                              ? styles.lineAdd
                              : line.kind === "deletion"
                                ? styles.lineDel
                                : styles.lineContext,
                            isLineSelected && styles.lineSelected,
                          )}
                          disabled={!canSelect}
                          key={line.index}
                          onClick={() => {
                            if (canSelect) {
                              toggleLineSelection(hunk.index, line.index);
                            }
                          }}
                          type="button"
                        >
                          <span className="w-8 text-right opacity-55 shrink-0">
                            {line.newLineNo || line.oldLineNo || ""}
                          </span>
                          <span className="w-3 shrink-0 font-bold">
                            {line.prefix}
                          </span>
                          <span>{line.content}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
