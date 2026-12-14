import React, { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArchiveRestoreIcon,
  BookOpenIcon,
  HistoryIcon,
  MoonIcon,
  RotateCcwIcon,
  SaveIcon,
  ShieldIcon,
  SunIcon,
} from "lucide-react";
import { gitClient } from "@/shared/api-client/gitClient";
import { harnessClient } from "@/shared/api-client/harnessClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { InlineAssistantTrigger } from "@/shared/assistant-primitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { cn } from "@/shared/utils/cn";

export function SystemVaultPage() {
  const qc = useQueryClient();
  const themeMode = useWorkspaceUiStore((s) => s.themeMode);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);

  const [buffFile, setBuffFile] = useState<
    "coding-style.md" | "coding-habits.md"
  >("coding-style.md");
  const [buffEditor, setBuffEditor] = useState("");
  const [savingBuff, setSavingBuff] = useState(false);

  const pkgQuery = useQuery({
    queryKey: ["packageSnapshot"],
    queryFn: () => harnessClient.getPackageState(false),
    staleTime: 30_000,
  });

  const globalBuffQuery = useQuery({
    queryKey: ["globalBuffProfile"],
    queryFn: () => harnessClient.getGlobalBuffProfile(),
    staleTime: 30_000,
  });

  const snap = pkgQuery.data ?? null;
  const pkgSettings = snap?.settings ?? null;

  useEffect(() => {
    if (!globalBuffQuery.data) return;
    setBuffEditor(
      buffFile === "coding-style.md"
        ? globalBuffQuery.data.codingStyle
        : globalBuffQuery.data.codingHabits,
    );
  }, [globalBuffQuery.data, buffFile]);

  const toggleTheme = async () => {
    const next = themeMode === "dark" ? "light" : "dark";
    setThemeMode(next);
    try {
      await gitClient.setThemeMode(next);
    } catch {
      // UI theme already toggled
    }
  };

  const updatePkgBool = async (
    key:
      | "dryRunMode"
      | "confirmMutatingActions"
      | "scanWingetApps"
      | "hideSystemRedistributables"
      | "cacheStartupScan"
      | "autoRefreshPath"
      | "logActionHistory",
    value: boolean,
  ) => {
    if (!pkgSettings) return;
    const updated = await harnessClient.savePackageSettings({
      ...pkgSettings,
      [key]: value,
    });
    qc.setQueryData(["packageSnapshot"], updated);
    pushToast("Saved settings (atomic backup created)", "success");
  };

  const saveGlobalBuff = async () => {
    setSavingBuff(true);
    try {
      const msg = await harnessClient.saveGlobalBuffProfile(
        buffFile,
        buffEditor,
      );
      await qc.invalidateQueries({ queryKey: ["globalBuffProfile"] });
      pushToast(msg, "success");
    } catch (err) {
      pushToast("Failed to save global ~/.buff profile", "error", String(err));
    } finally {
      setSavingBuff(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--gg-canvas)] overflow-y-auto p-5 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[15px] font-semibold text-[var(--gg-ink)]">
            System &amp; Vault
          </h1>
          <p className="text-[12px] text-[var(--gg-ink-secondary)]">
            Unified appearance, Dry-Run safety controls, machine-wide{" "}
            <code className="gg-mono">~/.buff/</code> rules, and atomic backup
            recovery.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <InlineAssistantTrigger
            label="Open Buff Swarm Analyzer"
            prompt="Review my active repository and ~/.buff/ coding standards, then propose a low-token 80/20 Buff Swarm Plan."
          />
          <PillButton onClick={() => void toggleTheme()} size="sm">
            {themeMode === "dark" ? (
              <SunIcon className="h-3.5 w-3.5" />
            ) : (
              <MoonIcon className="h-3.5 w-3.5" />
            )}
            {themeMode === "dark" ? "Switch to Light" : "Switch to Dark"}
          </PillButton>
        </div>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
        {/* Safety & Runtime Controls */}
        <section className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-[13px] font-semibold text-[var(--gg-ink)] flex items-center gap-1.5">
              <ShieldIcon className="h-4 w-4 text-[var(--gg-accent-text)]" />
              Safety &amp; Runtime Preferences
            </h2>
            {pkgSettings && (
              <PillButton
                onClick={async () => {
                  const res = await harnessClient.resetPackageSettings();
                  qc.setQueryData(["packageSnapshot"], res);
                  pushToast("Reset package settings to defaults", "info");
                }}
                size="xs"
                variant="ghost"
              >
                <RotateCcwIcon className="h-3 w-3" />
                Reset
              </PillButton>
            )}
          </div>

          {pkgSettings && (
            <div className="divide-y divide-[var(--gg-hairline)] text-[12.5px]">
              {(
                [
                  [
                    "dryRunMode",
                    "Dry-Run Simulation Mode",
                    "Simulate package commands safely without modifying system",
                  ],
                  [
                    "confirmMutatingActions",
                    "Confirm Mutating Actions",
                    "Require confirmation modal before install/update/remove",
                  ],
                  [
                    "scanWingetApps",
                    "Scan Winget Packages",
                    "Include machine-wide winget applications during scan",
                  ],
                  [
                    "hideSystemRedistributables",
                    "Hide OS Redistributables",
                    "Filter out VC++ runtimes and Windows Store stubs",
                  ],
                  [
                    "cacheStartupScan",
                    "Cache Startup Inventory",
                    "Hydrate instantly from local cache.json on launch",
                  ],
                  [
                    "autoRefreshPath",
                    "Auto-Refresh Registry PATH",
                    "Reload User/Machine PATH after package mutations",
                  ],
                ] as const
              ).map(([key, title, desc]) => (
                <label
                  className="flex items-center justify-between gap-3 py-2.5 cursor-pointer"
                  key={key}
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[var(--gg-ink)]">
                      {title}
                    </div>
                    <div className="text-[11px] text-[var(--gg-ink-muted)]">
                      {desc}
                    </div>
                  </div>
                  <input
                    checked={Boolean(pkgSettings[key])}
                    onChange={(e) => void updatePkgBool(key, e.target.checked)}
                    type="checkbox"
                  />
                </label>
              ))}
            </div>
          )}

          {pkgSettings && pkgSettings.hiddenPackages.length > 0 && (
            <div className="pt-2 flex items-center justify-between border-t border-[var(--gg-hairline)] text-[12px]">
              <span className="text-[var(--gg-ink-secondary)]">
                {pkgSettings.hiddenPackages.length} hidden package(s)
              </span>
              <PillButton
                onClick={async () => {
                  const res = await harnessClient.savePackageSettings({
                    ...pkgSettings,
                    hiddenPackages: [],
                  });
                  qc.setQueryData(["packageSnapshot"], res);
                  pushToast("Restored all hidden packages", "success");
                }}
                size="xs"
              >
                Restore All Hidden
              </PillButton>
            </div>
          )}
        </section>

        {/* Atomic Backup Vault & History */}
        <section className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-4 space-y-3">
          <h2 className="text-[13px] font-semibold text-[var(--gg-ink)] flex items-center gap-1.5">
            <ArchiveRestoreIcon className="h-4 w-4 text-[var(--gg-accent-text)]" />
            Atomic Backup Vault ({snap?.backups.length ?? 0})
          </h2>
          {snap && snap.backups.length > 0 ? (
            <div className="divide-y divide-[var(--gg-hairline)] rounded-lg border border-[var(--gg-hairline)] max-h-44 overflow-y-auto text-[11.5px]">
              {snap.backups.map((b) => (
                <div
                  className="flex items-center justify-between gap-2 px-3 py-2"
                  key={b.name}
                >
                  <div className="min-w-0">
                    <div className="gg-mono truncate text-[var(--gg-ink)]">
                      {b.name}
                    </div>
                    <div className="text-[10.5px] text-[var(--gg-ink-muted)]">
                      {b.timestamp} · {b.sizeBytes} bytes
                    </div>
                  </div>
                  <PillButton
                    onClick={async () => {
                      const res = await harnessClient.restorePackageBackup(
                        b.name,
                      );
                      qc.setQueryData(["packageSnapshot"], res);
                      pushToast(`Restored backup ${b.name}`, "success");
                    }}
                    size="xs"
                  >
                    Restore
                  </PillButton>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-[12px] text-[var(--gg-ink-muted)]">
              Rolling settings backups appear here automatically on every save.
            </p>
          )}

          <div className="pt-2 space-y-1.5">
            <h3 className="text-[12px] font-semibold text-[var(--gg-ink-secondary)] flex items-center gap-1.5">
              <HistoryIcon className="h-3.5 w-3.5" />
              Recent Activity Log
            </h3>
            <div className="rounded-lg border border-[var(--gg-hairline)] bg-[var(--gg-canvas)] p-2.5 max-h-36 overflow-y-auto gg-mono text-[11px] text-[var(--gg-ink-secondary)] space-y-1">
              {snap && snap.history.length > 0 ? (
                snap.history.map((line, i) => <div key={i}>{line}</div>)
              ) : (
                <div className="text-[var(--gg-ink-muted)]">
                  No recorded actions yet.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Machine-Wide ~/.buff/ Global Memory */}
      <section className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpenIcon className="h-4 w-4 text-[var(--gg-accent-text)]" />
            <h2 className="text-[13px] font-semibold text-[var(--gg-ink)]">
              Machine-Wide ~/.buff/ Memory (Tier A)
            </h2>
            <span className="text-[11px] gg-mono text-[var(--gg-ink-muted)]">
              {globalBuffQuery.data?.buffHome}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {(["coding-style.md", "coding-habits.md"] as const).map((f) => (
              <button
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11.5px] gg-mono cursor-pointer",
                  buffFile === f
                    ? "bg-[var(--gg-tile)] text-[var(--gg-accent-text)] border border-[var(--gg-border)]"
                    : "text-[var(--gg-ink-secondary)] hover:bg-[var(--gg-tile)]/50",
                )}
                key={f}
                onClick={() => setBuffFile(f)}
                type="button"
              >
                {f}
              </button>
            ))}
            <PillButton
              disabled={savingBuff}
              onClick={() => void saveGlobalBuff()}
              size="xs"
              variant="primary"
            >
              <SaveIcon className="h-3.5 w-3.5" />
              {savingBuff ? "Saving…" : "Save"}
            </PillButton>
          </div>
        </div>
        <textarea
          className="w-full min-h-[200px] rounded-xl border border-[var(--gg-border)] bg-[var(--gg-canvas)] p-3 gg-mono text-[12px] leading-relaxed text-[var(--gg-ink)] focus:outline-none focus:ring-2 focus:ring-[var(--gg-accent-indicator)]"
          onChange={(e) => setBuffEditor(e.target.value)}
          spellCheck={false}
          value={buffEditor}
        />
      </section>
    </div>
  );
}
