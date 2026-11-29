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

      // Zoom keyboard shortcuts: Ctrl/Cmd + (+ / - / 0)
      if (isMod && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        graphState.stepZoom(0.15);
        return;
      }
      if (isMod && e.key === "-") {
        e.preventDefault();
        graphState.stepZoom(-0.15);
        return;
      }
      if (isMod && e.key === "0") {
        e.preventDefault();
        graphState.resetZoom();
        return;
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
        } else if (state.isCenterPeekOpen) {
          state.closeCenterPeek();
        } else if (graphState.isViewPopoverOpen) {
          graphState.setViewPopoverOpen(false);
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
