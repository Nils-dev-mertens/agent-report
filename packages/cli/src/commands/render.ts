import { validateReport } from "@agent-report/protocol";
import { listCustomComponents } from "@agent-report/renderer/custom";
import { readInput } from "../input/index.ts";
import { createSession } from "../storage/index.ts";
import { startServer } from "../server/index.ts";
import { exportPdf } from "../pdf/index.ts";
import { loadCss, loadTheme, type ThemeSelection } from "../theme-loader.ts";
import { renderReportToHtml } from "@agent-report/renderer";

export interface RenderOptions {
  /** Input file path. If omitted, reads from stdin. */
  file?: string;
  /** Directory to preserve output. If omitted, uses a temp dir. */
  out?: string;
  /** PDF output path. */
  pdf?: string;
  /** Whether to open the browser. */
  open: boolean;
  /** Preferred port for the local server. */
  port?: number;
  /** Built-in theme name or path to a JSON theme file. */
  theme?: string;
  /** Path to a CSS file appended after the compiled stylesheet. */
  css?: string;
}

/**
 * One-shot render: read input → validate → render → serve → optionally PDF.
 */
export async function handleRender(options: RenderOptions): Promise<void> {
  // 1. Read input from file or stdin.
  const rawInput = await readInput(options.file);

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawInput);
  } catch (err) {
    console.error("agent-report: invalid JSON input");
    console.error(err instanceof Error ? err.message : String(err));
    console.error("\nHint: pipe a complete JSON report, e.g. `agent-report < report.json`");
    console.error("Use `agent-report --schema` to see the expected structure.");
    process.exit(1);
  }

  // 2. Validate against the protocol, including any registered custom components.
  const customSchemas = listCustomComponents().map((m) => m.schema);
  const result = validateReport(parsed, { customSchemas });
  if (!result.success) {
    console.error("agent-report: report validation failed\n");
    for (const error of result.errors) {
      console.error(`  ✗ ${error.path}`);
      console.error(`    Expected: ${error.expected}`);
      console.error(`    Received: ${error.received}`);
      console.error(`    ${error.guidance}\n`);
    }
    console.error("Use `agent-report --prompt` for component rules and examples.");
    process.exit(1);
  }

  const report = result.data;

  // 3. Resolve styling, then render to HTML.
  let theme: ThemeSelection;
  let css: string | undefined;
  try {
    theme = await loadTheme(options.theme);
    css = await loadCss(options.css);
  } catch (err) {
    console.error("agent-report: styling error");
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  let html: string;
  try {
    html = await renderReportToHtml(report, { theme, css });
  } catch (err) {
    console.error("agent-report: renderer error");
    console.error(err instanceof Error ? err.message : String(err));
    process.exit(1);
  }

  // 4. Create a session (temp dir or explicit --out).
  const session = await createSession({
    outDir: options.out,
    html,
    report,
  });

  // 5. PDF export if requested.
  if (options.pdf) {
    try {
      await exportPdf({
        html,
        outputPath: options.pdf,
        sessionToken: session.token,
      });
      console.error(`agent-report: PDF written to ${options.pdf}`);
    } catch (err) {
      console.error("agent-report: PDF export failed");
      console.error(err instanceof Error ? err.message : String(err));
      // Don't exit — the HTML report is still available.
    }
  }

  // 6. Start the local server and open the browser.
  const server = await startServer({
    session,
    port: options.port,
  });

  const url = `http://127.0.0.1:${server.port}/?token=${session.token}`;
  console.error(`agent-report: serving report at ${url}`);

  if (options.out) {
    console.error(`agent-report: output preserved at ${session.dir}`);
  } else {
    console.error(`agent-report: temporary session — use --out to preserve`);
  }

  if (options.open) {
    // Open the user's default browser.
    const proc = Bun.spawn(["open", url], {
      stdout: "ignore",
      stderr: "ignore",
    });
    proc.exited.catch(() => {
      // Fallback for Linux.
      Bun.spawn(["xdg-open", url], { stdout: "ignore", stderr: "ignore" });
    });
  }

  // Keep the process alive while the server runs.
  // Cleanup on exit is handled by the session.
  process.on("SIGINT", async () => {
    await session.cleanup();
    process.exit(0);
  });
}
