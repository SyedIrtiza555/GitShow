import React, { useEffect, useState } from "react";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { GlassModal, PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IRebasePlanInfo,
  IRebaseTodoEntry,
  RebaseAction,
} from "@/shared/types/git.types";
import { rebaseModalStyles as styles } from "./interactive-rebase-modal.styles";

export interface IInteractiveRebaseModalProps {
  repoPath: string;
  onCompleted: () => void;
}

export function InteractiveRebaseModal({
  repoPath,
  onCompleted,
}: IInteractiveRebaseModalProps) {
  const modal = useWorkspaceUiStore((s) => s.activeModal);
  const closeModal = useWorkspaceUiStore((s) => s.closeModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const [plan, setPlan] = useState<IRebasePlanInfo | null>(null);
  const [entries, setEntries] = useState<IRebaseTodoEntry[]>([]);
  const [loading, setLoading] = useState(false);

  const isOpen = modal.kind === "interactiveRebase";
  const baseSha = modal.kind === "interactiveRebase" ? modal.baseSha : "";

  useEffect(() => {
    if (!isOpen || !baseSha || !repoPath) return;
    setLoading(true);
    gitClient
      .prepareInteractiveRebase(repoPath, baseSha)
      .then((res) => {
        setPlan(res);
        setEntries(res.entries);
      })
      .catch((err: unknown) => {
        pushToast(
          err instanceof Error ? err.message : "Unable to prepare rebase",
          "error",
        );
        closeModal();
      })
      .finally(() => setLoading(false));
  }, [isOpen, baseSha, repoPath, closeModal, pushToast]);

  const moveRow = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= entries.length) return;
    const next = [...entries];
    const [picked] = next.splice(idx, 1);
    next.splice(target, 0, picked);
    setEntries(next);
  };

  return (
    <GlassModal
      onClose={closeModal}
      open={isOpen}
      subtitle={
        plan
          ? `Base commit ${plan.baseShortSha} · ${plan.baseSubject}`
          : "Loading commit sequence…"
      }
      title="Interactive Rebase"
      wide
    >
      {loading ? (
        <div className="py-8 text-center text-[13px] text-[var(--gg-ink-muted)]">
          Reading commits between base and HEAD…
        </div>
      ) : (
        <>
          {plan?.containsMerge && (
            <div className="mb-3 rounded-2xl bg-amber-500/12 border border-amber-500/20 px-3.5 py-2 text-[12px] text-amber-800 dark:text-amber-200">
              Merge commits in this range are automatically skipped so standard
              interactive rebase can run cleanly without{" "}
              <code className="gg-mono">pick</code> errors.
            </div>
          )}
          <div className={styles.list}>
            {entries.map((entry, idx) => (
              <div key={entry.hash}>
                <div className={styles.item}>
                  <select
                    className={styles.select}
                    onChange={(e) => {
                      const next = [...entries];
                      next[idx] = {
                        ...entry,
                        action: e.target.value as RebaseAction,
                      };
                      setEntries(next);
                    }}
                    value={entry.action}
                  >
                    <option value="pick">pick</option>
                    <option value="reword">reword</option>
                    <option value="squash">squash</option>
                    <option value="fixup">fixup</option>
                    <option value="drop">drop</option>
                  </select>

                  <span className="text-[11.5px] gg-mono text-sky-500 font-semibold">
                    {entry.shortHash}
                  </span>
                  <span className="text-[12.5px] font-medium text-[var(--gg-ink)] truncate flex-1">
                    {entry.subject}
                  </span>

                  <div className="flex items-center gap-0.5">
                    <button
                      className={styles.moveBtn}
                      disabled={idx === 0}
                      onClick={() => moveRow(idx, -1)}
                      type="button"
                    >
                      <ArrowUpIcon className="h-3.5 w-3.5" />
                    </button>
                    <button
                      className={styles.moveBtn}
                      disabled={idx === entries.length - 1}
                      onClick={() => moveRow(idx, 1)}
                      type="button"
                    >
                      <ArrowDownIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {(entry.action === "reword" || entry.action === "squash") && (
                  <input
                    className={styles.rewordInput}
                    onChange={(e) => {
                      const next = [...entries];
                      next[idx] = { ...entry, newMessage: e.target.value };
                      setEntries(next);
                    }}
                    placeholder="Updated commit message…"
                    value={entry.newMessage}
                  />
                )}
              </div>
            ))}
          </div>

          <div className={styles.footer}>
            <span className="text-[11.5px] text-[var(--gg-ink-muted)]">
              {plan?.hasPushed
                ? "Note: Rewriting pushed commits requires Force Push (--force-with-lease)."
                : "All commits in range are local."}
            </span>
            <div className="flex items-center gap-2">
              <PillButton onClick={closeModal} variant="ghost">
                Cancel
              </PillButton>
              <PillButton
                disabled={entries.length === 0}
                onClick={() => {
                  void gitClient
                    .executeInteractiveRebase(repoPath, baseSha, entries)
                    .then((res) => {
                      pushToast(res.message, res.ok ? "success" : "error");
                      onCompleted();
                      if (res.ok) closeModal();
                    });
                }}
                variant="primary"
              >
                Start Rebase
              </PillButton>
            </div>
          </div>
        </>
      )}
    </GlassModal>
  );
}
