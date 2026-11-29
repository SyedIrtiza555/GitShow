import { useEffect } from "react";
import { useWorkspaceUiStore } from "@/shared/store/workspace.store";

export function useGlobalShortcuts(onRefresh: () => void) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const state = useWorkspaceUiStore.getState();
      const isMod = e.ctrlKey || e.metaKey;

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

      if (e.key === "Escape") {
        if (state.isCommandPaletteOpen) {
          state.setCommandPaletteOpen(false);
        } else if (state.isQuickOrbOpen) {
          state.setQuickOrbOpen(false);
        } else if (state.activeModal.kind !== "none") {
          state.closeModal();
        } else if (state.activeDock !== "graph") {
          state.setActiveDock("graph");
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onRefresh]);
}
