export type QuoteCardInput = {
  quote: string;
  title: string;
  authorName?: string | null;
  subtitle?: string | null;
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const testLine = current ? `${current} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      current = testLine;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Generates an editorial 1080×1350 PNG quote card entirely in the browser
 * (zero server cost, sharp retina output for Instagram/WhatsApp/X).
 */
export async function renderEditorialQuoteCardBlob(
  input: QuoteCardInput
): Promise<Blob | null> {
  if (typeof document === "undefined") return null;

  const width = 1080;
  const height = 1350;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  // Deep emerald/charcoal atmospheric editorial backdrop
  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, "#0b1716");
  bg.addColorStop(0.55, "#102321");
  bg.addColorStop(1, "#091112");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Soft warm ambient glow top-left
  const glow = ctx.createRadialGradient(220, 220, 30, 220, 220, 560);
  glow.addColorStop(0, "rgba(217, 179, 108, 0.16)");
  glow.addColorStop(1, "rgba(217, 179, 108, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Soft teal glow bottom-right
  const glow2 = ctx.createRadialGradient(880, 1120, 40, 880, 1120, 540);
  glow2.addColorStop(0, "rgba(20, 148, 130, 0.22)");
  glow2.addColorStop(1, "rgba(20, 148, 130, 0)");
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  // Subtle hairline editorial frame
  ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
  ctx.lineWidth = 2;
  ctx.strokeRect(56, 56, width - 112, height - 112);

  // Top brand kicker
  ctx.fillStyle = "#4ecdc4";
  ctx.font = "700 24px system-ui, -apple-system, sans-serif";
  ctx.textBaseline = "top";
  ctx.fillText("SENİ DE BEKLERİZ", 112, 112);

  ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
  ctx.font = "500 20px system-ui, -apple-system, sans-serif";
  ctx.fillText("KÜLTÜR · SANAT · EDEBİYAT", 112, 148);

  // Oversized gold serif quotation mark
  ctx.fillStyle = "rgba(217, 179, 108, 0.52)";
  ctx.font = "700 210px Georgia, 'Times New Roman', serif";
  ctx.fillText("“", 104, 210);

  // Quote text with adaptive font size so long quotes (up to 900 chars) never clip
  const cleanQuote = input.quote.replace(/\s+/g, " ").trim();
  const maxTextWidth = width - 224;
  const maxBlockHeight = 650;
  let fontSize = 54;
  let lines: string[] = [];

  for (const candidate of [54, 48, 44, 40, 36, 32, 28, 25]) {
    fontSize = candidate;
    ctx.font = `italic 500 ${fontSize}px Georgia, 'Times New Roman', serif`;
    lines = wrapCanvasText(ctx, `${cleanQuote}”`, maxTextWidth);
    if (lines.length * (fontSize * 1.46) <= maxBlockHeight) break;
  }

  const lineHeight = Math.round(fontSize * 1.46);
  const maxLines = Math.max(8, Math.floor(maxBlockHeight / lineHeight));
  const visibleLines =
    lines.length > maxLines
      ? [
          ...lines.slice(0, maxLines - 1),
          `${lines[maxLines - 1].replace(/[.,;:…»”\s]+$/, "")}…”`,
        ]
      : lines;

  const blockHeight = visibleLines.length * lineHeight;
  const startY = Math.max(365, Math.round((height - 220 - blockHeight) / 2) + 75);

  ctx.fillStyle = "#f7f5f0";
  ctx.font = `italic 500 ${fontSize}px Georgia, 'Times New Roman', serif`;
  visibleLines.forEach((line, idx) => {
    ctx.fillText(line, 112, startY + idx * lineHeight);
  });

  // Thin editorial divider
  const dividerY = height - 290;
  ctx.fillStyle = "rgba(78, 205, 196, 0.65)";
  ctx.fillRect(112, dividerY, 84, 4);

  // Title & author metadata
  ctx.fillStyle = "#ffffff";
  ctx.font = "700 30px system-ui, -apple-system, sans-serif";
  const titleLines = wrapCanvasText(ctx, input.title, maxTextWidth).slice(0, 2);
  titleLines.forEach((line, idx) => {
    ctx.fillText(line, 112, dividerY + 30 + idx * 40);
  });

  const metaParts = [input.authorName, input.subtitle].filter(Boolean);
  if (metaParts.length > 0) {
    ctx.fillStyle = "rgba(255, 255, 255, 0.65)";
    ctx.font = "500 24px system-ui, -apple-system, sans-serif";
    ctx.fillText(
      metaParts.join(" · ").slice(0, 56),
      112,
      dividerY + 30 + titleLines.length * 40 + 10
    );
  }

  // Footer signature
  ctx.fillStyle = "rgba(255, 255, 255, 0.45)";
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("senidebekleriz.com", 112, height - 122);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png", 0.95);
  });
}

export async function shareOrDownloadQuoteCard(
  input: QuoteCardInput
): Promise<"shared" | "downloaded" | "failed"> {
  try {
    const blob = await renderEditorialQuoteCardBlob(input);
    if (!blob) return "failed";

    const file = new File([blob], "senidebekleriz-alinti.png", {
      type: "image/png",
    });

    if (
      typeof navigator !== "undefined" &&
      typeof navigator.share === "function" &&
      typeof navigator.canShare === "function" &&
      navigator.canShare({ files: [file] })
    ) {
      try {
        await navigator.share({
          files: [file],
          title: input.title,
          text: `«${input.quote.slice(0, 140)}» — ${input.title}`,
        });
        return "shared";
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return "shared";
        }
      }
    }

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "senidebekleriz-alinti.png";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    return "downloaded";
  } catch {
    return "failed";
  }
}
