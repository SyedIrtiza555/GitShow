import React from "react";
import {
  CopyIcon,
  ExternalLinkIcon,
  FileSearchIcon,
  HistoryIcon,
  XIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import {
  GlassModal,
  PillButton,
  SegmentedPill,
} from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import {
  extractAuthorInitials,
  SWIMLANE_ROLE_META,
} from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { ICommitNode, IRepoSnapshot } from "@/shared/types/git.types";
import {
  useCommitDetailsQuery,
  useCommitDiffQuery,
  useFileBlameQuery,
} from "../hooks/useInspectorQueries";
import { commitInspectorStyles as styles } from "./commit-inspector-card.styles";

export interface ICommitInspectorCardProps {
  snapshot: IRepoSnapshot;
  commit: ICommitNode | null;
}

export function CommitInspectorCard({
  snapshot,
  commit,
}: ICommitInspectorCardProps) {
  const inspectorTab = useWorkspaceUiStore((s) => s.inspectorTab);
  const setInspectorTab = useWorkspaceUiStore((s) => s.setInspectorTab);
  const setInspectorOpen = useWorkspaceUiStore((s) => s.setInspectorOpen);
  const setFileHistoryPath = useWorkspaceUiStore((s) => s.setFileHistoryPath);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const activeCommit = commit ?? snapshot.commits[0] ?? null;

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

  if (!activeCommit) return null;

  const roleMeta = SWIMLANE_ROLE_META[activeCommit.swimlaneRole];

  return (
    <aside className={styles.shell}>
      <div className={styles.header}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div className={styles.avatar}>
            {extractAuthorInitials(activeCommit.authorName)}
          </div>
          <div className="min-w-0">
            <div className={styles.authorName}>{activeCommit.authorName}</div>
            <div className={styles.dateSub}>
              {activeCommit.relativeTime} ·{" "}
              <span className="gg-mono">{activeCommit.shortHash}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span
            className={cn(
              "px-2 py-0.5 rounded-full text-[10.5px] font-semibold",
              roleMeta.pillBg,
              roleMeta.pillText,
            )}
          >
            {roleMeta.label}
          </span>
          <button
            aria-label="Hide inspector"
            className="h-7 w-7 rounded-full hover:bg-[var(--gg-tile)] flex items-center justify-center text-[var(--gg-ink-muted)] cursor-pointer"
            onClick={() => setInspectorOpen(false)}
            type="button"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className={styles.messageBox}>
        {detailsQuery.data?.fullMessage ?? activeCommit.subject}
      </div>

      <div className="flex items-center justify-between gap-2">
        <SegmentedPill
          onChange={setInspectorTab}
          options={[
            { value: "overview", label: "Files" },
            { value: "diff", label: "Patch Diff" },
          ]}
          value={inspectorTab}
        />

        <div className="flex items-center gap-1">
          <PillButton
            onClick={() => {
              void gitClient.copyText(activeCommit.hash).then(() => {
                pushToast(`Copied ${activeCommit.shortHash}`, "info");
              });
            }}
            size="xs"
            title="Copy full commit SHA"
          >
            <CopyIcon className="h-3 w-3" />
            <span>SHA</span>
          </PillButton>
          {snapshot.remoteWeb.hasWebUrl && !activeCommit.isStash && (
            <PillButton
              onClick={() => {
                void gitClient.openCommitOnRemote(
                  snapshot.remoteWeb,
                  activeCommit.hash,
                );
              }}
              size="xs"
              title={`Open on ${snapshot.remoteWeb.providerName}`}
            >
              <ExternalLinkIcon className="h-3 w-3" />
            </PillButton>
          )}
        </div>
      </div>

      {inspectorTab === "overview" && !activeCommit.isStash ? (
        <div className={styles.scrollBody}>
          <div className="px-1 text-[11px] font-medium text-[var(--gg-ink-muted)]">
            {detailsQuery.data?.statSummary ?? "Changed files"}
          </div>
          {(detailsQuery.data?.files ?? []).map((f) => (
            <div className={styles.fileRow} key={f.filePath}>
              <div className="min-w-0 flex-1">
                <div className="text-[12px] font-medium text-[var(--gg-ink)] truncate gg-mono">
                  {f.filePath}
                </div>
                <div className="text-[10.5px] text-[var(--gg-ink-muted)]">
                  {f.changePill}
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  className="p-1.5 rounded-full hover:bg-black/6 dark:hover:bg-white/10 text-[var(--gg-ink-secondary)] cursor-pointer"
                  onClick={() => setFileHistoryPath(f.filePath)}
                  title="Filter swimlanes by this file's history"
                  type="button"
                >
                  <HistoryIcon className="h-3.5 w-3.5" />
                </button>
                {!f.isBinary && (
                  <button
                    className="p-1.5 rounded-full hover:bg-black/6 dark:hover:bg-white/10 text-[var(--gg-ink-secondary)] cursor-pointer"
                    onClick={() =>
                      openModal({
                        kind: "blame",
                        filePath: f.filePath,
                        rev: activeCommit.hash,
                      })
                    }
                    title="Inspect git blame"
                    type="button"
                  >
                    <FileSearchIcon className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.diffContainer}>
          {(diffQuery.data ?? []).map((line, idx) => (
            <div
              className={
                line.kind === "addition"
                  ? styles.diffAdd
                  : line.kind === "deletion"
                    ? styles.diffDel
                    : line.kind === "hunk"
                      ? styles.diffHunk
                      : line.kind === "header"
                        ? styles.diffHeader
                        : styles.diffContext
              }
              key={idx}
            >
              {line.text}
            </div>
          ))}
        </div>
      )}
    </aside>
  );
}

export function BlameModal({ repoPath }: { repoPath: string }) {
  const modal = useWorkspaceUiStore((s) => s.activeModal);
  const closeModal = useWorkspaceUiStore((s) => s.closeModal);
  const selectCommit = useWorkspaceUiStore((s) => s.selectCommit);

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
          <div className="py-8 text-center text-[var(--gg-ink-muted)]">
            Running native git blame…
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
                  selectCommit(line.hash);
                  closeModal();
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
