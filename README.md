# GitShow

Bezel-less desktop repository, package, AI-agent, and spec command center built as a **single portable native binary** with **Go + Wails v2** and **React 19 + TypeScript + Tailwind CSS v4 + TanStack Query + Zustand + `@assistant-ui/react`**.

## Core Modules

- **Git Graph & Repository Engine (`internal/git`, `internal/graph`, `internal/scripts`, `internal/osopen`)**
  - Native `git.exe` commit graph, lane packing, per-file/hunk/line interactive staging, side-by-side conflict resolver, stashes, worktrees, blame, interactive rebase, and automatic `.vscode` workspace bootstrap.
- **11-Ecosystem Package Manager (`internal/packages`, `frontend/src/modules/packages`)**
  - Unified scanner across `winget`, `scoop`, `choco`, `npm`, `pnpm`, `bun`, `pip`/`pipx`, `uv`, `cargo`, `go`, and `dotnet`, with cancelable live-streaming CLI execution, rolling atomic snapshots, and a read-only **PATH Doctor**.
- **AI Agent Atlas & Zero-Token Junction Sync (`internal/agents`, `frontend/src/modules/agents`)**
  - Discovers rules, skills, subagents, hooks, and read-only MCP configs across installed AI coding harnesses (`Antigravity`, `Claude Code`, `.agents`, `OpenCode`, `Roo`, `Cline`, `Cursor`, `Codex`), featuring frontmatter bloat/duplicate diagnostics, `.disabled` toggling, and zero-token Windows NTFS `mklink /J` **Junction Sync** with pre-link backups.
- **Buff Low-Token Spec Map (`internal/buffmap`, `.buff/`, `frontend/src/modules/buffmap`)**
  - Single-source-of-truth capability map (`.buff/map.md` + `lat.md` graph) with deterministic 0-token **Buff Doctor**, repo-vs-chunk token savings metrics, and 1-click low-token context packing.
- **Assistant-UI & 4-Stage Swarm Planner (`internal/assistant`, `frontend/src/modules/assistant`)**
  - App-wide `@assistant-ui/react` primitives, collapsible assistant drawer, 0-token local analyzer, and 4-stage diversified Swarm handoff loop (`Scout -> UX & Arch Critic -> Inversion & Safety -> Pareto Synthesizer`) supporting Groq, OpenRouter, and Ollama.

## Quick Commands

Run Go backend test suites:

```powershell
go test ./... -count=1
```

Install frontend dependencies:

```powershell
npm --prefix frontend install
```

Run frontend TypeScript check:

```powershell
npm --prefix frontend run typecheck
```

Run frontend unit tests:

```powershell
npm --prefix frontend test
```

Compile the single portable Windows desktop binary (`build/bin/GitGraph-v4.exe`):

```powershell
wails build -clean
```
