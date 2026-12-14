import { describe, expect, it } from "vitest";
import { DEMO_GITFLOW_SNAPSHOT } from "@/shared/api-client/demoSnapshot";
import type { ICommitNode, IWorktreeItem } from "@/shared/types/git.types";
import {
  detectBranchAgent,
  detectCommitAgent,
  detectCommitEnvironment,
} from "./commitClassifier";
import { filterCommits } from "./graphFilters";

function makeCommit(overrides: Partial<ICommitNode>): ICommitNode {
  return {
    ...DEMO_GITFLOW_SNAPSHOT.commits[0],
    badges: [],
    swimlaneBranchLabel: "",
    swimlaneRole: "feature",
    ...overrides,
  };
}

describe("commitClassifier & multi-lens graph filtering", () => {
  it("detects Codex, Antigravity, Claude, Copilot, Cursor, and Human from branch prefixes and worktrees", () => {
    expect(detectBranchAgent("codex/fix-terminal")).toBe("codex");
    expect(detectBranchAgent("antigravity/radix-overhaul")).toBe("antigravity");
    expect(detectBranchAgent("agy/ui-polish")).toBe("antigravity");
    expect(detectBranchAgent("claude/refactor-cache")).toBe("claude");
    expect(detectBranchAgent("copilot/add-tests")).toBe("copilot");
    expect(detectBranchAgent("feature/checkout-flow")).toBe("human");

    const worktrees: IWorktreeItem[] = [
      {
        path: "C:/wt/agy-task",
        name: "agy-task",
        headSha: "sha-agy",
        shortSha: "sha-agy",
        branch: "antigravity/river-graph",
        isMain: false,
        isCurrent: false,
        isDetached: false,
        isLocked: false,
        isPrunable: false,
      },
    ];

    const agyCommit = makeCommit({ hash: "sha-agy", authorName: "Irtiza" });
    expect(detectCommitAgent(agyCommit, worktrees).kind).toBe("antigravity");

    const claudeCommit = makeCommit({
      hash: "sha-claude",
      swimlaneBranchLabel: "claude/auth-guard",
    });
    expect(detectCommitAgent(claudeCommit, []).kind).toBe("claude");
  });

  it("classifies commits into prod, preview, and dev environments", () => {
    const prodMain = makeCommit({
      swimlaneRole: "production",
      swimlaneBranchLabel: "main",
    });
    const previewRelease = makeCommit({
      swimlaneRole: "release",
      swimlaneBranchLabel: "release/0.4.0",
    });
    const devFeature = makeCommit({
      swimlaneRole: "feature",
      swimlaneBranchLabel: "feature/wip-row",
    });

    expect(detectCommitEnvironment(prodMain)).toBe("prod");
    expect(detectCommitEnvironment(previewRelease)).toBe("preview");
    expect(detectCommitEnvironment(devFeature)).toBe("dev");
  });

  it("filters commits cleanly by combined agent and environment lenses", () => {
    const commits = [
      makeCommit({
        hash: "1",
        swimlaneRole: "production",
        swimlaneBranchLabel: "main",
        authorName: "Irtiza",
      }),
      makeCommit({
        hash: "2",
        swimlaneRole: "feature",
        swimlaneBranchLabel: "codex/fast-cache",
        authorName: "Codex",
      }),
      makeCommit({
        hash: "3",
        swimlaneRole: "release",
        swimlaneBranchLabel: "claude/release-prep",
        authorName: "Claude",
      }),
    ];

    expect(filterCommits(commits, "", null, null, "codex", null)).toHaveLength(1);
    expect(
      filterCommits(commits, "", null, null, "claude", "preview")[0]?.hash,
    ).toBe("3");
    expect(filterCommits(commits, "", null, null, null, "prod")[0]?.hash).toBe(
      "1",
    );
  });
});
