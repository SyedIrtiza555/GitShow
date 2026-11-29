export const nodeHoverCardStyles = {
  outerStage: "relative w-full h-full pt-11 pr-13 pl-2 pb-2 pointer-events-none",
  cardBody:
    "gg-node-hover-card pointer-events-auto relative w-[252px] rounded-[24px] p-4 text-left cursor-pointer transition-transform duration-150 hover:scale-[1.01]",
  topRow: "flex items-center gap-2.5",
  nodeGlyphCircle:
    "h-8 w-8 rounded-full bg-white/[0.09] border border-white/[0.08] flex items-center justify-center text-zinc-200 shrink-0",
  titleText:
    "text-[14.5px] font-semibold tracking-[-0.015em] text-white truncate",
  summaryText:
    "mt-2.5 text-[12.5px] leading-[1.45] text-zinc-400 line-clamp-3",
  metaRow: "mt-3.5 flex items-center justify-between gap-2",
  orbStack: "flex items-center -space-x-2",
  orbItemBase:
    "h-6 w-6 rounded-full ring-2 ring-[#181A20] flex items-center justify-center text-[9px] font-bold text-white shadow-xs",
  orbSky: "bg-gradient-to-br from-sky-400 via-blue-500 to-indigo-500",
  orbWarm: "bg-gradient-to-br from-rose-400 via-pink-500 to-amber-300",
  orbViolet: "bg-gradient-to-br from-fuchsia-500 via-purple-500 to-amber-300",
  orbCountText: "ml-2.5 text-[11.5px] font-medium text-zinc-400 truncate",
  // Radial arc of 4 circular action satellites around top-right corner
  sat1Peek:
    "gg-satellite-btn pointer-events-auto absolute top-0 right-[104px] h-9 w-9 rounded-full flex items-center justify-center text-zinc-200 hover:text-white hover:scale-108 active:scale-95 transition-all cursor-pointer",
  sat2Branch:
    "gg-satellite-btn pointer-events-auto absolute top-1.5 right-[54px] h-9 w-9 rounded-full flex items-center justify-center text-zinc-200 hover:text-white hover:scale-108 active:scale-95 transition-all cursor-pointer",
  sat3Copy:
    "gg-satellite-btn pointer-events-auto absolute top-9 right-[8px] h-9 w-9 rounded-full flex items-center justify-center text-zinc-200 hover:text-white hover:scale-108 active:scale-95 transition-all cursor-pointer",
  sat4Actions:
    "gg-satellite-btn pointer-events-auto absolute top-[86px] right-[4px] h-9 w-9 rounded-full flex items-center justify-center text-zinc-200 hover:text-white hover:scale-108 active:scale-95 transition-all cursor-pointer",
} as const;
