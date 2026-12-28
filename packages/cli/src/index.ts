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
 *   agent-report --new-component <name>     Scaffold a custom component
 *   agent-report report.json --components <dir>   Render with custom components
 *   agent-report mcp                        Start MCP adapter
 */
import { parseArgs } from "util";
import { handleRender } from "./commands/render.ts";
import { handleSchema } from "./commands/schema.ts";
import { handlePrompt } from "./commands/prompt.ts";
import { handleNewComponent } from "./commands/new-component.ts";
import { loadCustomComponents } from "./components-loader.ts";
import { getVersion } from "./version.ts";
import { listCustomComponents } from "@agent-report/renderer/custom";
// handleMcp is imported lazily below to avoid loading the MCP SDK at startup.

const USAGE = `agent-report — render coding-agent output as HTML reports and PDFs

Usage:
  agent-report [file] [options]     Render a report from a file or stdin
  agent-report --schema             Print the versioned JSON Schema
  agent-report --prompt             Print compact agent instructions
  agent-report --new-component <name> [dir]  Scaffold a local custom component
  agent-report mcp                  Start the MCP adapter (render_report tool)

Options:
  --out <dir>       Preserve output to a directory (default: temporary)
  --pdf <file>      Export to PDF using an installed browser
  --no-open         Do not open the browser after rendering
  --port <number>   Port for the local server (default: random)
  --components <dir>  Load custom components from a directory (repeatable)
  --theme <name|file> Theme: light (default), dark, auto, or a JSON theme file
  --css <file>      Extra CSS appended after the compiled stylesheet
  --help            Show this help
  --version         Show version

Examples:
  agent-report < report.json
  agent-report report.json --out ./report-output
  agent-report report.json --pdf report.pdf
  agent-report --new-component changelog
  agent-report report.json --components ./agent-report/components
  agent-report report.json --theme dark
  agent-report report.json --theme ./theme.json --css ./brand.css
  some-agent --output json | agent-report
`;

/** Load custom components or exit with a readable error. */
async function loadComponentsOrExit(dirs: string[]): Promise<void> {
  if (dirs.length === 0) return;
  try {
    await loadCustomComponents(dirs);
  } catch (err) {
    console.error("agent-report: failed to load custom components");
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }
}

async function main() {
  const { values, positionals } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      schema: { type: "boolean", default: false },
      prompt: { type: "boolean", default: false },
      "new-component": { type: "string" },
      components: { type: "string", multiple: true },
      theme: { type: "string" },
      css: { type: "string" },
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
    console.log(await getVersion());
    process.exit(0);
  }

  if (typeof values["new-component"] === "string") {
    const result = await handleNewComponent({
      name: values["new-component"],
      dir: positionals[0],
    });
    console.error(`agent-report: created custom component "${result.type}"`);
    console.error(`  module: ${result.file}`);
    console.error(`  guide:  ${result.promptFile}`);
    console.error("");
    console.error("Next steps:");
    console.error(`  1. Edit ${result.file} — define the schema fields and render function.`);
    console.error(`  2. Render with: agent-report report.json --components ${result.dir}`);
    console.error(`  3. Point your agent at ${result.promptFile} so it follows the component rules.`);
    return;
  }

  const componentDirs = (values.components ?? []).filter(
    (d): d is string => typeof d === "string"
  );

  if (values.schema) {
    await loadComponentsOrExit(componentDirs);
    await handleSchema(listCustomComponents().map((m) => m.schema));
    return;
  }

  if (values.prompt) {
    await loadComponentsOrExit(componentDirs);
    await handlePrompt(listCustomComponents());
    return;
  }

  const subcommand = positionals[0];
  if (subcommand === "mcp") {
    const { handleMcp } = await import("./commands/mcp.ts");
    await handleMcp();
    return;
  }

  // Default: one-shot render from file (positionals[0]) or stdin.
  await loadComponentsOrExit(componentDirs);
  await handleRender({
    file: subcommand,
    out: typeof values.out === "string" ? values.out : undefined,
    pdf: typeof values.pdf === "string" ? values.pdf : undefined,
    open: !values["no-open"],
    port: typeof values.port === "string" ? parseInt(values.port, 10) : undefined,
    theme: typeof values.theme === "string" ? values.theme : undefined,
    css: typeof values.css === "string" ? values.css : undefined,
    componentDirs,
  });
}

main().catch((err) => {
  console.error("agent-report: fatal error");
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
