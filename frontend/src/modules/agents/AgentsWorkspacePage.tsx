import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  FolderOpenIcon,
  Link2Icon,
  LockIcon,
  PowerIcon,
  RefreshCwIcon,
  SaveIcon,
  SearchIcon,
  ShieldAlertIcon,
  SparklesIcon,
  UnlockIcon,
  XIcon,
} from "lucide-react";
import { harnessClient } from "@/shared/api-client/harnessClient";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { InlineAssistantTrigger } from "@/shared/assistant-primitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IJunctionSyncResult,
  ISpecItem,
} from "@/shared/types/harness.types";
import { cn } from "@/shared/utils/cn";

const CATEGORIES = [
  "All",
  "Rules",
  "Skills",
  "Subagents",
  "Hooks",
  "Workflows",
  "Plugins",
  "MCP & Settings",
];

const SYNC_TARGETS = [
  { id: "antigravity", label: "Antigravity (~/.gemini)" },
  { id: "claude", label: "Claude Code (~/.claude)" },
  { id: "agent-hub", label: "Shared Hub (~/.agents)" },
  { id: "opencode", label: "OpenCode" },
  { id: "kilocode", label: "Kilo Code" },
  { id: "roocode", label: "Roo Code" },
  { id: "cline", label: "Cline" },
  { id: "codex", label: "OpenAI Codex" },
];

