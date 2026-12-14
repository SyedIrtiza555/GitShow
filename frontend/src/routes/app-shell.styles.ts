export const appShellStyles = {
  frame: "h-screen w-screen flex flex-col bg-[var(--gg-canvas)] overflow-hidden",
  frameZen: "h-screen w-screen flex flex-col bg-[var(--gg-canvas)] overflow-hidden relative",
  zenDragStrip: "gg-drag-region fixed top-0 left-0 right-64 h-2.5 z-20",
  workspaceBody:
    "flex-1 min-h-0 flex items-stretch overflow-hidden",
  workspaceBodyZen: "flex-1 min-h-0 flex items-stretch overflow-hidden",
  skeletonWrap: "flex-1 min-h-0 flex items-stretch overflow-hidden",
  skeletonSidebar:
    "hidden md:flex w-[224px] shrink-0 bg-[var(--gg-canvas)] border-r border-[var(--gg-hairline)] p-3 flex-col gap-2.5",
  skeletonCanvas:
    "flex-1 bg-[var(--gg-glass)] p-5 flex flex-col gap-3 overflow-hidden",
  errorCard:
    "flex-1 min-h-0 bg-[var(--gg-glass)] p-8 flex flex-col items-center justify-center text-center gap-4",
} as const;
