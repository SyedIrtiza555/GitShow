import { useEffect } from "react";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";
import { useGraphUiStore } from "@/modules/graph";

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    target.isContentEditable
  );
}

export function useGlobalShortcuts(onRefresh: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useWorkspaceUiStore.getState();
      const graphState = useGraphUiStore.getState();
      const isMod = e.ctrlKey || e.metaKey;
      const typing = isEditableElement(e.target);

      if (isMod && e.key.toLowerCase() === "k") {
        e.preventDefault();
        state.setCommandPaletteOpen(!state.isCommandPaletteOpen);
        return;
      }

      if (isMod && e.key.toLowerCase() === "j") {
        e.preventDefault();
        state.toggleAssistant();
        return;
      }

      if (isMod && !e.altKey) {
        if (e.key === "1") {
          e.preventDefault();
          state.setActiveWorkspace("code");
          return;
        }
        if (e.key === "2") {
          e.preventDefault();
          state.setActiveWorkspace("specs");
          return;
        }
        if (e.key === "3") {
          e.preventDefault();
          state.setActiveWorkspace("agents");
          return;
        }
        if (e.key === "4") {
          e.preventDefault();
          state.setActiveWorkspace("runtime");
          return;
        }
        if (e.key === "5") {
          e.preventDefault();
          state.setActiveWorkspace("vault");
          return;
        }
      }

      if (isMod && e.key.toLowerCase() === "b") {
        e.preventDefault();
        state.toggleSidebar();
        return;
      }

      if (e.key === "F5" || (isMod && e.key.toLowerCase() === "r")) {
        e.preventDefault();
        onRefresh();
        return;
      }

      if (e.altKey && !isMod && state.activeRepoPath) {
        if (e.key === "1") {
          e.preventDefault();
          state.setActiveDock("graph");
          return;
        }
        if (e.key === "2") {
          e.preventDefault();
          state.setActiveDock("changes");
          return;
        }
        if (e.key === "3") {
          e.preventDefault();
          state.setActiveDock("stashes");
          return;
        }
        if (e.key === "4") {
          e.preventDefault();
          state.setActiveDock("console");
          return;
        }
      }

      // Single-key 'z' toggles Zen Mode when not typing in an input
      if (!typing && !isMod && !e.altKey && e.key.toLowerCase() === "z") {
        e.preventDefault();
        state.toggleZenMode();
        return;
      }

      if (e.key === "Escape") {
        if (state.isCommandPaletteOpen) {
          state.setCommandPaletteOpen(false);
        } else if (state.activeModal.kind !== "none") {
          state.closeModal();
        } else if (state.isAssistantOpen) {
          state.setAssistantOpen(false);
        } else if (state.isCenterPeekOpen) {
          state.closeCenterPeek();
        } else if (graphState.contextCommitHash) {
          graphState.setContextCommitHash(null);
        } else if (graphState.isBranchMenuOpen) {
          graphState.setBranchMenuOpen(false);
        } else if (state.isQuickOrbOpen) {
          state.setQuickOrbOpen(false);
        } else if (state.isZenMode) {
          state.setZenMode(false);
        } else if (state.activeDock !== "graph") {
          state.setActiveDock("graph");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onRefresh]);
}
