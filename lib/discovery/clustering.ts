const TR_STOPWORDS = new Set([
  "ve",
  "ile",
  "bir",
  "bu",
  "de",
  "da",
  "için",
  "icin",
  "gibi",
  "kadar",
  "daha",
  "en",
  "çok",
  "cok",
  "olan",
  "olarak",
  "son",
  "yeni",
  "büyük",
  "buyuk",
  "önemli",
  "onemli",
  "haber",
  "haberi",
  "haberleri",
  "oldu",
  "yapıldı",
  "yapildi",
  "başladı",
  "basladi",
  "açıldı",
  "acildi",
  "düzenlendi",
  "duzenlendi",
  "gerçekleşti",
  "gerceklesti",
  "türkiye",
  "turkiye",
  "kültür",
  "kultur",
  "sanat",
]);

export function tokenizeHeadline(title: string): Set<string> {
  if (!title) return new Set();

  const normalized = title
    .replace(/İ/g, "i")
    .replace(/I/g, "ı")
    .toLocaleLowerCase("tr-TR")
    .replace(/['’"“”‘`]/g, " ")
    .replace(/[^\p{L}\p{N}\s]/gu, " ");

  const tokens = normalized
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !TR_STOPWORDS.has(t));

  return new Set(tokens);
}

export function headlineSimilarity(a: string, b: string): number {
  const setA = tokenizeHeadline(a);
  const setB = tokenizeHeadline(b);

  if (setA.size === 0 || setB.size === 0) return 0;

  let intersection = 0;
  for (const token of setA) {
    if (setB.has(token)) {
      intersection += 1;
    }
  }

  if (intersection === 0) return 0;

  const union = setA.size + setB.size - intersection;
  const jaccard = intersection / union;
  const containment = intersection / Math.min(setA.size, setB.size);

  // Blend Jaccard and containment so shorter vs fuller syndicate headlines match cleanly
  return jaccard * 0.45 + containment * 0.55;
}

export type ClusterableDiscoveryItem = {
  id: string;
  title: string;
  source_name?: string | null;
  confidence?: number | null;
  discovered_at: string;
};

export type DiscoveryCluster<T extends ClusterableDiscoveryItem> = {
  primary: T;
  duplicates: T[];
};

function itemPriorityScore(item: ClusterableDiscoveryItem): number {
  const conf = typeof item.confidence === "number" ? item.confidence : 0.7;
  const hasSpecificSource =
    item.source_name && !/google/i.test(item.source_name) ? 0.1 : 0;
  const ts = Date.parse(item.discovered_at) || 0;
  return conf + hasSpecificSource + (ts % 1_000_000) / 1e10;
}

/**
 * Groups syndicate/near-duplicate headlines within the current page list
 * so editors see one primary card with an expandable "+N benzer kaynak" badge.
 */
export function clusterDiscoveryItems<T extends ClusterableDiscoveryItem>(
  items: T[],
  threshold = 0.54
): Array<DiscoveryCluster<T>> {
  if (items.length <= 1) {
    return items.map((item) => ({ primary: item, duplicates: [] }));
  }

  const visited = new Set<string>();
  const clusters: Array<DiscoveryCluster<T>> = [];

  for (let i = 0; i < items.length; i += 1) {
    const anchor = items[i];
    if (visited.has(anchor.id)) continue;
    visited.add(anchor.id);

    const group: T[] = [anchor];

    for (let j = i + 1; j < items.length; j += 1) {
      const candidate = items[j];
      if (visited.has(candidate.id)) continue;

      if (headlineSimilarity(anchor.title, candidate.title) >= threshold) {
        visited.add(candidate.id);
        group.push(candidate);
      }
    }

    if (group.length === 1) {
      clusters.push({ primary: anchor, duplicates: [] });
      continue;
    }

    // Pick highest priority item as primary
    const sorted = [...group].sort(
      (a, b) => itemPriorityScore(b) - itemPriorityScore(a)
    );
    clusters.push({
      primary: sorted[0],
      duplicates: sorted.slice(1),
    });
  }

  return clusters;
}
