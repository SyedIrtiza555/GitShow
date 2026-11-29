# GitGraph v4

Minimalist, macOS-inspired bezel-less desktop Git-Flow swimlane client built with **Go + Wails v2** (`Frameless: true` + 100% native `git.exe`) and **React 19 + TypeScript + Tailwind CSS v4 + TanStack Query + Zustand** following the modular **`frontend-architecture`** specification.

## Architecture

- **Go Backend (`internal/`)**:
  - `internal/graph/swimlane.go` — Classifies active and historical merged branches into canonical Git-Flow swimlanes (`feature branches`, `develop`, `release branches`, `hotfixes`, `main`/`master`, `stashes`) with non-overlapping sub-lane interval packing.
  - `internal/git/` — Native `git.exe` execution, parallel snapshot loading, per-file/hunk/line staging, conflict resolution, stashes, worktrees, blame, and headless interactive rebase.
- **Modular Frontend (`frontend/src/`)**:
  - `src/routes/` — Thin SPA routing shell (`AppShell.tsx`) mounting feature modules via public barrels.
  - `src/modules/repository` — Bezel-less macOS window controls, floating pill dock with sky-blue `+` quick-action orb, grouped Git-Flow branch sidebar, and welcome screen.
  - `src/modules/graph` — Chronological `Time ↓` / `Newest ↑` Git-Flow Swimlane SVG diagram (with floating speech-bubble callout cards & Tag callouts) + 1-click Classic Compact toggle + Interactive Rebase.
  - `src/modules/inspector` — Commit overview, file history filter, unified patch viewer, and line blame.
  - `src/modules/staging` — Per-file, per-hunk, and per-line interactive staging & commit composer.
  - `src/modules/conflicts` — Side-by-side `Ours` vs `Theirs` conflict resolver.
  - `src/modules/automation` — `Ctrl+K` fuzzy command palette, stash/worktree shelf, live `git.exe` command stream, and repo task runner.
  - `src/shared/` — Single typed Wails RPC client (`gitClient.ts`), `QueryClient`, root `workspace.store.ts`, and frosted-glass UI primitives.

## Quick Commands

Run backend tests:

```powershell
go test ./... -v -count=1
```

Run frontend typecheck, unit tests, and production bundle:

```powershell
cd frontend && npm run typecheck && npm test && npm run build
```

Compile single portable Windows binary (`build/bin/GitGraph-v4.exe`):

```powershell
wails build -clean
```
