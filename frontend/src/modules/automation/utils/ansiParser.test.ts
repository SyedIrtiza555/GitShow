import { describe, expect, it } from "vitest";
import { parseAnsiLine, stripAnsi } from "./ansiParser";

describe("ansiParser", () => {
  it("parses Vite banner ANSI colors, bold weights, and background mode pills cleanly", () => {
    const raw =
      "  \x1b[32m\x1b[1mVITE\x1b[22m v8.3.4\x1b[39m  \x1b[42m \x1b[1mstryd\x1b[22m \x1b[49m  \x1b[2mready in \x1b[0m\x1b[1m2908\x1b[22m\x1b[2m\x1b[0m ms\x1b[22m";

    const parsed = parseAnsiLine(raw);
    expect(parsed.plainText).toBe("  VITE v8.3.4   stryd   ready in 2908 ms");
    expect(parsed.plainText).not.toContain("[32m");
    expect(parsed.plainText).not.toContain("\x1b");

    const viteSpan = parsed.spans.find((s) => s.text === "VITE");
    expect(viteSpan?.fg).toBe("#34d399");
    expect(viteSpan?.bold).toBe(true);

    const badgeSpan = parsed.spans.find((s) => s.text === "stryd");
    expect(badgeSpan?.bg).toBe("#059669");
    expect(badgeSpan?.bold).toBe(true);

    const timingSpan = parsed.spans.find((s) => s.text === "2908");
    expect(timingSpan?.bold).toBe(true);
  });

  it("detects clickable localhost URLs even when split across multiple ANSI SGR spans", () => {
    const raw =
      "  \x1b[32m➜\x1b[39m  \x1b[1mLocal\x1b[22m:   \x1b[36mhttp://localhost:\x1b[1m5174\x1b[22m/\x1b[39m";

    const parsed = parseAnsiLine(raw);
    expect(parsed.plainText).toBe("  ➜  Local:   http://localhost:5174/");

    const linkedSpans = parsed.spans.filter(
      (s) => s.href === "http://localhost:5174/",
    );
    expect(linkedSpans.map((s) => s.text).join("")).toBe(
      "http://localhost:5174/",
    );

    const portSpan = linkedSpans.find((s) => s.text === "5174");
    expect(portSpan?.bold).toBe(true);
    expect(portSpan?.fg).toBe("#38bdf8");
  });

  it("recovers orphan SGR sequences when ESC was stripped while preserving normal code brackets", () => {
    const strippedVite =
      "  [32m[1mVITE[22m v8.3.4[39m  [42m [1mstryd[22m [49m";
    expect(stripAnsi(strippedVite)).toBe("  VITE v8.3.4   stryd ");

    const normalCode = "const first = items[0]; const cell = grid[32];";
    expect(stripAnsi(normalCode)).toBe(normalCode);
  });

  it("strips non-SGR CSI cursor controls, carriage-return overwrites, and unprintable control chars", () => {
    const raw =
      "Building 20%\r\x1b[2K\x1b[1G\x1b[?25l\x1b[32m✓ Built in 412ms\x1b[39m\x1b[?25h\x07\ufffd";
    const parsed = parseAnsiLine(raw);
    expect(parsed.plainText).toBe("✓ Built in 412ms");
  });

  it("supports 256-color and 24-bit truecolor SGR codes", () => {
    const raw = "\x1b[38;5;208mwarn\x1b[0m \x1b[38;2;16;185;129mok\x1b[0m";
    const parsed = parseAnsiLine(raw);
    expect(parsed.plainText).toBe("warn ok");
    expect(parsed.spans[0]?.fg).toBe("rgb(255, 135, 0)");
    expect(parsed.spans[2]?.fg).toBe("rgb(16, 185, 129)");
  });
});
