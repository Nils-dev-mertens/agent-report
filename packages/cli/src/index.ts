#!/usr/bin/env bun
/**
 * agent-report — local-first CLI that turns validated, structured output
 * from coding agents into consistent HTML reports and print-ready PDFs.
 *
 * Usage:
 *   agent-report < report.json              Render from stdin
 *   agent-report report.json                Render from file
 *   agent-report report.json --out ./out    Preserve output to directory
 *   agent-report report.json --pdf r.pdf    Export PDF
 *   agent-report --schema                   Print JSON Schema
 *   agent-report --prompt                   Print agent instructions
 *   agent-report mcp                        Start MCP adapter
 */
import { parseArgs } from "util";
import { handleRender } from "./commands/render.ts";
import { handleSchema } from "./commands/schema.ts";
import { handlePrompt } from "./commands/prompt.ts";
// handleMcp is imported lazily below to avoid loading the MCP SDK at startup.

const USAGE = `agent-report — render coding-agent output as HTML reports and PDFs

Usage:
  agent-report [file] [options]     Render a report from a file or stdin
  agent-report --schema             Print the versioned JSON Schema
  agent-report --prompt             Print compact agent instructions
  agent-report mcp                  Start the MCP adapter (render_report tool)

Options:
  --out <dir>       Preserve output to a directory (default: temporary)
  --pdf <file>      Export to PDF using an installed browser
  --no-open         Do not open the browser after rendering
  --port <number>   Port for the local server (default: random)
  --help            Show this help
  --version         Show version

Examples:
  agent-report < report.json
  agent-report report.json --out ./report-output
  agent-report report.json --pdf report.pdf
  some-agent --output json | agent-report
`;

async function main() {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      schema: { type: "boolean", default: false },
      prompt: { type: "boolean", default: false },
      out: { type: "string" },
      pdf: { type: "string" },
      "no-open": { type: "boolean", default: false },
      port: { type: "string" },
      help: { type: "boolean", default: false },
      version: { type: "boolean", default: false },
    },
    allowPositionals: true,
    strict: false,
  });

  if (values.help) {
    console.log(USAGE);
    process.exit(0);
  }

  if (values.version) {
    console.log("0.1.0");
    process.exit(0);
  }

  if (values.schema) {
    await handleSchema();
    return;
  }

  if (values.prompt) {
    await handlePrompt();
    return;
  }

  const subcommand = positionals[0];
  if (subcommand === "mcp") {
    const { handleMcp } = await import("./commands/mcp.ts");
    await handleMcp();
    return;
  }

  // Default: one-shot render from file (positionals[0]) or stdin.
  await handleRender({
    file: subcommand,
    out: typeof values.out === "string" ? values.out : undefined,
    pdf: typeof values.pdf === "string" ? values.pdf : undefined,
    open: !values["no-open"],
    port: typeof values.port === "string" ? parseInt(values.port, 10) : undefined,
  });
}

main().catch((err) => {
  console.error("agent-report: fatal error");
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
