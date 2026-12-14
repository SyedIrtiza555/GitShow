import React, { useState } from "react";
import {
  CheckIcon,
  CopyIcon,
  GitCommitHorizontalIcon,
  GitForkIcon,
  Link2Icon,
  PlusIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { cn } from "@/shared/utils/cn";
import {
  extractAuthorInitials,
  SWIMLANE_ROLE_META,
} from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { ICommitNode } from "@/shared/types/git.types";
import { nodeHoverCardStyles as styles } from "./commit-node-hover-card.styles";

export interface ICommitNodeHoverCardProps {
  commit: ICommitNode;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onOpenContextActions: (commitHash: string) => void;
}

export function CommitNodeHoverCard({
  commit,
  onMouseEnter,
  onMouseLeave,
  onOpenContextActions,
}: ICommitNodeHoverCardProps) {
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const [copied, setCopied] = useState(false);

  const roleMeta = SWIMLANE_ROLE_META[commit.swimlaneRole];
  const extraCount =
    commit.badges.length + Math.max(0, commit.parentHashes.length - 1);

  const handleCopySha = (e: React.MouseEvent) => {
    e.stopPropagation();
    void gitClient.copyText(commit.hash).then(() => {
      setCopied(true);
      pushToast(`Copied ${commit.shortHash}`, "info");
      setTimeout(() => setCopied(false), 1200);
    });
  };

  return (
    <div
      className={styles.outerStage}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* 4 Curved Radial Action Satellites arcing around top-right corner */}
      <button
        aria-label="Inspect commit unified diff in Center-Peek"
        className={styles.sat1Peek}
        onClick={(e) => {
          e.stopPropagation();
          openCenterPeek(commit.hash, "diff");
        }}
        title="Center-Peek Commit & Unified Diffs"
        type="button"
      >
        <Link2Icon className="h-4 w-4" />
      </button>

      <button
        aria-label="Create branch from this commit"
        className={styles.sat2Branch}
        onClick={(e) => {
          e.stopPropagation();
          openModal({
            kind: "createBranch",
            startPoint: commit.hash,
            startLabel: commit.shortHash,
            suggestedPrefix: "feature/",
          });
        }}
        title="Branch from this commit"
        type="button"
      >
        <PlusIcon className="h-4 w-4" />
      </button>

      <button
        aria-label="Copy commit SHA"
        className={styles.sat3Copy}
        onClick={handleCopySha}
        title={`Copy SHA (${commit.shortHash})`}
        type="button"
      >
        {copied ? (
          <CheckIcon className="h-4 w-4 text-emerald-400" />
        ) : (
          <CopyIcon className="h-3.5 w-3.5" />
        )}
      </button>

      <button
        aria-label="Commit Git actions"
        className={styles.sat4Actions}
        onClick={(e) => {
          e.stopPropagation();
          onOpenContextActions(commit.hash);
        }}
        title="Checkout, Merge, Rebase, or Tag…"
        type="button"
      >
        <GitForkIcon className="h-3.5 w-3.5" />
      </button>

      {/* Main Squircle Commit Hover Card */}
      <div
        className={styles.cardBody}
        onClick={() => openCenterPeek(commit.hash, "diff")}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openCenterPeek(commit.hash, "diff");
          }
        }}
        role="button"
        tabIndex={0}
      >
        <div className={styles.topRow}>
          <div className={styles.nodeGlyphCircle}>
            <GitCommitHorizontalIcon className="h-4 w-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className={styles.titleText}>
              {commit.isHeadCommit
                ? `HEAD · ${commit.shortHash}`
                : `Commit ${commit.shortHash}`}
            </div>
          </div>
        </div>

        <p className={styles.summaryText}>{commit.subject}</p>

        <div className={styles.metaRow}>
          <div className="flex items-center min-w-0">
            <div className={styles.orbStack}>
              <span
                className={cn(styles.orbItemBase, styles.orbSky)}
                title={commit.authorName}
              >
                {extractAuthorInitials(commit.authorName)}
              </span>
              <span
                className={cn(styles.orbItemBase, styles.orbWarm)}
                title={roleMeta.label}
              />
              <span
                className={cn(styles.orbItemBase, styles.orbViolet)}
                title={commit.swimlaneBranchLabel || roleMeta.label}
              />
            </div>
            <span className={styles.orbCountText}>
              {extraCount > 0
                ? `+${extraCount} · ${commit.relativeTime}`
                : `${commit.authorName} · ${commit.relativeTime}`}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
