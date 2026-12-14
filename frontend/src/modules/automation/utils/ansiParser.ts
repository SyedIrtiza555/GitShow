export interface IAnsiStyleState {
  fg: string | null;
  bg: string | null;
  bold: boolean;
  dim: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  inverse: boolean;
}

export interface IAnsiSpan {
  text: string;
  fg: string | null;
  bg: string | null;
  bold: boolean;
  dim: boolean;
  italic: boolean;
  underline: boolean;
  strikethrough: boolean;
  href?: string;
}

export interface IParsedTerminalLine {
  plainText: string;
  spans: IAnsiSpan[];
  isCommandPrompt: boolean;
}

// High-contrast palette tuned for a dedicated deep-carbon (#0b0f17) terminal viewport
const ANSI_FG_16: Record<number, string> = {
  30: "#475569", // black (visible slate on dark surface)
  31: "#f87171", // red
  32: "#34d399", // green (Vite green!)
  33: "#fbbf24", // yellow
  34: "#60a5fa", // blue
  35: "#c084fc", // magenta
  36: "#38bdf8", // cyan (Vite localhost URL!)
  37: "#e2e8f0", // white
  90: "#64748b", // bright black / muted gray
  91: "#fca5a5", // bright red
  92: "#6ee7b7", // bright green
  93: "#fde047", // bright yellow
  94: "#93c5fd", // bright blue
  95: "#d8b4fe", // bright magenta
  96: "#67e8f9", // bright cyan
  97: "#f8fafc", // bright white
};

const ANSI_BG_16: Record<number, string> = {
  40: "#1e293b",
  41: "#dc2626",
  42: "#059669", // green badge background (e.g. Vite mode `[42m stryd [49m`)
  43: "#d97706",
  44: "#2563eb",
  45: "#7c3aed",
  46: "#0891b2",
  47: "#cbd5e1",
  100: "#334155",
  101: "#ef4444",
  102: "#10b981",
  103: "#f59e0b",
  104: "#3b82f6",
  105: "#8b5cf6",
  106: "#06b6d4",
  107: "#f1f5f9",
};

const DEFAULT_STYLE: IAnsiStyleState = {
  fg: null,
  bg: null,
  bold: false,
  dim: false,
  italic: false,
  underline: false,
  strikethrough: false,
  inverse: false,
};

function xterm256ToCss(code: number, isBg: boolean): string | null {
  if (code < 0 || code > 255 || Number.isNaN(code)) return null;
  if (code < 8) {
    return (isBg ? ANSI_BG_16[40 + code] : ANSI_FG_16[30 + code]) ?? null;
  }
  if (code < 16) {
    return (
      (isBg ? ANSI_BG_16[100 + (code - 8)] : ANSI_FG_16[90 + (code - 8)]) ??
      null
    );
  }
  if (code < 232) {
    const idx = code - 16;
    const r = Math.floor(idx / 36);
    const g = Math.floor((idx % 36) / 6);
    const b = idx % 6;
    const step = (v: number) => (v === 0 ? 0 : 55 + v * 40);
    return `rgb(${step(r)}, ${step(g)}, ${step(b)})`;
  }
  const gray = 8 + (code - 232) * 10;
  return `rgb(${gray}, ${gray}, ${gray})`;
}

