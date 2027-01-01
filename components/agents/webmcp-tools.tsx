"use client";

import { useEffect } from "react";

type WebMcpTool = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  execute: (
    input: Record<string, unknown>,
    signal?: AbortSignal
  ) => Promise<unknown>;
};

type ModelContext = {
  registerTool: (tool: WebMcpTool) => () => void;
};

function getModelContext(): ModelContext | undefined {
  return (navigator as Navigator & { modelContext?: ModelContext })
    .modelContext;
}

async function fetchJson(url: string, signal?: AbortSignal) {
  const res = await fetch(url, { signal, headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

async function callMcpTool(
  name: string,
  args: Record<string, unknown>,
  signal?: AbortSignal
) {
  const res = await fetch("/api/mcp", {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: Date.now(),
      method: "tools/call",
      params: { name, arguments: args },
    }),
  });
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  const payload = await res.json();
  if (payload?.error) {
    throw new Error(payload.error.message || "MCP tool error");
  }
  const text = payload?.result?.content?.[0]?.text;
  return typeof text === "string" ? JSON.parse(text) : payload?.result;
}

export function WebMcpTools() {
  useEffect(() => {
    const modelContext = getModelContext();
    if (!modelContext?.registerTool) return;

    const unregisterSearch = modelContext.registerTool({
      name: "search_cultural_content",
      description:
        "Search Turkish cities, cultural news, events, and travel guides.",
      inputSchema: {
        type: "object",
        properties: {
          q: { type: "string", minLength: 2, description: "Search query" },
        },
        required: ["q"],
      },
      execute: async (input, signal) => {
        const q = String(input.q ?? "");
        return fetchJson(`/api/search?q=${encodeURIComponent(q)}`, signal);
      },
    });

    const unregisterCities = modelContext.registerTool({
      name: "list_cities",
      description:
        "List active Turkish cities with their cultural agenda URLs.",
      inputSchema: {
        type: "object",
        properties: {
          limit: { type: "integer", minimum: 1, maximum: 81 },
        },
      },
      execute: async (input, signal) => {
        return callMcpTool("list_cities", input, signal);
      },
    });

    const unregisterNews = modelContext.registerTool({
      name: "list_latest_news",
      description: "List latest published cultural and arts news items.",
      inputSchema: {
        type: "object",
        properties: {
          category: { type: "string" },
          limit: { type: "integer", minimum: 1, maximum: 30 },
        },
      },
      execute: async (input, signal) => {
        return callMcpTool("list_latest_news", input, signal);
      },
    });

    const unregisterEvents = modelContext.registerTool({
      name: "list_upcoming_events",
      description:
        "List upcoming published cultural events with optional city and free filters.",
      inputSchema: {
        type: "object",
        properties: {
          city: { type: "string" },
          is_free: { type: "boolean" },
          limit: { type: "integer", minimum: 1, maximum: 30 },
        },
      },
      execute: async (input, signal) => {
        return callMcpTool("list_upcoming_events", input, signal);
      },
    });

    const unregisterNavigate = modelContext.registerTool({
      name: "get_site_paths",
      description:
        "Return canonical URLs for key sections of Seni de Bekleriz.",
      inputSchema: {
        type: "object",
        properties: {
          section: {
            type: "string",
            enum: ["home", "cities", "news", "events", "blog", "api-docs"],
          },
        },
        required: ["section"],
      },
      execute: async (input) => {
        const paths: Record<string, string> = {
          home: "/",
          cities: "/sehirler",
          news: "/haberler",
          events: "/etkinlikler",
          blog: "/blog",
          "api-docs": "/docs/api",
        };
        const section = String(input.section);
        const path = paths[section];
        if (!path) throw new Error("Unknown section");
        return { url: `${window.location.origin}${path}`, path };
      },
    });

    return () => {
      unregisterSearch();
      unregisterCities();
      unregisterNews();
      unregisterEvents();
      unregisterNavigate();
    };
  }, []);

  return null;
}
