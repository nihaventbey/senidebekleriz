import { NextRequest } from "next/server";
import { absoluteUrl } from "@/lib/agents/site";
import { jsonResponse } from "@/lib/agents/http";
import { createClient } from "@/lib/supabase/server";
import { parseCoverImage } from "@/lib/media/cover-position";

export const runtime = "nodejs";

const TOOLS = [
  {
    name: "search",
    description:
      "Search Turkish cities and cultural places (museums, historic sites, art venues).",
    inputSchema: {
      type: "object",
      properties: {
        q: { type: "string", minLength: 2, description: "Search query" },
      },
      required: ["q"],
    },
  },
  {
    name: "list_places",
    description: "List cultural places with optional city and category filters.",
    inputSchema: {
      type: "object",
      properties: {
        city: { type: "string", description: "City slug, e.g. istanbul" },
        category: {
          type: "string",
          description: "Category slug: muzeler, tarihi-yer, sanat-mekanlari, parklar",
        },
        page: { type: "integer", minimum: 1 },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
    },
  },
  {
    name: "list_latest_news",
    description:
      "List latest published cultural and arts news items for social media and content workflows.",
    inputSchema: {
      type: "object",
      properties: {
        category: { type: "string", description: "Optional news category filter" },
        limit: { type: "integer", minimum: 1, maximum: 30 },
      },
    },
  },
  {
    name: "list_upcoming_events",
    description:
      "List upcoming published cultural events (theatre, concert, exhibition, festival) with optional city and free filters.",
    inputSchema: {
      type: "object",
      properties: {
        city: { type: "string", description: "Optional city slug, e.g. istanbul" },
        is_free: { type: "boolean", description: "Filter only free events" },
        limit: { type: "integer", minimum: 1, maximum: 30 },
      },
    },
  },
];

async function callTool(
  name: string,
  args: Record<string, unknown>,
  origin: string
) {
  if (name === "search") {
    const q = String(args.q ?? "");
    const res = await fetch(
      `${origin}/api/search?q=${encodeURIComponent(q)}`,
      { headers: { Accept: "application/json" } }
    );
    return res.json();
  }

  if (name === "list_places") {
    const params = new URLSearchParams();
    if (args.city) params.set("city", String(args.city));
    if (args.category) params.set("category", String(args.category));
    if (args.page) params.set("page", String(args.page));
    if (args.limit) params.set("limit", String(args.limit));
    const res = await fetch(`${origin}/api/places?${params}`, {
      headers: { Accept: "application/json" },
    });
    return res.json();
  }

  if (name === "list_latest_news") {
    const supabase = await createClient();
    const limit = Math.min(30, Math.max(1, Number(args.limit ?? 10) || 10));
    let query = supabase
      .from("cultural_news")
      .select("id, title, slug, summary, category, city_slug, cover_image, published_at")
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .limit(limit);
    if (args.category) {
      query = query.eq("category", String(args.category));
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map((row) => ({
      ...row,
      cover_image: row.cover_image ? parseCoverImage(row.cover_image).src : null,
      url: absoluteUrl(`/haber/${row.slug}`),
    }));
  }

  if (name === "list_upcoming_events") {
    const supabase = await createClient();
    const limit = Math.min(30, Math.max(1, Number(args.limit ?? 10) || 10));
    let query = supabase
      .from("cultural_events")
      .select(
        "id, title, slug, event_type, city_slug, venue_name, starts_at, is_free, cover_image"
      )
      .eq("status", "published")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at", { ascending: true })
      .limit(limit);
    if (args.city) {
      query = query.eq("city_slug", String(args.city));
    }
    if (args.is_free === true) {
      query = query.eq("is_free", true);
    }
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data || []).map((row) => ({
      id: row.id,
      title: row.title,
      slug: row.slug,
      category: row.event_type,
      city_slug: row.city_slug,
      venue_name: row.venue_name,
      starts_at: row.starts_at,
      is_free: row.is_free,
      cover_image: row.cover_image ? parseCoverImage(row.cover_image).src : null,
      url: absoluteUrl(`/etkinlik/${row.slug}`),
    }));
  }

  throw new Error(`Unknown tool: ${name}`);
}

export async function GET() {
  return jsonResponse({
    protocol: "mcp",
    transport: "streamable-http",
    server: "senidebekleriz",
    tools: TOOLS,
    documentation: absoluteUrl("/docs/api"),
  });
}

export async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const body = await request.json().catch(() => null);

  if (!body || typeof body !== "object") {
    return jsonResponse({ error: "Invalid JSON-RPC request" }, { status: 400 });
  }

  const { jsonrpc, id, method, params } = body as {
    jsonrpc?: string;
    id?: string | number;
    method?: string;
    params?: Record<string, unknown>;
  };

  if (method === "tools/list") {
    return jsonResponse({
      jsonrpc: jsonrpc || "2.0",
      id: id ?? null,
      result: { tools: TOOLS },
    });
  }

  if (method === "tools/call") {
    const name = String(params?.name ?? "");
    const args = (params?.arguments as Record<string, unknown>) || {};
    try {
      const result = await callTool(name, args, origin);
      return jsonResponse({
        jsonrpc: jsonrpc || "2.0",
        id: id ?? null,
        result: { content: [{ type: "text", text: JSON.stringify(result) }] },
      });
    } catch (error) {
      return jsonResponse({
        jsonrpc: jsonrpc || "2.0",
        id: id ?? null,
        error: {
          code: -32601,
          message: error instanceof Error ? error.message : "Tool error",
        },
      });
    }
  }

  return jsonResponse({
    jsonrpc: jsonrpc || "2.0",
    id: id ?? null,
    error: { code: -32601, message: "Method not found" },
  });
}