function applySgrCodes(state: IAnsiStyleState, rawParams: string): IAnsiStyleState {
  const next: IAnsiStyleState = { ...state };
  const parts =
    rawParams.trim() === ""
      ? [0]
      : rawParams.split(";").map((p) => (p === "" ? 0 : Number.parseInt(p, 10)));

  for (let i = 0; i < parts.length; i++) {
    const code = parts[i];
    if (Number.isNaN(code)) continue;

    if (code === 0) {
      Object.assign(next, DEFAULT_STYLE);
    } else if (code === 1) {
      next.bold = true;
    } else if (code === 2) {
      next.dim = true;
    } else if (code === 3) {
      next.italic = true;
    } else if (code === 4) {
      next.underline = true;
    } else if (code === 7) {
      next.inverse = true;
    } else if (code === 9) {
      next.strikethrough = true;
    } else if (code === 21 || code === 22) {
      next.bold = false;
      next.dim = false;
    } else if (code === 23) {
      next.italic = false;
    } else if (code === 24) {
      next.underline = false;
    } else if (code === 27) {
      next.inverse = false;
    } else if (code === 29) {
      next.strikethrough = false;
    } else if ((code >= 30 && code <= 37) || (code >= 90 && code <= 97)) {
      next.fg = ANSI_FG_16[code] ?? null;
    } else if (code === 39) {
      next.fg = null;
    } else if ((code >= 40 && code <= 47) || (code >= 100 && code <= 107)) {
      next.bg = ANSI_BG_16[code] ?? null;
    } else if (code === 49) {
      next.bg = null;
    } else if (code === 38 || code === 48) {
      const isBg = code === 48;
      const mode = parts[i + 1];
      if (mode === 5 && i + 2 < parts.length) {
        const color = xterm256ToCss(parts[i + 2], isBg);
        if (isBg) next.bg = color;
        else next.fg = color;
        i += 2;
      } else if (mode === 2 && i + 4 < parts.length) {
        const r = clampByte(parts[i + 2]);
        const g = clampByte(parts[i + 3]);
        const b = clampByte(parts[i + 4]);
        const color = `rgb(${r}, ${g}, ${b})`;
        if (isBg) next.bg = color;
        else next.fg = color;
        i += 4;
      }
    }
  }

  return next;
}

function clampByte(n: number): number {
  if (Number.isNaN(n)) return 0;
  return Math.max(0, Math.min(255, n));
}

