import React, { useEffect, useState } from "react";
import { gitClient } from "@/shared/api-client/gitClient";
import { GlassModal, PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useGitRepoMutations } from "../hooks/useRepositoryData";
import { gitModalsStyles as styles } from "./git-action-modals.styles";

export interface IGitActionModalsProps {
  snapshot: IRepoSnapshot | null;
  onOpenRepo: (path: string) => void;
}

export function GitActionModals({
  snapshot,
  onOpenRepo,
}: IGitActionModalsProps) {
  const modal = useWorkspaceUiStore((s) => s.activeModal);
  const closeModal = useWorkspaceUiStore((s) => s.closeModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const repoPath = snapshot?.repoPath ?? "";
  const mut = useGitRepoMutations(repoPath);

  const [textA, setTextA] = useState("");
  const [textB, setTextB] = useState("");
  const [flagA, setFlagA] = useState(true);
  const [flagB, setFlagB] = useState(false);

  useEffect(() => {
    setTextA("");
    setTextB("");
    setFlagA(true);
    setFlagB(false);

    if (modal.kind === "createBranch") {
      setTextA(modal.suggestedPrefix ?? "feature/");
      setFlagA(true);
    } else if (modal.kind === "renameBranch") {
      setTextA(modal.oldName);
    } else if (modal.kind === "mergeBranch") {
      const firstOther =
        snapshot?.branches.find((b) => !b.isCurrentHead)?.localName ?? "";
      setTextA(modal.sourceRef ?? firstOther);
      setFlagA(true); // --no-ff preserves Git-Flow swimlane arcs!
    } else if (modal.kind === "initRepo") {
      setTextA(modal.initialFolder);
    } else if (modal.kind === "addWorktree") {
      setTextA(`${modal.defaultParentDir}-wt`);
      setTextB("feature/worktree-task");
      setFlagA(true);
    }
  }, [modal, snapshot]);

  if (
    modal.kind === "none" ||
    modal.kind === "blame" ||
    modal.kind === "interactiveRebase"
  ) {
    return null;
  }

  return (
    <>
      <GlassModal
        onClose={closeModal}
        open={modal.kind === "quickCommit"}
        subtitle={
          snapshot
            ? `Stage all changes (${snapshot.workspace.totalChangedCount} file(s)) & commit to ${snapshot.head.displayName}`
            : undefined
        }
        title="Quick Commit"
      >
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Commit Summary</label>
          <input
            autoFocus
            className={styles.input}
            onChange={(e) => setTextA(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && textA.trim()) {
                void mut.quickCommitAll(textA, flagB).then((r) => {
                  if (r.ok) closeModal();
                });
              }
            }}
            placeholder="Describe what changed…"
            value={textA}
          />
        </div>
        <label className={styles.checkRow}>
          <input
            checked={flagB}
            onChange={(e) => setFlagB(e.target.checked)}
            type="checkbox"
          />
          <span>Amend previous commit</span>
        </label>
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            disabled={!textA.trim()}
            onClick={() => {
              void mut.quickCommitAll(textA, flagB).then((r) => {
                if (r.ok) closeModal();
              });
            }}
            variant="primary"
          >
            Stage & Commit
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "createBranch"}
        subtitle={
          modal.kind === "createBranch"
            ? `Branching from ${modal.startLabel}`
            : undefined
        }
        title="New Git-Flow Branch"
      >
        <div className={styles.presetRow}>
          {["feature/", "develop", "release/", "hotfix/"].map((prefix) => (
            <button
              className={styles.presetChip}
              key={prefix}
              onClick={() => setTextA(prefix)}
              type="button"
            >
              {prefix}
            </button>
          ))}
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Branch Name</label>
          <input
            autoFocus
            className={styles.input}
            onChange={(e) => setTextA(e.target.value)}
            placeholder="feature/swimlane-cards"
            value={textA}
          />
        </div>
        <label className={styles.checkRow}>
          <input
            checked={flagA}
            onChange={(e) => setFlagA(e.target.checked)}
            type="checkbox"
          />
          <span>Switch to new branch immediately</span>
        </label>
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            disabled={!textA.trim() || textA.endsWith("/")}
            onClick={() => {
              if (modal.kind !== "createBranch") return;
              mut.createBranch.mutate(
                {
                  branchName: textA.trim(),
                  startPoint: modal.startPoint,
                  checkout: flagA,
                },
                {
                  onSuccess: (r) => {
                    if (r.ok) closeModal();
                  },
                },
              );
            }}
            variant="primary"
          >
            Create Branch
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "mergeBranch"}
        subtitle={
          snapshot ? `Target branch: ${snapshot.head.displayName}` : undefined
        }
        title="Merge Branch"
      >
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Source Branch to Merge</label>
          <select
            className={styles.input}
            onChange={(e) => setTextA(e.target.value)}
            value={textA}
          >
            <option value="">Select branch…</option>
            {snapshot?.branches
              .filter((b) => !b.isCurrentHead)
              .map((b) => (
                <option key={b.localName} value={b.localName}>
                  {b.localName} ({b.shortSha})
                </option>
              ))}
          </select>
        </div>
        <label className={styles.checkRow}>
          <input
            checked={flagA}
            onChange={(e) => setFlagA(e.target.checked)}
            type="checkbox"
          />
          <span>
            Create merge commit (<code>--no-ff</code>) to preserve Git-Flow arc
          </span>
        </label>
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            disabled={!textA.trim()}
            onClick={() => {
              mut.mergeBranch.mutate(
                { sourceRef: textA.trim(), noFastForward: flagA },
                {
                  onSuccess: () => closeModal(),
                },
              );
            }}
            variant="primary"
          >
            Merge Branch
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "createTag"}
        subtitle={
          modal.kind === "createTag"
            ? `Attach tag callout to commit ${modal.shortSha}`
            : undefined
        }
        title="Create Release Tag"
      >
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Tag Version / Name</label>
          <input
            autoFocus
            className={styles.input}
            onChange={(e) => setTextA(e.target.value)}
            placeholder="v1.0.0"
            value={textA}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Release Notes (optional)</label>
          <input
            className={styles.input}
            onChange={(e) => setTextB(e.target.value)}
            placeholder="Production milestone release"
            value={textB}
          />
        </div>
        {modal.kind === "createTag" && modal.hasRemote && (
          <label className={styles.checkRow}>
            <input
              checked={flagB}
              onChange={(e) => setFlagB(e.target.checked)}
              type="checkbox"
            />
            <span>Push tag to remote immediately</span>
          </label>
        )}
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            disabled={!textA.trim()}
            onClick={() => {
              if (modal.kind !== "createTag") return;
              mut.createTag.mutate(
                {
                  tagName: textA.trim(),
                  targetSha: modal.targetSha,
                  message: textB.trim(),
                  pushToRemote: flagB,
                },
                {
                  onSuccess: (r) => {
                    if (r.ok) closeModal();
                  },
                },
              );
            }}
            variant="primary"
          >
            Create Tag
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "stashSave"}
        subtitle="Save uncommitted edits onto the stash shelf"
        title="Stash Working Tree"
      >
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Stash Note (optional)</label>
          <input
            autoFocus
            className={styles.input}
            onChange={(e) => setTextA(e.target.value)}
            placeholder="WIP: refactoring swimlanes"
            value={textA}
          />
        </div>
        <label className={styles.checkRow}>
          <input
            checked={flagA}
            onChange={(e) => setFlagA(e.target.checked)}
            type="checkbox"
          />
          <span>Include untracked files (-u)</span>
        </label>
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            onClick={() => {
              void mut
                .handleAction(gitClient.stashSave(repoPath, textA, flagA))
                .then((r) => {
                  if (r.ok) closeModal();
                });
            }}
            variant="primary"
          >
            Save Stash
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "initRepo"}
        subtitle="Create a clean Git repository with main branch"
        title="Initialize Repository"
      >
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Target Directory</label>
          <div className="flex gap-2">
            <input
              className={styles.input}
              onChange={(e) => setTextA(e.target.value)}
              placeholder="C:\Projects\my-new-repo"
              value={textA}
            />
            <PillButton
              onClick={() => {
                void gitClient.pickRepositoryFolder().then((f) => {
                  if (f) setTextA(f);
                });
              }}
            >
              Browse
            </PillButton>
          </div>
        </div>
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            disabled={!textA.trim()}
            onClick={() => {
              void gitClient.initializeRepository(textA.trim()).then((res) => {
                pushToast(res.message, res.ok ? "success" : "error");
                if (res.ok) {
                  closeModal();
                  onOpenRepo(textA.trim());
                }
              });
            }}
            variant="primary"
          >
            git init
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "addWorktree"}
        subtitle="Check out a second branch side-by-side without stashing"
        title="Add Linked Worktree"
      >
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Worktree Folder</label>
          <input
            className={styles.input}
            onChange={(e) => setTextA(e.target.value)}
            value={textA}
          />
        </div>
        <div className={styles.fieldGroup}>
          <label className={styles.label}>Branch Name</label>
          <input
            className={styles.input}
            onChange={(e) => setTextB(e.target.value)}
            value={textB}
          />
        </div>
        <label className={styles.checkRow}>
          <input
            checked={flagA}
            onChange={(e) => setFlagA(e.target.checked)}
            type="checkbox"
          />
          <span>Create new branch (-b)</span>
        </label>
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            disabled={!textA.trim() || !textB.trim()}
            onClick={() => {
              void mut
                .handleAction(
                  gitClient.addWorktree(repoPath, textA, textB, flagA),
                )
                .then((r) => {
                  if (r.ok) closeModal();
                });
            }}
            variant="primary"
          >
            Add Worktree
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "confirmDeleteBranch"}
        subtitle={
          modal.kind === "confirmDeleteBranch"
            ? `Delete branch '${modal.branchName}'?`
            : undefined
        }
        title="Delete Branch"
      >
        <label className={styles.checkRow}>
          <input
            checked={flagB}
            onChange={(e) => setFlagB(e.target.checked)}
            type="checkbox"
          />
          <span>Force delete even if unmerged (-D)</span>
        </label>
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            onClick={() => {
              if (modal.kind !== "confirmDeleteBranch") return;
              const call = modal.isRemote
                ? gitClient.deleteRemoteBranch(repoPath, modal.branchName)
                : gitClient.deleteLocalBranch(repoPath, modal.branchName, flagB);
              void mut.handleAction(call).then((r) => {
                if (r.ok) closeModal();
              });
            }}
            variant="danger"
          >
            Delete Branch
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "confirmResetHard"}
        subtitle={
          modal.kind === "confirmResetHard"
            ? `Hard reset HEAD to ${modal.shortSha} (${modal.subject})? Uncommitted work will be discarded.`
            : undefined
        }
        title="Confirm Hard Reset"
      >
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            onClick={() => {
              if (modal.kind !== "confirmResetHard") return;
              void mut
                .handleAction(
                  gitClient.resetBranch(repoPath, modal.targetSha, "hard"),
                )
                .then((r) => {
                  if (r.ok) closeModal();
                });
            }}
            variant="danger"
          >
            Reset --hard
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "confirmDiscardFiles"}
        subtitle={
          modal.kind === "confirmDiscardFiles"
            ? `Permanently discard local edits in ${modal.displayLabel}?`
            : undefined
        }
        title="Discard Local Changes"
      >
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            onClick={() => {
              if (modal.kind !== "confirmDiscardFiles") return;
              void mut
                .handleAction(
                  gitClient.discardFiles(
                    repoPath,
                    modal.trackedPaths,
                    modal.untrackedPaths,
                  ),
                )
                .then((r) => {
                  if (r.ok) closeModal();
                });
            }}
            variant="danger"
          >
            Discard Changes
          </PillButton>
        </div>
      </GlassModal>

      <GlassModal
        onClose={closeModal}
        open={modal.kind === "confirmDropStash"}
        subtitle={
          modal.kind === "confirmDropStash"
            ? `Drop ${modal.selector} (${modal.summary})?`
            : undefined
        }
        title="Drop Stash"
      >
        <div className={styles.footer}>
          <PillButton onClick={closeModal} variant="ghost">
            Cancel
          </PillButton>
          <PillButton
            onClick={() => {
              if (modal.kind !== "confirmDropStash") return;
              void mut
                .handleAction(gitClient.stashDrop(repoPath, modal.selector))
                .then((r) => {
                  if (r.ok) closeModal();
                });
            }}
            variant="danger"
          >
            Drop Stash
          </PillButton>
        </div>
      </GlassModal>
    </>
  );
}
