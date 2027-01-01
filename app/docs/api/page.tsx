import Link from "next/link";
import { absoluteUrl } from "@/lib/agents/site";

export const metadata = {
  title: "API Documentation",
  description: "Public API documentation for Seni de Bekleriz.",
};

export default function ApiDocsPage() {
  const openApiUrl = absoluteUrl("/.well-known/openapi.json");
  const catalogUrl = absoluteUrl("/.well-known/api-catalog");

  return (
    <div className="container mx-auto max-w-3xl px-4 py-12">
      <p className="text-sm font-semibold uppercase tracking-wider text-primary">
        Agent &amp; Developer API
      </p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight">
        Public API Documentation
      </h1>
      <p className="mt-4 text-muted-foreground">
        Read-only endpoints for discovering Turkish cultural news, live events,
        and 81-province city agendas. Machine discovery via{" "}
        <a href={catalogUrl} className="text-primary underline">
          API catalog
        </a>{" "}
        and{" "}
        <a href={openApiUrl} className="text-primary underline">
          OpenAPI
        </a>
        .
      </p>

      <section id="search" className="mt-10 scroll-mt-24">
        <h2 className="text-xl font-semibold">GET /api/search</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Search cities, cultural news, events, and travel guides. Requires{" "}
          <code>q</code> (min. 2 characters).
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-muted p-4 text-sm">
          {`GET /api/search?q=tiyatro`}
        </pre>
      </section>

      <section id="mcp" className="mt-10 scroll-mt-24">
        <h2 className="text-xl font-semibold">GET / POST /api/mcp</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          MCP endpoint exposing <code>search</code>, <code>list_cities</code>,{" "}
          <code>list_latest_news</code>, and <code>list_upcoming_events</code>{" "}
          tools.
        </p>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-muted p-4 text-sm">
          {`POST /api/mcp
{ "jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": { "name": "list_upcoming_events", "arguments": { "city": "istanbul", "limit": 10 } } }`}
        </pre>
      </section>

      <section id="health" className="mt-10 scroll-mt-24">
        <h2 className="text-xl font-semibold">GET /api/health</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Health check — returns <code>{`{ "status": "ok" }`}</code>.
        </p>
      </section>

      <section className="mt-10 rounded-xl border bg-muted/30 p-6">
        <h2 className="text-lg font-semibold">Agent discovery</h2>
        <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li>
            <Link href="/.well-known/api-catalog" className="text-primary hover:underline">
              /.well-known/api-catalog
            </Link>
          </li>
          <li>
            <Link href="/.well-known/agent-skills/index.json" className="text-primary hover:underline">
              /.well-known/agent-skills/index.json
            </Link>
          </li>
          <li>
            <Link href="/auth.md" className="text-primary hover:underline">
              /auth.md
            </Link>
          </li>
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          Request any public page with{" "}
          <code>Accept: text/markdown</code> for a markdown representation.
        </p>
      </section>
    </div>
  );
}