const ORPHAN_SGR_SIGNATURE =
  /\[(?:0|1|2|3|4|7|9|22|3[0-9]|4[0-9]|9[0-7]|10[0-7])m.*\[(?:0|22|23|24|39|49)m/;

/**
 * Normalizes raw terminal text:
 * - Resolves carriage-return overwrites (`\r` without `\n`)
 * - Converts 8-bit CSI (`\u009b`), replacement-char CSI (`\ufffd[`), and stripped orphan SGR tokens into `\x1b[`
 * - Strips non-SGR CSI cursor/erase commands (`\x1b[2K`, `\x1b[1G`, `\x1b[?25l`), OSC sequences, and unprintable C0/C1 control chars so zero boxed glyphs ever render
 */
function sanitizeControlStream(raw: string): string {
  if (!raw) return "";

  // 1. Normalize CRLF and collapse standalone CR overwrites per line
  let text = raw.replace(/\r\n/g, "\n");
  if (text.includes("\r")) {
    text = text
      .split("\n")
      .map((line) => {
        if (!line.includes("\r")) return line;
        const segments = line.split("\r").filter((s) => s.length > 0);
        return segments.length > 0 ? segments[segments.length - 1] : "";
      })
      .join("\n");
  }

  // 2. Normalize 8-bit CSI and replacement-glyph CSI to ESC[
  text = text.replace(/\u009b/g, "\x1b[").replace(/\ufffd\[/g, "\x1b[");

  // 3. Recover orphan SGR sequences if ESC was stripped upstream (e.g. `[32m[1mVITE[22m`)
  if (!text.includes("\x1b") && ORPHAN_SGR_SIGNATURE.test(text)) {
    text = text.replace(
      /\[((?:[0-9]{1,3};)*[0-9]{0,3})m/g,
      "\x1b[$1m",
    );
  }

  // 4. Unwrap OSC 8 hyperlinks to their visible label and strip all other OSC sequences
  text = text.replace(
    /\x1b\]8;[^;\x07\x1b]*;[^\x07\x1b]*(?:\x07|\x1b\\)([\s\S]*?)\x1b\]8;;(?:\x07|\x1b\\)/g,
    "$1",
  );
  text = text.replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, "");

  // 5. Strip non-SGR CSI sequences (cursor moves, erase line \x1b[2K, cursor hide \x1b[?25l, etc.)
  text = text.replace(/\x1b\[[0-?]*[ -/]*([@-ln-z{|}~])/g, "");

  // 6. Strip single-character ESC sequences (charset switches \x1b(B, keypad modes \x1b=, reset \x1bc)
  text = text.replace(/\x1b(?:\([0-9A-Za-z]|[()=>A-Z\\^_c])/g, "");

  // 7. Expand tabs and remove any remaining unprintable control bytes / BOM (except \x1b and \n)
  text = text
    .replace(/\t/g, "  ")
    .replace(/[\x00-\x08\x0b-\x1a\x1c-\x1f\x7f\u0080-\u009f\ufeff\ufffd]/g, "");

  // 8. Strip any dangling malformed ESC not followed by `[`
  text = text.replace(/\x1b(?!\[)/g, "");

  return text;
}

function resolveSpanColors(style: IAnsiStyleState): {
  fg: string | null;
  bg: string | null;
} {
  if (!style.inverse) {
    // Ensure dark-text readability when bright/saturated background pills (like Vite `[42m`) don't set explicit fg
    if (style.bg && !style.fg) {
      return { fg: "#f8fafc", bg: style.bg };
    }
    return { fg: style.fg, bg: style.bg };
  }
  return {
    fg: style.bg ?? "#0b0f17",
    bg: style.fg ?? "#e2e8f0",
  };
}

function spansHaveSameVisuals(a: IAnsiSpan, b: IAnsiSpan): boolean {
  return (
    a.fg === b.fg &&
    a.bg === b.bg &&
    a.bold === b.bold &&
    a.dim === b.dim &&
    a.italic === b.italic &&
    a.underline === b.underline &&
    a.strikethrough === b.strikethrough &&
    a.href === b.href
  );
}

const URL_REGEX = /https?:\/\/[^\s"'<>)\]]+/g;

function annotateCrossSpanUrls(
  rawSpans: IAnsiSpan[],
  plainText: string,
): IAnsiSpan[] {
  if (!plainText.includes("http://") && !plainText.includes("https://")) {
    return rawSpans;
  }

  const urlRanges: Array<{ start: number; end: number; href: string }> = [];
  URL_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = URL_REGEX.exec(plainText)) !== null) {
    let url = match[0];
    // Trim trailing punctuation like period/comma/semicolon while keeping `/`
    while (/[.,;:!?]$/.test(url)) {
      url = url.slice(0, -1);
    }
    if (url.length > 8) {
      urlRanges.push({
        start: match.index,
        end: match.index + url.length,
        href: url,
      });
    }
  }

  if (urlRanges.length === 0) return rawSpans;

  const result: IAnsiSpan[] = [];
  let offset = 0;

  for (const span of rawSpans) {
    const spanStart = offset;
    const spanEnd = offset + span.text.length;
    offset = spanEnd;

    let cursor = spanStart;
    for (const u of urlRanges) {
      if (u.end <= cursor || u.start >= spanEnd) continue;

      if (u.start > cursor) {
        result.push({
          ...span,
          text: span.text.slice(cursor - spanStart, u.start - spanStart),
        });
      }

      const overlapStart = Math.max(cursor, u.start);
      const overlapEnd = Math.min(spanEnd, u.end);
      result.push({
        ...span,
        text: span.text.slice(overlapStart - spanStart, overlapEnd - spanStart),
        href: u.href,
      });
      cursor = overlapEnd;
    }

    if (cursor < spanEnd) {
      result.push({
        ...span,
        text: span.text.slice(cursor - spanStart),
      });
    }
  }

  return result;
}

export function parseAnsiLine(raw: string): IParsedTerminalLine {
  const cleaned = sanitizeControlStream(raw);
  const sgrRegex = /\x1b\[([0-9;]*)m/g;

  let style: IAnsiStyleState = { ...DEFAULT_STYLE };
  const rawSpans: IAnsiSpan[] = [];
  let plainText = "";
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  const pushChunk = (chunk: string) => {
    if (!chunk) return;
    plainText += chunk;
    const { fg, bg } = resolveSpanColors(style);
    const candidate: IAnsiSpan = {
      text: chunk,
      fg,
      bg,
      bold: style.bold,
      dim: style.dim,
      italic: style.italic,
      underline: style.underline,
      strikethrough: style.strikethrough,
    };
    const prev = rawSpans[rawSpans.length - 1];
    if (prev && spansHaveSameVisuals(prev, candidate)) {
      prev.text += chunk;
    } else {
      rawSpans.push(candidate);
    }
  };

  while ((match = sgrRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      pushChunk(cleaned.slice(lastIndex, match.index));
    }
    style = applySgrCodes(style, match[1] ?? "");
    lastIndex = sgrRegex.lastIndex;
  }

  if (lastIndex < cleaned.length) {
    pushChunk(cleaned.slice(lastIndex));
  }

  const spans = annotateCrossSpanUrls(rawSpans, plainText);
  return {
    plainText,
    spans,
    isCommandPrompt: plainText.startsWith("$ "),
  };
}

export function stripAnsi(raw: string): string {
  return parseAnsiLine(raw).plainText;
}
