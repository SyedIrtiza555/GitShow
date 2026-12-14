import React, { useMemo } from "react";
import {
  BotIcon,
  CheckIcon,
  ChevronDownIcon,
  CodeIcon,
  FlaskConicalIcon,
  GitBranchIcon,
  GitBranchPlusIcon,
  LayersIcon,
  OrbitIcon,
  PlusIcon,
  RocketIcon,
  SearchIcon,
  SparklesIcon,
  TerminalIcon,
  UserIcon,
  WandSparklesIcon,
  WavesIcon,
  XIcon,
} from "lucide-react";
import { IconButton, RadixTooltip } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { SWIMLANE_ROLE_META } from "@/shared/utils/format";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IBranchHealthItem,
  IRepoSnapshot,
  SwimlaneRole,
} from "@/shared/types/git.types";
import { useGraphUiStore } from "../../../stores/graph.store";
import {
  AGENT_LABELS,
  type CommitAgentKind,
  type CommitEnvironmentKind,
  detectCommitAgent,
  detectCommitEnvironment,
  ENVIRONMENT_LABELS,
} from "../../../utils/commitClassifier";
import { compactBranchMenuStyles as styles } from "./compact-branch-menu.styles";

export interface ICompactBranchMenuProps {
  snapshot: IRepoSnapshot;
  totalVisibleCount: number;
  onCheckout: (branchName: string) => void;
}

const ROLE_ORDER: SwimlaneRole[] = [
  "production",
  "develop",
  "release",
  "hotfix",
  "feature",
];

const ROLE_PREFIX: Record<SwimlaneRole, string> = {
  production: "",
  develop: "develop",
  release: "release/",
  hotfix: "hotfix/",
  feature: "feature/",
  stash: "",
};

const AGENT_ORDER: CommitAgentKind[] = [
  "codex",
  "antigravity",
  "claude",
  "copilot",
  "cursor",
  "human",
];

export function renderAgentGlyph(
  kind: CommitAgentKind,
  className = "h-3.5 w-3.5",
) {
  switch (kind) {
    case "codex":
      return <TerminalIcon className={className} />;
    case "antigravity":
      return <OrbitIcon className={className} />;
    case "claude":
      return <SparklesIcon className={className} />;
    case "copilot":
      return <BotIcon className={className} />;
    case "cursor":
      return <WandSparklesIcon className={className} />;
    default:
      return <UserIcon className={className} />;
  }
}

function renderEnvGlyph(kind: CommitEnvironmentKind, className = "h-3.5 w-3.5") {
  switch (kind) {
    case "prod":
      return <RocketIcon className={className} />;
    case "preview":
      return <FlaskConicalIcon className={className} />;
    default:
      return <CodeIcon className={className} />;
  }
}

function formatFilterBadge(
  filter: string | null,
): { label: string; dotClass: string } | null {
  if (!filter) return null;
  if (filter.startsWith("role:")) {
    const role = filter.slice("role:".length) as SwimlaneRole;
    const meta = SWIMLANE_ROLE_META[role];
    return {
      label: meta?.label ?? role,
      dotClass: meta?.dotClass ?? "bg-[var(--gg-accent-indicator)]",
    };
  }
  if (filter.startsWith("branch:")) {
    const name = filter.slice("branch:".length);
    return { label: name, dotClass: "bg-[var(--gg-accent-indicator)]" };
  }
  return null;
}

