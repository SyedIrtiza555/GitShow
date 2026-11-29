import React, { useMemo } from "react";
import {
  CheckSquareIcon,
  FolderOpenIcon,
  GitBranchIcon,
  GitMergeIcon,
  MoonIcon,
  NetworkIcon,
  PlusCircleIcon,
  SearchIcon,
  SparklesIcon,
  SunIcon,
  TagIcon,
} from "lucide-react";
import { DEMO_REPO_PATH } from "@/shared/api-client/demoSnapshot";
import { gitClient } from "@/shared/api-client/gitClient";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
import { useGitRepoMutations } from "@/modules/repository";
import { useGraphUiStore } from "@/modules/graph";
import { useAutomationUiStore } from "../stores/automation.store";
import { commandPaletteStyles as styles } from "./command-palette-modal.styles";

export interface ICommandPaletteModalProps {
  snapshot: IRepoSnapshot | null;
  recentRepos: string[];
  onSelectRepo: (path: string) => void;
  onPickFolder: () => void;
}

interface IPaletteItem {
  id: string;
  title: string;
  category: string;
  icon: React.ReactNode;
  run: () => void;
}

export function CommandPaletteModal({
  snapshot,
  recentRepos,
  onSelectRepo,
  onPickFolder,
}: ICommandPaletteModalProps) {
  const isOpen = useWorkspaceUiStore((s) => s.isCommandPaletteOpen);
  const setOpen = useWorkspaceUiStore((s) => s.setCommandPaletteOpen);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const themeMode = useWorkspaceUiStore((s) => s.themeMode);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const animationsEnabled = useWorkspaceUiStore((s) => s.animationsEnabled);
  const setAnimationsEnabled = useWorkspaceUiStore(
    (s) => s.setAnimationsEnabled,
  );
  const isZenMode = useWorkspaceUiStore((s) => s.isZenMode);
  const toggleZenMode = useWorkspaceUiStore((s) => s.toggleZenMode);

  const displayMode = useGraphUiStore((s) => s.displayMode);
  const setDisplayMode = useGraphUiStore((s) => s.setDisplayMode);
  const toggleChronologicalOrder = useGraphUiStore(
    (s) => s.toggleChronologicalOrder,
  );
  const resetZoom = useGraphUiStore((s) => s.resetZoom);

  const query = useAutomationUiStore((s) => s.paletteQuery);
  const setQuery = useAutomationUiStore((s) => s.setPaletteQuery);

  const mut = useGitRepoMutations(snapshot?.repoPath ?? "");

  const items = useMemo<IPaletteItem[]>(() => {
    const list: IPaletteItem[] = [
      {
        id: "open-folder",
        title: "Open Local Git Repository…",
        category: "Workspace",
        icon: <FolderOpenIcon className="h-4 w-4 text-sky-500" />,
        run: onPickFolder,
      },
      {
        id: "demo-showcase",
        title: "Open Git-Flow Swimlane Showcase Diagram",
        category: "Workspace",
        icon: <SparklesIcon className="h-4 w-4 text-pink-500" />,
        run: () => onSelectRepo(DEMO_REPO_PATH),
      },
      {
        id: "toggle-view",
        title:
          displayMode === "swimlane"
            ? "Switch Graph to Classic Compact View"
            : "Switch Graph to Git-Flow Swimlane View",
        category: "View",
        icon: <NetworkIcon className="h-4 w-4 text-sky-500" />,
        run: () =>
          setDisplayMode(displayMode === "swimlane" ? "compact" : "swimlane"),
      },
      {
        id: "open-settings",
        title: "Open Settings (Animations & Interactive Views)…",
        category: "Settings",
        icon: <SparklesIcon className="h-4 w-4 text-sky-500" />,
        run: () => openModal({ kind: "settings" }),
      },
      {
        id: "toggle-animations",
        title: animationsEnabled
          ? "Disable Live Graph Animations"
          : "Enable Live Graph Animations",
        category: "Settings",
        icon: <SparklesIcon className="h-4 w-4 text-emerald-500" />,
        run: () => {
          const next = !animationsEnabled;
          setAnimationsEnabled(next);
          void gitClient.setAnimationsEnabled(next);
        },
      },
      {
        id: "toggle-zen",
        title: isZenMode
          ? "Exit Zen View (Show Chrome)"
          : "Enter Zen View (Distraction-Free Canvas · Z)",
        category: "View",
        icon: <SparklesIcon className="h-4 w-4 text-sky-500" />,
        run: toggleZenMode,
      },
      {
        id: "reset-zoom",
        title: "Reset Swimlane Canvas Zoom to 100% (Ctrl+0)",
        category: "View",
        icon: <NetworkIcon className="h-4 w-4 text-sky-500" />,
        run: resetZoom,
      },
      {
        id: "toggle-time",
        title: "Flip Swimlane Time Axis (Chronological ↓ / Newest First ↑)",
        category: "View",
        icon: <NetworkIcon className="h-4 w-4 text-emerald-500" />,
        run: toggleChronologicalOrder,
      },
      {
        id: "toggle-theme",
        title:
          themeMode === "light"
            ? "Switch to Midnight Glass Dark Mode"
            : "Switch to Frosted Pearl Light Mode",
        category: "Appearance",
        icon:
          themeMode === "light" ? (
            <MoonIcon className="h-4 w-4" />
          ) : (
            <SunIcon className="h-4 w-4" />
          ),
        run: () => {
          const next = themeMode === "light" ? "dark" : "light";
          setThemeMode(next);
          void gitClient.setThemeMode(next);
        },
      },
    ];

    if (snapshot) {
      list.push(
        {
          id: "dock-changes",
          title: `Open Staging & Diffs (${snapshot.workspace.totalChangedCount} changed)`,
          category: "Navigation",
          icon: <CheckSquareIcon className="h-4 w-4 text-sky-500" />,
          run: () => setActiveDock("changes"),
        },
        {
          id: "new-feature",
          title: "Create Feature Branch (feature/*)…",
          category: "Git-Flow",
          icon: <PlusCircleIcon className="h-4 w-4 text-pink-500" />,
          run: () =>
            openModal({
              kind: "createBranch",
              startPoint: "HEAD",
              startLabel: snapshot.head.displayName,
              suggestedPrefix: "feature/",
            }),
        },
        {
          id: "merge-branch",
          title: `Merge Branch into ${snapshot.head.displayName}…`,
          category: "Git-Flow",
          icon: <GitMergeIcon className="h-4 w-4 text-amber-500" />,
          run: () => openModal({ kind: "mergeBranch" }),
        },
        {
          id: "create-tag",
          title: "Create Version Tag at HEAD…",
          category: "Git-Flow",
          icon: <TagIcon className="h-4 w-4 text-emerald-500" />,
          run: () =>
            openModal({
              kind: "createTag",
              targetSha: snapshot.head.fullSha,
              shortSha: snapshot.head.shortSha,
              hasRemote: snapshot.remotes.length > 0,
            }),
        },
      );

      for (const b of snapshot.branches) {
        if (!b.isCurrentHead) {
          list.push({
            id: `co-${b.localName}`,
            title: `Checkout branch ${b.localName}`,
            category: "Branches",
            icon: <GitBranchIcon className="h-4 w-4 text-sky-500" />,
            run: () => mut.checkout.mutate(b.localName),
          });
        }
      }
    }

    for (const rp of recentRepos) {
      list.push({
        id: `rec-${rp}`,
        title: `Switch to ${rp}`,
        category: "Recent",
        icon: <FolderOpenIcon className="h-4 w-4 text-[var(--gg-ink-muted)]" />,
        run: () => onSelectRepo(rp),
      });
    }

    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (i) =>
        i.title.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q),
    );
  }, [
    snapshot,
    recentRepos,
    query,
    displayMode,
    themeMode,
    animationsEnabled,
    isZenMode,
    onPickFolder,
    onSelectRepo,
    setDisplayMode,
    toggleChronologicalOrder,
    toggleZenMode,
    resetZoom,
    setThemeMode,
    setAnimationsEnabled,
    setActiveDock,
    openModal,
    mut.checkout,
  ]);

  if (!isOpen) return null;

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setOpen(false);
      }}
    >
      <div className={styles.panel}>
        <div className={styles.searchBar}>
          <SearchIcon className="h-4 w-4 text-sky-500 shrink-0" />
          <input
            autoFocus
            className={styles.input}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && items.length > 0) {
                setOpen(false);
                setQuery("");
                items[0].run();
              }
            }}
            placeholder="Type a Git-Flow action, branch, or repository…"
            value={query}
          />
        </div>

        <div className={styles.list}>
          {items.map((item) => (
            <button
              className={styles.item}
              key={item.id}
              onClick={() => {
                setOpen(false);
                setQuery("");
                item.run();
              }}
              type="button"
            >
              <span className="flex items-center gap-2.5 text-[13px] font-medium text-[var(--gg-ink)] truncate">
                {item.icon}
                <span className="truncate">{item.title}</span>
              </span>
              <span className="text-[11px] font-medium text-[var(--gg-ink-muted)] shrink-0">
                {item.category}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
