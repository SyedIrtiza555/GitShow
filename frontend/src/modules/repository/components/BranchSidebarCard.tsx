import React, { useMemo } from "react";
import {
  ArrowRightLeftIcon,
  BotIcon,
  Code2Icon,
  FolderIcon,
  GitBranchPlusIcon,
  GitMergeIcon,
  LayersIcon,
  OrbitIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
  TerminalIcon,
  TerminalSquareIcon,
  Trash2Icon,
  WandSparklesIcon,
} from "lucide-react";
import {
  AGENT_LABELS,
  type CommitAgentKind,
  detectBranchAgent,
} from "@/modules/graph";
import { gitClient } from "@/shared/api-client/gitClient";
import { IconButton, RadixTooltip } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { SWIMLANE_ROLE_META } from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IBranchHealthItem,
  IRepoSnapshot,
  SwimlaneRole,
} from "@/shared/types/git.types";
import { useRepositoryUiStore } from "../stores/repository.store";
import { branchSidebarStyles as styles } from "./branch-sidebar-card.styles";

export interface IBranchSidebarCardProps {
  snapshot: IRepoSnapshot;
  onCheckout: (branchName: string) => void;
  onMerge: (branchName: string) => void;
  onSelectWorktree: (path: string) => void;
}

const ROLE_ORDER: SwimlaneRole[] = [
  "production",
  "develop",
  "release",
  "hotfix",
  "feature",
];

function renderBranchAgentIcon(kind: CommitAgentKind) {
  switch (kind) {
    case "codex":
      return <TerminalIcon className="h-3 w-3 text-[var(--gg-accent-text)] shrink-0" />;
    case "antigravity":
      return <OrbitIcon className="h-3 w-3 text-[var(--gg-accent-text)] shrink-0" />;
    case "claude":
      return <SparklesIcon className="h-3 w-3 text-[var(--gg-accent-text)] shrink-0" />;
    case "copilot":
      return <BotIcon className="h-3 w-3 text-[var(--gg-accent-text)] shrink-0" />;
    case "cursor":
      return <WandSparklesIcon className="h-3 w-3 text-[var(--gg-accent-text)] shrink-0" />;
    default:
      return null;
  }
}

