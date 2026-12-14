import type {
  ICommitFileStat,
  IDiffLineItem,
} from "@/shared/types/git.types";

export type UnifiedFileStatus =
  | "added"
  | "modified"
  | "deleted"
  | "renamed"
  | "binary";

export interface IWordDiffSegment {
  text: string;
  changed: boolean;
}

export interface IUnifiedPatchLine {
  kind: "context" | "addition" | "deletion";
  oldLineNo: number | null;
  newLineNo: number | null;
  prefix: " " | "+" | "-";
  content: string;
  segments?: IWordDiffSegment[];
}

export interface IUnifiedPatchHunk {
  header: string;
  scopeHint: string;
  oldStart: number;
  newStart: number;
  lines: IUnifiedPatchLine[];
}

export interface IUnifiedFilePatch {
  filePath: string;
  oldPath: string;
  status: UnifiedFileStatus;
  additions: number;
  deletions: number;
  totalLines: number;
  isBinary: boolean;
  autoCollapsed: boolean;
  collapseReason?: string;
  hunks: IUnifiedPatchHunk[];
}

const DIFF_GIT_RE = /^diff --git a\/(.+?) b\/(.+)$/;
const HUNK_RE = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@(.*)$/;
const NOISY_FILES = [
  "package-lock.json",
  "pnpm-lock.yaml",
  "yarn.lock",
  "go.sum",
  "cargo.lock",
];

/**
 * Formats a unified diff hunk range into a human-readable line label without raw `@@` markers.
 */
export function formatHunkRangeLabel(
  oldStart: number,
  oldCount: number,
  newStart: number,
  newCount: number,
): string {
  if (oldStart === 0 && oldCount === 0 && newCount > 0) {
    const newEnd = newStart + newCount - 1;
    return newCount === 1
      ? `New file · Line ${newStart}`
      : `New file · Lines ${newStart}–${newEnd}`;
  }

  if (newCount === 0 && oldCount > 0) {
    const oldEnd = oldStart + oldCount - 1;
    return oldCount === 1
      ? `Removed line ${oldStart}`
      : `Removed lines ${oldStart}–${oldEnd}`;
  }

  const safeNewCount = Math.max(1, newCount);
  const newEnd = newStart + safeNewCount - 1;
  const rangeText =
    safeNewCount === 1 ? `Line ${newStart}` : `Lines ${newStart}–${newEnd}`;

  if (oldStart > 0 && oldStart !== newStart) {
    return `${rangeText} · was line ${oldStart}`;
  }
  return rangeText;
}

/**
 * Converts a raw git `@@ -a,b +c,d @@ scope` hunk header into clean display text and optional scope hint.
 */
export function formatRawHunkHeader(
  rawHeader: string,
  fallbackOldStart?: number,
  fallbackOldLines?: number,
  fallbackNewStart?: number,
  fallbackNewLines?: number,
): { label: string; scopeHint: string } {
  const match = HUNK_RE.exec(rawHeader.trim());
  if (match) {
    const oldStart = Number(match[1]);
    const oldCount = match[2] !== undefined ? Number(match[2]) : 1;
    const newStart = Number(match[3]);
    const newCount = match[4] !== undefined ? Number(match[4]) : 1;
    const scopeHint = (match[5] ?? "").trim();
    return {
      label: formatHunkRangeLabel(oldStart, oldCount, newStart, newCount),
      scopeHint,
    };
  }

  if (
    fallbackOldStart !== undefined &&
    fallbackNewStart !== undefined &&
    (fallbackOldLines !== undefined || fallbackNewLines !== undefined)
  ) {
    return {
      label: formatHunkRangeLabel(
        fallbackOldStart,
        fallbackOldLines ?? 1,
        fallbackNewStart,
        fallbackNewLines ?? 1,
      ),
      scopeHint: "",
    };
  }

  return {
    label: rawHeader.replace(/@@/g, "").trim() || "Changed section",
    scopeHint: "",
  };
}

