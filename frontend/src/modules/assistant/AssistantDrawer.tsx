import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CpuIcon,
  RefreshCwIcon,
  Settings2Icon,
  SparklesIcon,
  XIcon,
} from "lucide-react";
import {
  AppThread,
  useAssistantUiStore,
} from "@/shared/assistant-primitives";
import { harnessClient } from "@/shared/api-client/harnessClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  AssistantProviderKind,
  IAssistantConfig,
} from "@/shared/types/harness.types";
import { cn } from "@/shared/utils/cn";

export function AssistantDrawer() {
  const qc = useQueryClient();
  const isOpen = useWorkspaceUiStore((s) => s.isAssistantOpen);
  const setOpen = useWorkspaceUiStore((s) => s.setAssistantOpen);
  const activeWorkspace = useWorkspaceUiStore((s) => s.activeWorkspace);
  const activeRepoPath = useWorkspaceUiStore((s) => s.activeRepoPath);
  const activeBuffSpecId = useWorkspaceUiStore((s) => s.activeBuffSpecId);
  const selectedAgentSpecPath = useWorkspaceUiStore(
    (s) => s.selectedAgentSpecPath,
  );
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const swarmPlanEnabled = useAssistantUiStore((s) => s.swarmPlanEnabled);
  const toggleSwarmPlan = useAssistantUiStore((s) => s.toggleSwarmPlan);
  const lastSavingsPercent = useAssistantUiStore((s) => s.lastSavingsPercent);

  const [showConfig, setShowConfig] = useState(false);
  const [draftCfg, setDraftCfg] = useState<IAssistantConfig>({
    provider: "groq",
    apiKey: "",
    baseUrl: "https://api.groq.com/openai/v1",
    model: "openai/gpt-oss-120b",
    swarmMode: true,
  });
  const [savingCfg, setSavingCfg] = useState(false);

  const cfgQuery = useQuery({
    queryKey: ["assistantConfig"],
    queryFn: () => harnessClient.getAssistantConfig(),
    enabled: isOpen,
    staleTime: 30_000,
  });

  const modelsQuery = useQuery({
    queryKey: ["assistantModels", cfgQuery.data?.provider],
    queryFn: () => harnessClient.fetchAssistantModels(),
    enabled: isOpen && showConfig,
    staleTime: 60_000,
  });

  useEffect(() => {
    if (cfgQuery.data) {
      setDraftCfg(cfgQuery.data);
    }
  }, [cfgQuery.data]);

  if (!isOpen) return null;

  const repoLabel = activeRepoPath
    ? activeRepoPath.split(/[\\/]/).pop() || activeRepoPath
    : "No Repo";

  const handleSaveCfg = async () => {
    setSavingCfg(true);
    try {
      const saved = await harnessClient.saveAssistantConfig(draftCfg);
      qc.setQueryData(["assistantConfig"], saved);
      await qc.invalidateQueries({ queryKey: ["assistantModels"] });
      setShowConfig(false);
      pushToast(`Assistant configured (${saved.provider} · ${saved.model})`, "success");
    } catch (err) {
      pushToast("Failed to save assistant config", "error", String(err));
    } finally {
      setSavingCfg(false);
    }
  };

  return (
    <aside
      aria-label="Buff Assistant Drawer"
      className="w-[410px] xl:w-[440px] shrink-0 h-full border-l border-[var(--gg-border)] bg-[var(--gg-canvas)] flex flex-col min-h-0 overflow-hidden z-20"
    >
      {/* Header */}
      <div className="shrink-0 border-b border-[var(--gg-hairline)] bg-[var(--gg-glass)] px-3.5 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <SparklesIcon className="h-4 w-4 text-[var(--gg-accent-text)] shrink-0" />
            <span className="text-[13px] font-semibold text-[var(--gg-ink)] truncate">
              Buff Assistant
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--gg-tile)] gg-mono text-[10px] text-[var(--gg-ink-secondary)]">
              {cfgQuery.data?.provider ?? "local"}
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              className={cn(
                "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[10.5px] font-semibold transition-colors cursor-pointer",
                swarmPlanEnabled
                  ? "border-[var(--gg-accent-border)] bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)]"
                  : "border-[var(--gg-hairline)] text-[var(--gg-ink-muted)] hover:text-[var(--gg-ink)]",
              )}
              onClick={toggleSwarmPlan}
              title="Toggle 4-stage diversified Buff Swarm Loop Planner"
              type="button"
            >
              <CpuIcon className="h-3 w-3" />
              Swarm {swarmPlanEnabled ? "ON" : "OFF"}
            </button>
            <button
              aria-label="Configure AI Provider"
              className={cn(
                "rounded-md p-1.5 text-[var(--gg-ink-secondary)] hover:bg-[var(--gg-tile)] cursor-pointer",
                showConfig && "bg-[var(--gg-tile)] text-[var(--gg-accent-text)]",
              )}
              onClick={() => setShowConfig((v) => !v)}
              type="button"
            >
              <Settings2Icon className="h-3.5 w-3.5" />
            </button>
            <button
              aria-label="Close Assistant Drawer"
              className="rounded-md p-1.5 text-[var(--gg-ink-muted)] hover:bg-[var(--gg-tile)] hover:text-[var(--gg-ink)] cursor-pointer"
              onClick={() => setOpen(false)}
              type="button"
            >
              <XIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Auto-Scoped Context Strip */}
        <div className="flex flex-wrap items-center gap-1.5 text-[10.5px] gg-mono">
          <span className="px-1.5 py-0.5 rounded bg-[var(--gg-tile)] text-[var(--gg-ink)]">
            {activeWorkspace}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[var(--gg-tile)] text-[var(--gg-ink-secondary)] truncate max-w-[140px]">
            {repoLabel}
          </span>
          {activeBuffSpecId && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] font-semibold">
              {activeBuffSpecId}
            </span>
          )}
          {selectedAgentSpecPath && activeWorkspace === "agents" && (
            <span className="px-1.5 py-0.5 rounded bg-[var(--gg-tile)] text-[var(--gg-ink-secondary)] truncate max-w-[120px]">
              {selectedAgentSpecPath.split(/[\\/]/).pop()}
            </span>
          )}
          {lastSavingsPercent !== null && (
            <span className="ml-auto text-emerald-500 font-semibold">
              {lastSavingsPercent}% saved
            </span>
          )}
        </div>

        {/* Inline Provider Config Popover */}
        {showConfig && (
          <div className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-canvas)] p-3 space-y-2.5 text-[11.5px]">
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10.5px] text-[var(--gg-ink-muted)]">
                  Provider
                </span>
                <select
                  className="h-8 w-full rounded-lg border border-[var(--gg-border)] bg-[var(--gg-glass)] px-2 text-[11.5px] text-[var(--gg-ink)]"
                  onChange={(e) => {
                    const p = e.target.value as AssistantProviderKind;
                    setDraftCfg((prev) => ({
                      ...prev,
                      provider: p,
                      baseUrl:
                        p === "groq"
                          ? "https://api.groq.com/openai/v1"
                          : p === "openrouter"
                            ? "https://openrouter.ai/api/v1"
                            : p === "ollama"
                              ? "http://localhost:11434/v1"
                              : "",
                    }));
                  }}
                  value={draftCfg.provider}
                >
                  <option value="local">Local Deterministic (0 Tokens)</option>
                  <option value="groq">Groq</option>
                  <option value="openrouter">OpenRouter</option>
                  <option value="ollama">Ollama (Local)</option>
                </select>
              </label>

              <label className="space-y-1">
                <span className="text-[10.5px] text-[var(--gg-ink-muted)] flex items-center justify-between">
                  Model
                  <button
                    className="text-[var(--gg-accent-text)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                    onClick={() => void modelsQuery.refetch()}
                    type="button"
                  >
                    <RefreshCwIcon className="h-2.5 w-2.5" />
                    Refresh
                  </button>
                </span>
                <input
                  className="h-8 w-full rounded-lg border border-[var(--gg-border)] bg-[var(--gg-glass)] px-2 gg-mono text-[11px] text-[var(--gg-ink)]"
                  list="assistant-models-list"
                  onChange={(e) =>
                    setDraftCfg((prev) => ({ ...prev, model: e.target.value }))
                  }
                  value={draftCfg.model}
                />
                <datalist id="assistant-models-list">
                  {(modelsQuery.data ?? []).map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))}
                </datalist>
              </label>
            </div>

            {(draftCfg.provider === "groq" ||
              draftCfg.provider === "openrouter") && (
              <label className="block space-y-1">
                <span className="text-[10.5px] text-[var(--gg-ink-muted)]">
                  API Key (stored locally in app data)
                </span>
                <input
                  className="h-8 w-full rounded-lg border border-[var(--gg-border)] bg-[var(--gg-glass)] px-2.5 gg-mono text-[11px] text-[var(--gg-ink)]"
                  onChange={(e) =>
                    setDraftCfg((prev) => ({ ...prev, apiKey: e.target.value }))
                  }
                  placeholder={
                    draftCfg.provider === "groq" ? "gsk_..." : "sk-or-..."
                  }
                  type="password"
                  value={draftCfg.apiKey}
                />
              </label>
            )}

            <div className="flex justify-end gap-2">
              <PillButton
                onClick={() => setShowConfig(false)}
                size="xs"
                variant="ghost"
              >
                Cancel
              </PillButton>
              <PillButton
                disabled={savingCfg}
                onClick={() => void handleSaveCfg()}
                size="xs"
                variant="primary"
              >
                {savingCfg ? "Saving…" : "Save Provider"}
              </PillButton>
            </div>
          </div>
        )}
      </div>

      {/* assistant-ui Thread Primitive */}
      <AppThread />
    </aside>
  );
}
