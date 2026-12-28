import type { Metadata } from "next";
import { SocialMediaStudio } from "@/components/admin/social-studio";
import { isGeminiConfigured } from "@/lib/ai/gemini-client";
import { isElevenLabsConfigured } from "@/lib/social/elevenlabs";
import { getPublishingCapabilities } from "@/lib/social/publishers";
import { listRecentSocialSources, listSocialPostsSafe } from "@/lib/social/sources";

export const metadata: Metadata = {
  title: "Sosyal Medya Stüdyosu",
};

export const dynamic = "force-dynamic";
export const maxDuration = 60;

type Props = {
  searchParams: Promise<{ sourceType?: string; sourceId?: string }>;
};

export default async function AdminSocialMediaPage({ searchParams }: Props) {
  const { sourceType, sourceId } = await searchParams;
  const [postsResult, sources] = await Promise.all([
    listSocialPostsSafe({ limit: 80 }),
    listRecentSocialSources(20),
  ]);
  const publishing = getPublishingCapabilities();

  return (
    <SocialMediaStudio
      initialPosts={postsResult.posts}
      sources={sources}
      migrationPending={postsResult.migrationPending}
      geminiConfigured={isGeminiConfigured()}
      elevenLabsConfigured={isElevenLabsConfigured()}
      publisherConfigured={publishing.anyConfigured}
      publisherLabel={
        publishing.postizConfigured
          ? "Postiz Bağlı"
          : publishing.metaInstagramConfigured
            ? "Meta IG Bağlı"
            : "Anahtar Bekleniyor"
      }
      initialSourceType={sourceType}
      initialSourceId={sourceId}
    />
  );
}
