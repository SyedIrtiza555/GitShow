import { beforeEach, describe, expect, it } from "vitest";
import { useGraphUiStore } from "@/modules/graph";
import { useStagingUiStore } from "@/modules/staging";
import { DEMO_GITFLOW_SNAPSHOT } from "@/shared/api-client/demoSnapshot";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { switchActiveRepositoryWithCache } from "./hydrateUiStores";
import { normalizeRepoKey, stateCache } from "./stateCache";

describe("stateCache and per-repository UI switching", () => {
  beforeEach(() => {
    stateCache.clearAll();
    useWorkspaceUiStore.getState().reset();
    useStagingUiStore.getState().reset();
    useGraphUiStore.getState().reset();
  });

  it("normalizes Windows drive paths consistently across case and slashes", () => {
    expect(normalizeRepoKey("C:\\Projects\\Stryd\\")).toBe("c:/projects/stryd");
    expect(normalizeRepoKey("c:/projects/stryd")).toBe("c:/projects/stryd");
  });

  it("isolates and restores per-repository UI tabs, branch filters, and commit drafts seamlessly", () => {
    switchActiveRepositoryWithCache("C:\\Repos\\Alpha");
    useWorkspaceUiStore.getState().setActiveDock("changes");
    useStagingUiStore.getState().setCommitMessage("feat: alpha draft");
    useGraphUiStore.getState().setSelectedBranchFilter("develop");

    // Switch to Repo Beta -> gets clean defaults without leaking Repo Alpha state
    switchActiveRepositoryWithCache("C:\\Repos\\Beta");
    expect(useWorkspaceUiStore.getState().activeRepoPath).toBe("C:\\Repos\\Beta");
    expect(useWorkspaceUiStore.getState().activeDock).toBe("graph");
    expect(useStagingUiStore.getState().commitMessage).toBe("");
    expect(useGraphUiStore.getState().selectedBranchFilter).toBeNull();

    useWorkspaceUiStore.getState().setActiveDock("console");
    useStagingUiStore.getState().setCommitMessage("fix: beta hotfix");

    // Switch back to Repo Alpha (even with forward-slash casing) -> restores Alpha's exact state!
    switchActiveRepositoryWithCache("c:/repos/alpha");
    expect(useWorkspaceUiStore.getState().activeDock).toBe("changes");
    expect(useStagingUiStore.getState().commitMessage).toBe("feat: alpha draft");
    expect(useGraphUiStore.getState().selectedBranchFilter).toBe("develop");
  });

  it("caches and retrieves repository snapshots across depths for 0ms instant resume", () => {
    stateCache.setRepoSnapshot("C:\\Repos\\Stryd", 50, DEMO_GITFLOW_SNAPSHOT);

    const exact = stateCache.getRepoSnapshot("c:/repos/stryd", 50);
    expect(exact?.snapshot.repoName).toBe(DEMO_GITFLOW_SNAPSHOT.repoName);

    // Fallback lookup without depth also hits for instant placeholder rendering
    const anyDepth = stateCache.getRepoSnapshot("C:\\Repos\\Stryd");
    expect(anyDepth?.snapshot.commits.length).toBeGreaterThan(0);
  });
});
