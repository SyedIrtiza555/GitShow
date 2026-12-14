import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownIcon,
  CheckIcon,
  Code2Icon,
  CopyIcon,
  ExternalLinkIcon,
  PlayIcon,
  SquareIcon,
  TerminalIcon,
  Trash2Icon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { IconButton, RadixTooltip } from "@/shared/components/GlassPrimitives";
import { cn } from "@/shared/utils/cn";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IAnsiSpanGroup,
  IRepoScript,
  IRepoSnapshot,
  IScriptOutputEvent,
} from "./console-runner.types";
import { useRepoScriptsQuery } from "../../hooks/useAutomationQueries";
import { useAutomationUiStore } from "../../stores/automation.store";
import {
  type IAnsiSpan,
  parseAnsiLine,
  stripAnsi,
} from "../../utils/ansiParser";
import { consoleRunnerStyles as styles } from "./console-runner.styles";

export interface IConsoleRunnerPageProps {
  snapshot: IRepoSnapshot;
}

function groupLinkSpans(spans: IAnsiSpan[]): IAnsiSpanGroup[] {
  const groups: IAnsiSpanGroup[] = [];
  for (const span of spans) {
    const prev = groups[groups.length - 1];
    if (span.href && prev && prev.href === span.href) {
      prev.spans.push(span);
    } else {
      groups.push({
        href: span.href,
        spans: [span],
      });
    }
  }
  return groups;
}

function renderStyledSpan(
  span: IAnsiSpan,
  isStderrLine: boolean,
  key: number,
) {
  const effectiveFg = span.fg ?? (isStderrLine ? "#fca5a5" : undefined);
  const inlineStyle: React.CSSProperties = {};
  if (effectiveFg) inlineStyle.color = effectiveFg;
  if (span.bg) inlineStyle.backgroundColor = span.bg;

  return (
    <span
      className={cn(
        span.bold && "font-semibold",
        span.dim && "opacity-65",
        span.italic && "italic",
        span.underline && !span.href && "underline underline-offset-2",
        span.strikethrough && "line-through",
        span.bg && "rounded-[4px] px-1 py-[0.5px]",
      )}
      key={key}
      style={inlineStyle}
    >
      {span.text}
    </span>
  );
}

const TerminalOutputRow = React.memo(function TerminalOutputRow({
  line,
  onOpenUrl,
}: {
  line: IScriptOutputEvent;
  onOpenUrl: (url: string) => void;
}) {
  const parsed = useMemo(() => parseAnsiLine(line.text), [line.text]);

  if (parsed.isCommandPrompt) {
    const cmdBody = parsed.plainText.slice(2);
    return (
      <div className={styles.promptRow}>
        <span className="text-emerald-400 select-none">$</span>
        <span>{cmdBody}</span>
      </div>
    );
  }

  if (parsed.spans.length === 0) {
    return <div className="h-3" />;
  }

  const groups = groupLinkSpans(parsed.spans);

  return (
    <div className={styles.outputRow}>
      {groups.map((group, gIdx) => {
        if (!group.href) {
          return (
            <React.Fragment key={gIdx}>
              {group.spans.map((sp, sIdx) =>
                renderStyledSpan(sp, line.isError, sIdx),
              )}
            </React.Fragment>
          );
        }

        const targetUrl = group.href;
        return (
          <button
            className={styles.urlLink}
            key={gIdx}
            onClick={() => onOpenUrl(targetUrl)}
            title={`Open ${targetUrl} in browser`}
            type="button"
          >
            {group.spans.map((sp, sIdx) =>
              renderStyledSpan(sp, line.isError, sIdx),
            )}
            <ExternalLinkIcon className="inline-block h-3 w-3 ml-1 text-sky-400 opacity-80 align-text-bottom" />
          </button>
        );
      })}
    </div>
  );
});

