export {
  CommitCenterPeekModal,
  BlameModal,
} from "./components/CommitCenterPeekModal";
export { inspectorKeys } from "./hooks/inspectorKeys";
export {
  useCommitDetailsQuery,
  useCommitDiffQuery,
  useFileBlameQuery,
} from "./hooks/useInspectorQueries";
export {
  parseUnifiedFilePatches,
  computeInlineWordDiff,
  type IUnifiedFilePatch,
  type IUnifiedPatchHunk,
} from "./utils/unifiedDiffParser";
