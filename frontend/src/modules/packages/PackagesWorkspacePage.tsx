import React, { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangleIcon,
  ArrowUpCircleIcon,
  CheckCircle2Icon,
  CompassIcon,
  DownloadIcon,
  EyeOffIcon,
  Loader2Icon,
  PinIcon,
  PlayIcon,
  RefreshCwIcon,
  SearchIcon,
  SlidersHorizontalIcon,
  SparklesIcon,
  SquareIcon,
  StethoscopeIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react";
import {
  harnessClient,
  packageIdentity,
} from "@/shared/api-client/harnessClient";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type {
  IPackageItem,
  IPathDoctorReport,
  PackageActionKind,
} from "@/shared/types/harness.types";
import { cn } from "@/shared/utils/cn";

type RuntimeSubTab = "installed" | "discover" | "managers";

export function PackagesWorkspacePage() {
  const qc = useQueryClient();
  const pushToast = useWorkspaceUiStore((s) => s.pushToast);
  const openAssistantWithPrompt = useWorkspaceUiStore(
    (s) => s.openAssistantWithPrompt,
  );

  const [subTab, setSubTab] = useState<RuntimeSubTab>("installed");
  const [searchQuery, setSearchQuery] = useState("");
  const [scopeFilter, setScopeFilter] = useState("ALL");
  const [managerFilter, setManagerFilter] = useState("ALL");
  const [updatesOnly, setUpdatesOnly] = useState(false);

  // Discover search
  const [discoverQuery, setDiscoverQuery] = useState("");
  const [discoverManager, setDiscoverManager] = useState("winget");
  const [discoverBusy, setDiscoverBusy] = useState(false);
  const [discoverResults, setDiscoverResults] = useState<IPackageItem[] | null>(
    null,
  );

  // PATH Doctor
  const [doctorBusy, setDoctorBusy] = useState(false);
  const [doctorReport, setDoctorReport] = useState<IPathDoctorReport | null>(
    null,
  );

  // Slide-over package drawer & live streaming action modal
  const [drawerPkg, setDrawerPkg] = useState<IPackageItem | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    action: PackageActionKind;
    pkg: IPackageItem;
  } | null>(null);
  const [actionRunning, setActionRunning] = useState(false);
  const [actionOutput, setActionOutput] = useState("");
  const [actionOutcome, setActionOutcome] = useState<string | null>(null);

  const pkgQuery = useQuery({
    queryKey: ["packageSnapshot"],
    queryFn: () => harnessClient.getPackageState(false),
    staleTime: 60_000,
  });

  const snap = pkgQuery.data ?? null;
  const settings = snap?.settings ?? null;

  useEffect(() => {
    return harnessClient.onPackageOutput((chunk) => {
      setActionOutput((prev) => prev + chunk);
    });
  }, []);

  const pinnedSet = useMemo(
    () => new Set(settings?.pinnedPackages ?? []),
    [settings?.pinnedPackages],
  );
  const hiddenSet = useMemo(
    () => new Set(settings?.hiddenPackages ?? []),
    [settings?.hiddenPackages],
  );

  const visiblePackages = useMemo(
    () => (snap?.packages ?? []).filter((p) => !hiddenSet.has(packageIdentity(p))),
    [snap?.packages, hiddenSet],
  );

  const updatesCount = useMemo(
    () => visiblePackages.filter((p) => Boolean(p.availableVersion)).length,
    [visiblePackages],
  );

  const managerOptions = useMemo(() => {
    const uniq = Array.from(
      new Set(visiblePackages.map((p) => p.manager).filter(Boolean)),
    ).sort();
    return ["ALL", ...uniq];
  }, [visiblePackages]);

  const filteredPackages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = visiblePackages.filter((p) => {
      if (updatesOnly && !p.availableVersion) return false;
      if (scopeFilter !== "ALL" && p.scope !== scopeFilter) return false;
      if (managerFilter !== "ALL" && p.manager !== managerFilter) return false;
      if (q) {
        const hay =
          `${p.name} ${p.id} ${p.manager} ${p.category} ${p.scope} ${p.location || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const aPin = pinnedSet.has(packageIdentity(a)) ? 0 : 1;
      const bPin = pinnedSet.has(packageIdentity(b)) ? 0 : 1;
      if (aPin !== bPin) return aPin - bPin;
      return a.name.localeCompare(b.name);
    });
  }, [
    visiblePackages,
    updatesOnly,
    scopeFilter,
    managerFilter,
    searchQuery,
    pinnedSet,
  ]);

  const handleRescan = async () => {
    try {
      const fresh = await harnessClient.getPackageState(true);
      qc.setQueryData(["packageSnapshot"], fresh);
      pushToast(`Indexed ${fresh.packages.length} packages`, "success");
    } catch (err) {
      pushToast("Package rescan failed", "error", String(err));
    }
  };

  const handleTogglePin = async (pkg: IPackageItem) => {
    if (!settings) return;
    const key = packageIdentity(pkg);
    const exists = pinnedSet.has(key);
    const nextPins = exists
      ? settings.pinnedPackages.filter((k) => k !== key)
      : [...settings.pinnedPackages, key];
    const updated = await harnessClient.savePackageSettings({
      ...settings,
      pinnedPackages: nextPins,
    });
    qc.setQueryData(["packageSnapshot"], updated);
    pushToast(exists ? `Unpinned ${pkg.name}` : `Pinned ${pkg.name}`, "info");
  };

  const handleHide = async (pkg: IPackageItem) => {
    if (!settings) return;
    const key = packageIdentity(pkg);
    const updated = await harnessClient.savePackageSettings({
      ...settings,
      hiddenPackages: [...settings.hiddenPackages, key],
    });
    qc.setQueryData(["packageSnapshot"], updated);
    setDrawerPkg(null);
    pushToast(`Hidden ${pkg.name} (restore in System & Vault)`, "info");
  };

  const handleToggleProvider = async (id: string, enabled: boolean) => {
    if (!settings) return;
    const updated = await harnessClient.savePackageSettings({
      ...settings,
      enabledProviders: { ...settings.enabledProviders, [id]: enabled },
    });
    qc.setQueryData(["packageSnapshot"], updated);
  };

  const handleRunDoctor = async () => {
    setDoctorBusy(true);
    try {
      const report = await harnessClient.runPathDoctor();
      setDoctorReport(report);
    } catch (err) {
      pushToast("PATH Doctor failed", "error", String(err));
    } finally {
      setDoctorBusy(false);
    }
  };

  const handleSearchDiscover = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setDiscoverBusy(true);
    try {
      const res = await harnessClient.searchPackages(
        discoverQuery,
        discoverManager,
      );
      setDiscoverResults(res);
    } catch (err) {
      pushToast("Search failed", "error", String(err));
    } finally {
      setDiscoverBusy(false);
    }
  };

  const openActionModal = (action: PackageActionKind, pkg: IPackageItem) => {
    setActionTarget({ action, pkg });
    setActionOutput("");
    setActionOutcome(null);
    setActionRunning(false);
  };

  const executeAction = async () => {
    if (!actionTarget) return;
    setActionRunning(true);
    setActionOutput("");
    setActionOutcome(null);
    try {
      const res = await harnessClient.runPackageAction({
        action: actionTarget.action,
        manager: actionTarget.pkg.manager,
        id: actionTarget.pkg.id,
        name: actionTarget.pkg.name,
        location: actionTarget.pkg.location,
      });
      setActionOutcome(res.outcome);
      if (res.output && !actionOutput) setActionOutput(res.output);
      if (res.state) qc.setQueryData(["packageSnapshot"], res.state);
      pushToast(
        `${res.outcome}: ${actionTarget.pkg.name}`,
        res.ok ? "success" : "error",
      );
    } catch (err) {
      setActionOutcome("Error");
      setActionOutput(String(err));
    } finally {
      setActionRunning(false);
    }
  };

  const displayDiscover = discoverResults ?? snap?.discovery ?? [];

  return (
    <div className="flex-1 flex flex-col min-w-0 min-h-0 bg-[var(--gg-canvas)] overflow-hidden">
      <header className="shrink-0 border-b border-[var(--gg-hairline)] bg-[var(--gg-glass)] px-5 py-3 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-[15px] font-semibold text-[var(--gg-ink)]">
                Machine &amp; Runtime Packages
              </h1>
              {settings?.dryRunMode && (
                <span className="px-2 py-0.5 rounded-full text-[10.5px] font-semibold bg-amber-500/15 text-amber-500">
                  Dry-Run Active
                </span>
              )}
            </div>
            <p className="text-[12px] text-[var(--gg-ink-secondary)]">
              11 CLI ecosystems (`winget`, `choco`, `npm`, `pnpm`, `bun`, `uv`,
              `pip`, `cargo`, `go`, `dotnet`, `PATH`) + read-only PATH Doctor.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PillButton
              disabled={pkgQuery.isFetching}
              onClick={() => void handleRescan()}
              size="sm"
            >
              <RefreshCwIcon
                className={cn(
                  "h-3.5 w-3.5",
                  pkgQuery.isFetching && "animate-spin",
                )}
              />
              Rescan Packages
            </PillButton>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1">
            {(
              [
                [
                  "installed",
                  `Installed (${visiblePackages.length})`,
                  PlayIcon,
                ],
                ["discover", "Discover & Search", CompassIcon],
                [
                  "managers",
                  `Managers & PATH Doctor (${snap?.managers.filter((m) => m.available).length ?? 0}/${snap?.managers.length ?? 11})`,
                  SlidersHorizontalIcon,
                ],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[12px] font-medium transition-colors cursor-pointer",
                  subTab === id
                    ? "bg-[var(--gg-tile)] text-[var(--gg-accent-text)] border border-[var(--gg-border)]"
                    : "text-[var(--gg-ink-secondary)] hover:text-[var(--gg-ink)] hover:bg-[var(--gg-tile)]/50",
                )}
                key={id}
                onClick={() => setSubTab(id)}
                type="button"
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {subTab === "installed" && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <SearchIcon className="h-3.5 w-3.5 text-[var(--gg-ink-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  className="h-8 w-52 rounded-lg border border-[var(--gg-border)] bg-[var(--gg-canvas)] pl-8 pr-2.5 text-[12px] text-[var(--gg-ink)] placeholder:text-[var(--gg-ink-muted)]"
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search packages…"
                  type="text"
                  value={searchQuery}
                />
              </div>

              <button
                className={cn(
                  "h-8 px-2.5 rounded-lg border text-[11.5px] font-medium inline-flex items-center gap-1.5 cursor-pointer",
                  updatesOnly
                    ? "bg-[var(--gg-accent-soft)] border-[var(--gg-accent-border)] text-[var(--gg-accent-text)]"
                    : "border-[var(--gg-border)] text-[var(--gg-ink-secondary)] hover:bg-[var(--gg-tile)]",
                )}
                onClick={() => setUpdatesOnly((u) => !u)}
                type="button"
              >
                <ArrowUpCircleIcon className="h-3.5 w-3.5" />
                Updates ({updatesCount})
              </button>

              <select
                aria-label="Scope filter"
                className="h-8 rounded-lg border border-[var(--gg-border)] bg-[var(--gg-canvas)] px-2 text-[12px] text-[var(--gg-ink)]"
                onChange={(e) => setScopeFilter(e.target.value)}
                value={scopeFilter}
              >
                <option value="ALL">All Scopes</option>
                <option value="Machine">Machine</option>
                <option value="User">User</option>
              </select>

              <select
                aria-label="Manager filter"
                className="h-8 rounded-lg border border-[var(--gg-border)] bg-[var(--gg-canvas)] px-2 text-[12px] text-[var(--gg-ink)]"
                onChange={(e) => setManagerFilter(e.target.value)}
                value={managerFilter}
              >
                {managerOptions.map((m) => (
                  <option key={m} value={m}>
                    {m === "ALL" ? "All Managers" : m}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto p-5 space-y-4">
        {pkgQuery.isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3, 4, 5].map((i) => (
              <div className="h-10 rounded-lg gg-skeleton" key={i} />
            ))}
          </div>
        ) : subTab === "installed" ? (
          <div className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] overflow-hidden">
            <table className="w-full text-left border-collapse text-[12.5px]">
              <thead>
                <tr className="border-b border-[var(--gg-hairline)] bg-[var(--gg-tile)]/60 text-[11px] uppercase tracking-wider text-[var(--gg-ink-muted)]">
                  <th className="py-2.5 px-3.5">Package</th>
                  <th className="py-2.5 px-3.5 w-36">Version</th>
                  <th className="py-2.5 px-3.5 w-24">Manager</th>
                  <th className="py-2.5 px-3.5 w-24">Scope</th>
                  <th className="py-2.5 px-3.5 w-32">Category</th>
                  <th className="py-2.5 px-3.5 w-28 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--gg-hairline)]">
                {filteredPackages.map((pkg) => {
                  const key = packageIdentity(pkg);
                  const isPinned = pinnedSet.has(key);
                  return (
                    <tr
                      className="hover:bg-[var(--gg-tile)]/60 transition-colors cursor-pointer"
                      key={`${key}-${pkg.scope}`}
                      onClick={() => setDrawerPkg(pkg)}
                    >
                      <td className="py-2 px-3.5">
                        <div className="flex items-center gap-1.5 font-medium text-[var(--gg-ink)]">
                          {isPinned && (
                            <PinIcon className="h-3 w-3 text-[var(--gg-accent-text)] shrink-0" />
                          )}
                          <span>{pkg.name}</span>
                        </div>
                        <div className="text-[11px] gg-mono text-[var(--gg-ink-muted)] truncate max-w-sm">
                          {pkg.id}
                        </div>
                      </td>
                      <td className="py-2 px-3.5 gg-mono tabular-nums text-[12px]">
                        <span>{pkg.version || "-"}</span>
                        {pkg.availableVersion && (
                          <span className="ml-1.5 text-[var(--gg-accent-text)] font-semibold">
                            → {pkg.availableVersion}
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3.5 gg-mono text-[11.5px] text-[var(--gg-ink-secondary)]">
                        {pkg.manager}
                      </td>
                      <td className="py-2 px-3.5 text-[11.5px] text-[var(--gg-ink-secondary)]">
                        {pkg.scope}
                      </td>
                      <td className="py-2 px-3.5 text-[11.5px] text-[var(--gg-ink-secondary)]">
                        {pkg.category}
                      </td>
                      <td
                        className="py-2 px-3.5 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1">
                          {pkg.availableVersion && (
                            <button
                              className="px-2 py-0.5 rounded bg-[var(--gg-accent-soft)] text-[var(--gg-accent-text)] text-[11px] font-semibold cursor-pointer"
                              onClick={() => openActionModal("update", pkg)}
                              type="button"
                            >
                              Update
                            </button>
                          )}
                          <button
                            aria-label={`Pin ${pkg.name}`}
                            className="p-1 rounded hover:bg-[var(--gg-tile)] text-[var(--gg-ink-muted)] cursor-pointer"
                            onClick={() => void handleTogglePin(pkg)}
                            type="button"
                          >
                            <PinIcon
                              className={cn(
                                "h-3.5 w-3.5",
                                isPinned && "text-[var(--gg-accent-text)]",
                              )}
                            />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : subTab === "discover" ? (
          <div className="space-y-4">
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(e) => void handleSearchDiscover(e)}
            >
              <input
                className="h-9 flex-1 min-w-[220px] rounded-lg border border-[var(--gg-border)] bg-[var(--gg-glass)] px-3 text-[12.5px] text-[var(--gg-ink)]"
                onChange={(e) => setDiscoverQuery(e.target.value)}
                placeholder="Search winget, npm, cargo, or choco…"
                type="text"
                value={discoverQuery}
              />
              <select
                className="h-9 rounded-lg border border-[var(--gg-border)] bg-[var(--gg-glass)] px-2.5 text-[12px] text-[var(--gg-ink)]"
                onChange={(e) => setDiscoverManager(e.target.value)}
                value={discoverManager}
              >
                <option value="winget">winget</option>
                <option value="npm">npm</option>
                <option value="cargo">cargo</option>
                <option value="choco">choco</option>
                <option value="all">Curated All</option>
              </select>
              <PillButton disabled={discoverBusy} size="sm" type="submit" variant="primary">
                <SearchIcon className="h-3.5 w-3.5" />
                {discoverBusy ? "Searching…" : "Search"}
              </PillButton>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {displayDiscover.map((item) => (
                <div
                  className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-3.5 flex flex-col justify-between gap-3"
                  key={`${item.manager}-${item.id}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[13px] text-[var(--gg-ink)] truncate">
                        {item.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-[var(--gg-tile)] gg-mono text-[10.5px] text-[var(--gg-ink-secondary)]">
                        {item.manager}
                      </span>
                    </div>
                    <p className="text-[11px] gg-mono text-[var(--gg-ink-muted)] truncate">
                      {item.id}
                    </p>
                    {item.summary && (
                      <p className="text-[12px] text-[var(--gg-ink-secondary)] line-clamp-2">
                        {item.summary}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] text-[var(--gg-ink-muted)]">
                      {item.category}
                    </span>
                    {item.installed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-500">
                        <CheckCircle2Icon className="h-3.5 w-3.5" />
                        Installed
                      </span>
                    ) : (
                      <PillButton
                        onClick={() => openActionModal("install", item)}
                        size="xs"
                        variant="primary"
                      >
                        <DownloadIcon className="h-3 w-3" />
                        Install
                      </PillButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {/* PATH Doctor Card */}
            <section className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <StethoscopeIcon className="h-4 w-4 text-[var(--gg-accent-text)]" />
                  <h2 className="text-[13.5px] font-semibold text-[var(--gg-ink)]">
                    Read-Only Windows PATH Doctor (0 Tokens)
                  </h2>
                </div>
                <div className="flex items-center gap-2">
                  <PillButton
                    onClick={async () => {
                      const fresh = await harnessClient.refreshSystemPath();
                      qc.setQueryData(["packageSnapshot"], fresh);
                      pushToast("Reloaded Registry PATH", "success");
                    }}
                    size="xs"
                  >
                    Reload Registry PATH
                  </PillButton>
                  <PillButton
                    disabled={doctorBusy}
                    onClick={() => void handleRunDoctor()}
                    size="xs"
                    variant="primary"
                  >
                    <StethoscopeIcon className="h-3.5 w-3.5" />
                    {doctorBusy ? "Scanning PATH…" : "Run PATH Doctor"}
                  </PillButton>
                </div>
              </div>

              {doctorReport ? (
                <div className="space-y-3 text-[12px]">
                  <div className="flex flex-wrap gap-3 text-[11.5px] gg-mono text-[var(--gg-ink-secondary)]">
                    <span>Checked: {doctorReport.checkedAt}</span>
                    <span>Dirs: {doctorReport.totalPathDirs}</span>
                    <span className="text-amber-500">
                      Shadowed: {doctorReport.shadowedBins.length}
                    </span>
                    <span className="text-red-500">
                      Dead dirs: {doctorReport.deadPathDirs.length}
                    </span>
                    <span>Duplicates: {doctorReport.duplicateDirs.length}</span>
                    <span>
                      Missing tool bins: {doctorReport.missingBinDirs.length}
                    </span>
                  </div>
                  {doctorReport.shadowedBins.length > 0 && (
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-500">
                        Shadowed Binaries
                      </div>
                      {doctorReport.shadowedBins.map((sb) => (
                        <div
                          className="rounded-lg bg-[var(--gg-canvas)] border border-[var(--gg-hairline)] p-2 gg-mono text-[11px]"
                          key={sb.binary}
                        >
                          <div className="font-semibold text-[var(--gg-ink)]">
                            {sb.binary} → Active: {sb.activePath}
                          </div>
                          <div className="text-[var(--gg-ink-muted)]">
                            Shadowed: {sb.shadowed.join(" | ")}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                  {(doctorReport.shadowedBins.length > 0 ||
                    doctorReport.missingBinDirs.length > 0 ||
                    doctorReport.deadPathDirs.length > 0) && (
                    <PillButton
                      onClick={() =>
                        openAssistantWithPrompt(
                          `Diagnose these Windows PATH Doctor findings and give safe step-by-step remediation commands:\n${JSON.stringify(doctorReport, null, 2)}`,
                        )
                      }
                      size="xs"
                    >
                      <SparklesIcon className="h-3.5 w-3.5" />
                      Diagnose in Assistant
                    </PillButton>
                  )}
                </div>
              ) : (
                <p className="text-[12px] text-[var(--gg-ink-secondary)]">
                  Detects shadowed binaries on PATH, missing global CLI bin
                  folders, duplicate PATH entries, and dead directories on disk.
                </p>
              )}
            </section>

            {/* Managers Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {(snap?.managers ?? []).map((m) => (
                <div
                  className="rounded-xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-3.5 flex items-start justify-between gap-3"
                  key={m.id}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "h-2 w-2 rounded-full shrink-0",
                          m.available ? "bg-emerald-500" : "bg-zinc-500",
                        )}
                      />
                      <span className="font-semibold text-[13px] text-[var(--gg-ink)] truncate">
                        {m.name}
                      </span>
                    </div>
                    <p className="text-[11px] gg-mono text-[var(--gg-ink-muted)]">
                      {m.id} · v{m.version} · {m.scope}
                    </p>
                    {m.binaryPath && (
                      <p className="text-[10.5px] gg-mono text-[var(--gg-ink-muted)] truncate">
                        {m.binaryPath}
                      </p>
                    )}
                  </div>
                  <input
                    aria-label={`Enable ${m.name}`}
                    checked={m.enabled}
                    onChange={(e) =>
                      void handleToggleProvider(m.id, e.target.checked)
                    }
                    type="checkbox"
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Right Slide-Over Package Drawer */}
      {drawerPkg && (
        <div className="fixed inset-0 z-40 flex justify-end">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/45"
            onClick={() => setDrawerPkg(null)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--gg-border)] bg-[var(--gg-glass)] shadow-2xl">
            <div className="flex items-start justify-between border-b border-[var(--gg-hairline)] px-5 py-4">
              <div className="min-w-0 pr-2">
                <h2 className="text-[15px] font-semibold text-[var(--gg-ink)] truncate">
                  {drawerPkg.name}
                </h2>
                <p className="text-[11.5px] gg-mono text-[var(--gg-ink-muted)] break-all">
                  {drawerPkg.id}
                </p>
              </div>
              <button
                aria-label="Close package drawer"
                className="rounded-md p-1.5 text-[var(--gg-ink-muted)] hover:bg-[var(--gg-tile)] cursor-pointer"
                onClick={() => setDrawerPkg(null)}
                type="button"
              >
                <XIcon className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5 space-y-4 text-[12.5px]">
              <dl className="divide-y divide-[var(--gg-hairline)] border-y border-[var(--gg-hairline)]">
                <div className="flex justify-between py-2">
                  <dt className="text-[var(--gg-ink-muted)]">Version</dt>
                  <dd className="gg-mono">
                    {drawerPkg.version}
                    {drawerPkg.availableVersion && (
                      <span className="ml-1.5 text-[var(--gg-accent-text)] font-semibold">
                        → {drawerPkg.availableVersion}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-[var(--gg-ink-muted)]">Manager</dt>
                  <dd className="gg-mono">{drawerPkg.manager}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-[var(--gg-ink-muted)]">Scope</dt>
                  <dd>{drawerPkg.scope}</dd>
                </div>
                <div className="flex justify-between py-2">
                  <dt className="text-[var(--gg-ink-muted)]">Category</dt>
                  <dd>{drawerPkg.category}</dd>
                </div>
                {drawerPkg.location && (
                  <div className="py-2 space-y-1">
                    <dt className="text-[var(--gg-ink-muted)]">Location</dt>
                    <dd className="gg-mono text-[11px] break-all">
                      {drawerPkg.location}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="flex flex-wrap gap-2">
                <PillButton
                  onClick={() => {
                    const p = drawerPkg;
                    setDrawerPkg(null);
                    openActionModal("update", p);
                  }}
                  size="sm"
                  variant="primary"
                >
                  <ArrowUpCircleIcon className="h-3.5 w-3.5" />
                  Update
                </PillButton>
                <PillButton
                  onClick={() => {
                    const p = drawerPkg;
                    setDrawerPkg(null);
                    openActionModal("remove", p);
                  }}
                  size="sm"
                >
                  <Trash2Icon className="h-3.5 w-3.5 text-red-500" />
                  Remove
                </PillButton>
                <PillButton
                  onClick={() => void handleTogglePin(drawerPkg)}
                  size="sm"
                >
                  <PinIcon className="h-3.5 w-3.5" />
                  {pinnedSet.has(packageIdentity(drawerPkg)) ? "Unpin" : "Pin"}
                </PillButton>
                <PillButton
                  onClick={() => void handleHide(drawerPkg)}
                  size="sm"
                  variant="ghost"
                >
                  <EyeOffIcon className="h-3.5 w-3.5" />
                  Hide
                </PillButton>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Live Streaming Package Action Modal */}
      {actionTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-black/55"
            onClick={() => !actionRunning && setActionTarget(null)}
          />
          <div className="relative z-10 w-full max-w-xl rounded-2xl border border-[var(--gg-border)] bg-[var(--gg-glass)] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangleIcon className="h-4 w-4 text-[var(--gg-accent-text)]" />
                <h3 className="text-[14.5px] font-semibold text-[var(--gg-ink)] capitalize">
                  {actionTarget.action} {actionTarget.pkg.name} (
                  {actionTarget.pkg.manager})
                </h3>
              </div>
              {!actionRunning && (
                <button
                  aria-label="Close action modal"
                  className="rounded p-1 text-[var(--gg-ink-muted)] hover:bg-[var(--gg-tile)] cursor-pointer"
                  onClick={() => setActionTarget(null)}
                  type="button"
                >
                  <XIcon className="h-4 w-4" />
                </button>
              )}
            </div>

            <pre className="h-56 overflow-y-auto rounded-xl border border-[var(--gg-hairline)] bg-[var(--gg-canvas)] p-3 gg-mono text-[11.5px] whitespace-pre-wrap text-[var(--gg-ink-secondary)]">
              {actionOutput ||
                `Ready to ${actionTarget.action} "${actionTarget.pkg.id}" via ${actionTarget.pkg.manager}.${settings?.dryRunMode ? " (Dry-Run Simulation Mode is ON)" : ""}`}
            </pre>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11.5px] gg-mono text-[var(--gg-ink-muted)]">
                {actionRunning
                  ? "Streaming output…"
                  : actionOutcome
                    ? `Result: ${actionOutcome}`
                    : "Awaiting confirmation"}
              </span>
              <div className="flex items-center gap-2">
                {actionRunning ? (
                  <PillButton
                    onClick={() => void harnessClient.cancelPackageAction()}
                    size="sm"
                  >
                    <SquareIcon className="h-3.5 w-3.5 text-red-500" />
                    Cancel Process
                  </PillButton>
                ) : (
                  <>
                    <PillButton
                      onClick={() => setActionTarget(null)}
                      size="sm"
                      variant="ghost"
                    >
                      Close
                    </PillButton>
                    <PillButton
                      onClick={() => void executeAction()}
                      size="sm"
                      variant="primary"
                    >
                      {actionRunning ? (
                        <Loader2Icon className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <PlayIcon className="h-3.5 w-3.5" />
                      )}
                      Run {actionTarget.action}
                    </PillButton>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
