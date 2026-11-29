import React from "react";
import {
  FolderOpenIcon,
  NetworkIcon,
  PlusCircleIcon,
  SparklesIcon,
} from "lucide-react";
import { DEMO_REPO_PATH } from "@/shared/api-client/demoSnapshot";
import { PillButton } from "@/shared/components/GlassPrimitives";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { extractRepoName } from "@/shared/utils/format";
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
  const openModal = useWorkspaceUiStore((s) => s.openModal);

  return (
    <main className={styles.page}>
      <div className={styles.bentoWrap}>
        <section className={styles.heroCard}>
          <div>
            <span className={styles.eyebrow}>
              <NetworkIcon className="h-3.5 w-3.5" />
              GitGraph v4 · Swimlane Architecture
            </span>
            <h1 className={styles.heroTitle}>
              See every branch as a calm, living swimlane.
            </h1>
            <p className={styles.heroCopy}>
              Explore feature, develop, release, hotfix, and production tracks
              with directed merge curves, tag callouts, and native{" "}
              <code className="gg-mono text-[12px]">git.exe</code> precision.
            </p>
          </div>

          <div className={styles.actionRow}>
            <PillButton onClick={onPickFolder} size="lg" variant="primary">
              <FolderOpenIcon className="h-4 w-4" />
              Open Repository
            </PillButton>
            <PillButton
              onClick={() =>
                openModal({ kind: "initRepo", initialFolder: candidatePath })
              }
              size="lg"
              variant="subtle"
            >
              <PlusCircleIcon className="h-4 w-4" />
              git init
            </PillButton>
            <PillButton
              onClick={() => onSelectRepo(DEMO_REPO_PATH)}
              size="lg"
              variant="ghost"
            >
              <SparklesIcon className="h-4 w-4 text-pink-500" />
              Preview Git-Flow Diagram
            </PillButton>
          </div>
        </section>

        <section className={styles.recentsCard}>
          <h2 className={styles.recentsTitle}>Recent Repositories</h2>
          {recentRepos.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center text-[12.5px] text-[var(--gg-ink-muted)] px-3 py-8">
              Open any local folder with a .git directory to start visualizing
              its branch swimlanes.
            </div>
          ) : (
            <div className="space-y-2 overflow-y-auto max-h-64 pr-0.5">
              {recentRepos.map((rp) => (
                <button
                  className={styles.recentItem}
                  key={rp}
                  onClick={() => onSelectRepo(rp)}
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
