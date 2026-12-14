# Buff State

- **Project**: GitShow v0.4 | **Track**: feature | **Start**: scratch | **App Type**: single-instance
- **Reference**: none
- **Branch**: e24954c -> main | **Gate**: MERGE
- **Goal**: Auto-detect repo tech stack to bootstrap missing .vscode dev configs and polish GitShow UI to production-grade frontend-ui-engineering standards
- **Active Specs**: `S01`, `S02`
- **Bound**: skills=buff,frontend-ui-engineering
- **Next**: MERGE

## 80/20 Core
- [x] `S01`: Auto-detect repo tech stack (Wails, Go, Node/TS/Vite/Next/Bun/pnpm/yarn + nested `frontend/`, Python, Rust/Tauri, .NET, Flutter) and atomically write missing `.vscode/{tasks,launch,extensions}.json` without overwriting existing files
- [x] `S01`: Trigger `.vscode` bootstrap only on "Open in VS Code" (`OpenInVSCode`) and explicit Console Repo Tasks trigger (never mutate repo passively on open)
- [x] `S02`: Upgrade UI to `frontend-ui-engineering` WCAG 2.1 AA standards (Geist primary UI + tabular numerals, semantic focus-visible rings, `<button>` interactive rows, `aria-modal` focus management, and complete loading/error/retry states)
- [x] `S02`: Modularize oversized modal/inspector UI chunks (`CommitCenterPeekModal` + `CommitDiffFileCard`) and verify across responsive breakpoints + automated Go & Vitest suites

## Safety Floor
- Never overwrite existing `.vscode/tasks.json`, `.vscode/launch.json`, or `.vscode/extensions.json`; fill only missing files via atomic temp-write + rename (UTF-8 without BOM).
- Never mutate repository files passively on `OpenRepository`; write `.vscode` only when clicking "Open in VS Code" or the explicit Console button.
- Parse manifests (`package.json`, `go.mod`, `wails.json`, `pyproject.toml`, `Cargo.toml`, `.csproj`, `pubspec.yaml`) statically without executing untrusted repo code; skip demo (`__demo__`) or missing directories.

## Cut List
- Do not write `.vscode` passively on `OpenRepository`.
- Do not install VS Code extensions via CLI (`code --install-extension`); write `.vscode/extensions.json` recommendations only.
- Do not overwrite user-customized `.vscode` files or introduce new npm/Go dependencies.

## Decision Log
| Date | Gate | Decision | Reason | Approved By |
| :--- | :--- | :--- | :--- | :--- |
| 2026-12-02 | INIT | Initialized .buff/ brain | Track=feature, Start=scratch, App=single-instance | owner |
| 2026-12-02 | SPECIFY | Split into S01 (.vscode bootstrap) and S02 (UI engineering polish) | Clean separation between Go OS/manifest engine and React WCAG/design polish | owner |
| 2026-12-02 | CUT | Trigger on OpenInVSCode only; write missing tasks/launch/extensions.json | Preserves explicit repo mutation intent and protects existing configs | owner |
