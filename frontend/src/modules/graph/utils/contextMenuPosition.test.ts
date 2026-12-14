import { describe, expect, it } from "vitest";
import { computeClampedMenuPosition } from "./contextMenuPosition";

describe("computeClampedMenuPosition", () => {
  it("anchors at cursor coordinates when well inside viewport", () => {
    const res = computeClampedMenuPosition(
      { x: 180, y: 140 },
      224,
      260,
      1280,
      800,
    );
    expect(res).toEqual({
      left: 180,
      top: 140,
      submenuSide: "right",
      submenuAlign: "top",
    });
  });

  it("clamps right overflow and flips submenu to the left near right edge", () => {
    const res = computeClampedMenuPosition(
      { x: 1150, y: 120 },
      224,
      260,
      1280,
      800,
    );
    expect(res.left).toBe(1280 - 224 - 8);
    expect(res.submenuSide).toBe("left");
  });

  it("flips upward above anchorTop when triggered from row action button near bottom", () => {
    const res = computeClampedMenuPosition(
      { x: 1220, y: 740, anchorTop: 710, preferAlignEnd: true },
      224,
      260,
      1280,
      800,
    );
    expect(res.left).toBe(1220 - 224);
    expect(res.top).toBe(710 - 260);
    expect(res.submenuSide).toBe("left");
    expect(res.submenuAlign).toBe("bottom");
  });

  it("falls back to centered placement when anchor is null", () => {
    const res = computeClampedMenuPosition(null, 224, 260, 1000, 700);
    expect(res.left).toBe(388);
    expect(res.top).toBe(220);
  });
});
