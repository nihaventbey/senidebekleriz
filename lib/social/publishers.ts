import "server-only";
import type { SocialPostRecord } from "@/lib/social/brand-kit";

export type PublishingCapabilities = {
  postizConfigured: boolean;
  metaInstagramConfigured: boolean;
  anyConfigured: boolean;
};

export type PublishResult = {
  ok: boolean;
  provider?: "postiz" | "meta_instagram";
  externalPostId?: string;
  error?: string;
};

export function getPublishingCapabilities(): PublishingCapabilities {
  const postizConfigured = Boolean(
    process.env.POSTIZ_API_KEY?.trim() && process.env.POSTIZ_API_URL?.trim()
  );
  const metaInstagramConfigured = Boolean(
    process.env.META_PAGE_ACCESS_TOKEN?.trim() &&
      process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID?.trim()
  );
  return {
    postizConfigured,
    metaInstagramConfigured,
    anyConfigured: postizConfigured || metaInstagramConfigured,
  };
}

async function publishViaPostiz(post: SocialPostRecord): Promise<PublishResult> {
  const apiUrl = (process.env.POSTIZ_API_URL || "").replace(/\/+$/, "");
  const apiKey = (process.env.POSTIZ_API_KEY || "").trim();

  const textBody = [post.caption, post.hashtags.join(" ")].filter(Boolean).join("\n\n").trim();
  const images = (post.media_urls || []).filter((u) => /^https?:\/\//i.test(u));

  const res = await fetch(`${apiUrl}/public/v1/posts`, {
    method: "POST",
    headers: {
      Authorization: apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      type: "now",
      shortLink: false,
      tags: [],
      posts: [
        {
          value: [
            {
              content: textBody,
              image: images.map((url) => ({ path: url })),
            },
          ],
          settings: {
            __type:
              post.platform === "x"
                ? "x"
                : post.platform === "youtube"
                  ? "youtube"
                  : "instagram",
          },
        },
      ],
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    return {
      ok: false,
      provider: "postiz",
      error: `Postiz hatası (${res.status}): ${errText.slice(0, 200)}`,
    };
  }

  const data = (await res.json().catch(() => ({}))) as { id?: string; postId?: string };
  return {
    ok: true,
    provider: "postiz",
    externalPostId: data.id || data.postId || undefined,
  };
}

async function publishViaMetaInstagram(post: SocialPostRecord): Promise<PublishResult> {
  const accessToken = (process.env.META_PAGE_ACCESS_TOKEN || "").trim();
  const igUserId = (process.env.INSTAGRAM_BUSINESS_ACCOUNT_ID || "").trim();
  const mediaUrl = (post.media_urls || []).find((u) => /^https?:\/\//i.test(u));

  if (!mediaUrl) {
    return {
      ok: false,
      provider: "meta_instagram",
      error: "Instagram yayını için Storage'da kayıtlı en az bir görsel/video URL gerekli.",
    };
  }

  const isVideo = /\.(mp4|mov)(\?|$)/i.test(mediaUrl);
  const caption = [post.caption, post.hashtags.join(" ")].filter(Boolean).join("\n\n").trim();

  const createParams = new URLSearchParams({
    access_token: accessToken,
    caption,
    ...(isVideo
      ? { media_type: "REELS", video_url: mediaUrl, share_to_feed: "true" }
      : { image_url: mediaUrl }),
  });

  const createRes = await fetch(
    `https://graph.facebook.com/v22.0/${encodeURIComponent(igUserId)}/media`,
    {
      method: "POST",
      body: createParams,
      signal: AbortSignal.timeout(20000),
    }
  );
  const createJson = (await createRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };

  if (!createRes.ok || !createJson.id) {
    return {
      ok: false,
      provider: "meta_instagram",
      error: createJson.error?.message || `Instagram konteyner oluşturulamadı (${createRes.status})`,
    };
  }

  const creationId = createJson.id;

  // Poll processing status briefly before publishing
  let finished = !isVideo;
  for (let attempt = 0; attempt < 6; attempt++) {
    const statusRes = await fetch(
      `https://graph.facebook.com/v22.0/${encodeURIComponent(creationId)}?fields=status_code&access_token=${encodeURIComponent(accessToken)}`,
      { signal: AbortSignal.timeout(10000) }
    );
    const statusJson = (await statusRes.json().catch(() => ({}))) as {
      status_code?: string;
    };
    if (statusJson.status_code === "FINISHED") {
      finished = true;
      break;
    }
    if (statusJson.status_code === "ERROR" || statusJson.status_code === "EXPIRED") {
      return {
        ok: false,
        provider: "meta_instagram",
        error: `Instagram medya işleme hatası: ${statusJson.status_code}`,
      };
    }
    await new Promise((r) => setTimeout(r, 2500));
  }

  if (!finished) {
    return {
      ok: false,
      provider: "meta_instagram",
      error: "Instagram video işleme süresi aşıldı, tekrar deneyin.",
    };
  }

  const publishParams = new URLSearchParams({
    creation_id: creationId,
    access_token: accessToken,
  });

  const pubRes = await fetch(
    `https://graph.facebook.com/v22.0/${encodeURIComponent(igUserId)}/media_publish`,
    {
      method: "POST",
      body: publishParams,
      signal: AbortSignal.timeout(20000),
    }
  );
  const pubJson = (await pubRes.json().catch(() => ({}))) as {
    id?: string;
    error?: { message?: string };
  };

  if (!pubRes.ok || !pubJson.id) {
    return {
      ok: false,
      provider: "meta_instagram",
      error: pubJson.error?.message || `Instagram yayınlama başarısız (${pubRes.status})`,
    };
  }

  return {
    ok: true,
    provider: "meta_instagram",
    externalPostId: pubJson.id,
  };
}

export async function publishSocialPost(post: SocialPostRecord): Promise<PublishResult> {
  const caps = getPublishingCapabilities();

  if (caps.postizConfigured) {
    return publishViaPostiz(post);
  }

  if (post.platform === "instagram" && caps.metaInstagramConfigured) {
    return publishViaMetaInstagram(post);
  }

  return {
    ok: false,
    error:
      "Otomatik yayınlayıcı yapılandırılmadı (POSTIZ_API_KEY veya META_PAGE_ACCESS_TOKEN ekleyin).",
  };
}
