import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckIcon,
  ChevronRightIcon,
  CopyIcon,
  EyeIcon,
  GitBranchPlusIcon,
  GitCommitHorizontalIcon,
  GitMergeIcon,
  RotateCcwIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  TagIcon,
  Undo2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { ICommitNode, IRepoSnapshot } from "@/shared/types/git.types";
import type { IContextMenuAnchor } from "../../../stores/graph.store";
import {
  computeClampedMenuPosition,
  type IClampedMenuPlacement,
} from "../../../utils/contextMenuPosition";
import { commitContextMenuStyles as styles } from "./commit-context-menu.styles";

export { computeClampedMenuPosition, type IClampedMenuPlacement };

export interface ICommitContextMenuProps {
  commit: ICommitNode | null;
  anchor?: IContextMenuAnchor | null;
  snapshot: IRepoSnapshot;
  onClose: () => void;
  onCheckout: (refOrSha: string) => void;
  onMerge: (sourceRef: string) => void;
  onRebase: (targetRef: string) => void;
  onCherryPick: (sha: string) => void;
  onRevert: (sha: string, isMerge: boolean) => void;
  onResetSoftMixed: (sha: string, mode: "soft" | "mixed") => void;
}

function useViewportClampedMenu(
  isOpen: boolean,
  commitHash: string | null,
  anchor: IContextMenuAnchor | null | undefined,
  menuRef: React.RefObject<HTMLDivElement | null>,
  onClose: () => void,
) {
  const [placement, setPlacement] = useState<IClampedMenuPlacement>({
    left: anchor?.x ?? 0,
    top: anchor?.y ?? 0,
    submenuSide: "right",
    submenuAlign: "top",
  });

  useLayoutEffect(() => {
    if (!isOpen || !menuRef.current) return;

    const updatePlacement = () => {
      const el = menuRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      setPlacement(
        computeClampedMenuPosition(
          anchor,
          rect.width || 224,
          rect.height || 260,
          window.innerWidth,
          window.innerHeight,
        ),
      );
    };

    updatePlacement();
    menuRef.current.focus({ preventScroll: true });

    const onScroll = (e: Event) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      onClose();
    };

    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [isOpen, commitHash, anchor, menuRef, onClose]);

  return placement;
}