export function BranchSidebarCard({
  snapshot,
  onCheckout,
  onMerge,
  onSelectWorktree,
}: IBranchSidebarCardProps) {
  const branchFilter = useRepositoryUiStore((s) => s.branchFilter);
  const setBranchFilter = useRepositoryUiStore((s) => s.setBranchFilter);
  const selectCommit = useWorkspaceUiStore((s) => s.selectCommit);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const groupedBranches = useMemo(() => {
    const q = branchFilter.trim().toLowerCase();
    const filtered = snapshot.branches.filter((b) =>
      q ? b.localName.toLowerCase().includes(q) : true,
    );

    const map = new Map<SwimlaneRole, IBranchHealthItem[]>();
    for (const r of ROLE_ORDER) map.set(r, []);
    for (const b of filtered) {
      const list = map.get(b.swimlaneRole) ?? [];
      list.push(b);
      map.set(b.swimlaneRole, list);
    }
    return map;
  }, [snapshot.branches, branchFilter]);

  const handleOpenTool = async (tool: "explorer" | "terminal" | "vscode") => {
    const res = await gitClient.openOS(tool, snapshot.repoPath);
    pushToast(res.message, res.ok ? "info" : "error");
  };

  return (
    <aside aria-label="Branches and Worktrees" className={styles.shell}>
      <div className={styles.filterInputWrap}>
        <SearchIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] shrink-0" />
        <input
          aria-label="Filter branches"
          className={styles.filterInput}
          onChange={(e) => setBranchFilter(e.target.value)}
          placeholder="Branches…"
          value={branchFilter}
        />
        <IconButton
          label="New Branch"
          onClick={() =>
            openModal({
              kind: "createBranch",
              startPoint: "HEAD",
              startLabel: snapshot.head.displayName,
              suggestedPrefix: "feature/",
            })
          }
          size="xs"
        >
          <GitBranchPlusIcon className="h-3.5 w-3.5" />
        </IconButton>
      </div>

      <div className={styles.scrollArea}>
        {ROLE_ORDER.map((role) => {
          const items = groupedBranches.get(role) ?? [];
          if (items.length === 0) return null;
          const meta = SWIMLANE_ROLE_META[role];

          return (
            <div className="space-y-0.5" key={role}>
              <div className={styles.sectionHeader}>
                <span>{meta.label}</span>
                <span className="tabular-nums">{items.length}</span>
              </div>
              {items.map((branch) => (
                <div
                  className={cn(
                    styles.branchRow,
                    branch.isCurrentHead
                      ? styles.branchRowActive
                      : styles.branchRowIdle,
                  )}
                  key={branch.localName}
                >
                  <button
                    className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                    onClick={() => selectCommit(branch.fullSha)}
                    onDoubleClick={() => {
                      if (!branch.isCurrentHead) {
                        onCheckout(branch.localName);
                      }
                    }}
                    type="button"
                  >
                    <span className={cn(styles.roleDot, meta.dotClass)} />
                    {(() => {
                      const ag = detectBranchAgent(branch.localName);
                      if (ag === "human") return null;
                      return (
                        <RadixTooltip label={`${AGENT_LABELS[ag]} branch`}>
                          <span className="inline-flex shrink-0">
                            {renderBranchAgentIcon(ag)}
                          </span>
                        </RadixTooltip>
                      );
                    })()}
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium truncate gg-mono">
                        {branch.localName}
                      </div>
                      <div className="text-[10.5px] text-[var(--gg-ink-muted)] truncate tabular-nums">
                        {branch.statusPillText} · {branch.shortSha}
                      </div>
                    </div>
                  </button>

                  {!branch.isCurrentHead && (
                    <div className="opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 flex items-center gap-0.5 shrink-0 transition-opacity">
                      <IconButton
                        label={`Switch to ${branch.localName}`}
                        onClick={() => onCheckout(branch.localName)}
                        size="xs"
                      >
                        <ArrowRightLeftIcon className="h-3 w-3" />
                      </IconButton>
                      <IconButton
                        label={`Merge into ${snapshot.head.displayName}`}
                        onClick={() => onMerge(branch.localName)}
                        size="xs"
                      >
                        <GitMergeIcon className="h-3 w-3" />
                      </IconButton>
                      <IconButton
                        label={`Delete ${branch.localName}`}
                        onClick={() =>
                          openModal({
                            kind: "confirmDeleteBranch",
                            branchName: branch.localName,
                          })
                        }
                        size="xs"
                        tone="danger"
                      >
                        <Trash2Icon className="h-3 w-3" />
                      </IconButton>
                    </div>
                  )}
                </div>
              ))}
            </div>
          );
        })}

        {snapshot.worktrees.length > 0 && (
          <div className="space-y-0.5 pt-1">
            <div className={styles.sectionHeader}>
              <span className="flex items-center gap-1">
                <LayersIcon className="h-3 w-3" /> Worktrees
              </span>
              <IconButton
                label="Add Worktree"
                onClick={() =>
                  openModal({
                    kind: "addWorktree",
                    defaultParentDir: snapshot.repoPath,
                  })
                }
                size="xs"
              >
                <PlusIcon className="h-3 w-3" />
              </IconButton>
            </div>
            {snapshot.worktrees.map((wt) => {
              const wtAgent = detectBranchAgent(`${wt.branch} ${wt.name}`);
              return (
                <button
                  className={cn(
                    styles.branchRow,
                    wt.isCurrent ? styles.branchRowActive : styles.branchRowIdle,
                    "cursor-pointer text-left",
                  )}
                  key={wt.path}
                  onClick={() => {
                    if (!wt.isCurrent) onSelectWorktree(wt.path);
                  }}
                  type="button"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {wtAgent !== "human" && (
                      <RadixTooltip label={`${AGENT_LABELS[wtAgent]} worktree`}>
                        <span className="inline-flex shrink-0">
                          {renderBranchAgentIcon(wtAgent)}
                        </span>
                      </RadixTooltip>
                    )}
                    <div className="min-w-0">
                      <div className="text-[12px] font-medium truncate">
                        {wt.name}
                      </div>
                      <div className="text-[10.5px] text-[var(--gg-ink-muted)] truncate gg-mono">
                        {wt.branch}
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className={styles.footerTools}>
        <IconButton
          label="Open in File Explorer"
          onClick={() => void handleOpenTool("explorer")}
          size="xs"
          tooltipSide="top"
        >
          <FolderIcon className="h-3.5 w-3.5" />
        </IconButton>
        <IconButton
          label="Open in Terminal"
          onClick={() => void handleOpenTool("terminal")}
          size="xs"
          tooltipSide="top"
        >
          <TerminalSquareIcon className="h-3.5 w-3.5" />
        </IconButton>
        <IconButton
          label="Open in VS Code"
          onClick={() => void handleOpenTool("vscode")}
          size="xs"
          tooltipSide="top"
        >
          <Code2Icon className="h-3.5 w-3.5" />
        </IconButton>
      </div>
    </aside>
  );
}
