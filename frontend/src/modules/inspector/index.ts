export {
  CommitCenterPeekModal,
  BlameModal,
} from "./components/CommitCenterPeekModal";
export { inspectorKeys } from "./hooks/inspectorKeys";
export {
  useCommitDetailsQuery,
  useCommitDiffQuery,
  prefetchCommitInspection,
  useFileBlameQuery,
} from "./hooks/useInspectorQueries";
export {
  parseUnifiedFilePatches,
  computeInlineWordDiff,
  formatHunkRangeLabel,
  formatRawHunkHeader,
  type IUnifiedFilePatch,
  type IUnifiedPatchHunk,
} from "./utils/unifiedDiffParser";