function isNoisyGeneratedFile(filePath: string): boolean {
  const lower = filePath.toLowerCase();
  return (
    NOISY_FILES.some((n) => lower.endsWith(n)) || lower.endsWith(".min.js")
  );
}

/**
 * Computes fast prefix/suffix inline diff segments for a modified (- / +) line pair.
 */
export function computeInlineWordDiff(
  oldStr: string,
  newStr: string,
): { oldSegments: IWordDiffSegment[]; newSegments: IWordDiffSegment[] } {
  if (!oldStr || !newStr || oldStr === newStr) {
    return {
      oldSegments: [{ text: oldStr, changed: true }],
      newSegments: [{ text: newStr, changed: true }],
    };
  }

  const oldTokens = oldStr.split(/(\s+|[(),;{}[\]'":=<>+\-*/])/).filter(Boolean);
  const newTokens = newStr.split(/(\s+|[(),;{}[\]'":=<>+\-*/])/).filter(Boolean);

  let prefixCount = 0;
  const minCount = Math.min(oldTokens.length, newTokens.length);
  while (
    prefixCount < minCount &&
    oldTokens[prefixCount] === newTokens[prefixCount]
  ) {
    prefixCount++;
  }

  let suffixCount = 0;
  while (
    suffixCount < minCount - prefixCount &&
    oldTokens[oldTokens.length - 1 - suffixCount] ===
      newTokens[newTokens.length - 1 - suffixCount]
  ) {
    suffixCount++;
  }

  const buildSegs = (tokens: string[]): IWordDiffSegment[] => {
    const pre = tokens.slice(0, prefixCount).join("");
    const mid = tokens.slice(prefixCount, tokens.length - suffixCount).join("");
    const suf =
      suffixCount > 0 ? tokens.slice(tokens.length - suffixCount).join("") : "";
    const out: IWordDiffSegment[] = [];
    if (pre) out.push({ text: pre, changed: false });
    if (mid) out.push({ text: mid, changed: true });
    if (suf) out.push({ text: suf, changed: false });
    return out.length > 0 ? out : [{ text: tokens.join(""), changed: false }];
  };

  return {
    oldSegments: buildSegs(oldTokens),
    newSegments: buildSegs(newTokens),
  };
}

function enrichHunkWordDiffs(lines: IUnifiedPatchLine[]): void {
  for (let i = 0; i < lines.length - 1; i++) {
    const cur = lines[i];
    const next = lines[i + 1];
    if (
      cur.kind === "deletion" &&
      next.kind === "addition" &&
      !cur.segments &&
      !next.segments
    ) {
      // Only pair single-line or clear adjacent replacements
      const prevIsDel = i > 0 && lines[i - 1].kind === "deletion";
      const afterIsAdd = i + 2 < lines.length && lines[i + 2].kind === "addition";
      if (!prevIsDel && !afterIsAdd) {
        const { oldSegments, newSegments } = computeInlineWordDiff(
          cur.content,
          next.content,
        );
        cur.segments = oldSegments;
        next.segments = newSegments;
      }
    }
  }
}

export function parseUnifiedFilePatches(
  rawLines: IDiffLineItem[],
  fileStats: ICommitFileStat[] = [],
): IUnifiedFilePatch[] {
  const statsByPath = new Map<string, ICommitFileStat>();
  for (const st of fileStats) {
    statsByPath.set(st.filePath, st);
  }

  const patches: IUnifiedFilePatch[] = [];
  let current: IUnifiedFilePatch | null = null;
  let currentHunk: IUnifiedPatchHunk | null = null;
  let oldNo = 1;
  let newNo = 1;

  const finalizeCurrent = () => {
    if (!current) return;
    for (const h of current.hunks) {
      enrichHunkWordDiffs(h.lines);
    }
    const matchedStat = statsByPath.get(current.filePath);
    if (matchedStat) {
      current.additions = matchedStat.additions;
      current.deletions = matchedStat.deletions;
      if (matchedStat.isBinary) {
        current.isBinary = true;
        current.status = "binary";
      }
    }
    if (isNoisyGeneratedFile(current.filePath)) {
      current.autoCollapsed = true;
      current.collapseReason = "Generated / lockfile collapsed for clarity";
    } else if (current.totalLines > 220) {
      current.autoCollapsed = true;
      current.collapseReason = `Large diff (${current.totalLines} lines) collapsed by default`;
    }
    patches.push(current);
    current = null;
    currentHunk = null;
  };

  for (const item of rawLines) {
    const text = item.text;

    const diffMatch = DIFF_GIT_RE.exec(text);
    if (diffMatch) {
      finalizeCurrent();
      const oldPath = diffMatch[1];
      const newPath = diffMatch[2];
      current = {
        filePath: newPath,
        oldPath,
        status: oldPath !== newPath ? "renamed" : "modified",
        additions: 0,
        deletions: 0,
        totalLines: 0,
        isBinary: false,
        autoCollapsed: false,
        hunks: [],
      };
      continue;
    }

    if (!current) {
      continue;
    }

    if (text.startsWith("new file mode")) {
      current.status = "added";
      continue;
    }
    if (text.startsWith("deleted file mode")) {
      current.status = "deleted";
      continue;
    }
    if (text.startsWith("Binary files ")) {
      current.isBinary = true;
      current.status = "binary";
      continue;
    }
    if (
      text.startsWith("index ") ||
      text.startsWith("--- ") ||
      text.startsWith("+++ ") ||
      text.startsWith("similarity index") ||
      text.startsWith("rename from") ||
      text.startsWith("rename to")
    ) {
      if (text === "--- /dev/null") current.status = "added";
      if (text === "+++ /dev/null") current.status = "deleted";
      continue;
    }

    const hunkMatch = HUNK_RE.exec(text);
    if (hunkMatch) {
      oldNo = Number(hunkMatch[1]);
      const oldCount = hunkMatch[2] !== undefined ? Number(hunkMatch[2]) : 1;
      newNo = Number(hunkMatch[3]);
      const newCount = hunkMatch[4] !== undefined ? Number(hunkMatch[4]) : 1;
      currentHunk = {
        header: formatHunkRangeLabel(oldNo, oldCount, newNo, newCount),
        scopeHint: (hunkMatch[5] ?? "").trim(),
        oldStart: oldNo,
        newStart: newNo,
        lines: [],
      };
      current.hunks.push(currentHunk);
      continue;
    }

    if (!currentHunk) continue;
    if (text.startsWith("\\ No newline at end of file")) continue;

    if (item.kind === "addition" || text.startsWith("+")) {
      current.additions++;
      current.totalLines++;
      currentHunk.lines.push({
        kind: "addition",
        oldLineNo: null,
        newLineNo: newNo++,
        prefix: "+",
        content: text.slice(1),
      });
    } else if (item.kind === "deletion" || text.startsWith("-")) {
      current.deletions++;
      current.totalLines++;
      currentHunk.lines.push({
        kind: "deletion",
        oldLineNo: oldNo++,
        newLineNo: null,
        prefix: "-",
        content: text.slice(1),
      });
    } else {
      current.totalLines++;
      currentHunk.lines.push({
        kind: "context",
        oldLineNo: oldNo++,
        newLineNo: newNo++,
        prefix: " ",
        content: text.startsWith(" ") ? text.slice(1) : text,
      });
    }
  }

  finalizeCurrent();

  // Include any binary/empty-diff files reported in fileStats that had no patch body
  const seenPaths = new Set(patches.map((p) => p.filePath));
  for (const st of fileStats) {
    if (!seenPaths.has(st.filePath)) {
      patches.push({
        filePath: st.filePath,
        oldPath: st.filePath,
        status: st.isBinary ? "binary" : "modified",
        additions: st.additions,
        deletions: st.deletions,
        totalLines: 0,
        isBinary: st.isBinary,
        autoCollapsed: false,
        hunks: [],
      });
    }
  }

  return patches;
}