export function CommitContextMenu({
  commit,
  anchor,
  snapshot,
  onClose,
  onCheckout,
  onMerge,
  onRebase,
  onCherryPick,
  onRevert,
  onResetSoftMixed,
}: ICommitContextMenuProps) {
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const menuRef = useRef<HTMLDivElement | null>(null);
  const submenuRef = useRef<HTMLDivElement | null>(null);
  const submenuTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  useEffect(() => {
    setIsAdvancedOpen(false);
  }, [commit?.hash, anchor]);

  const placement = useViewportClampedMenu(
    Boolean(commit),
    commit?.hash ?? null,
    anchor,
    menuRef,
    onClose,
  );

  if (!commit) return null;

  const isHead = commit.isHeadCommit;
  const isStash = commit.isStash;

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      if (isAdvancedOpen) {
        setIsAdvancedOpen(false);
        submenuTriggerRef.current?.focus();
      } else {
        onClose();
      }
      return;
    }

    if (e.key === "ArrowLeft" && isAdvancedOpen) {
      e.preventDefault();
      setIsAdvancedOpen(false);
      submenuTriggerRef.current?.focus();
      return;
    }

    if (
      e.key === "ArrowRight" &&
      document.activeElement === submenuTriggerRef.current
    ) {
      e.preventDefault();
      setIsAdvancedOpen(true);
      requestAnimationFrame(() => {
        const firstSub = submenuRef.current?.querySelector<HTMLButtonElement>(
          'button[role="menuitem"]',
        );
        firstSub?.focus();
      });
      return;
    }

    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const inSubmenu =
        isAdvancedOpen &&
        submenuRef.current?.contains(document.activeElement);
      const scope = inSubmenu ? submenuRef.current : menuRef.current;
      if (!scope) return;

      const buttons = Array.from(
        scope.querySelectorAll<HTMLButtonElement>(
          ':scope > button[role="menuitem"], :scope > div > button[role="menuitem"]',
        ),
      );
      if (buttons.length === 0) return;

      const idx = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const delta = e.key === "ArrowDown" ? 1 : -1;
      const nextIdx =
        idx === -1
          ? e.key === "ArrowDown"
            ? 0
            : buttons.length - 1
          : (idx + delta + buttons.length) % buttons.length;
      buttons[nextIdx]?.focus();
    }
  };

  const menuTree = (
    <>
      <div
        className={styles.backdrop}
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        aria-label="Snapshot actions"
        className={styles.card}
        onKeyDown={handleKeyDown}
        ref={menuRef}
        role="menu"
        style={{ left: placement.left, top: placement.top }}
        tabIndex={-1}
      >
        <div className={styles.header}>
          <div className="flex items-center gap-1.5 text-[11px] gg-mono text-[var(--gg-accent-text)] font-semibold truncate">
            <span>{commit.shortHash}</span>
            {isHead && (
              <span className="rounded px-1 py-0.5 text-[9.5px] leading-none bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)]">
                HEAD
              </span>
            )}
            {commit.swimlaneBranchLabel ? (
              <span className="truncate text-[var(--gg-ink-muted)] font-normal">
                · {commit.swimlaneBranchLabel}
              </span>
            ) : null}
          </div>
          <div className="text-[12px] font-medium text-[var(--gg-ink)] truncate mt-0.5">
            {commit.subject}
          </div>
        </div>

        {/* Group 1: Everyday Snapshot Actions */}
        <button
          className={styles.item}
          onClick={() => {
            onClose();
            openCenterPeek(commit.hash, "diff");
          }}
          onMouseEnter={() => setIsAdvancedOpen(false)}
          role="menuitem"
          type="button"
        >
          <EyeIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
          <span>Inspect Diff</span>
        </button>

        {!isHead && !isStash && (
          <button
            className={styles.item}
            onClick={() => {
              onClose();
              onCheckout(commit.hash);
            }}
            onMouseEnter={() => setIsAdvancedOpen(false)}
            role="menuitem"
            type="button"
          >
            <CheckIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
            <span>Switch to Snapshot</span>
          </button>
        )}

        {!isStash && (
          <button
            className={styles.item}
            onClick={() => {
              onClose();
              openModal({
                kind: "createBranch",
                startPoint: commit.hash,
                startLabel: commit.shortHash,
                suggestedPrefix: "feature/",
              });
            }}
            onMouseEnter={() => setIsAdvancedOpen(false)}
            role="menuitem"
            type="button"
          >
            <GitBranchPlusIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
            <span>New Branch Here…</span>
          </button>
        )}

        {!isStash && (
          <button
            className={styles.item}
            onClick={() => {
              onClose();
              onRevert(commit.hash, commit.isMergeCommit);
            }}
            onMouseEnter={() => setIsAdvancedOpen(false)}
            role="menuitem"
            type="button"
          >
            <Undo2Icon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)] shrink-0" />
            <span>Undo Snapshot</span>
          </button>
        )}

        <div className={styles.separator} role="separator" />

        {/* Group 2: Reference & Release */}
        <button
          className={styles.item}
          onClick={() => {
            onClose();
            void gitClient.copyText(commit.hash).then(() => {
              pushToast(`Copied ${commit.shortHash}`, "info");
            });
          }}
          onMouseEnter={() => setIsAdvancedOpen(false)}
          role="menuitem"
          type="button"
        >
          <CopyIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] shrink-0" />
          <span>Copy Commit SHA</span>
        </button>

        {!isStash && (
          <button
            className={styles.item}
            onClick={() => {
              onClose();
              openModal({
                kind: "createTag",
                targetSha: commit.hash,
                shortSha: commit.shortHash,
                hasRemote: snapshot.remotes.length > 0,
              });
            }}
            onMouseEnter={() => setIsAdvancedOpen(false)}
            role="menuitem"
            type="button"
          >
            <TagIcon className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
            <span>Tag Version…</span>
          </button>
        )}

        {/* Group 3: Progressive Disclosure Submenu for History & Destructive Ops */}
        {!isStash && (
          <>
            <div className={styles.separator} role="separator" />
            <div
              className="relative"
              onMouseEnter={() => setIsAdvancedOpen(true)}
              onMouseLeave={() => setIsAdvancedOpen(false)}
            >
              <button
                aria-expanded={isAdvancedOpen}
                aria-haspopup="menu"
                className={cn(
                  styles.submenuTrigger,
                  isAdvancedOpen && styles.submenuTriggerOpen,
                )}
                onClick={() => setIsAdvancedOpen((v) => !v)}
                ref={submenuTriggerRef}
                role="menuitem"
                type="button"
              >
                <span className="flex items-center gap-2">
                  <SlidersHorizontalIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] shrink-0" />
                  <span>Advanced</span>
                </span>
                <ChevronRightIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] shrink-0" />
              </button>

              {isAdvancedOpen && (
                <div
                  className={cn(
                    "absolute z-50",
                    placement.submenuSide === "right"
                      ? "left-full pl-1.5"
                      : "right-full pr-1.5",
                    placement.submenuAlign === "bottom" ? "bottom-0" : "top-0",
                  )}
                >
                  <div
                    aria-label="Advanced snapshot actions"
                    className="gg-glass-popover w-56 rounded-xl p-1.5 shadow-[var(--gg-shadow-dock)] select-none"
                    ref={submenuRef}
                    role="menu"
                  >
                    {!isHead && (
                      <>
                        <button
                          className={styles.item}
                          onClick={() => {
                            onClose();
                            onCherryPick(commit.hash);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <SparklesIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
                          <span>Cherry-Pick Here</span>
                        </button>

                        <button
                          className={styles.item}
                          onClick={() => {
                            onClose();
                            onMerge(commit.hash);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <GitMergeIcon className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                          <span className="truncate">
                            Merge into {snapshot.head.displayName}
                          </span>
                        </button>

                        <button
                          className={styles.item}
                          onClick={() => {
                            onClose();
                            onRebase(commit.hash);
                          }}
                          role="menuitem"
                          type="button"
                        >
                          <GitCommitHorizontalIcon className="h-3.5 w-3.5 text-emerald-500 shrink-0" />
                          <span>Rebase Onto Here</span>
                        </button>

                        <div className={styles.separator} role="separator" />
                      </>
                    )}

                    <button
                      className={styles.item}
                      onClick={() => {
                        onClose();
                        openModal({
                          kind: "interactiveRebase",
                          baseSha: commit.hash,
                        });
                      }}
                      role="menuitem"
                      type="button"
                    >
                      <GitCommitHorizontalIcon className="h-3.5 w-3.5 text-[var(--gg-ink-secondary)] shrink-0" />
                      <span>Edit History From Here…</span>
                    </button>

                    {!isHead && (
                      <button
                        className={styles.item}
                        onClick={() => {
                          onClose();
                          onResetSoftMixed(commit.hash, "mixed");
                        }}
                        role="menuitem"
                        type="button"
                      >
                        <RotateCcwIcon className="h-3.5 w-3.5 text-amber-500 shrink-0" />
                        <span>Move HEAD Here (Keep Edits)</span>
                      </button>
                    )}

                    <div className={styles.separator} role="separator" />

                    <button
                      className={styles.itemDanger}
                      onClick={() => {
                        onClose();
                        openModal({
                          kind: "confirmResetHard",
                          targetSha: commit.hash,
                          shortSha: commit.shortHash,
                          subject: commit.subject,
                        });
                      }}
                      role="menuitem"
                      type="button"
                    >
                      <RotateCcwIcon className="h-3.5 w-3.5 shrink-0" />
                      <span>Hard Reset Here…</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );

  if (typeof document === "undefined") {
    return menuTree;
  }

  return createPortal(menuTree, document.body);
}
