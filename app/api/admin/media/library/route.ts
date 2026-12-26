import { NextRequest, NextResponse } from "next/server";
import { getAdminUser, unauthorizedResponse } from "@/lib/auth/admin";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { MEDIA_BUCKET } from "@/lib/storage/upload-image-from-url";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ALLOWED_FOLDERS = [
  "news",
  "events",
  "articles",
  "columns",
  "uploads",
  "cities",
  "authors",
  "places",
] as const;

type AllowedFolder = (typeof ALLOWED_FOLDERS)[number];

const IMAGE_EXT_REGEX = /\.(webp|jpe?g|png|avif|gif)$/i;

type MediaLibraryItem = {
  name: string;
  path: string;
  folder: string;
  url: string;
  updatedAt: string;
  size: number;
};

function getPublicUrl(path: string): string {
  const baseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").replace(/\/+$/, "");
  return `${baseUrl}/storage/v1/object/public/${MEDIA_BUCKET}/${path}`;
}

async function listFolderRecursive(
  rootFolder: string,
  maxItemsPerRoot = 100
): Promise<MediaLibraryItem[]> {
  const results: MediaLibraryItem[] = [];
  const { data: level1, error } = await supabaseAdmin.storage
    .from(MEDIA_BUCKET)
    .list(rootFolder, {
      limit: 100,
      sortBy: { column: "updated_at", order: "desc" },
    });

  if (error || !level1) return results;

  const subfolders: string[] = [];

  for (const entry of level1) {
    if (!entry.name || entry.name.startsWith(".")) continue;
    const isFolder = entry.id === null || !entry.metadata?.mimetype;
    if (isFolder && !IMAGE_EXT_REGEX.test(entry.name)) {
      subfolders.push(`${rootFolder}/${entry.name}`);
      continue;
    }
    if (!IMAGE_EXT_REGEX.test(entry.name)) continue;

    const fullPath = `${rootFolder}/${entry.name}`;
    results.push({
      name: entry.name,
      path: fullPath,
      folder: rootFolder,
      url: getPublicUrl(fullPath),
      updatedAt: String(entry.updated_at || entry.created_at || ""),
      size: Number(entry.metadata?.size || 0),
    });
  }

  // Traverse 1 nested subfolder level (e.g. articles/<slug>/file.webp) in small parallel batches
  const limitedSubfolders = subfolders.slice(0, 24);
  const subResults = await Promise.all(
    limitedSubfolders.map(async (subPath) => {
      const { data: nested } = await supabaseAdmin.storage
        .from(MEDIA_BUCKET)
        .list(subPath, {
          limit: 20,
          sortBy: { column: "updated_at", order: "desc" },
        });
      const found: MediaLibraryItem[] = [];
      for (const entry of nested || []) {
        if (!entry.name || !IMAGE_EXT_REGEX.test(entry.name)) continue;
        const fullPath = `${subPath}/${entry.name}`;
        found.push({
          name: entry.name,
          path: fullPath,
          folder: rootFolder,
          url: getPublicUrl(fullPath),
          updatedAt: String(entry.updated_at || entry.created_at || ""),
          size: Number(entry.metadata?.size || 0),
        });
      }
      return found;
    })
  );

  for (const group of subResults) {
    results.push(...group);
  }

  results.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return results.slice(0, maxItemsPerRoot);
}

export async function GET(request: NextRequest) {
  const user = await getAdminUser();
  if (!user) return unauthorizedResponse();

  try {
    const folderParam = (request.nextUrl.searchParams.get("folder") || "all")
      .trim()
      .toLowerCase();
    const q = (request.nextUrl.searchParams.get("q") || "")
      .trim()
      .toLocaleLowerCase("tr-TR");
    const limitParam = parseInt(
      request.nextUrl.searchParams.get("limit") || "60",
      10
    );
    const limit = Math.min(120, Math.max(12, Number.isFinite(limitParam) ? limitParam : 60));

    const targetFolders: readonly string[] =
      folderParam !== "all" && ALLOWED_FOLDERS.includes(folderParam as AllowedFolder)
        ? [folderParam]
        : ALLOWED_FOLDERS;

    const grouped = await Promise.all(
      targetFolders.map((folder) =>
        listFolderRecursive(folder, targetFolders.length === 1 ? 120 : 40)
      )
    );

    let items = grouped.flat();
    if (q) {
      items = items.filter(
        (item) =>
          item.name.toLocaleLowerCase("tr-TR").includes(q) ||
          item.path.toLocaleLowerCase("tr-TR").includes(q)
      );
    }

    items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return NextResponse.json({
      items: items.slice(0, limit),
      total: items.length,
    });
  } catch (err) {
    console.error("GET /api/admin/media/library error:", err);
    return NextResponse.json(
      { error: "Medya kütüphanesi yüklenemedi" },
      { status: 500 }
    );
  }
}
