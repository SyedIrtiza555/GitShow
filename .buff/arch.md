# Buff Arch Blueprint

- **Project**: GitShow v0.4 (GitGraph v4)
- **Stack**: Go 1.23 + Wails v2, React 19, TypeScript 5.6, Vite 7, Tailwind CSS 4, Zustand 5, TanStack Query 5
- **Run / Verify**: dev=`wails dev` | build=`npm --prefix frontend run build` | typecheck=`npm --prefix frontend run typecheck` | lint=`none` | test=`go test ./... && npm --prefix frontend test`

## Entities & Class Workflows
| Entity / Class | Role | Workflow / Lifecycle | Key File |
| :--- | :--- | :--- | :--- |
| `App` | Wails bridge binding Go services to React UI | `startup -> OpenRepository -> mutations -> shutdown` | `app.go` |
| `git.Service` | Native `git.exe` snapshot, diff, staging, and branch mutations | `ResolveRepositoryRoot -> LoadSnapshot -> TurnResult` | `internal/git/service.go` |
| `scripts.Detector` | Scans repo manifests (`package.json`, `go.mod`, `Cargo.toml`, `.csproj`, `Makefile`) | `DetectScripts -> dedupe -> sort` | `internal/scripts/detector.go` |
| `osopen` | Launches Explorer, Terminal, and VS Code with `.vscode` bootstrap | `EnsureVSCodeWorkspace -> OpenInVSCode` | `internal/osopen/osopen.go` |
| `GraphCanvasPage` | Compact branch graph, filter bar, hover cards, and context actions | `filterCommits -> ensureCompactGraphLayout -> render` | `frontend/src/modules/graph/pages/graph-canvas/graph-canvas.tsx` |
| `CommitCenterPeekModal` | Per-file collapsible unified diff and blame inspector | `parseUnifiedFilePatches -> formatHunkRangeLabel -> render` | `frontend/src/modules/inspector/components/CommitCenterPeekModal.tsx` |

## Reference OSS Inspiration (License-Verified)
- `https://github.com/wailsapp/wails` (`MIT`): Frameless desktop Go-to-Frontend IPC and dev/debug `.vscode` launch patterns
- `https://github.com/addyosmani/agent-skills` (`MIT`): `frontend-ui-engineering` WCAG 2.1 AA, state completeness, and component modularity rules
