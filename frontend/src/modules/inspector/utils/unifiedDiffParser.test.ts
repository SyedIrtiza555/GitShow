import { describe, expect, it } from "vitest";
import { getDemoCommitDiff } from "@/shared/api-client/demoSnapshot";
import {
  computeInlineWordDiff,
  parseUnifiedFilePatches,
} from "./unifiedDiffParser";

describe("unifiedDiffParser", () => {
  it("splits unified git patch output into per-file collapsible cards with dual line numbers", () => {
    const raw = getDemoCommitDiff("a91f4d2000");
    const files = parseUnifiedFilePatches(raw);

    expect(files).toHaveLength(2);
    expect(files[0].filePath).toBe("src/modules/graph/swimlane.ts");
    expect(files[1].filePath).toBe("src/styles/theme.css");

    expect(files[0].additions).toBe(2);
    expect(files[0].deletions).toBe(1);
    expect(files[0].hunks[0].scopeHint).toContain("buildSwimlaneEdge");

    const firstContext = files[0].hunks[0].lines[0];
    expect(firstContext.oldLineNo).toBe(14);
    expect(firstContext.newLineNo).toBe(14);
  });

  it("highlights only changed inline substrings on modified line pairs", () => {
    const res = computeInlineWordDiff(
      "const radius = 5;",
      "const radius = 8.5;",
    );
    expect(res.oldSegments).toEqual([
      { text: "const radius = ", changed: false },
      { text: "5", changed: true },
      { text: ";", changed: false },
    ]);
    expect(res.newSegments).toEqual([
      { text: "const radius = ", changed: false },
      { text: "8.5", changed: true },
      { text: ";", changed: false },
    ]);
  });
});
