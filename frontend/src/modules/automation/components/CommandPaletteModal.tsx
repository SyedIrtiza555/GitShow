import React, { useMemo } from "react";
import { Command } from "cmdk";
import {
  ArchiveIcon,
  CheckSquareIcon,
  EyeIcon,
  FolderOpenIcon,
  GitBranchIcon,
  GitMergeIcon,
  MoonIcon,
  NetworkIcon,
  PlusCircleIcon,
  SearchIcon,
  SettingsIcon,
  SparklesIcon,
  SunIcon,
  TagIcon,
  TerminalIcon,
  WavesIcon,
} from "lucide-react";
import { useGraphUiStore } from "@/modules/graph";
import { useGitRepoMutations } from "@/modules/repository";
import { DEMO_REPO_PATH } from "@/shared/api-client/demoSnapshot";
import { gitClient } from "@/shared/api-client/gitClient";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import type { IRepoSnapshot } from "@/shared/types/git.types";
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
  subtitle?: string;
  shortcut?: string;
  keywords?: string[];
  icon: React.ReactNode;
  run: () => void;
}

interface IPaletteGroup {
  heading: string;
  items: IPaletteItem[];
}

export function CommandPaletteModal({
  snapshot,
  recentRepos,
  onSelectRepo,
  onPickFolder,
}: ICommandPaletteModalProps) {
  const isOpen = useWorkspaceUiStore((s) => s.isCommandPaletteOpen);
  const setOpen = useWorkspaceUiStore((s) => s.setCommandPaletteOpen);
  const setActiveWorkspace = useWorkspaceUiStore((s) => s.setActiveWorkspace);
  const toggleAssistant = useWorkspaceUiStore((s) => s.toggleAssistant);
  const setActiveDock = useWorkspaceUiStore((s) => s.setActiveDock);
  const openCenterPeek = useWorkspaceUiStore((s) => s.openCenterPeek);
  const openModal = useWorkspaceUiStore((s) => s.openModal);
  const themeMode = useWorkspaceUiStore((s) => s.themeMode);
  const setThemeMode = useWorkspaceUiStore((s) => s.setThemeMode);
  const animationsEnabled = useWorkspaceUiStore((s) => s.animationsEnabled);
  const setAnimationsEnabled = useWorkspaceUiStore(
    (s) => s.setAnimationsEnabled,
  );
  const isZenMode = useWorkspaceUiStore((s) => s.isZenMode);
  const toggleZenMode = useWorkspaceUiStore((s) => s.toggleZenMode);

  const riverMode = useGraphUiStore((s) => s.riverMode);
  const toggleRiverMode = useGraphUiStore((s) => s.toggleRiverMode);

  const query = useAutomationUiStore((s) => s.paletteQuery);
  const setQuery = useAutomationUiStore((s) => s.setPaletteQuery);

  const mut = useGitRepoMutations(snapshot?.repoPath ?? "");

  const closePalette = () => {
    setOpen(false);
    setQuery("");
  };

  const groups = useMemo<IPaletteGroup[]>(() => {
    const result: IPaletteGroup[] = [
      {
        heading: "Workspaces (Use Cases)",
        items: [
          {
            id: "ws-code",
            title: "1. Code & Git (Repository Operations)",
            shortcut: "Ctrl+1",
            keywords: ["git", "code", "repo", "graph", "branches"],
            icon: (
              <GitBranchIcon className="h-4 w-4 text-[var(--gg-accent-text)] shrink-0" />
            ),
            run: () => setActiveWorkspace("code"),
          },
          {
            id: "ws-specs",
            title: "2. Context & Specs (Buff Low-Token Map)",
            shortcut: "Ctrl+2",
            keywords: ["buff", "specs", "lat", "map", "tokens", "handoff"],
            icon: <SparklesIcon className="h-4 w-4 text-teal-500 shrink-0" />,
            run: () => setActiveWorkspace("specs"),
          },
          {
            id: "ws-agents",
            title: "3. AI Harnesses (Agents & Zero-Token Junction Sync)",
            shortcut: "Ctrl+3",
            keywords: ["agents", "claude", "antigravity", "skills", "junction", "mcp"],
            icon: <TerminalIcon className="h-4 w-4 text-purple-500 shrink-0" />,
            run: () => setActiveWorkspace("agents"),
          },
          {
            id: "ws-runtime",
            title: "4. Machine & Runtime (Packages & PATH Doctor)",
            shortcut: "Ctrl+4",
            keywords: ["packages", "winget", "npm", "uv", "cargo", "path", "doctor"],
            icon: <ArchiveIcon className="h-4 w-4 text-sky-500 shrink-0" />,
            run: () => setActiveWorkspace("runtime"),
          },
          {
            id: "ws-vault",
            title: "5. System & Vault (Settings, Backups, ~/.buff)",
            shortcut: "Ctrl+5",
            keywords: ["vault", "backups", "settings", "dry-run", "coding-style"],
            icon: <SettingsIcon className="h-4 w-4 text-amber-500 shrink-0" />,
            run: () => setActiveWorkspace("vault"),
          },
          {
            id: "toggle-assistant",
            title: "Toggle Buff Assistant Drawer",
            shortcut: "Ctrl+J",
            keywords: ["assistant", "ai", "swarm", "plan", "chat"],
            icon: <SparklesIcon className="h-4 w-4 text-[var(--gg-accent-text)] shrink-0" />,
            run: () => toggleAssistant(),
          },
        ],
      },
    ];

    if (snapshot) {
      result.push({
        heading: "Navigation",
        items: [
          {
            id: "dock-graph",
            title: "Open Snapshot Graph",
            shortcut: "Alt+1",
            keywords: ["graph", "commits", "history", "timeline"],
            icon: (
              <NetworkIcon className="h-4 w-4 text-[var(--gg-accent-text)] shrink-0" />
            ),
            run: () => setActiveDock("graph"),
          },
          {
            id: "dock-changes",
            title: `Open Working Changes (${snapshot.workspace.totalChangedCount})`,
            shortcut: "Alt+2",
            keywords: ["staging", "diff", "commit", "status"],
            icon: <CheckSquareIcon className="h-4 w-4 text-sky-500 shrink-0" />,
            run: () => setActiveDock("changes"),
          },
          {
            id: "dock-stashes",
            title: `Open Stashes Shelf (${snapshot.stashes.length})`,
            shortcut: "Alt+3",
            keywords: ["stash", "save", "shelf"],
            icon: <ArchiveIcon className="h-4 w-4 text-amber-500 shrink-0" />,
            run: () => setActiveDock("stashes"),
          },
          {
            id: "dock-console",
            title: "Open Automation Console",
            shortcut: "Alt+4",
            keywords: ["scripts", "terminal", "run", "test", "build"],
            icon: (
              <TerminalIcon className="h-4 w-4 text-emerald-500 shrink-0" />
            ),
            run: () => setActiveDock("console"),
          },
        ],
      });

      result.push({
        heading: "Git Actions",
        items: [
          {
            id: "new-feature",
            title: "Create Feature Branch…",
            subtitle: `from ${snapshot.head.displayName}`,
            keywords: ["branch", "checkout", "new", "feature"],
            icon: <PlusCircleIcon className="h-4 w-4 text-pink-500 shrink-0" />,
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
            keywords: ["merge", "combine"],
            icon: <GitMergeIcon className="h-4 w-4 text-amber-500 shrink-0" />,
            run: () => openModal({ kind: "mergeBranch" }),
          },
          {
            id: "create-tag",
            title: "Tag Version at HEAD…",
            subtitle: snapshot.head.shortSha,
            keywords: ["tag", "release", "version"],
            icon: <TagIcon className="h-4 w-4 text-emerald-500 shrink-0" />,
            run: () =>
              openModal({
                kind: "createTag",
                targetSha: snapshot.head.fullSha,
                shortSha: snapshot.head.shortSha,
                hasRemote: snapshot.remotes.length > 0,
              }),
          },
          {
            id: "toggle-river",
            title: riverMode
              ? "Switch to Multi-Color Branch Lanes"
              : "Switch to Calm River Mode",
            keywords: ["lanes", "river", "colors", "graph"],
            icon: (
              <WavesIcon className="h-4 w-4 text-[var(--gg-accent-text)] shrink-0" />
            ),
            run: toggleRiverMode,
          },
        ],
      });

      const switchableBranches = snapshot.branches.filter(
        (b) => !b.isCurrentHead,
      );
      if (switchableBranches.length > 0) {
        result.push({
          heading: "Switch Branch",
          items: switchableBranches.map((b) => ({
            id: `co-${b.localName}`,
            title: b.localName,
            subtitle: b.shortSha,
            keywords: ["checkout", "switch", "branch", b.swimlaneRole],
            icon: <GitBranchIcon className="h-4 w-4 text-sky-500 shrink-0" />,
            run: () => mut.checkout.mutate(b.localName),
          })),
        });
      }

      const recentCommits = snapshot.commits
        .filter((c) => !c.isStash)
        .slice(0, 15);
      if (recentCommits.length > 0) {
        result.push({
          heading: "Inspect Recent Snapshot",
          items: recentCommits.map((c) => ({
            id: `snap-${c.hash}`,
            title: c.subject,
            subtitle: c.shortHash,
            keywords: ["inspect", "diff", "commit", c.shortHash, c.authorName],
            icon: (
              <EyeIcon className="h-4 w-4 text-[var(--gg-ink-muted)] shrink-0" />
            ),
            run: () => openCenterPeek(c.hash, "diff"),
          })),
        });
      }
    }

    const workspaceItems: IPaletteItem[] = [
      {
        id: "open-folder",
        title: "Open Local Git Repository…",
        keywords: ["folder", "open", "repo", "project"],
        icon: <FolderOpenIcon className="h-4 w-4 text-sky-500 shrink-0" />,
        run: onPickFolder,
      },
      {
        id: "demo-showcase",
        title: "Open Git-Flow Showcase Repository",
        keywords: ["demo", "sample", "showcase"],
        icon: <SparklesIcon className="h-4 w-4 text-pink-500 shrink-0" />,
        run: () => onSelectRepo(DEMO_REPO_PATH),
      },
      ...recentRepos.map((rp) => ({
        id: `rec-${rp}`,
        title: `Switch to ${rp}`,
        keywords: ["recent", "repo", "switch"],
        icon: (
          <FolderOpenIcon className="h-4 w-4 text-[var(--gg-ink-muted)] shrink-0" />
        ),
        run: () => onSelectRepo(rp),
      })),
    ];

    result.push({
      heading: "Workspace",
      items: workspaceItems,
    });

    result.push({
      heading: "View & Preferences",
      items: [
        {
          id: "toggle-zen",
          title: isZenMode
            ? "Exit Zen View (Show Chrome)"
            : "Enter Zen View (Distraction-Free Canvas)",
          shortcut: "Z",
          keywords: ["zen", "fullscreen", "focus", "minimal"],
          icon: <NetworkIcon className="h-4 w-4 text-sky-500 shrink-0" />,
          run: toggleZenMode,
        },
        {
          id: "toggle-theme",
          title:
            themeMode === "light"
              ? "Switch to Midnight Glass Dark Mode"
              : "Switch to Frosted Pearl Light Mode",
          keywords: ["theme", "dark", "light", "appearance", "mode"],
          icon:
            themeMode === "light" ? (
              <MoonIcon className="h-4 w-4 shrink-0" />
            ) : (
              <SunIcon className="h-4 w-4 shrink-0" />
            ),
          run: () => {
            const next = themeMode === "light" ? "dark" : "light";
            setThemeMode(next);
            void gitClient.setThemeMode(next);
          },
        },
        {
          id: "toggle-animations",
          title: animationsEnabled
            ? "Disable UI Animations"
            : "Enable UI Animations",
          keywords: ["motion", "animations", "reduced"],
          icon: <SparklesIcon className="h-4 w-4 text-emerald-500 shrink-0" />,
          run: () => {
            const next = !animationsEnabled;
            setAnimationsEnabled(next);
            void gitClient.setAnimationsEnabled(next);
          },
        },
        {
          id: "open-settings",
          title: "Open Settings…",
          keywords: ["preferences", "depth", "config", "theme"],
          icon: (
            <SettingsIcon className="h-4 w-4 text-[var(--gg-ink-muted)] shrink-0" />
          ),
          run: () => openModal({ kind: "settings" }),
        },
      ],
    });

    return result;
  }, [
    snapshot,
    recentRepos,
    themeMode,
    animationsEnabled,
    isZenMode,
    riverMode,
    onPickFolder,
    onSelectRepo,
    toggleZenMode,
    toggleRiverMode,
    setThemeMode,
    setAnimationsEnabled,
    setActiveWorkspace,
    toggleAssistant,
    setActiveDock,
    openCenterPeek,
    openModal,
    mut.checkout,
  ]);

  if (!isOpen) return null;

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closePalette();
      }}
    >
      <div className={styles.panel}>
        <Command
          className={styles.commandRoot}
          label="Command Palette"
          loop
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              closePalette();
            }
          }}
        >
          <div className={styles.searchBar}>
            <SearchIcon className="h-4 w-4 text-[var(--gg-accent-text)] shrink-0" />
            <Command.Input
              autoFocus
              className={styles.input}
              onValueChange={setQuery}
              placeholder="Type a command, branch, snapshot, or repository…"
              value={query}
            />
            <kbd className={styles.kbd}>Esc</kbd>
          </div>

          <Command.List className={styles.list}>
            <Command.Empty className={styles.empty}>
              No matching commands, branches, or snapshots.
            </Command.Empty>

            {groups.map((group) => (
              <Command.Group
                className={styles.group}
                heading={group.heading}
                key={group.heading}
              >
                {group.items.map((item) => (
                  <Command.Item
                    className={styles.item}
                    key={item.id}
                    keywords={[group.heading, ...(item.keywords ?? [])]}
                    onSelect={() => {
                      closePalette();
                      item.run();
                    }}
                    value={`${item.id} ${item.title} ${item.subtitle ?? ""}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      {item.icon}
                      <span className="text-[13px] font-medium text-[var(--gg-ink)] truncate">
                        {item.title}
                      </span>
                    </span>

                    <span className="flex items-center gap-2 shrink-0">
                      {item.subtitle && (
                        <span className="text-[11px] gg-mono text-[var(--gg-ink-muted)]">
                          {item.subtitle}
                        </span>
                      )}
                      {item.shortcut && (
                        <kbd className={styles.kbd}>{item.shortcut}</kbd>
                      )}
                    </span>
                  </Command.Item>
                ))}
              </Command.Group>
            ))}
          </Command.List>

          <div className={styles.footer}>
            <span>↑↓ Navigate · ↵ Run</span>
            <span>Ctrl+K</span>
          </div>
        </Command>
      </div>
    </div>
  );
}
