// Pages
export { WelcomeScreen } from "./pages/welcome-screen";

// Components
export { BezelLessTitleBar } from "./components/BezelLessTitleBar";
export { FloatingPillDock } from "./components/FloatingPillDock";
export { BranchSidebarCard } from "./components/BranchSidebarCard";
export { GitActionModals } from "./components/GitActionModals";
export { SettingsModal } from "./components/SettingsModal";

// Data Hooks & Keys
export { repoKeys } from "./hooks/repoKeys";
export {
  useStartupPayload,
  useAppSettings,
  useRepoSnapshot,
  prefetchRepoSnapshot,
  useFileHistoryHashes,
  useGitRepoMutations,
} from "./hooks/useRepositoryData";

// Store
export {
  useRepositoryUiStore,
  type IRepositoryUiState,
} from "./stores/repository.store";
