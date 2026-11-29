import React, { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckIcon,
  MinusIcon,
  PlusIcon,
  SparklesIcon,
  Trash2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useGitRepoMutations } from "@/modules/repository";
import { stagingKeys } from "../../hooks/stagingKeys";
import { useWorkingFileDiffQuery } from "../../hooks/useStagingQueries";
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
    if (!selectedFilePath && snapshot.workspace.files.length > 0) {
      const first = snapshot.workspace.files[0];
      selectFile(first.rawPath, first.hasUnstaged ? "unstaged" : "staged");
    }
  }, [selectedFilePath, snapshot.workspace.files, selectFile]);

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
      {/* Left Column: Staged, Unstaged & Commit Composer */}
      <section className={styles.leftColumn}>
        <div className={styles.sectionHeader}>
          <span>Staged ({stagedFiles.length})</span>
          {stagedFiles.length > 0 && (
            <PillButton
              onClick={() =>
                void mut
                  .handleAction(gitClient.unstageAll(snapshot.repoPath))
                  .then(refreshStaging)
              }
              size="xs"
            >
              Unstage All
            </PillButton>
          )}
        </div>

        <div className="max-h-36 overflow-y-auto space-y-1 pr-0.5">
          {stagedFiles.length === 0 ? (
            <div className="text-[12px] text-[var(--gg-ink-muted)] px-2 py-2">
              No files staged yet.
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
                onClick={() => selectFile(f.rawPath, "staged")}
              >
                <span className="text-[12px] font-medium truncate gg-mono">
                  {f.filePath}
                </span>
                <button
                  aria-label={`Unstage ${f.rawPath}`}
                  className="h-6 w-6 rounded-full hover:bg-black/8 dark:hover:bg-white/10 flex items-center justify-center cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    void mut
                      .handleAction(
                        gitClient.unstageFiles(snapshot.repoPath, [f.rawPath]),
                      )
                      .then(refreshStaging);
                  }}
                  title="Unstage file"
                  type="button"
                >
                  <MinusIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            ))
          )}
        </div>

        <div className={styles.sectionHeader}>
          <span>Changes ({unstagedFiles.length})</span>
          {unstagedFiles.length > 0 && (
            <PillButton
              onClick={() =>
                void mut
                  .handleAction(gitClient.stageAll(snapshot.repoPath))
                  .then(refreshStaging)
              }
              size="xs"
            >
              Stage All
            </PillButton>
          )}
        </div>

        <div className={styles.fileList}>
          {unstagedFiles.length === 0 ? (
            <div className="text-[12px] text-[var(--gg-ink-muted)] px-2 py-4">
              Working tree is clean.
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
                onClick={() => selectFile(f.rawPath, "unstaged")}
              >
                <div className="min-w-0 flex-1">
                  <div className="text-[12px] font-medium truncate gg-mono">
                    {f.filePath}
                  </div>
                  <div className="text-[10.5px] text-[var(--gg-ink-muted)]">
                    {f.statusLabel}
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    aria-label={`Discard ${f.rawPath}`}
                    className="h-6 w-6 rounded-full hover:bg-red-500/15 text-red-500 flex items-center justify-center cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      openModal({
                        kind: "confirmDiscardFiles",
                        trackedPaths: f.isUntracked ? [] : [f.rawPath],
                        untrackedPaths: f.isUntracked ? [f.rawPath] : [],
                        displayLabel: f.filePath,
                      });
                    }}
                    title="Discard file edits"
                    type="button"
                  >
                    <Trash2Icon className="h-3.5 w-3.5" />
                  </button>
                  <button
                    aria-label={`Stage ${f.rawPath}`}
                    className="h-6 w-6 rounded-full hover:bg-sky-500/15 text-sky-600 flex items-center justify-center cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      void mut
                        .handleAction(
                          gitClient.stageFiles(snapshot.repoPath, [f.rawPath]),
                        )
                        .then(refreshStaging);
                    }}
                    title="Stage file"
                    type="button"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Commit Composer */}
        <div className={styles.composerCard}>
          <textarea
            className={styles.composerInput}
            onChange={(e) => setCommitMessage(e.target.value)}
            placeholder={`Commit message on ${snapshot.head.displayName}…`}
            rows={2}
            value={commitMessage}
          />
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-1.5 text-[11.5px] text-[var(--gg-ink-secondary)] cursor-pointer">
              <input
                checked={amendCommit}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setAmendCommit(checked);
                  if (checked && !commitMessage.trim()) {
                    void gitClient
                      .getHeadCommitMessage(snapshot.repoPath)
                      .then((m) => setCommitMessage(m));
                  }
                }}
                type="checkbox"
              />
              <span>Amend</span>
            </label>

            <div className="flex items-center gap-1.5">
              <PillButton
                disabled={!commitMessage.trim() || stagedFiles.length === 0}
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
                variant="subtle"
              >
                <CheckIcon className="h-3.5 w-3.5" />
                Commit Staged
              </PillButton>
              <PillButton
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
                size="sm"
                variant="primary"
              >
                <SparklesIcon className="h-3.5 w-3.5" />
                Commit All
              </PillButton>
            </div>
          </div>
        </div>
      </section>

      {/* Right Column: Interactive Hunk & Line Staging Diff */}
      <section className={styles.rightColumn}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[13.5px] font-semibold text-[var(--gg-ink)] gg-mono">
              {activeEntry ? activeEntry.filePath : "Select a changed file"}
            </div>
            <div className="text-[11.5px] text-[var(--gg-ink-muted)]">
              Click any + / - line to stage or unstage individual lines, or stage entire hunks
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
          {(workingDiffQuery.data?.hunks ?? []).length === 0 ? (
            <div className="h-full flex items-center justify-center text-[13px] text-[var(--gg-ink-muted)]">
              {activeEntry
                ? "No diff hunks for this scope."
                : "Your working directory is clean."}
            </div>
          ) : (
            (workingDiffQuery.data?.hunks ?? []).map((hunk) => {
              const selectedLineIds = selectedLinesByHunk[hunk.index] ?? [];
              const isStagedView = diffScope === "staged";

              return (
                <div className={styles.hunkCard} key={hunk.index}>
                  <div className={styles.hunkBar}>
                    <span className="gg-mono text-sky-600 dark:text-sky-400 truncate">
                      {hunk.header}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {selectedLineIds.length > 0 && activeEntry && (
                        <PillButton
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
                          variant="primary"
                        >
                          {isStagedView ? "Unstage" : "Stage"}{" "}
                          {selectedLineIds.length} Line(s)
                        </PillButton>
                      )}
                      <PillButton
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
                      >
                        {isStagedView ? "Unstage Hunk" : "Stage Hunk"}
                      </PillButton>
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
                          <span className="w-8 text-right opacity-50 shrink-0">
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