function scriptCategoryAccent(category: IRepoScript["category"]): string {
  switch (category) {
    case "devDebug":
      return "text-sky-500";
    case "test":
      return "text-emerald-500";
    case "build":
      return "text-amber-500";
    default:
      return "text-violet-500";
  }
}

export function ConsoleRunnerPage({ snapshot }: IConsoleRunnerPageProps) {
  const commandLog = useAutomationUiStore((s) => s.commandLog);
  const clearCommandLog = useAutomationUiStore((s) => s.clearCommandLog);
  const scriptLines = useAutomationUiStore((s) => s.scriptLines);
  const clearScriptLines = useAutomationUiStore((s) => s.clearScriptLines);
  const isScriptRunning = useAutomationUiStore((s) => s.isScriptRunning);
  const scriptStatusText = useAutomationUiStore((s) => s.scriptStatusText);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const scriptsQuery = useRepoScriptsQuery(snapshot.repoPath);

  const viewportRef = useRef<HTMLDivElement>(null);
  const [isPinnedToBottom, setIsPinnedToBottom] = useState(true);
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [copiedCmdIdx, setCopiedCmdIdx] = useState<number | null>(null);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || !isPinnedToBottom) return;
    el.scrollTop = el.scrollHeight;
  }, [scriptLines, isPinnedToBottom]);

  const handleViewportScroll = () => {
    const el = viewportRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setIsPinnedToBottom(distanceFromBottom <= 36);
  };

  const scrollToBottom = () => {
    const el = viewportRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    setIsPinnedToBottom(true);
  };

  const handleCopyTerminal = async () => {
    if (scriptLines.length === 0) return;
    const plain = scriptLines.map((l) => stripAnsi(l.text)).join("\n");
    const ok = await gitClient.copyText(plain);
    if (ok) {
      setCopiedOutput(true);
      pushToast("Copied clean terminal output", "info");
      setTimeout(() => setCopiedOutput(false), 1400);
    }
  };

  const handleOpenUrl = (url: string) => {
    void gitClient.openExternalUrl(url).then((res) => {
      if (!res.ok) {
        pushToast(res.message, "error");
      }
    });
  };

  const handleBootstrapVSCode = async () => {
    const res = await gitClient.bootstrapVSCode(snapshot.repoPath);
    pushToast(res.message, res.ok ? "success" : "info");
    if (res.ok) {
      void scriptsQuery.refetch();
    }
  };

  const isFailedStatus = scriptStatusText.startsWith("Failed");

  return (
    <div className={styles.grid}>
      {/* Primary Panel: Dedicated Dark Repo Tasks Terminal */}
      <section className={styles.scriptsCard}>
        <div className={styles.cardHeader}>
          <div className="flex items-center gap-2 min-w-0">
            <TerminalIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
            <h2 className="text-[12.5px] font-semibold text-[var(--gg-ink)] truncate">
              Tasks
            </h2>
            <span className="text-[11px] text-[var(--gg-ink-muted)] shrink-0 tabular-nums">
              ({(scriptsQuery.data ?? []).length})
            </span>
          </div>
          <IconButton
            label="Bootstrap .vscode Config"
            onClick={() => void handleBootstrapVSCode()}
            size="xs"
            tone="subtle"
          >
            <Code2Icon className="h-3.5 w-3.5" />
          </IconButton>
        </div>

        {(scriptsQuery.data ?? []).length > 0 && (
          <div className={styles.scriptChipRow}>
            {(scriptsQuery.data ?? []).map((sc) => {
              const fromLaunchJson = sc.sourceFile.endsWith("launch.json");
              return (
                <button
                  className={styles.scriptChip}
                  disabled={isScriptRunning}
                  key={sc.displayCommand}
                  onClick={() => {
                    clearScriptLines();
                    setIsPinnedToBottom(true);
                    void gitClient.runRepoScript(snapshot.repoPath, sc);
                  }}
                  title={`${sc.displayCommand} (${sc.sourceFile})`}
                  type="button"
                >
                  <PlayIcon
                    className={cn(
                      "h-3 w-3 shrink-0",
                      scriptCategoryAccent(sc.category),
                    )}
                  />
                  <span>{sc.name}</span>
                  {fromLaunchJson && (
                    <span className="rounded bg-sky-500/12 text-sky-600 dark:text-sky-300 px-1 py-0 text-[9.5px] font-semibold gg-mono">
                      launch
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className={styles.terminalShell}>
          <div className={styles.terminalTitleBar}>
            <div className={styles.terminalStatusCluster}>
              <span
                aria-hidden="true"
                className={cn(
                  "h-2 w-2 rounded-full shrink-0",
                  isScriptRunning
                    ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)] animate-pulse"
                    : isFailedStatus
                      ? "bg-red-400"
                      : "bg-slate-500",
                )}
              />
              <span className="gg-mono text-[11.5px] font-medium text-slate-200 truncate">
                {scriptStatusText}
              </span>
              {scriptLines.length > 0 && (
                <span className="gg-mono text-[10.5px] text-slate-500 shrink-0 hidden sm:inline">
                  · {scriptLines.length} lines
                </span>
              )}
            </div>

            <div className={styles.terminalActionCluster}>
              {!isPinnedToBottom && scriptLines.length > 0 && (
                <RadixTooltip label="Jump to Latest Output">
                  <button
                    aria-label="Jump to latest output"
                    className={styles.terminalToolBtn}
                    onClick={scrollToBottom}
                    type="button"
                  >
                    <ArrowDownIcon className="h-3.5 w-3.5 text-teal-400" />
                  </button>
                </RadixTooltip>
              )}

              {scriptLines.length > 0 && (
                <>
                  <RadixTooltip label={copiedOutput ? "Copied" : "Copy Clean Logs"}>
                    <button
                      aria-label="Copy clean logs"
                      className={styles.terminalToolBtn}
                      onClick={() => void handleCopyTerminal()}
                      type="button"
                    >
                      {copiedOutput ? (
                        <CheckIcon className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <CopyIcon className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </RadixTooltip>

                  <RadixTooltip label="Clear Terminal">
                    <button
                      aria-label="Clear terminal"
                      className={styles.terminalToolBtn}
                      onClick={clearScriptLines}
                      type="button"
                    >
                      <Trash2Icon className="h-3.5 w-3.5" />
                    </button>
                  </RadixTooltip>
                </>
              )}

              {isScriptRunning && (
                <RadixTooltip label="Stop Running Task">
                  <button
                    aria-label="Stop running task"
                    className={styles.terminalStopBtn}
                    onClick={() => void gitClient.stopRepoScript()}
                    type="button"
                  >
                    <SquareIcon className="h-3 w-3 fill-current" />
                  </button>
                </RadixTooltip>
              )}
            </div>
          </div>

          <div
            aria-live="polite"
            className={styles.terminalViewport}
            onScroll={handleViewportScroll}
            ref={viewportRef}
            role="log"
          >
            {scriptLines.length === 0 ? (
              <div className={styles.terminalEmpty}>
                <span className="gg-mono text-slate-300 font-medium">
                  {(scriptsQuery.data ?? []).length === 0
                    ? "No runnable tasks detected"
                    : "Ready to run repository tasks"}
                </span>
                <span className="text-slate-500 max-w-sm">
                  {(scriptsQuery.data ?? []).length === 0
                    ? "Add scripts to package.json, go.mod, Cargo.toml, Makefile, or .csproj to launch them here."
                    : "Select a task chip above to stream ANSI-styled output and clickable localhost URLs."}
                </span>
              </div>
            ) : (
              scriptLines.map((ln, idx) => (
                <TerminalOutputRow
                  key={idx}
                  line={ln}
                  onOpenUrl={handleOpenUrl}
                />
              ))
            )}
          </div>
        </div>
      </section>

      {/* Secondary Panel: Native git.exe Command Telemetry Stream */}
      <section className={styles.logCard}>
        <div className={styles.cardHeader}>
          <div className="flex items-center gap-2 min-w-0">
            <TerminalIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)] shrink-0" />
            <h2 className="text-[12.5px] font-semibold text-[var(--gg-ink)] truncate">
              Git Stream
            </h2>
          </div>
          <span className="text-[11px] text-[var(--gg-ink-muted)] tabular-nums shrink-0">
            {commandLog.length}
          </span>
        </div>

        <div className={styles.terminalShell}>
          <div className={styles.terminalTitleBar}>
            <div className={styles.terminalStatusCluster}>
              <span
                aria-hidden="true"
                className="h-2 w-2 rounded-full bg-teal-400 shrink-0"
              />
              <span className="gg-mono text-[11px] font-medium text-slate-300 truncate">
                git.exe
              </span>
            </div>

            {commandLog.length > 0 && (
              <div className={styles.terminalActionCluster}>
                <RadixTooltip label="Clear Git Stream">
                  <button
                    aria-label="Clear git stream"
                    className={styles.terminalToolBtn}
                    onClick={clearCommandLog}
                    type="button"
                  >
                    <Trash2Icon className="h-3.5 w-3.5" />
                  </button>
                </RadixTooltip>
              </div>
            )}
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto p-2.5 space-y-1.5 gg-mono text-[11.5px] gg-selectable">
            {commandLog.length === 0 ? (
              <div className={styles.terminalEmpty}>
                <span className="text-slate-300 font-medium">
                  No git.exe invocations recorded yet
                </span>
                <span className="text-slate-500 max-w-xs">
                  Every native git command executed by GitShow appears here with
                  exit code and millisecond timing.
                </span>
              </div>
            ) : (
              commandLog.map((entry, idx) => {
                const cleanCmd = stripAnsi(entry.commandText);
                const cleanErr = entry.errorPreview
                  ? stripAnsi(entry.errorPreview)
                  : "";

                return (
                  <div className={styles.gitEntryCard} key={idx}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 flex items-baseline gap-1.5">
                        <span className="text-sky-400 select-none shrink-0">
                          $
                        </span>
                        <span
                          className={cn(
                            "break-all",
                            entry.isError
                              ? "text-red-300 font-medium"
                              : "text-slate-100",
                          )}
                        >
                          {cleanCmd}
                        </span>
                      </div>

                      <button
                        aria-label="Copy git command"
                        className="opacity-0 group-hover:opacity-100 focus-visible:opacity-100 p-1 rounded hover:bg-white/10 text-slate-400 hover:text-white transition-opacity cursor-pointer shrink-0"
                        onClick={() => {
                          void gitClient.copyText(cleanCmd).then((ok) => {
                            if (ok) {
                              setCopiedCmdIdx(idx);
                              setTimeout(() => setCopiedCmdIdx(null), 1100);
                            }
                          });
                        }}
                        title="Copy command"
                        type="button"
                      >
                        {copiedCmdIdx === idx ? (
                          <CheckIcon className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <CopyIcon className="h-3 w-3" />
                        )}
                      </button>
                    </div>

                    {cleanErr && (
                      <div className="text-[10.5px] text-red-400/95 whitespace-pre-wrap break-words pl-3.5">
                        {cleanErr}
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pl-3.5 text-[10px] text-slate-400">
                      <span>{entry.timeText}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.05] text-slate-300 tabular-nums">
                          {entry.durationMs}ms
                        </span>
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded font-semibold tabular-nums",
                            entry.isError
                              ? "bg-red-500/20 text-red-300"
                              : "bg-emerald-500/15 text-emerald-300",
                          )}
                        >
                          {entry.isError ? `exit ${entry.exitCode}` : "ok"}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
