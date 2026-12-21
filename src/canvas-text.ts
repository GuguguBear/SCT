const MIN_FONT = 12;
const DEFAULT_FAMILY = "Bahnschrift, Microsoft YaHei, sans-serif";

export type FitTextOptions = {
  minSize?: number;
  maxLines?: number;
  maxHeight?: number;
  weight?: number | string;
  family?: string;
  align?: CanvasTextAlign;
};

export type FittedText = {
  size: number;
  lines: string[];
};

function tokenize(text: string) {
  return text.split(/(\s+)/).filter(Boolean);
}

function setFont(
  ctx: CanvasRenderingContext2D,
  size: number,
  weight: number | string,
  family: string,
) {
  ctx.font = `${weight} ${size}px ${family}`;
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  const chars = Array.from(text);
  while (chars.length && ctx.measureText(`${chars.join("")}…`).width > maxWidth) {
    chars.pop();
  }
  return `${chars.join("")}…`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
) {
  if (ctx.measureText(text).width <= maxWidth) {
    return { lines: [text], overflow: false };
  }

  const lines: string[] = [];
  let current = "";
  const pushCurrent = () => {
    const line = current.trim();
    if (line) lines.push(line);
    current = "";
  };

  for (const token of tokenize(text)) {
    if (/^\s+$/.test(token)) {
      if (current) current += " ";
      continue;
    }
    const trial = current ? `${current}${token}` : token;
    if (ctx.measureText(trial).width <= maxWidth) {
      current = trial;
      continue;
    }
    if (current) pushCurrent();
    if (ctx.measureText(token).width <= maxWidth) {
      current = token;
      continue;
    }
    for (const ch of token) {
      const next = current + ch;
      if (current && ctx.measureText(next).width > maxWidth) {
        pushCurrent();
        current = ch;
      } else {
        current = next;
      }
    }
  }
  pushCurrent();

  const overflow =
    lines.length > maxLines || lines.some((line) => ctx.measureText(line).width > maxWidth);
  if (lines.length <= maxLines) return { lines, overflow };

  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = ellipsize(ctx, lines.slice(maxLines - 1).join(""), maxWidth);
  return { lines: kept, overflow: true };
}

function lineHeight(size: number) {
  return Math.round(size * 1.16);
}

function fits(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  size: number,
  maxLines: number,
  maxHeight: number | undefined,
  weight: number | string,
  family: string,
) {
  setFont(ctx, size, weight, family);
  const wrapped = wrapLines(ctx, text, maxWidth, maxLines);
  if (wrapped.overflow) return false;
  if (maxHeight && lineHeight(size) * wrapped.lines.length > maxHeight) return false;
  return true;
}

export function fitCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  preferredSize: number,
  options: FitTextOptions = {},
): FittedText {
  const minSize = Math.max(MIN_FONT, options.minSize ?? MIN_FONT);
  const maxLines = Math.max(1, options.maxLines ?? 1);
  const maxHeight = options.maxHeight;
  const weight = options.weight ?? 700;
  const family = options.family ?? DEFAULT_FAMILY;
  const preferred = Math.max(minSize, Math.round(preferredSize));
  const oneLineFloor = Math.max(minSize, Math.round(preferred * 0.58));
  const value = text.trim();
  if (!value) return { size: preferred, lines: [""] };

  for (let size = preferred; size >= oneLineFloor; size -= 1) {
    if (fits(ctx, value, maxWidth, size, 1, maxHeight, weight, family)) {
      return { size, lines: [value] };
    }
  }

  if (maxLines > 1) {
    for (let size = preferred; size >= minSize; size -= 1) {
      if (fits(ctx, value, maxWidth, size, maxLines, maxHeight, weight, family)) {
        setFont(ctx, size, weight, family);
        return { size, lines: wrapLines(ctx, value, maxWidth, maxLines).lines };
      }
    }
  }

  for (let size = oneLineFloor - 1; size >= minSize; size -= 1) {
    if (fits(ctx, value, maxWidth, size, 1, maxHeight, weight, family)) {
      return { size, lines: [value] };
    }
  }

  setFont(ctx, minSize, weight, family);
  const wrapped = wrapLines(ctx, value, maxWidth, maxLines);
  return {
    size: minSize,
    lines: wrapped.lines.map((line, index) =>
      index === wrapped.lines.length - 1 ? ellipsize(ctx, line, maxWidth) : line,
    ),
  };
}

export function drawFittedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  centerY: number,
  maxWidth: number,
  preferredSize: number,
  options: FitTextOptions = {},
) {
  const fitted = fitCanvasText(ctx, text, maxWidth, preferredSize, options);
  const weight = options.weight ?? 700;
  const family = options.family ?? DEFAULT_FAMILY;
  const gap = lineHeight(fitted.size);
  const firstY = centerY - ((fitted.lines.length - 1) * gap) / 2;
  setFont(ctx, fitted.size, weight, family);
  ctx.textAlign = options.align ?? "center";
  fitted.lines.forEach((line, index) => {
    ctx.fillText(line, x, firstY + index * gap);
  });
  return fitted;
}