export function AgentsWorkspacePage() {
  const qc = useQueryClient();
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);
  const setSelectedAgentSpecPath = useWorkspaceUiStore(
    (s) => s.setSelectedAgentSpecPath,
  );
  const openAssistantWithPrompt = useWorkspaceUiStore(
    (s) => s.openAssistantWithPrompt,
  );

  const [selectedAgentId, setSelectedAgentId] = useState<string>("antigravity");
  const [categoryFilter, setCategoryFilter] = useState<string>("All");
  const [healthFilter, setHealthFilter] = useState<
    "all" | "issues" | "duplicates" | "junctions"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Slide-over drawer state
  const [selectedSpec, setSelectedSpec] = useState<ISpecItem | null>(null);
  const [editorText, setEditorText] = useState("");
  const [originalText, setOriginalText] = useState("");
  const [loadingSpec, setLoadingSpec] = useState(false);
  const [savingSpec, setSavingSpec] = useState(false);
  const [protectedUnlocked, setProtectedUnlocked] = useState(false);

  // Zero-token Junction Sync state
  const [syncTargets, setSyncTargets] = useState<string[]>([
    "antigravity",
    "claude",
    "agent-hub",
  ]);
  const [syncDryRun, setSyncDryRun] = useState(true);
  const [syncBusy, setSyncBusy] = useState(false);
  const [syncResult, setSyncResult] = useState<IJunctionSyncResult | null>(
    null,
  );

  const agentsQuery = useQuery({
    queryKey: ["agentsInventory"],
    queryFn: () => harnessClient.scanAgents(),
    staleTime: 15_000,
  });

  const profiles = agentsQuery.data ?? [];

  useEffect(() => {
    if (
      profiles.length > 0 &&
      !profiles.some((p) => p.agentId === selectedAgentId)
    ) {
      const first =
        profiles.find((p) => p.installed && p.totalItems > 0) ?? profiles[0];
      if (first) setSelectedAgentId(first.agentId);
    }
  }, [profiles, selectedAgentId]);

  const activeAgent = useMemo(
    () => profiles.find((p) => p.agentId === selectedAgentId) ?? profiles[0],
    [profiles, selectedAgentId],
  );

  const filteredItems = useMemo(() => {
    if (!activeAgent) return [];
    const q = searchQuery.trim().toLowerCase();
    return activeAgent.items.filter((it) => {
      if (categoryFilter !== "All" && it.category !== categoryFilter)
        return false;
      if (healthFilter === "issues" && it.healthStatus === "Clean")
        return false;
      if (healthFilter === "duplicates" && it.healthStatus !== "Duplicate")
        return false;
      if (healthFilter === "junctions" && !it.isJunction) return false;
      if (
        q &&
        !it.name.toLowerCase().includes(q) &&
        !it.category.toLowerCase().includes(q) &&
        !it.summarySnippet.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeAgent, categoryFilter, healthFilter, searchQuery]);

  const openSpecDrawer = async (item: ISpecItem) => {
    setSelectedSpec(item);
    setSelectedAgentSpecPath(item.path);
    setProtectedUnlocked(false);
    setSyncResult(null);
    setLoadingSpec(true);
    try {
      const content = await harnessClient.readAgentSpecFile(item.path);
      setEditorText(content);
      setOriginalText(content);
    } catch (err) {
      setEditorText("");
      setOriginalText("");
      pushToast("Could not read spec file", "error", String(err));
    } finally {
      setLoadingSpec(false);
    }
  };

  const handleSaveSpec = async () => {
    if (!selectedSpec) return;
    setSavingSpec(true);
    try {
      const msg = await harnessClient.writeAgentSpecFile(
        selectedSpec.path,
        editorText,
        true,
        protectedUnlocked,
      );
      setOriginalText(editorText);
      await qc.invalidateQueries({ queryKey: ["agentsInventory"] });
      pushToast(msg, "success");
    } catch (err) {
      pushToast("Save blocked", "error", String(err));
    } finally {
      setSavingSpec(false);
    }
  };

  const handleToggleItem = async (item: ISpecItem) => {
    try {
      await harnessClient.toggleAgentSpecItem(item.path);
      await qc.invalidateQueries({ queryKey: ["agentsInventory"] });
      pushToast(
        item.enabled ? `Disabled ${item.name}` : `Enabled ${item.name}`,
        "success",
      );
      if (selectedSpec?.id === item.id) setSelectedSpec(null);
    } catch (err) {
      pushToast("Toggle failed", "error", String(err));
    }
  };

  const handleRunJunctionSync = async () => {
    if (!selectedSpec || syncTargets.length === 0) return;
    setSyncBusy(true);
    try {
      const res = await harnessClient.syncSkillJunction(
        selectedSpec.path,
        selectedSpec.name,
        syncTargets,
        syncDryRun,
      );
      setSyncResult(res);
      pushToast(res.summary, res.ok ? "success" : "error");
      if (!syncDryRun) {
        await qc.invalidateQueries({ queryKey: ["agentsInventory"] });
      }
    } catch (err) {
      pushToast("Junction sync failed", "error", String(err));
    } finally {
      setSyncBusy(false);
    }
  };

  const toggleSyncTarget = (id: string) => {
    setSyncTargets((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const isDirty = editorText !== originalText;
  const canJunctionSync =
    selectedSpec &&
    (selectedSpec.itemType === "SKILL.md" ||
      selectedSpec.itemType === "folder");

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--gg-canvas)] overflow-hidden">
      {/* Agent Selector Strip */}
      <header className="shrink-0 border-b border-[var(--gg-hairline)] bg-[var(--gg-glass)] px-5 py-3 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 className="text-[15px] font-semibold text-[var(--gg-ink)]">
              AI Harnesses &amp; Zero-Token Junction Sync
            </h1>
            <p className="text-[12px] text-[var(--gg-ink-secondary)]">
              Single source of truth for Rules, Skills, Subagents, Hooks, and
              protected MCP configs across installed agents.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {activeAgent && (
              <InlineAssistantTrigger
                label="Audit Bloat & Junctions"
                prompt={`Audit ${activeAgent.displayName} (${activeAgent.totalItems} items, ~${activeAgent.totalTokens} active tokens, ${activeAgent.bloatedCount} bloated, ${activeAgent.duplicateCount} duplicates, ${activeAgent.junctionCount} junctions) and recommend which skills to convert to zero-token NTFS junctions.`}
              />
            )}
            <PillButton
              disabled={agentsQuery.isFetching}
              onClick={() => void agentsQuery.refetch()}
              size="sm"
            >
              <RefreshCwIcon
                className={cn(
                  "h-3.5 w-3.5",
                  agentsQuery.isFetching && "animate-spin",
                )}
              />
              Rescan Agents
            </PillButton>
          </div>
        </div>

        {/* Agent Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {profiles.map((p) => {
            const active = activeAgent?.agentId === p.agentId;
            return (
              <button
                className={cn(
                  "shrink-0 inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-[12px] transition-colors cursor-pointer",
                  active
                    ? "bg-[var(--gg-tile)] border-[var(--gg-accent-border)] text-[var(--gg-ink)] font-semibold"
                    : "bg-[var(--gg-canvas)] border-[var(--gg-hairline)] text-[var(--gg-ink-secondary)] hover:bg-[var(--gg-tile)]/60",
                  !p.installed && "opacity-55",
                )}
                key={p.agentId}
                onClick={() => setSelectedAgentId(p.agentId)}
                type="button"
              >
                <span
                  className="h-2 w-2 rounded-full shrink-0"
                  style={{ backgroundColor: p.accentColor }}
                />
                <span>{p.displayName}</span>
                <span className="gg-mono text-[10.5px] px-1.5 py-0.2 rounded bg-[var(--gg-canvas)]/70 tabular-nums">
                  {p.totalItems}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filter Bar */}
        {activeAgent && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <SearchIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  className="h-8 w-56 rounded-lg border border-[var(--gg-border)] bg-[var(--gg-canvas)] pl-8 pr-2.5 text-[12px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--gg-accent-indicator)]"
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Filter specs, skills, rules…"
                  type="text"
                  value={searchQuery}
                />
              </div>

              <select
                aria-label="Category filter"
                className="h-8 rounded-lg border border-[var(--gg-border)] bg-[var(--gg-canvas)] px-2.5 text-[12px] text-[var(--gg-ink)]"
                onChange={(e) => setCategoryFilter(e.target.value)}
                value={categoryFilter}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                    {c !== "All" ? ` (${activeAgent.counts[c] ?? 0})` : ""}
                  </option>
                ))}
              </select>

              <div className="flex items-center rounded-lg border border-[var(--gg-border)] bg-[var(--gg-canvas)] p-0.5 text-[11.5px]">
                {(
                  [
                    ["all", "All"],
                    [
                      "issues",
                      `Issues (${activeAgent.bloatedCount + activeAgent.duplicateCount})`,
                    ],
                    ["duplicates", `Duplicates (${activeAgent.duplicateCount})`],
                    ["junctions", `Linked (${activeAgent.junctionCount})`],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    className={cn(
                      "px-2 py-1 rounded-md transition-colors cursor-pointer",
                      healthFilter === key
                        ? "bg-[var(--gg-tile)] text-[var(--gg-accent-text)] font-medium"
                        : "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)]",
                    )}
                    key={key}
                    onClick={() => setHealthFilter(key)}
                    type="button"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 text-[11.5px] text-[var(--gg-ink-secondary)] gg-mono tabular-nums">
              <span>~{activeAgent.totalTokens.toLocaleString()} active tok</span>
              <span>{activeAgent.junctionCount} junctions</span>
            </div>
          </div>
        )}
      </header>

      {/* Dense Spec Table */}
      <div className="flex-1 overflow-y-auto p-5">
        {agentsQuery.isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div className="h-10 rounded-lg gg-skeleton" key={i} />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[var(--gg-border)] p-10 text-center text-[12.5px] text-[var(--gg-ink-secondary)]">
            No items match the current agent and filters.
          </div>
        ) : (
          <div className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] overflow-hidden">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--gg-hairline)] bg-[var(--gg-tile)]/60 text-[11px] uppercase tracking-wider text-[var(--gg-ink-muted)]">
                  <th className="py-2.5 px-3.5">Specification</th>
                  <th className="py-2.5 px-3.5 w-32">Category</th>
                  <th className="py-2.5 px-3.5 w-24 text-right">Tokens</th>
                  <th className="py-2.5 px-3.5 w-32">Sync State</th>
                  <th className="py-2.5 px-3.5 w-32">Health</th>
                  <th className="py-2.5 px-3.5 w-24 text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--gg-hairline)]">
                {filteredItems.map((item) => (
                  <tr
                    className={cn(
                      "hover:bg-[var(--gg-tile)]/60 transition-colors cursor-pointer",
                      !item.enabled && "opacity-55",
                    )}
                    key={item.id}
                    onClick={() => void openSpecDrawer(item)}
                  >
                    <td className="py-2 px-3.5">
                      <div className="flex items-center gap-1.5 font-medium text-[var(--gg-ink)]">
                        <span>{item.name}</span>
                        {item.readOnly && (
                          <LockIcon
                            aria-label="Protected MCP or Settings config"
                            className="h-3 w-3 text-amber-500 shrink-0"
                          />
                        )}
                      </div>
                      {item.summarySnippet && (
                        <div className="text-[11px] text-[var(--gg-ink-muted)] truncate max-w-md">
                          {item.summarySnippet}
                        </div>
                      )}
                    </td>
                    <td className="py-2 px-3.5 text-[11.5px] text-[var(--gg-ink-secondary)]">
                      {item.category}
                    </td>
                    <td className="py-2 px-3.5 text-right gg-mono tabular-nums text-[var(--gg-ink)]">
                      ~{item.tokenEstimate.toLocaleString()}
                    </td>
                    <td className="py-2 px-3.5">
                      {item.isJunction ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)]">
                          <Link2Icon className="h-3 w-3" />
                          Junction
                        </span>
                      ) : (
                        <span className="text-[11px] text-[var(--gg-ink-muted)]">
                          Local Copy
                        </span>
                      )}
                    </td>
                    <td className="py-2 px-3.5">
                      <span
                        className={cn(
                          "inline-flex px-2 py-0.5 rounded-full text-[10.5px] font-semibold",
                          item.healthStatus === "Clean"
                            ? "bg-emerald-500/12 text-emerald-500"
                            : item.healthStatus === "Duplicate"
                              ? "bg-amber-500/15 text-amber-500"
                              : "bg-red-500/12 text-red-500",
                        )}
                      >
                        {item.healthStatus}
                      </span>
                    </td>
                    <td
                      className="py-2 px-3.5 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        className={cn(
                          "inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] border cursor-pointer",
                          item.enabled
                            ? "border-[var(--gg-border)] text-[var(--gg-ink)] hover:bg-[var(--gg-tile)]"
                            : "border-amber-500/40 text-amber-500 hover:bg-amber-500/10",
                        )}
                        onClick={() => void handleToggleItem(item)}
                        type="button"
                      >
                        <PowerIcon className="h-3 w-3" />
                        {item.enabled ? "On" : "Off"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Right Slide-Over Spec Editor & Junction Sync Drawer */}
      {selectedSpec && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/45"
            onClick={() => setSelectedSpec(null)}
          />
          <aside
            aria-label={`${selectedSpec.name} inspector`}
            className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-[var(--gg-border)] bg-[var(--gg-glass)] shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between border-b border-[var(--gg-hairline)] px-5 py-3.5">
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-[15px] font-semibold text-[var(--gg-ink)] truncate">
                    {selectedSpec.name}
                  </h2>
                  <span className="px-2 py-0.5 rounded bg-[var(--gg-tile)] text-[10.5px] font-semibold text-[var(--gg-ink-secondary)]">
                    {selectedSpec.category}
                  </span>
                  <span className="text-[11px] gg-mono text-[var(--gg-ink-muted)]">
                    ~{selectedSpec.tokenEstimate} tok
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] gg-mono text-[var(--gg-ink-muted)] break-all">
                  {selectedSpec.path}
                </p>
                {selectedSpec.isJunction && selectedSpec.linkTarget && (
                  <p className="mt-0.5 text-[11px] gg-mono text-[var(--gg-accent-text)] break-all">
                    Junction → {selectedSpec.linkTarget}
                  </p>
                )}
              </div>
              <button
                aria-label="Close spec drawer"
                className="rounded-md p-1.5 text-[var(--gg-ink-muted)] hover:bg-[var(--gg-tile)] cursor-pointer"
                onClick={() => setSelectedSpec(null)}
                type="button"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {/* Action Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <PillButton
                    onClick={() =>
                      void gitClient.openOS("explorer", "", selectedSpec.path)
                    }
                    size="xs"
                  >
                    <FolderOpenIcon className="h-3.5 w-3.5" />
                    Explorer
                  </PillButton>
                  <PillButton
                    onClick={() =>
                      openAssistantWithPrompt(
                        `Inspect and compact the agent specification at "${selectedSpec.path}" (${selectedSpec.category}, ~${selectedSpec.tokenEstimate} tokens, status: ${selectedSpec.healthStatus}). Preserve every rule while reducing token bloat.`,
                      )
                    }
                    size="xs"
                  >
                    <SparklesIcon className="h-3.5 w-3.5" />
                    Compact in Assistant
                  </PillButton>
                  {selectedSpec.readOnly && (
                    <PillButton
                      onClick={() => setProtectedUnlocked((u) => !u)}
                      size="xs"
                    >
                      {protectedUnlocked ? (
                        <UnlockIcon className="h-3.5 w-3.5 text-amber-500" />
                      ) : (
                        <LockIcon className="h-3.5 w-3.5 text-amber-500" />
                      )}
                      {protectedUnlocked
                        ? "Unlocked (Careful)"
                        : "Unlock Read-Only Config"}
                    </PillButton>
                  )}
                </div>

                <PillButton
                  disabled={
                    savingSpec ||
                    !isDirty ||
                    (selectedSpec.readOnly && !protectedUnlocked)
                  }
                  onClick={() => void handleSaveSpec()}
                  size="xs"
                  variant="primary"
                >
                  <SaveIcon className="h-3.5 w-3.5" />
                  {savingSpec ? "Saving…" : "Atomic Save (.bak)"}
                </PillButton>
              </div>

              {selectedSpec.healthStatus !== "Clean" && (
                <div className="flex items-start gap-2 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[12px] text-[var(--gg-ink)]">
                  <ShieldAlertIcon className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                  <span>
                    <strong>{selectedSpec.healthStatus}:</strong>{" "}
                    {selectedSpec.healthNote}
                  </span>
                </div>
              )}

              {/* Zero-Token NTFS Junction Sync Section */}
              {canJunctionSync && (
                <section className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-canvas)]/70 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--gg-ink)]">
                      <Link2Icon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
                      Zero-Token Windows Junction Sync (Single Source of Truth)
                    </div>
                    <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[var(--gg-ink-secondary)] cursor-pointer">
                      <input
                        checked={syncDryRun}
                        onChange={(e) => setSyncDryRun(e.target.checked)}
                        type="checkbox"
                      />
                      Dry-Run Preview
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {SYNC_TARGETS.map((t) => {
                      const checked = syncTargets.includes(t.id);
                      return (
                        <button
                          className={cn(
                            "px-2 py-1 rounded-md border text-[11px] transition-colors cursor-pointer",
                            checked
                              ? "bg-[var(--gg-accent-soft)] border-[var(--gg-accent-border)] text-[var(--gg-accent-text)] font-medium"
                              : "bg-[var(--gg-glass)] border-[var(--gg-hairline)] text-[var(--gg-ink-secondary)]",
                          )}
                          key={t.id}
                          onClick={() => toggleSyncTarget(t.id)}
                          type="button"
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <PillButton
                      disabled={syncBusy || syncTargets.length === 0}
                      onClick={() => void handleRunJunctionSync()}
                      size="xs"
                      variant="primary"
                    >
                      <Link2Icon className="h-3.5 w-3.5" />
                      {syncBusy
                        ? "Linking…"
                        : syncDryRun
                          ? `Preview Junction Sync (${syncTargets.length})`
                          : `Link ${syncTargets.length} Agents Now (0 tok)`}
                    </PillButton>
                  </div>
                  {syncResult && (
                    <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-glass)] p-2.5 space-y-1 text-[11px] gg-mono">
                      {syncResult.results.map((r) => (
                        <div
                          className="flex items-center justify-between gap-2"
                          key={r.agentId}
                        >
                          <span className="font-semibold text-[var(--gg-ink)]">
                            {r.agentId}
                          </span>
                          <span
                            className={cn(
                              r.status === "error"
                                ? "text-red-500"
                                : "text-emerald-500",
                            )}
                          >
                            {r.status}: {r.message}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}

              {/* Editor */}
              {loadingSpec ? (
                <div className="h-72 rounded-xl gg-skeleton" />
              ) : (
                <textarea
                  className="w-full min-h-[340px] rounded-xl border border-[var(--gg-border)] bg-[var(--gg-canvas)] p-3.5 gg-mono text-[12px] leading-relaxed text-[var(--gg-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--gg-accent-indicator)] disabled:opacity-75"
                  disabled={selectedSpec.readOnly && !protectedUnlocked}
                  onChange={(e) => setEditorText(e.target.value)}
                  spellCheck={false}
                  value={editorText}
                />
              )}
              {!isDirty && !loadingSpec && (
                <div className="flex items-center gap-1.5 text-[11px] text-[var(--gg-ink-muted)]">
                  <CheckCircle2Icon className="h-3.5 w-3.5 text-emerald-500" />
                  Synced with disk
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
