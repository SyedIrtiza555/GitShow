# Repository Module

Owns repository lifecycle, startup resolution, bezel-less macOS window shell (`BezelLessTitleBar`), the floating quick-action dock (`FloatingPillDock`), grouped Git-Flow branch & worktree sidebar (`BranchSidebarCard`), and Git mutation dialogs.

- **Routes**: `/` (WelcomeScreen when no repo is open)
- **Data Deps**: `gitClient.getStartupPayload`, `gitClient.openRepository`, `gitClient.getSettings` via `repoKeys`
- **Cross-Module Contract**: Import exclusively from `@/modules/repository`
