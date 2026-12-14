import type { IContextMenuAnchor } from "../stores/graph.store";

export interface IClampedMenuPlacement {
  left: number;
  top: number;
  submenuSide: "right" | "left";
  submenuAlign: "top" | "bottom";
}

const VIEWPORT_PAD = 8;
const SUBMENU_EST_WIDTH = 228;
const SUBMENU_EST_HEIGHT = 230;

export function computeClampedMenuPosition(
  anchor: IContextMenuAnchor | null | undefined,
  menuWidth: number,
  menuHeight: number,
  vw: number,
  vh: number,
): IClampedMenuPlacement {
  if (!anchor) {
    const left = Math.max(VIEWPORT_PAD, Math.round((vw - menuWidth) / 2));
    const top = Math.max(VIEWPORT_PAD, Math.round((vh - menuHeight) / 2));
    const submenuSide =
      left + menuWidth + SUBMENU_EST_WIDTH <= vw - VIEWPORT_PAD
        ? "right"
        : "left";
    const submenuAlign =
      top + menuHeight > vh - SUBMENU_EST_HEIGHT ? "bottom" : "top";
    return { left, top, submenuSide, submenuAlign };
  }

  let left = anchor.preferAlignEnd ? anchor.x - menuWidth : anchor.x;
  if (left + menuWidth > vw - VIEWPORT_PAD) {
    left = vw - menuWidth - VIEWPORT_PAD;
  }
  left = Math.max(VIEWPORT_PAD, Math.round(left));

  let top = anchor.y;
  if (top + menuHeight > vh - VIEWPORT_PAD) {
    const flipOriginY = anchor.anchorTop ?? anchor.y;
    const flipped = flipOriginY - menuHeight;
    top = flipped >= VIEWPORT_PAD ? flipped : vh - menuHeight - VIEWPORT_PAD;
  }
  top = Math.max(VIEWPORT_PAD, Math.round(top));

  const submenuSide =
    left + menuWidth + SUBMENU_EST_WIDTH <= vw - VIEWPORT_PAD
      ? "right"
      : "left";
  const submenuAlign =
    top + menuHeight > vh - SUBMENU_EST_HEIGHT ? "bottom" : "top";

  return { left, top, submenuSide, submenuAlign };
}
