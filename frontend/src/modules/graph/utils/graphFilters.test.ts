import { describe, expect, it } from "vitest";
import { DEMO_GITFLOW_SNAPSHOT } from "@/shared/api-client/demoSnapshot";
import { ensureCompactGraphLayout, filterCommits } from "./graphFilters";

describe("graphFilters", () => {
  it("filters commits by search query and tag badge", () => {
    const tagged = filterCommits(
      DEMO_GITFLOW_SNAPSHOT.commits,
      "1.0",
      null,
      null,
    );
    expect(tagged.length).toBeGreaterThanOrEqual(2);
  });

  it("filters commits by branch role or specific branch name", () => {
    const developCommits = filterCommits(
      DEMO_GITFLOW_SNAPSHOT.commits,
      "",
      "branch:develop",
      null,
    );
    expect(developCommits.length).toBeGreaterThan(0);
    expect(
      developCommits.every(
        (c) =>
          c.swimlaneBranchLabel === "develop" ||
          c.badges.some((b) => b.label === "develop"),
      ),
    ).toBe(true);

    const featureCommits = filterCommits(
      DEMO_GITFLOW_SNAPSHOT.commits,
      "",
      "role:feature",
      null,
    );
    expect(featureCommits.length).toBeGreaterThan(0);
    expect(featureCommits.every((c) => c.swimlaneRole === "feature")).toBe(
      true,
    );
  });

  it("computes continuous rails and branch curves when snapshot omits them", () => {
    const laidOut = ensureCompactGraphLayout(DEMO_GITFLOW_SNAPSHOT.commits);
    expect(laidOut).toHaveLength(DEMO_GITFLOW_SNAPSHOT.commits.length);
    expect(laidOut[2].rails.length + laidOut[2].connectors.length).toBeGreaterThan(0);
  });
});
