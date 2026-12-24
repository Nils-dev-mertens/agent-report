import type { Session } from "../storage/index.ts";

export interface ServerHandle {
  port: number;
  close: () => Promise<void>;
}

export interface StartServerOptions {
  session: Session;
  port?: number;
}

/**
 * Start a localhost-only HTTP server that serves the report.
 *
 * Security:
 * - Binds to 127.0.0.1 only (never 0.0.0.0).
 * - Requires an unguessable session token in the query string.
 * - No directory listing, no CORS, no remote content.
 */
export async function startServer(options: StartServerOptions): Promise<ServerHandle> {
  const { session } = options;

  const server = Bun.serve({
    hostname: "127.0.0.1", // localhost only — never expose to the network
    port: options.port ?? 0, // 0 = random available port
    async fetch(req) {
      const url = new URL(req.url);
      const token = url.searchParams.get("token");

      // Reject requests without a valid session token.
      if (token !== session.token) {
        return new Response("Forbidden", { status: 403 });
      }

      // Serve the report HTML at the root.
      if (url.pathname === "/" || url.pathname === "/index.html") {
        return new Response(session.html, {
          headers: {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            // Prevent any remote content from loading.
            "Content-Security-Policy":
              "default-src 'self' 'unsafe-inline' data:; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'none'",
            "X-Content-Type-Options": "nosniff",
            "X-Frame-Options": "DENY",
          },
        });
      }

      // Serve the raw report JSON (useful for debugging).
      if (url.pathname === "/report.json") {
        return new Response(JSON.stringify(session.report, null, 2), {
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response("Not Found", { status: 404 });
    },
  });

  return {
    port: server.port ?? 0,
    close: async () => {
      server.stop();
    },
  };
}
