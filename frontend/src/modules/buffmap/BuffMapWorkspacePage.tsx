import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircleIcon,
  AlertTriangleIcon,
  CheckCircle2Icon,
  CopyIcon,
  FileCode2Icon,
  FolderOpenIcon,
  GitBranchIcon,
  InfoIcon,
  LayersIcon,
  NetworkIcon,
  RefreshCwIcon,
  SaveIcon,
  ShieldCheckIcon,
  SparklesIcon,
  Wand2Icon,
  XIcon,
} from "lucide-react";
import { harnessClient } from "@/shared/api-client/harnessClient";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { InlineAssistantTrigger } from "@/shared/assistant-primitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IBuffChunk } from "@/shared/types/harness.types";
import { cn } from "@/shared/utils/cn";

type BuffTab = "chunks" | "lat" | "doctor" | "files";
type BuffEditFile = ".buff/state.md" | ".buff/map.md" | ".buff/arch.md";

export interface IBuffMapWorkspacePageProps {
  repoPath: string;
  onPickFolder: () => void;
}

export function BuffMapWorkspacePage({
  repoPath,
  onPickFolder,
}: IBuffMapWorkspacePageProps) {
  const qc = useQueryClient();
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);
  const activeBuffSpecId = useWorkspaceUiStore((s) => s.activeBuffSpecId);
  const setActiveBuffSpecId = useWorkspaceUiStore((s) => s.setActiveBuffSpecId);
  const openAssistantWithPrompt = useWorkspaceUiStore(
    (s) => s.openAssistantWithPrompt,
  );

  const [tab, setTab] = useState<BuffTab>("chunks");
  const [selectedChunk, setSelectedChunk] = useState<IBuffChunk | null>(null);
  const [initBusy, setInitBusy] = useState(false);
  const [editFile, setEditFile] = useState<BuffEditFile>(".buff/map.md");
  const [editContent, setEditContent] = useState("");
  const [saveBusy, setSaveBusy] = useState(false);
  const [packPreview, setPackPreview] = useState<string>("");

  const buffQuery = useQuery({
    queryKey: ["buffWorkspace", repoPath],
    queryFn: () => harnessClient.scanBuffWorkspace(repoPath),
    enabled: Boolean(repoPath),
    staleTime: 10_000,
  });

  const detail = buffQuery.data ?? null;

  useEffect(() => {
    if (!detail) return;
    if (editFile === ".buff/state.md") setEditContent(detail.stateRaw || "");
    else if (editFile === ".buff/map.md") setEditContent(detail.mapRaw || "");
    else setEditContent(detail.archRaw || "");
  }, [detail, editFile]);

  useEffect(() => {
    if (!detail || !selectedChunk) return;
    const fresh = detail.chunks.find((c) => c.id === selectedChunk.id) ?? null;
    setSelectedChunk(fresh);
  }, [detail]);

  const errorCount = useMemo(
    () => (detail?.findings ?? []).filter((f) => f.severity === "error").length,
    [detail?.findings],
  );
  const warnCount = useMemo(
    () =>
      (detail?.findings ?? []).filter((f) => f.severity === "warning").length,
    [detail?.findings],
  );

  const handleInitBuff = async () => {
    if (!repoPath) return;
    setInitBusy(true);
    try {
      await harnessClient.initBuffWorkspace(repoPath, "", "");
      await qc.invalidateQueries({ queryKey: ["buffWorkspace", repoPath] });
      pushToast("Initialized .buff/ & lat.md/ map", "success");
    } catch (err) {
      pushToast("Buff initialization failed", "error", String(err));
    } finally {
      setInitBusy(false);
    }
  };

  const handleCopyContextPack = async (specID: string) => {
    if (!repoPath) return;
    try {
      const pack = await harnessClient.buildBuffContextPack(repoPath, specID);
      setPackPreview(pack);
      await gitClient.copyText(pack);
      pushToast(
        `Copied low-token context pack (${specID || "Overview"})`,
        "success",
        `~${Math.round(pack.length / 4)} tokens ready for any coding agent`,
      );
    } catch (err) {
      pushToast("Failed to build context pack", "error", String(err));
    }
  };

  const handleSaveRaw = async () => {
    if (!repoPath) return;
    setSaveBusy(true);
    try {
      const msg = await harnessClient.saveBuffWorkspaceFile(
        repoPath,
        editFile,
        editContent,
      );
      await qc.invalidateQueries({ queryKey: ["buffWorkspace", repoPath] });
      pushToast(msg, "success");
    } catch (err) {
      pushToast("Save failed", "error", String(err));
    } finally {
      setSaveBusy(false);
    }
  };

  const handleSelectChunk = (chunk: IBuffChunk) => {
    setSelectedChunk(chunk);
    setActiveBuffSpecId(chunk.id);
    setPackPreview("");
  };

  if (!repoPath) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4 bg-[var(--gg-canvas)]">
        <div className="h-12 w-12 rounded-2xl bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] flex items-center justify-center">
          <LayersIcon className="h-6 w-6" />
        </div>
        <div className="max-w-md space-y-1">
          <h2 className="text-[16px] font-semibold text-[var(--gg-ink)]">
            No Repository Selected for Buff Context Map
          </h2>
          <p className="text-[12.5px] text-[var(--gg-ink-secondary)]">
            Open any local repository to inspect its single-source-of-truth{" "}
            <code className="gg-mono">.buff/map.md</code> chunks,{" "}
            <code className="gg-mono">lat.md/</code> knowledge graph, and
            zero-token doctor checks.
          </p>
        </div>
        <PillButton onClick={onPickFolder} variant="primary">
          <FolderOpenIcon className="h-3.5 w-3.5" />
          Open Repository Folder…
        </PillButton>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--gg-canvas)] overflow-hidden">
      {/* Control-Room HUD Header */}
      <header className="shrink-0 border-b border-[var(--gg-hairline)] bg-[var(--gg-glass)] px-5 py-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-[15px] font-semibold text-[var(--gg-ink)] truncate">
                {detail?.projectName || "Context & Specs"}
              </h1>
              <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase tracking-wide bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] border border-[var(--gg-accent-border)]">
                Gate: {detail?.gate || "UNMAPPED"}
              </span>
              {detail?.branch && (
                <span className="inline-flex items-center gap-1 text-[11px] text-[var(--gg-ink-secondary)] gg-mono">
                  <GitBranchIcon className="h-3 w-3" />
                  {detail.branch}
                </span>
              )}
              {activeBuffSpecId && (
                <span className="px-2 py-0.5 rounded-md text-[10.5px] font-semibold gg-mono bg-[var(--gg-tile)] text-[var(--gg-ink)] border border-[var(--gg-border)]">
                  Active: {activeBuffSpecId}
                </span>
              )}
            </div>
            <p className="text-[12px] text-[var(--gg-ink-secondary)] truncate">
              {detail?.goal || repoPath}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {!detail?.hasBuff && (
              <PillButton
                disabled={initBusy}
                onClick={() => void handleInitBuff()}
                size="sm"
                variant="primary"
              >
                <Wand2Icon className="h-3.5 w-3.5" />
                {initBusy ? "Initializing…" : "Initialize Buff Map"}
              </PillButton>
            )}
            <PillButton
              onClick={() =>
                void handleCopyContextPack(activeBuffSpecId ?? "")
              }
              size="sm"
            >
              <CopyIcon className="h-3.5 w-3.5" />
              Copy Handoff Pack
            </PillButton>
            <InlineAssistantTrigger
              label="Buff Swarm Plan"
              prompt={`Analyze repository ${detail?.projectName || repoPath} using the Buff Protocol and generate an 80/20 swarm-ready implementation plan with exact S## code chunks and Safety Floor.`}
            />
            <PillButton
              disabled={buffQuery.isFetching}
              onClick={() => void buffQuery.refetch()}
              size="sm"
              variant="ghost"
            >
              <RefreshCwIcon
                className={cn(
                  "h-3.5 w-3.5",
                  buffQuery.isFetching && "animate-spin",
                )}
              />
            </PillButton>
          </div>
        </div>

        {/* Low-Token Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-tile)]/60 px-3 py-2">
            <div className="text-[10.5px] uppercase tracking-wider text-[var(--gg-ink-muted)]">
              Token Savings (Avg)
            </div>
            <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-[var(--gg-accent-text)]">
              {detail?.avgSavingsPercent ?? 0}%
              <span className="ml-1.5 text-[11px] font-normal text-[var(--gg-ink-secondary)]">
                (~{(detail?.avgChunkTokens ?? 0).toLocaleString()} vs{" "}
                {(detail?.totalRepoTokens ?? 0).toLocaleString()} tok)
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-tile)]/60 px-3 py-2">
            <div className="text-[10.5px] uppercase tracking-wider text-[var(--gg-ink-muted)]">
              Mapped S## Chunks
            </div>
            <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-[var(--gg-ink)]">
              {detail?.chunks.length ?? 0}
              <span className="ml-1.5 text-[11px] font-normal text-[var(--gg-ink-secondary)]">
                across {detail?.totalRepoFiles ?? 0} source files
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-tile)]/60 px-3 py-2">
            <div className="text-[10.5px] uppercase tracking-wider text-[var(--gg-ink-muted)]">
              80/20 Core Progress
            </div>
            <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-[var(--gg-ink)]">
              {detail?.coreDone ?? 0} / {detail?.coreTotal ?? 0}
              <span className="ml-1.5 text-[11px] font-normal text-[var(--gg-ink-secondary)]">
                @lat anchors: {detail?.latAnchorCount ?? 0}
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-tile)]/60 px-3 py-2">
            <div className="text-[10.5px] uppercase tracking-wider text-[var(--gg-ink-muted)]">
              Deterministic Doctor
            </div>
            <div className="mt-0.5 text-[15px] font-semibold tabular-nums flex items-center gap-2">
              {errorCount > 0 ? (
                <span className="text-red-500">{errorCount} errors</span>
              ) : warnCount > 0 ? (
                <span className="text-amber-500">{warnCount} warnings</span>
              ) : (
                <span className="text-emerald-500">Healthy</span>
              )}
              <span className="text-[11px] font-normal text-[var(--gg-ink-secondary)]">
                0 tokens
              </span>
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex items-center gap-1 pt-0.5">
          {(
            [
              ["chunks", `Capability Map (${detail?.chunks.length ?? 0})`],
              ["lat", `Knowledge Graph (${detail?.latNodes.length ?? 0})`],
              ["doctor", `Buff Doctor (${errorCount + warnCount})`],
              ["files", "Edit .buff/ Files"],
            ] as Array<[BuffTab, string]>
          ).map(([id, label]) => (
            <button
              className={cn(
                "px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer",
                tab === id
                  ? "bg-[var(--gg-tile)] text-[var(--gg-accent-text)] border border-[var(--gg-border)]"
                  : "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)]/50",
              )}
              key={id}
              onClick={() => setTab(id)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {buffQuery.isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4].map((i) => (
              <div className="h-11 rounded-lg gg-skeleton" key={i} />
            ))}
          </div>
        ) : tab === "chunks" ? (
          <>
            {detail && detail.chunks.length > 0 ? (
              <div className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] overflow-hidden">
                <table className="w-full text-left border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-[var(--gg-hairline)] bg-[var(--gg-tile)]/60 text-[11px] uppercase tracking-wider text-[var(--gg-ink-muted)]">
                      <th className="py-2.5 px-3.5 w-20">ID</th>
                      <th className="py-2.5 px-3.5">Capability</th>
                      <th className="py-2.5 px-3.5">Mounted In</th>
                      <th className="py-2.5 px-3.5 w-24 text-right">Files</th>
                      <th className="py-2.5 px-3.5 w-28 text-right">Tokens</th>
                      <th className="py-2.5 px-3.5 w-28 text-right">Saved</th>
                      <th className="py-2.5 px-3.5 w-24 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--gg-hairline)]">
                    {detail.chunks.map((chunk) => {
                      const hasMissing = chunk.missingFiles.length > 0;
                      const isSelected = selectedChunk?.id === chunk.id;
                      return (
                        <tr
                          className={cn(
                            "transition-colors cursor-pointer",
                            isSelected
                              ? "bg-[var(--gg-accent-soft)]/50"
                              : "hover:bg-[var(--gg-tile)]/60",
                          )}
                          key={chunk.id}
                          onClick={() => handleSelectChunk(chunk)}
                        >
                          <td className="py-2.5 px-3.5 font-semibold gg-mono text-[var(--gg-accent-text)]">
                            {chunk.id}
                          </td>
                          <td className="py-2.5 px-3.5 text-[var(--gg-ink)] font-medium">
                            {chunk.capability}
                          </td>
                          <td className="py-2.5 px-3.5 text-[var(--gg-ink-secondary)]">
                            <div className="flex flex-wrap gap-1">
                              {chunk.mountedIn.slice(0, 3).map((m) => (
                                <span
                                  className="px-1.5 py-0.5 rounded bg-[var(--gg-tile)] text-[11px] gg-mono"
                                  key={m}
                                >
                                  {m}
                                </span>
                              ))}
                              {chunk.mountedIn.length > 3 && (
                                <span className="text-[11px] text-[var(--gg-ink-muted)]">
                                  +{chunk.mountedIn.length - 3}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-2.5 px-3.5 text-right tabular-nums gg-mono text-[var(--gg-ink-secondary)]">
                            {chunk.codeFiles.length}
                          </td>
                          <td className="py-2.5 px-3.5 text-right tabular-nums gg-mono text-[var(--gg-ink)]">
                            ~{chunk.estTokens.toLocaleString()}
                          </td>
                          <td className="py-2.5 px-3.5 text-right tabular-nums font-semibold text-emerald-500">
                            {chunk.savingsPercent}%
                          </td>
                          <td className="py-2.5 px-3.5 text-right">
                            {hasMissing ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-red-500/12 text-red-500">
                                {chunk.missingFiles.length} missing
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-emerald-500/12 text-emerald-500">
                                Verified
                              </span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-[var(--gg-border)] p-8 text-center space-y-2">
                <p className="text-[13px] font-medium text-[var(--gg-ink)]">
                  No S## chunks mapped yet in this repository.
                </p>
                <p className="text-[12px] text-[var(--gg-ink-secondary)]">
                  Initialize `.buff/` or run the Buff Swarm Planner to map this
                  codebase into low-token slices.
                </p>
              </div>
            )}

            {/* Safety Floor & Cut List Grid */}
            {detail &&
              (detail.safetyFloor.length > 0 || detail.cutList.length > 0) && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <section className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-4 space-y-2">
                    <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--gg-ink-secondary)] flex items-center gap-1.5">
                      <ShieldCheckIcon className="h-3.5 w-3.5 text-emerald-500" />
                      Safety Floor (Immutable Invariants)
                    </h3>
                    <ul className="space-y-1.5 text-[12px] text-[var(--gg-ink)]">
                      {detail.safetyFloor.map((item, i) => (
                        <li className="flex items-start gap-2" key={i}>
                          <CheckCircle2Icon className="h-3.5 w-3.5 text-emerald-500 shrink-0 mt-0.5" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-4 space-y-2">
                    <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[var(--gg-ink-secondary)] flex items-center gap-1.5">
                      <AlertTriangleIcon className="h-3.5 w-3.5 text-amber-500" />
                      Cut List (Do Not Re-Propose)
                    </h3>
                    <ul className="space-y-1.5 text-[12px] text-[var(--gg-ink-secondary)]">
                      {detail.cutList.map((item, i) => (
                        <li className="flex items-start gap-2" key={i}>
                          <span className="text-amber-500 shrink-0">•</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>
                </div>
              )}
          </>
        ) : tab === "lat" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {detail && detail.latNodes.length > 0 ? (
              detail.latNodes.map((node) => (
                <div
                  className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-4 space-y-2"
                  key={node.relPath}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <NetworkIcon className="h-4 w-4 text-[var(--gg-accent-text)] shrink-0" />
                      <span className="font-semibold text-[13px] text-[var(--gg-ink)] truncate">
                        {node.title}
                      </span>
                    </div>
                    <span className="text-[11px] gg-mono text-[var(--gg-ink-muted)] shrink-0">
                      ~{node.tokenEstimate} tok
                    </span>
                  </div>
                  <p className="text-[11.5px] gg-mono text-[var(--gg-ink-muted)]">
                    {node.relPath}
                  </p>
                  {node.summary && (
                    <p className="text-[12px] text-[var(--gg-ink-secondary)]">
                      {node.summary}
                    </p>
                  )}
                  {node.links.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {node.links.map((l) => (
                        <span
                          className="px-1.5 py-0.5 rounded bg-[var(--gg-tile)] border border-[var(--gg-hairline)] text-[10.5px] gg-mono text-[var(--gg-accent-text)]"
                          key={l}
                        >
                          [[{l}]]
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="col-span-full rounded-xl border border-dashed border-[var(--gg-border)] p-8 text-center text-[12.5px] text-[var(--gg-ink-secondary)]">
                No <code className="gg-mono">lat.md/</code> knowledge graph
                files found yet in this repo.
              </div>
            )}
          </div>
        ) : tab === "doctor" ? (
          <div className="space-y-2">
            {(detail?.findings ?? []).map((f, idx) => (
              <div
                className="flex items-start gap-3 rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] px-4 py-3"
                key={idx}
              >
                {f.severity === "error" ? (
                  <AlertCircleIcon className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                ) : f.severity === "warning" ? (
                  <AlertTriangleIcon className="h-4 w-4 text-amber-500 shrink-0 mt-0.5" />
                ) : (
                  <InfoIcon className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[10.5px] uppercase font-semibold tracking-wider px-1.5 py-0.5 rounded bg-[var(--gg-tile)] text-[var(--gg-ink-secondary)]">
                      {f.category}
                    </span>
                    <span className="text-[12.5px] text-[var(--gg-ink)]">
                      {f.message}
                    </span>
                  </div>
                  {f.targetPath && (
                    <p className="mt-0.5 text-[11px] gg-mono text-[var(--gg-ink-muted)] truncate">
                      {f.targetPath}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex flex-col gap-3 h-full min-h-[420px]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(
                  [".buff/state.md", ".buff/map.md", ".buff/arch.md"] as const
                ).map((file) => (
                  <button
                    className={cn(
                      "px-2.5 py-1 rounded-md text-[12px] gg-mono cursor-pointer",
                      editFile === file
                        ? "bg-[var(--gg-tile)] text-[var(--gg-accent-text)] border border-[var(--gg-border)]"
                        : "text-[var(--gg-ink-secondary)] hover:bg-[var(--gg-tile)]/50",
                    )}
                    key={file}
                    onClick={() => setEditFile(file)}
                    type="button"
                  >
                    {file}
                  </button>
                ))}
              </div>
              <PillButton
                disabled={saveBusy}
                onClick={() => void handleSaveRaw()}
                size="sm"
                variant="primary"
              >
                <SaveIcon className="h-3.5 w-3.5" />
                {saveBusy ? "Saving…" : "Atomic Save (.bak)"}
              </PillButton>
            </div>
            <textarea
              className="flex-1 min-h-[360px] w-full rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-3.5 gg-mono text-[12px] leading-relaxed text-[var(--gg-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--gg-accent-indicator)]"
              onChange={(e) => setEditContent(e.target.value)}
              spellCheck={false}
              value={editContent}
            />
          </div>
        )}
      </div>

      {/* Right Slide-Over Chunk Drawer */}
      {selectedChunk && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/45"
            onClick={() => setSelectedChunk(null)}
          />
          <aside
            aria-label={`${selectedChunk.id} chunk details`}
            className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-[var(--gg-border)] bg-[var(--gg-glass)] shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between border-b border-[var(--gg-hairline)] px-5 py-4">
              <div className="min-w-0 pr-3">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] gg-mono text-[11.5px] font-bold">
                    {selectedChunk.id}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-500 tabular-nums">
                    Saves {selectedChunk.savingsPercent}% tokens
                  </span>
                </div>
                <h2 className="mt-1 text-[15px] font-semibold text-[var(--gg-ink)]">
                  {selectedChunk.capability}
                </h2>
              </div>
              <button
                aria-label="Close chunk drawer"
                className="rounded-md p-1.5 text-[var(--gg-ink-muted)] hover:bg-[var(--gg-tile)] hover:text-[var(--gg-ink)] cursor-pointer"
                onClick={() => setSelectedChunk(null)}
                type="button"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-[12.5px]">
              <div className="flex flex-wrap gap-2">
                <PillButton
                  onClick={() => void handleCopyContextPack(selectedChunk.id)}
                  size="sm"
                  variant="primary"
                >
                  <CopyIcon className="h-3.5 w-3.5" />
                  Copy Low-Token Handoff
                </PillButton>
                <PillButton
                  onClick={() => {
                    setActiveBuffSpecId(selectedChunk.id);
                    openAssistantWithPrompt(
                      `Analyze chunk ${selectedChunk.id} (${selectedChunk.capability}) strictly using its Code Chunk files and Mounted In surfaces. Suggest improvements or a swarm-ready Buff plan.`,
                    );
                    setSelectedChunk(null);
                  }}
                  size="sm"
                >
                  <SparklesIcon className="h-3.5 w-3.5" />
                  Analyze in Assistant
                </PillButton>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]">
                  Mounted In (Chesterton&apos;s Fence)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {selectedChunk.mountedIn.map((m) => (
                    <span
                      className="px-2 py-0.5 rounded-md bg-[var(--gg-tile)] border border-[var(--gg-hairline)] gg-mono text-[11.5px] text-[var(--gg-ink)]"
                      key={m}
                    >
                      {m}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]">
                  Code Chunk Files ({selectedChunk.codeFiles.length}) · ~
                  {selectedChunk.estTokens.toLocaleString()} tokens
                </div>
                <div className="divide-y divide-[var(--gg-hairline)] rounded-lg border border-[var(--gg-border)] overflow-hidden">
                  {selectedChunk.codeFiles.map((file) => {
                    const isMissing =
                      selectedChunk.missingFiles.includes(file);
                    return (
                      <div
                        className="flex items-center justify-between gap-2 px-3 py-2 bg-[var(--gg-canvas)]/60"
                        key={file}
                      >
                        <span className="flex items-center gap-2 min-w-0 gg-mono text-[11.5px] truncate">
                          <FileCode2Icon className="h-3.5 w-3.5 shrink-0 text-[var(--gg-ink-muted)]" />
                          <span className="truncate">{file}</span>
                        </span>
                        {isMissing ? (
                          <span className="text-[10.5px] font-semibold text-red-500 shrink-0">
                            Missing
                          </span>
                        ) : (
                          <button
                            className="text-[11px] text-[var(--gg-accent-text)] hover:underline shrink-0 cursor-pointer"
                            onClick={() =>
                              void gitClient.openOS("vscode", repoPath, file)
                            }
                            type="button"
                          >
                            VS Code
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {packPreview && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--gg-ink-muted)]">
                    Generated Context Handoff Pack
                  </div>
                  <pre className="rounded-lg border border-[var(--gg-border)] bg-[var(--gg-canvas)] p-3 text-[11px] gg-mono whitespace-pre-wrap text-[var(--gg-ink-secondary)] max-h-64 overflow-y-auto">
                    {packPreview}
                  </pre>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
