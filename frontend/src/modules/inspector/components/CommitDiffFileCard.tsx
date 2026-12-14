import React from "react";
import {
  ChevronDownIcon,
  ChevronRightIcon,
  FileSearchIcon,
  HistoryIcon,
} from "lucide-react";
import { IconButton, PillButton } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import type {
  IUnifiedFilePatch,
  UnifiedFileStatus,
} from "../utils/unifiedDiffParser";
import { centerPeekStyles as styles } from "./commit-center-peek.styles";

export interface ICommitDiffFileCardProps {
  file: IUnifiedFilePatch;
  isCollapsed: boolean;
  isStash: boolean;
  commitHash: string;
  onToggleCollapse: () => void;
  onExpand: () => void;
  onFilterFileHistory: (filePath: string) => void;
  onOpenBlame: (filePath: string, rev: string) => void;
}

function statusPillClasses(status: UnifiedFileStatus): {
  label: string;
  title: string;
  cls: string;
} {
  switch (status) {
    case "added":
      return {
        label: "A",
        title: "Added file",
        cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
      };
    case "deleted":
      return {
        label: "D",
        title: "Deleted file",
        cls: "bg-red-500/15 text-red-600 dark:text-red-300",
      };
    case "renamed":
      return {
        label: "R",
        title: "Renamed file",
        cls: "bg-amber-500/16 text-amber-700 dark:text-amber-300",
      };
    case "binary":
      return {
        label: "BIN",
        title: "Binary file",
        cls: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
      };
    default:
      return {
        label: "M",
        title: "Modified file",
        cls: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
      };
  }
}

export function CommitDiffFileCard({
  file,
  isCollapsed,
  isStash,
  commitHash,
  onToggleCollapse,
  onExpand,
  onFilterFileHistory,
  onOpenBlame,
}: ICommitDiffFileCardProps) {
  const badge = statusPillClasses(file.status);

  return (
    <div className={styles.fileCard}>
      <div className={styles.fileCardHeader}>
        <button
          aria-expanded={!isCollapsed}
          className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
          onClick={onToggleCollapse}
          type="button"
        >
          {isCollapsed ? (
            <ChevronRightIcon className="h-4 w-4 text-[var(--gg-ink-muted)] shrink-0" />
          ) : (
            <ChevronDownIcon className="h-4 w-4 text-[var(--gg-ink-muted)] shrink-0" />
          )}
          <span
            className={cn(styles.statusBadgeBase, badge.cls)}
            title={badge.title}
          >
            {badge.label}
          </span>
          <span className="text-[12.5px] font-semibold gg-mono text-[var(--gg-ink)] truncate">
            {file.status === "renamed"
              ? `${file.oldPath} → ${file.filePath}`
              : file.filePath}
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11.5px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
            +{file.additions}
          </span>
          <span className="text-[11.5px] font-semibold text-red-500 dark:text-red-400 tabular-nums">
            -{file.deletions}
          </span>

          {!isStash && (
            <>
              <IconButton
                label={`Filter history: ${file.filePath}`}
                onClick={() => onFilterFileHistory(file.filePath)}
                size="xs"
              >
                <HistoryIcon className="h-3.5 w-3.5" />
              </IconButton>
              {!file.isBinary && (
                <IconButton
                  label={`Inspect blame: ${file.filePath}`}
                  onClick={() => onOpenBlame(file.filePath, commitHash)}
                  size="xs"
                >
                  <FileSearchIcon className="h-3.5 w-3.5" />
                </IconButton>
              )}
            </>
          )}
        </div>
      </div>

      {isCollapsed ? (
        file.collapseReason ? (
          <div className={styles.collapsedNotice}>
            <span>{file.collapseReason}</span>
            <PillButton onClick={onExpand} size="xs">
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
                <span className="font-semibold tracking-[-0.01em] font-sans">
                  {hunk.header}
                </span>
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
}
