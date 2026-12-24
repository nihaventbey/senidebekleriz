export const MIN_QUOTE_LENGTH = 12;
export const MAX_QUOTE_LENGTH = 900;

export type SimpleRect = {
  top: number;
  bottom: number;
  left: number;
  width: number;
  height: number;
};

/**
 * Collapses whitespace and trims selected quote text.
 * Returns null when shorter than MIN_QUOTE_LENGTH or longer than MAX_QUOTE_LENGTH.
 */
export function cleanSelectedQuoteText(
  raw: string,
  min = MIN_QUOTE_LENGTH,
  max = MAX_QUOTE_LENGTH
): string | null {
  const cleaned = raw.replace(/\s+/g, " ").trim();
  if (cleaned.length < min || cleaned.length > max) {
    return null;
  }
  return cleaned;
}

/**
 * Checks whether a DOM Range lives inside or overlaps the reading prose container.
 * Handles Chromium `::first-letter` drop-cap selections where dragging from the left
 * edge can lift `commonAncestorContainer` above `[data-reading-prose]`.
 */
export function isRangeWithinProse(
  range: Pick<
    Range,
    "commonAncestorContainer" | "startContainer" | "endContainer" | "intersectsNode"
  >,
  container: Pick<HTMLElement, "contains">
): boolean {
  if (container.contains(range.commonAncestorContainer)) {
    return true;
  }
  if (
    container.contains(range.startContainer) ||
    container.contains(range.endContainer)
  ) {
    return true;
  }
  try {
    return range.intersectsNode(container as unknown as Node);
  } catch {
    return false;
  }
}

/**
 * Computes a reliable bounding rect from `range.getClientRects()` union first,
 * falling back to `range.getBoundingClientRect()`. Avoids the Chromium/Blink bug
 * where floated `::first-letter` drop-caps cause `getBoundingClientRect()` to
 * return a zeroed or misaligned rect.
 */
export function getSafeSelectionRect(
  range: Pick<Range, "getClientRects" | "getBoundingClientRect">
): SimpleRect | null {
  let rects: Array<{
    top: number;
    bottom: number;
    left: number;
    right: number;
    width: number;
    height: number;
  }> = [];

  try {
    rects = Array.from(range.getClientRects()).filter(
      (r) => r.width > 0.5 && r.height > 0.5
    );
  } catch {
    rects = [];
  }

  if (rects.length > 0) {
    let minTop = Infinity;
    let minLeft = Infinity;
    let maxBottom = -Infinity;
    let maxRight = -Infinity;

    for (const r of rects) {
      if (r.top < minTop) minTop = r.top;
      if (r.left < minLeft) minLeft = r.left;
      if (r.bottom > maxBottom) maxBottom = r.bottom;
      if (r.right > maxRight) maxRight = r.right;
    }

    const width = maxRight - minLeft;
    const height = maxBottom - minTop;
    if (width > 0 && height > 0) {
      return {
        top: minTop,
        bottom: maxBottom,
        left: minLeft,
        width,
        height,
      };
    }
  }

  try {
    const fallback = range.getBoundingClientRect();
    if (fallback && (fallback.width > 0 || fallback.height > 0)) {
      return {
        top: fallback.top,
        bottom: fallback.bottom,
        left: fallback.left,
        width: fallback.width,
        height: fallback.height,
      };
    }
  } catch {
    // Ignore
  }

  return null;
}
