import React, { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useGitRepoMutations } from "@/modules/repository";
import { conflictKeys } from "../../hooks/conflictKeys";
import { useConflictDetailsQuery } from "../../hooks/useConflictQueries";
import { useConflictsUiStore } from "../../stores/conflicts.store";
import { conflictResolverStyles as styles } from "./conflict-resolver.styles";

export interface IConflictResolverPageProps {
  snapshot: IRepoSnapshot;
}

export function ConflictResolverPage({ snapshot }: IConflictResolverPageProps) {
  const qc = useQueryClient();
  const mut = useGitRepoMutations(snapshot.repoPath);

  const selectedConflictPath = useConflictsUiStore(
    (s) => s.selectedConflictPath,
  );
  const setSelectedConflictPath = useConflictsUiStore(
    (s) => s.setSelectedConflictPath,
  );

  const conflictedFiles = snapshot.workspace.files.filter(
    (f) => f.isConflicted,
  );

  useEffect(() => {
    if (!selectedConflictPath && conflictedFiles.length > 0) {
      setSelectedConflictPath(conflictedFiles[0].rawPath);
    }
  }, [selectedConflictPath, conflictedFiles, setSelectedConflictPath]);

  const detailsQuery = useConflictDetailsQuery(
    snapshot.repoPath,
    selectedConflictPath,
  );

  const handleResolve = async (strategy: "ours" | "theirs" | "both") => {
    if (!selectedConflictPath) return;
    await mut.handleAction(
      gitClient.resolveConflictFile(
        snapshot.repoPath,
        selectedConflictPath,
        strategy,
      ),
    );
    await qc.invalidateQueries({ queryKey: conflictKeys.all });
  };

  return (
    <div className={styles.grid}>
      <section className={styles.fileColumn}>
        <div className="flex items-center justify-between">
          <h2 className="text-[14px] font-semibold text-[var(--gg-ink)]">
            Conflicted Files ({conflictedFiles.length})
          </h2>
          {snapshot.operation.active && (
            <PillButton
              onClick={() =>
                void mut.handleAction(
                  gitClient.abortActiveOperation(snapshot.repoPath),
                )
              }
              size="xs"
              variant="danger"
            >
              Abort
            </PillButton>
          )}
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {conflictedFiles.length === 0 ? (
            <div className="py-8 text-center text-[12.5px] text-[var(--gg-ink-muted)]">
              All merge conflicts resolved.
            </div>
          ) : (
            conflictedFiles.map((f) => (
              <button
                className={cn(
                  styles.fileBtn,
                  selectedConflictPath === f.rawPath
                    ? styles.fileBtnActive
                    : styles.fileBtnIdle,
                )}
                key={f.rawPath}
                onClick={() => setSelectedConflictPath(f.rawPath)}
                type="button"
              >
                <div className="text-[12.5px] font-medium gg-mono truncate">
                  {f.filePath}
                </div>
              </button>
            ))
          )}
        </div>

        {conflictedFiles.length === 0 && snapshot.operation.active && (
          <PillButton
            onClick={() =>
              void mut.handleAction(
                gitClient.continueActiveOperation(snapshot.repoPath),
              )
            }
            variant="primary"
          >
            Continue {snapshot.operation.kind}
          </PillButton>
        )}
      </section>

      <section className={styles.pickerColumn}>
        {detailsQuery.data ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-[13.5px] font-semibold gg-mono text-[var(--gg-ink)]">
                  {detailsQuery.data.filePath}
                </div>
                <div className="text-[11.5px] text-[var(--gg-ink-muted)]">
                  {detailsQuery.data.conflictCount} conflict block(s)
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <PillButton
                  onClick={() => void handleResolve("ours")}
                  size="sm"
                >
                  Accept Ours
                </PillButton>
                <PillButton
                  onClick={() => void handleResolve("theirs")}
                  size="sm"
                >
                  Accept Theirs
                </PillButton>
                <PillButton
                  onClick={() => void handleResolve("both")}
                  size="sm"
                  variant="primary"
                >
                  Accept Both
                </PillButton>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 pr-0.5">
              {detailsQuery.data.blocks.map((block) => (
                <div className={styles.sideBySideGrid} key={block.index}>
                  <div className={styles.sideCard}>
                    <div className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                      {detailsQuery.data?.oursLabel} (Line {block.startLine})
                    </div>
                    <pre className={styles.codeBlock}>
                      {block.oursLines.join("\n") || "(empty)"}
                    </pre>
                  </div>
                  <div className={styles.sideCard}>
                    <div className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                      {detailsQuery.data?.theirsLabel}
                    </div>
                    <pre className={styles.codeBlock}>
                      {block.theirsLines.join("\n") || "(empty)"}
                    </pre>
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="flex-1 flex items-center justify-center text-[13px] text-[var(--gg-ink-muted)]">
            Select a conflicted file to compare Ours vs Theirs side-by-side.
          </div>
        )}
      </section>
    </div>
  );
}
