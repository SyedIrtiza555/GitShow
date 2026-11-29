import React from "react";
import { PlayIcon, SquareIcon, TerminalIcon, Trash2Icon } from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useRepoScriptsQuery } from "../../hooks/useAutomationQueries";
import { useAutomationUiStore } from "../../stores/automation.store";
import { consoleRunnerStyles as styles } from "./console-runner.styles";

export interface IConsoleRunnerPageProps {
  snapshot: IRepoSnapshot;
}

export function ConsoleRunnerPage({ snapshot }: IConsoleRunnerPageProps) {
  const commandLog = useAutomationUiStore((s) => s.commandLog);
  const clearCommandLog = useAutomationUiStore((s) => s.clearCommandLog);
  const scriptLines = useAutomationUiStore((s) => s.scriptLines);
  const clearScriptLines = useAutomationUiStore((s) => s.clearScriptLines);
  const isScriptRunning = useAutomationUiStore((s) => s.isScriptRunning);
  const scriptStatusText = useAutomationUiStore((s) => s.scriptStatusText);

  const scriptsQuery = useRepoScriptsQuery(snapshot.repoPath);

  return (
    <div className={styles.grid}>
      {/* Live Native git.exe Command Stream */}
      <section className={styles.logCard}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TerminalIcon className="h-4 w-4 text-sky-500" />
            <h2 className="text-[15px] font-semibold text-[var(--gg-ink)]">
              Native git.exe Stream ({commandLog.length})
            </h2>
          </div>
          {commandLog.length > 0 && (
            <PillButton onClick={clearCommandLog} size="xs">
              <Trash2Icon className="h-3 w-3" />
              Clear
            </PillButton>
          )}
        </div>

        <div className={styles.logStream}>
          {commandLog.length === 0 ? (
            <div className="h-full flex items-center justify-center text-[var(--gg-ink-muted)]">
              Every native git.exe invocation appears here with exit code and
              millisecond timing.
            </div>
          ) : (
            commandLog.map((entry, idx) => (
              <div
                className="rounded-xl bg-white/70 dark:bg-slate-900/60 px-3 py-1.5 flex items-start justify-between gap-3"
                key={idx}
              >
                <div className="min-w-0">
                  <div
                    className={
                      entry.isError
                        ? "text-red-600 dark:text-red-400 font-medium break-all"
                        : "text-[var(--gg-ink)] break-all"
                    }
                  >
                    {entry.commandText}
                  </div>
                  {entry.errorPreview && (
                    <div className="text-[10.5px] text-red-500 mt-0.5">
                      {entry.errorPreview}
                    </div>
                  )}
                </div>
                <span className="text-[10.5px] text-[var(--gg-ink-muted)] shrink-0">
                  {entry.timeText} · {entry.statusSummary}
                </span>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Repository Script Runner */}
      <section className={styles.scriptsCard}>
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[var(--gg-ink)]">
            Repo Tasks · {scriptStatusText}
          </h2>
          <div className="flex items-center gap-1.5">
            {isScriptRunning && (
              <PillButton
                onClick={() => void gitClient.stopRepoScript()}
                size="xs"
                variant="danger"
              >
                <SquareIcon className="h-3 w-3" />
                Stop
              </PillButton>
            )}
            {scriptLines.length > 0 && (
              <PillButton onClick={clearScriptLines} size="xs">
                Clear
              </PillButton>
            )}
          </div>
        </div>

        <div className={styles.scriptChipRow}>
          {(scriptsQuery.data ?? []).map((sc) => (
            <PillButton
              disabled={isScriptRunning}
              key={sc.displayCommand}
              onClick={() => {
                clearScriptLines();
                void gitClient.runRepoScript(snapshot.repoPath, sc);
              }}
              size="xs"
            >
              <PlayIcon className="h-3 w-3 text-emerald-500" />
              <span>{sc.name}</span>
            </PillButton>
          ))}
        </div>

        <div className={styles.logStream}>
          {scriptLines.length === 0 ? (
            <div className="h-full flex items-center justify-center text-center text-[var(--gg-ink-muted)] px-4">
              {(scriptsQuery.data ?? []).length === 0
                ? "No package.json, go.mod, Cargo.toml, or .csproj scripts detected in this repo."
                : "Click a detected task chip above to stream live stdout/stderr."}
            </div>
          ) : (
            scriptLines.map((ln, idx) => (
              <div
                className={
                  ln.isError
                    ? "text-red-500 whitespace-pre-wrap"
                    : "text-[var(--gg-ink)] whitespace-pre-wrap"
                }
                key={idx}
              >
                {ln.text}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
