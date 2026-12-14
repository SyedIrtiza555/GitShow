import React, { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2Icon,
  CopyIcon,
  FileCode2Icon,
  Loader2Icon,
  SaveIcon,
  ShieldCheckIcon,
  SparklesIcon,
  XCircleIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { harnessClient } from "@/shared/api-client/harnessClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IHandoffPlan,
  ISwarmStageEvent,
} from "@/shared/types/harness.types";
import { cn } from "@/shared/utils/cn";

export interface IBuffHandoffDataPayload {
  handoff: IHandoffPlan;
  stages: ISwarmStageEvent[];
  savingsPercent: number;
  contextTokensEst: number;
  repoTokensEst: number;
  modelUsed: string;
  provider: string;
}

export function SwarmStageStrip({ stages }: { stages: ISwarmStageEvent[] }) {
  if (!stages || stages.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {stages.map((st) => (
        <div
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-[10.5px]",
            st.status === "done"
              ? "border-emerald-500/30 bg-emerald-500/10 text-[var(--gg-ink)]"
              : st.status === "running"
                ? "border-[var(--gg-accent-border)] bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)]"
                : st.status === "error"
                  ? "border-red-500/30 bg-red-500/10 text-red-500"
                  : "border-[var(--gg-hairline)] bg-[var(--gg-tile)] text-[var(--gg-ink-muted)]",
          )}
          key={st.stageId}
          title={st.summary}
        >
          {st.status === "running" ? (
            <Loader2Icon className="h-3 w-3 animate-spin shrink-0" />
          ) : st.status === "done" ? (
            <CheckCircle2Icon className="h-3 w-3 text-emerald-500 shrink-0" />
          ) : st.status === "error" ? (
            <XCircleIcon className="h-3 w-3 text-red-500 shrink-0" />
          ) : null}
          <span className="font-semibold">{st.label}</span>
          {st.tokensEst > 0 && (
            <span className="gg-mono text-[10px] opacity-75">
              ~{st.tokensEst}t
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

export function BuffHandoffCard({
  payload,
}: {
  payload: IBuffHandoffDataPayload;
}) {
  const qc = useQueryClient();
  const activeRepoPath = useWorkspaceUiStore((s) => s.activeRepoPath);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);
  const [applying, setApplying] = useState(false);

  const { handoff, stages, savingsPercent, contextTokensEst, repoTokensEst } =
    payload;

  const handleCopyHandoff = async () => {
    await gitClient.copyText(handoff.handoffPrompt);
    pushToast(
      "Copied Universal Buff Handoff Pack",
      "success",
      "Ready to paste into Antigravity, Claude Code, Codex, or OpenCode",
    );
  };

  const handleApplyToBuff = async () => {
    if (!activeRepoPath) {
      pushToast("Open a repository first to write .buff/state.md", "error");
      return;
    }
    setApplying(true);
    try {
      const existing = await harnessClient.scanBuffWorkspace(activeRepoPath);
      const nextState = [
        `# Buff State`,
        ``,
        `- **Project**: ${existing.projectName} | **Track**: feature | **Start**: scratch | **App Type**: single-instance`,
        `- **Branch**: ${existing.branch || "main -> main"} | **Gate**: ${handoff.gate || "CUT"}`,
        `- **Goal**: ${handoff.title}`,
        `- **Active Specs**: ${handoff.targetSpecs.length > 0 ? handoff.targetSpecs.map((s) => `\`${s}\``).join(", ") : "none"}`,
        `- **Next**: IMPL`,
        ``,
        `## 80/20 Core`,
        ...handoff.kept.map((k) => `- [ ] ${k}`),
        ``,
        `## Safety Floor`,
        ...handoff.safetyFloor.map((sf) => `- ${sf}`),
        ``,
        `## Cut List`,
        ...(handoff.cut.length > 0
          ? handoff.cut.map((c) => `- ${c}`)
          : ["- Keep strictly within scoped S## chunk files."]),
        ``,
      ].join("\n");

      await harnessClient.saveBuffWorkspaceFile(
        activeRepoPath,
        ".buff/state.md",
        nextState,
      );
      await qc.invalidateQueries({
        queryKey: ["buffWorkspace", activeRepoPath],
      });
      pushToast(
        "Applied Buff Swarm Plan to .buff/state.md",
        "success",
        "Atomic backup saved in .buff/backups/",
      );
    } catch (err) {
      pushToast("Failed to write .buff/state.md", "error", String(err));
    } finally {
      setApplying(false);
    }
  };

  return (
    <section className="mt-2.5 rounded-xl border border-[var(--gg-accent-border)] bg-[var(--gg-canvas)] p-3.5 space-y-3 text-[12px]">
      {/* Header & Token Savings Meter */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            <SparklesIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
            <span className="font-semibold text-[12.5px] text-[var(--gg-ink)]">
              {handoff.title}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] gg-mono text-[10px] font-bold">
              {handoff.gate || "SPEC"}
            </span>
          </div>
          <div className="text-[10.5px] gg-mono text-[var(--gg-ink-muted)] tabular-nums">
            {payload.modelUsed} · ~{contextTokensEst.toLocaleString()} tok
            {repoTokensEst > 0
              ? ` vs ${repoTokensEst.toLocaleString()} repo tok (${savingsPercent}% saved)`
              : ""}
          </div>
        </div>
      </div>

      {/* Diversified Swarm Loop Stages */}
      <SwarmStageStrip stages={stages} />

      {/* Kept (80/20 Core) vs Cut */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-glass)] p-2.5 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-500">
            80/20 Kept Core ({handoff.kept.length})
          </div>
          <ul className="space-y-1 text-[11.5px] text-[var(--gg-ink)]">
            {handoff.kept.map((item, i) => (
              <li className="flex items-start gap-1.5" key={i}>
                <span className="text-emerald-500">✓</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-glass)] p-2.5 space-y-1">
          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-500">
            Cut List ({handoff.cut.length})
          </div>
          <ul className="space-y-1 text-[11.5px] text-[var(--gg-ink-secondary)]">
            {handoff.cut.length > 0 ? (
              handoff.cut.map((item, i) => (
                <li className="flex items-start gap-1.5" key={i}>
                  <span className="text-amber-500">×</span>
                  <span>{item}</span>
                </li>
              ))
            ) : (
              <li className="text-[var(--gg-ink-muted)]">No cuts recorded.</li>
            )}
          </ul>
        </div>
      </div>

      {/* Safety Floor */}
      {handoff.safetyFloor.length > 0 && (
        <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-2.5 py-2 space-y-1">
          <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-emerald-500">
            <ShieldCheckIcon className="h-3 w-3" />
            Safety Floor
          </div>
          <ul className="space-y-0.5 text-[11px] text-[var(--gg-ink)]">
            {handoff.safetyFloor.map((s, i) => (
              <li key={i}>• {s}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Files & Mounted In Chips */}
      {(handoff.filesToRead.length > 0 || handoff.mountedIn.length > 0) && (
        <div className="space-y-1.5">
          {handoff.filesToRead.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-semibold uppercase text-[var(--gg-ink-muted)] mr-1">
                Read Only:
              </span>
              {handoff.filesToRead.map((f) => (
                <span
                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[var(--gg-tile)] border border-[var(--gg-hairline)] gg-mono text-[10.5px] text-[var(--gg-ink)]"
                  key={f}
                >
                  <FileCode2Icon className="h-2.5 w-2.5 text-[var(--gg-accent-text)]" />
                  {f}
                </span>
              ))}
            </div>
          )}
          {handoff.mountedIn.length > 0 && (
            <div className="flex flex-wrap items-center gap-1">
              <span className="text-[10px] font-semibold uppercase text-[var(--gg-ink-muted)] mr-1">
                Mounted In:
              </span>
              {handoff.mountedIn.map((m) => (
                <span
                  className="px-1.5 py-0.5 rounded bg-[var(--gg-glass)] border border-[var(--gg-hairline)] gg-mono text-[10.5px] text-[var(--gg-ink-secondary)]"
                  key={m}
                >
                  {m}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[var(--gg-hairline)]">
        <PillButton
          onClick={() => void handleCopyHandoff()}
          size="xs"
          variant="primary"
        >
          <CopyIcon className="h-3 w-3" />
          Copy Universal Handoff
        </PillButton>
        {activeRepoPath && (
          <PillButton
            disabled={applying}
            onClick={() => void handleApplyToBuff()}
            size="xs"
          >
            <SaveIcon className="h-3 w-3" />
            {applying ? "Applying…" : "Write to .buff/state.md"}
          </PillButton>
        )}
      </div>
    </section>
  );
}
