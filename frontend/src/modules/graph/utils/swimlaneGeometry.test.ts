import { describe, expect, it } from "vitest";
import { DEMO_GITFLOW_SNAPSHOT } from "@/shared/api-client/demoSnapshot";
import {
  computeSwimlaneLayout,
  filterCommitsByQuery,
} from "./swimlaneGeometry";

describe("swimlaneGeometry", () => {
  it("positions all 5 canonical Git-Flow columns in chronological order with causal edges", () => {
    const layout = computeSwimlaneLayout(
      DEMO_GITFLOW_SNAPSHOT.commits,
      DEMO_GITFLOW_SNAPSHOT.swimlaneColumns,
      {
        showAllGitFlowLanes: true,
        chronologicalOrder: true,
      },
    );

    expect(layout.columns).toHaveLength(5);
    expect(layout.columns.map((c) => c.column.role)).toEqual([
      "feature",
      "develop",
      "release",
      "hotfix",
      "production",
    ]);

    // First node in chronological mode is the root Tag 0.1 commit at the top
    expect(layout.nodes[0].commit.shortHash).toBe("01a0000");
    expect(layout.nodes[0].tags).toContain("0.1");

    // Last node is HEAD on develop at the bottom
    const lastNode = layout.nodes[layout.nodes.length - 1];
    expect(lastNode.commit.isHeadCommit).toBe(true);
    expect(lastNode.y).toBeGreaterThan(layout.nodes[0].y);

    // Every causal edge in chronological mode flows downward (fromY < toY)
    for (const edge of layout.edges) {
      expect(edge.toY).toBeGreaterThan(edge.fromY);
    }
  });

  it("filters commits by search query and tag badge", () => {
    const tagged = filterCommitsByQuery(
      DEMO_GITFLOW_SNAPSHOT.commits,
      "1.0",
      null,
    );
    expect(tagged.length).toBeGreaterThanOrEqual(2);
  });
});