export function CompactBranchMenu({
  snapshot,
  onCheckout,
}: ICompactBranchMenuProps) {
  const selectedBranchFilter = useGraphUiStore((s) => s.selectedBranchFilter);
  const setSelectedBranchFilter = useGraphUiStore(
    (s) => s.setSelectedBranchFilter,
  );
  const agentFilter = useGraphUiStore((s) => s.agentFilter);
  const setAgentFilter = useGraphUiStore((s) => s.setAgentFilter);
  const envFilter = useGraphUiStore((s) => s.envFilter);
  const setEnvFilter = useGraphUiStore((s) => s.setEnvFilter);
  const riverMode = useGraphUiStore((s) => s.riverMode);
  const toggleRiverMode = useGraphUiStore((s) => s.toggleRiverMode);
  const isBranchMenuOpen = useGraphUiStore((s) => s.isBranchMenuOpen);
  const setBranchMenuOpen = useGraphUiStore((s) => s.setBranchMenuOpen);
  const toggleBranchMenu = useGraphUiStore((s) => s.toggleBranchMenu);
  const searchQuery = useGraphUiStore((s) => s.searchQuery);
  const setSearchQuery = useGraphUiStore((s) => s.setSearchQuery);

  const openModal = useWorkspaceUiStore((s) => s.openModal);

  const groupedByRole = useMemo(() => {
    const groups = new Map<SwimlaneRole, IBranchHealthItem[]>();
    for (const r of ROLE_ORDER) groups.set(r, []);
    for (const b of snapshot.branches) {
      const list = groups.get(b.swimlaneRole) ?? [];
      list.push(b);
      groups.set(b.swimlaneRole, list);
    }
    return groups;
  }, [snapshot.branches]);

  const roleCommitCounts = useMemo(() => {
    const counts = new Map<SwimlaneRole, number>();
    for (const c of snapshot.commits) {
      counts.set(c.swimlaneRole, (counts.get(c.swimlaneRole) ?? 0) + 1);
    }
    return counts;
  }, [snapshot.commits]);

  const { agentCounts, envCounts } = useMemo(() => {
    const aCounts = new Map<CommitAgentKind, number>();
    const eCounts = new Map<CommitEnvironmentKind, number>();
    for (const c of snapshot.commits) {
      const ag = detectCommitAgent(c, snapshot.worktrees).kind;
      aCounts.set(ag, (aCounts.get(ag) ?? 0) + 1);
      const ev = detectCommitEnvironment(c);
      eCounts.set(ev, (eCounts.get(ev) ?? 0) + 1);
    }
    return { agentCounts: aCounts, envCounts: eCounts };
  }, [snapshot.commits, snapshot.worktrees]);

  // Always surface core agents (Codex, Antigravity, Claude) + any agent with commits
  const visibleAgentLenses = useMemo(() => {
    return AGENT_ORDER.filter(
      (k) =>
        k === "codex" ||
        k === "antigravity" ||
        k === "claude" ||
        k === "human" ||
        (agentCounts.get(k) ?? 0) > 0 ||
        agentFilter === k,
    );
  }, [agentCounts, agentFilter]);

  const activeBadge = formatFilterBadge(selectedBranchFilter);

  return (
    <div className={styles.bar}>
      {isBranchMenuOpen && (
        <div
          className={styles.backdrop}
          onClick={() => setBranchMenuOpen(false)}
        />
      )}

      <div className={styles.leftCluster}>
        {/* 1. Branch Filter Dropdown */}
        <div className="relative">
          <RadixTooltip label="Filter by Branch">
            <button
              aria-expanded={isBranchMenuOpen}
              aria-haspopup="menu"
              className={
                selectedBranchFilter ? styles.menuBtnActive : styles.menuBtn
              }
              onClick={toggleBranchMenu}
              type="button"
            >
              <GitBranchIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
              <span className="truncate max-w-[120px]">
                {activeBadge ? activeBadge.label : snapshot.head.displayName}
              </span>
              <ChevronDownIcon className="h-3 w-3 text-[var(--gg-ink-muted)] shrink-0" />
            </button>
          </RadixTooltip>

          {isBranchMenuOpen && (
            <div className={styles.popover} role="menu">
              <button
                className={cn(
                  styles.allRow,
                  !selectedBranchFilter
                    ? styles.allRowActive
                    : styles.allRowIdle,
                )}
                onClick={() => {
                  setSelectedBranchFilter(null);
                  setBranchMenuOpen(false);
                }}
                role="menuitem"
                type="button"
              >
                <span className="flex items-center gap-2">
                  <LayersIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                  <span>All Branches</span>
                </span>
                <span className="text-[11px] text-[var(--gg-ink-muted)] tabular-nums">
                  {snapshot.commits.length}
                </span>
              </button>

              <div className="border-t border-[var(--gg-hairline)] my-1" />

              {ROLE_ORDER.map((role) => {
                const branches = groupedByRole.get(role) ?? [];
                const commitCount = roleCommitCounts.get(role) ?? 0;
                if (branches.length === 0 && commitCount === 0) return null;

                const meta = SWIMLANE_ROLE_META[role];
                const roleFilterKey = `role:${role}`;
                const isRoleActive = selectedBranchFilter === roleFilterKey;

                return (
                  <div className="space-y-0.5" key={role}>
                    <div className={styles.groupHeader}>
                      <button
                        className={cn(
                          styles.groupTrackBtn,
                          isRoleActive && "text-[var(--gg-accent-text)]",
                        )}
                        onClick={() => {
                          setSelectedBranchFilter(
                            isRoleActive ? null : roleFilterKey,
                          );
                          setBranchMenuOpen(false);
                        }}
                        type="button"
                      >
                        <span
                          className={cn(
                            "h-2 w-2 rounded-full shrink-0",
                            meta.dotClass,
                          )}
                        />
                        <span>{meta.label}</span>
                        <span className="font-normal opacity-75 tabular-nums">
                          ({commitCount})
                        </span>
                      </button>

                      <button
                        aria-label={`New ${meta.label} branch`}
                        className={styles.groupAddBtn}
                        onClick={() => {
                          setBranchMenuOpen(false);
                          openModal({
                            kind: "createBranch",
                            startPoint: "HEAD",
                            startLabel: snapshot.head.displayName,
                            suggestedPrefix: ROLE_PREFIX[role],
                          });
                        }}
                        type="button"
                      >
                        <PlusIcon className="h-3 w-3" />
                      </button>
                    </div>

                    {branches.map((branch) => {
                      const branchKey = `branch:${branch.localName}`;
                      const isActive = selectedBranchFilter === branchKey;

                      return (
                        <div
                          className={cn(
                            styles.branchItem,
                            isActive
                              ? styles.branchItemActive
                              : styles.branchItemIdle,
                          )}
                          key={branch.localName}
                        >
                          <button
                            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
                            onClick={() => {
                              setSelectedBranchFilter(
                                isActive ? null : branchKey,
                              );
                              setBranchMenuOpen(false);
                            }}
                            role="menuitem"
                            type="button"
                          >
                            <span
                              className={cn(
                                "h-2 w-2 rounded-full shrink-0",
                                meta.dotClass,
                              )}
                            />
                            <span className="text-[12px] font-medium truncate gg-mono">
                              {branch.localName}
                            </span>
                          </button>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {!branch.isCurrentHead && (
                              <button
                                className={styles.checkoutQuickBtn}
                                onClick={() => {
                                  setBranchMenuOpen(false);
                                  onCheckout(branch.localName);
                                }}
                                type="button"
                              >
                                Switch
                              </button>
                            )}
                            {isActive && (
                              <CheckIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 2. Iconized Environment Lens (Prod · Preview · Dev) */}
        <div
          aria-label="Filter by environment"
          className={cn(styles.lensGroup, "hidden sm:inline-flex")}
          role="group"
        >
          {(["prod", "preview", "dev"] as CommitEnvironmentKind[]).map(
            (env) => {
              const active = envFilter === env;
              const count = envCounts.get(env) ?? 0;
              const label = `${ENVIRONMENT_LABELS[env]} (${count})`;
              return (
                <RadixTooltip key={env} label={label}>
                  <button
                    aria-label={label}
                    aria-pressed={active}
                    className={cn(
                      styles.lensBtn,
                      active ? styles.lensBtnActive : styles.lensBtnIdle,
                    )}
                    onClick={() => setEnvFilter(active ? null : env)}
                    type="button"
                  >
                    {renderEnvGlyph(env, "h-3.5 w-3.5")}
                  </button>
                </RadixTooltip>
              );
            },
          )}
        </div>

        {/* 3. Iconized AI Agent Attribution Lens (Codex · Antigravity · Claude · Human) */}
        <div
          aria-label="Filter by contributor or AI agent"
          className={cn(styles.lensGroup, "hidden md:inline-flex")}
          role="group"
        >
          {visibleAgentLenses.map((ag) => {
            const active = agentFilter === ag;
            const count = agentCounts.get(ag) ?? 0;
            const label = `${AGENT_LABELS[ag]} (${count})`;
            return (
              <RadixTooltip key={ag} label={label}>
                <button
                  aria-label={label}
                  aria-pressed={active}
                  className={cn(
                    styles.lensBtn,
                    active ? styles.lensBtnActive : styles.lensBtnIdle,
                  )}
                  onClick={() => setAgentFilter(active ? null : ag)}
                  type="button"
                >
                  {renderAgentGlyph(ag, "h-3.5 w-3.5")}
                </button>
              </RadixTooltip>
            );
          })}
        </div>

        {/* 4. River-of-Changes Toggle */}
        <IconButton
          label={
            riverMode
              ? "Calm River Mode (Click for Multi-Color Lanes)"
              : "Multi-Color Lanes (Click for Calm River Mode)"
          }
          onClick={toggleRiverMode}
          size="sm"
          tone={riverMode ? "active" : "subtle"}
        >
          <WavesIcon className="h-3.5 w-3.5" />
        </IconButton>
      </div>

      {/* Right Side: Minimal Commit Search + New Branch */}
      <div className={styles.rightCluster}>
        <div className={styles.searchBox}>
          <SearchIcon className="h-3 w-3 text-[var(--gg-ink-muted)] shrink-0" />
          <input
            aria-label="Filter commits"
            className={styles.searchInput}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search…"
            value={searchQuery}
          />
          {searchQuery && (
            <button
              aria-label="Clear search"
              className="text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)] cursor-pointer"
              onClick={() => setSearchQuery("")}
              type="button"
            >
              <XIcon className="h-3 w-3" />
            </button>
          )}
        </div>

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
          tone="subtle"
        >
          <GitBranchPlusIcon className="h-3.5 w-3.5" />
        </IconButton>
      </div>
    </div>
  );
}
