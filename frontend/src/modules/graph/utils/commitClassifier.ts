import type { ICommitNode, IWorktreeItem } from "@/shared/types/git.types";

export type CommitAgentKind =
  | "codex"
  | "antigravity"
  | "claude"
  | "copilot"
  | "cursor"
  | "human";

export type CommitEnvironmentKind = "prod" | "preview" | "dev";

export interface ICommitAgentAttribution {
  kind: CommitAgentKind;
  label: string;
  sourceHint: string;
}

export const AGENT_LABELS: Record<CommitAgentKind, string> = {
  codex: "Codex",
  antigravity: "Antigravity",
  claude: "Claude",
  copilot: "Copilot",
  cursor: "Cursor",
  human: "Human",
};

export const ENVIRONMENT_LABELS: Record<CommitEnvironmentKind, string> = {
  prod: "Production",
  preview: "Preview / Staging",
  dev: "Development",
};

const AGENT_PATTERNS: Array<{
  kind: Exclude<CommitAgentKind, "human">;
  branchRe: RegExp;
  textRe: RegExp;
}> = [
  {
    kind: "antigravity",
    branchRe: /(?:^|\/|-|_)(?:antigravity|agy|gemini)(?:\/|-|_|$)/i,
    textRe: /\b(?:antigravity|gemini|deepmind)\b/i,
  },
  {
    kind: "codex",
    branchRe: /(?:^|\/|-|_)(?:codex|openai)(?:\/|-|_|$)/i,
    textRe: /\b(?:codex|openai)\b/i,
  },
  {
    kind: "claude",
    branchRe: /(?:^|\/|-|_)(?:claude|anthropic)(?:\/|-|_|$)/i,
    textRe: /\b(?:claude|anthropic)\b/i,
  },
  {
    kind: "copilot",
    branchRe: /(?:^|\/|-|_)(?:copilot|gh-copilot)(?:\/|-|_|$)/i,
    textRe: /\b(?:copilot|github-copilot)\b/i,
  },
  {
    kind: "cursor",
    branchRe: /(?:^|\/|-|_)(?:cursor)(?:\/|-|_|$)/i,
    textRe: /\b(?:cursor-agent|cursor)\b/i,
  },
];

/**
 * Classifies whether a commit or worktree branch belongs to an AI coding agent
 * (Codex, Antigravity, Claude, Copilot, Cursor) or a human contributor using
 * default branch prefixes (`codex/*`, `antigravity/*`, `claude/*`, etc.),
 * linked worktree metadata, author fields, and commit subjects.
 */
export function detectCommitAgent(
  commit: ICommitNode,
  worktrees: IWorktreeItem[] = [],
): ICommitAgentAttribution {
  const branchCandidates: string[] = [];
  if (commit.swimlaneBranchLabel) {
    branchCandidates.push(commit.swimlaneBranchLabel);
  }
  for (const b of commit.badges) {
    if (b.label) branchCandidates.push(b.label);
  }
  for (const wt of worktrees) {
    if (wt.headSha === commit.hash || (wt.branch && branchCandidates.includes(wt.branch))) {
      branchCandidates.push(wt.branch, wt.name);
    }
  }

  for (const cand of branchCandidates) {
    for (const rule of AGENT_PATTERNS) {
      if (rule.branchRe.test(cand)) {
        return {
          kind: rule.kind,
          label: AGENT_LABELS[rule.kind],
          sourceHint: cand,
        };
      }
    }
  }

  const authorAndSubject = `${commit.authorName} ${commit.authorEmail} ${commit.subject}`;
  for (const rule of AGENT_PATTERNS) {
    if (rule.textRe.test(authorAndSubject)) {
      return {
        kind: rule.kind,
        label: AGENT_LABELS[rule.kind],
        sourceHint: commit.authorName,
      };
    }
  }

  return {
    kind: "human",
    label: "Human",
    sourceHint: commit.authorName,
  };
}

export function detectBranchAgent(branchOrWorktreeName: string): CommitAgentKind {
  for (const rule of AGENT_PATTERNS) {
    if (rule.branchRe.test(branchOrWorktreeName)) {
      return rule.kind;
    }
  }
  return "human";
}

/**
 * Classifies a commit into an operational environment lens:
 * - `prod`: main, master, production, hotfix/*, or tagged releases (v*)
 * - `preview`: staging, preview/*, release/*, qa, uat, rc/*, stryd
 * - `dev`: develop, feature/*, fix/*, and local/worktree branches
 */
export function detectCommitEnvironment(
  commit: ICommitNode,
): CommitEnvironmentKind {
  const refs = [
    commit.swimlaneBranchLabel,
    ...commit.badges.map((b) => b.label),
  ]
    .filter(Boolean)
    .map((r) => r.toLowerCase().replace(/^origin\//, ""));

  const hasReleaseTag = commit.badges.some(
    (b) => b.kind === "tag" && /^v?\d+\.\d+/.test(b.label),
  );
  if (hasReleaseTag) return "prod";

  if (
    commit.swimlaneRole === "production" ||
    commit.swimlaneRole === "hotfix" ||
    refs.some(
      (r) =>
        r === "main" ||
        r === "master" ||
        r === "prod" ||
        r === "production" ||
        r.startsWith("hotfix/"),
    )
  ) {
    return "prod";
  }

  if (
    commit.swimlaneRole === "release" ||
    refs.some(
      (r) =>
        r === "staging" ||
        r === "stage" ||
        r === "preview" ||
        r === "qa" ||
        r === "uat" ||
        r === "stryd" ||
        r.startsWith("release/") ||
        r.startsWith("preview/") ||
        r.startsWith("rc/"),
    )
  ) {
    return "preview";
  }

  return "dev";
}
