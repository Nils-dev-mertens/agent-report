import type { APIRoute } from "astro";
import { exampleReports } from "@agent-report/protocol";
import { renderReportToHtml } from "../lib/render.ts";

/**
 * Dev preview, served as a raw response instead of through an Astro page:
 * the renderer returns a complete document, which a page would nest inside
 * Astro's own shell. This is the same code path the CLI uses, so the preview
 * cannot disagree with production output.
 *
 * Run `bun run dev` in this package and open `/preview`.
 */
export const GET: APIRoute = async () => {
  const report = exampleReports["test-failure-summary"]!;
  const html = await renderReportToHtml(report, { theme: "auto" });
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
};
