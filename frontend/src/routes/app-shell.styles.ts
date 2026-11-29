export const appShellStyles = {
  frame: "h-screen w-screen p-2.5 flex flex-col gap-2.5 overflow-hidden",
  frameZen: "h-screen w-screen p-2 flex flex-col overflow-hidden relative",
  zenDragStrip: "gg-drag-region fixed top-0 left-0 right-64 h-3 z-20",
  workspaceBody:
    "flex-1 min-h-0 flex items-stretch gap-2.5 pb-16 overflow-hidden",
  workspaceBodyZen: "flex-1 min-h-0 flex items-stretch overflow-hidden",
  skeletonWrap: "flex-1 min-h-0 flex items-stretch gap-2.5 pb-16 overflow-hidden",
  skeletonSidebar:
    "gg-glass-card hidden md:flex w-[264px] shrink-0 rounded-[26px] p-4 flex-col gap-3",
  skeletonCanvas:
    "gg-glass-card flex-1 rounded-[26px] p-6 flex flex-col gap-6 overflow-hidden",
} as const;
