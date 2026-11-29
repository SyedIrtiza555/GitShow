# Inspector Module

Owns commit metadata & file diff inspection (`CommitInspectorCard`) and line-level blame (`BlameModal`).

- **Data Deps**: `gitClient.getCommitDetails`, `gitClient.getCommitDiff`, `gitClient.getStashDiff`, `gitClient.getFileBlame` via `inspectorKeys`
- **Public Barrel**: `@/modules/inspector`
