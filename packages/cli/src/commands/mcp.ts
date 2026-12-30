import { z } from "zod";
import { validateReport } from "@agent-report/protocol";
import { renderReportToHtml } from "@agent-report/renderer";
import { createSession } from "../storage/index.ts";
import { startServer } from "../server/index.ts";
import { getVersion } from "../version.ts";

/**
 * MCP adapter — exposes a `render_report` tool over the Model Context Protocol.
 *
 * The tool validates and renders a report, then returns the local report URL
 * or structured validation errors. File and stdin input remain available
 * without MCP; this is an additional adapter, not a replacement.
 *
 * Usage: agent-report mcp
 */
export async function handleMcp(): Promise<void> {
  // Dynamic imports — MCP SDK is only loaded when this command is used.
  const { McpServer } = await import("@modelcontextprotocol/sdk/server/mcp.js");
  const { StdioServerTransport } = await import("@modelcontextprotocol/sdk/server/stdio.js");

  const server = new McpServer({
    name: "agent-report",
    version: await getVersion(),
  });

  // Track active sessions for cleanup on shutdown.
  const activeSessions: Array<{ cleanup: () => Promise<void> }> = [];

  // The MCP SDK bundles Zod v4 but its zod-compat layer accepts Zod v3 schemas
  // at runtime. We use `as any` to bridge the TypeScript type gap.
  const reportInputSchema = z.object({
    version: z.literal("1.0.0").describe("Protocol version — must be exactly '1.0.0'"),
    title: z.string().min(1).max(500).describe("Report title"),
    subtitle: z.string().optional().describe("Optional markdown subtitle"),
    metadata: z
      .object({
        generator: z.string().optional(),
        generatedAt: z.string().optional(),
        context: z.record(z.string(), z.string()).optional(),
      })
      .optional()
      .describe("Generation metadata"),
    components: z
      .array(z.record(z.string(), z.unknown()))
      .min(1)
      .describe(
        "Array of component objects. Each has a 'type' field: " +
          "text, status, metric, keyValues, table, list, steps, fileChanges, " +
          "code, chart, image, group, section. Prefer typed components over " +
          "markdown in `text`."
      ),
  });

  server.registerTool(
    "render_report",
    {
      title: "Render Report",
      description:
        "Validate and render a coding-agent report as HTML. " +
        "Returns a local URL to view the report, or structured validation errors. " +
        "Use the agent-report protocol v1.0.0 — run `agent-report --prompt` for the full specification. " +
        "Structure belongs in components (`table`, `keyValues`, `steps`, `fileChanges`, `metric`), " +
        "not in markdown inside `text`.",
      inputSchema: { report: reportInputSchema } as any,
      annotations: {
        readOnlyHint: false,
        openWorldHint: false,
      },
    },
    async (args: any) => {
      const rawReport = args?.report;

      // 1. Validate the report against the protocol.
      const result = validateReport(rawReport);

      if (!result.success) {
        return {
          content: [
            {
              type: "text" as const,
              text:
                "Report validation failed. Fix the following errors and try again:\n\n" +
                result.errors
                  .map(
                    (e) =>
                      `  ✗ ${e.path}\n` +
                      `    Expected: ${e.expected}\n` +
                      `    Received: ${e.received}\n` +
                      `    ${e.guidance}`
                  )
                  .join("\n\n") +
                "\n\nRun `agent-report --prompt` for component rules and examples.",
            },
          ],
          isError: true,
        };
      }

      const report = result.data;

      // 2. Render to HTML.
      let html: string;
      try {
        html = await renderReportToHtml(report);
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Renderer error: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
          isError: true,
        };
      }

      // 3. Create a session and start the server.
      try {
        const session = await createSession({ html, report });
        activeSessions.push(session);

        const handle = await startServer({ session });
        const url = `http://127.0.0.1:${handle.port}/?token=${session.token}`;

        return {
          content: [
            {
              type: "text" as const,
              text:
                `Report rendered successfully.\n\n` +
                `View at: ${url}\n\n` +
                `Title: ${report.title}\n` +
                `Components: ${report.components.length}\n` +
                `Session is temporary — it will be cleaned up when the MCP server stops.`,
            },
          ],
        };
      } catch (err) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Failed to start report server: ${err instanceof Error ? err.message : String(err)}`,
            },
          ],
          isError: true,
        };
      }
    }
  );

  // Connect via stdio transport.
  const transport = new StdioServerTransport();
  await server.connect(transport);

  // Clean up sessions on shutdown.
  const cleanup = async () => {
    for (const session of activeSessions) {
      await session.cleanup();
    }
  };

  process.on("SIGINT", async () => {
    await cleanup();
    await server.close();
    process.exit(0);
  });

  process.on("SIGTERM", async () => {
    await cleanup();
    await server.close();
    process.exit(0);
  });

  // Log to stderr (stdout is reserved for MCP protocol messages).
  console.error("agent-report: MCP server running on stdio");
  console.error("agent-report: tool available: render_report");
}
