import React from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  FolderOpenIcon,
  GitBranchIcon,
  NetworkIcon,
  PlusIcon,
} from "lucide-react";
import { DEMO_REPO_PATH } from "@/shared/api-client/demoSnapshot";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { extractRepoName } from "@/shared/utils/format";
import { prefetchRepoSnapshot } from "../../hooks/useRepositoryData";
import { welcomeScreenStyles as styles } from "./welcome-screen.styles";

export interface IWelcomeScreenProps {
  recentRepos: string[];
  candidatePath: string;
  onPickFolder: () => void;
  onSelectRepo: (path: string) => void;
}

export function WelcomeScreen({
  recentRepos,
  candidatePath,
  onPickFolder,
  onSelectRepo,
}: IWelcomeScreenProps) {
  const qc = useQueryClient();
  const commitDepth = useWorkspaceUiStore((s) => s.commitDepth);
  const openModal = useWorkspaceUiStore((s) => s.openModal);

  return (
    <main className={styles.page}>
      <div className={styles.bentoWrap}>
        <section className={styles.heroCard}>
          <div>
            <span className={styles.eyebrow}>
              <NetworkIcon className="h-3.5 w-3.5" />
              GitShow
            </span>
            <h1 className={styles.heroTitle}>Open a local Git workspace</h1>
            <p className={styles.heroCopy}>
              Inspect snapshots, worktrees, agent branches, and diffs with
              direct{" "}
              <code className="gg-mono text-[11.5px]">git</code> execution.
            </p>
          </div>

          <div className={styles.actionRow}>
            <PillButton onClick={onPickFolder} size="md" variant="primary">
              <FolderOpenIcon className="h-3.5 w-3.5" />
              Open Folder
            </PillButton>
            <PillButton
              onClick={() =>
                openModal({ kind: "initRepo", initialFolder: candidatePath })
              }
              size="md"
              variant="subtle"
            >
              <PlusIcon className="h-3.5 w-3.5" />
              Init Repo
            </PillButton>
            <PillButton
              onClick={() => onSelectRepo(DEMO_REPO_PATH)}
              size="md"
              variant="ghost"
            >
              <GitBranchIcon className="h-3.5 w-3.5 text-[var(--gg-accent-text)]" />
              Sample Graph
            </PillButton>
          </div>
        </section>

        <section className={styles.recentsCard}>
          <h2 className={styles.recentsTitle}>Recent Repositories</h2>
          {recentRepos.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center text-[12.5px] text-[var(--gg-ink-muted)] px-3 py-8">
              Open any local folder with a .git directory to start visualizing
              its branch graph.
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-64 pr-0.5">
              {recentRepos.map((rp) => (
                <button
                  className={styles.recentItem}
                  key={rp}
                  onClick={() => onSelectRepo(rp)}
                  onMouseEnter={() => prefetchRepoSnapshot(qc, rp, commitDepth)}
                  type="button"
                >
                  <div className="text-[13px] font-medium text-[var(--gg-ink)] truncate">
                    {extractRepoName(rp)}
                  </div>
                  <div className="text-[11px] text-[var(--gg-ink-muted)] truncate mt-0.5">
                    {rp}
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
