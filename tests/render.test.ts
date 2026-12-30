import { describe, expect, test } from "bun:test";
import { renderReportToHtml } from "@agent-report/renderer";
import { validateReport, exampleReports } from "@agent-report/protocol";
import multiPageReport from "../fixtures/multi-page-report.json";

describe("renderReportToHtml", () => {
  test("renders a valid report to standalone HTML", async () => {
    const report = exampleReports["test-failure-summary"]!;
    const html = await renderReportToHtml(report);

    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain("<title>Test Suite Failure Report</title>");
    expect(html).toContain("<style>");
    expect(html).toContain('media="print"');
  });

  test("renders all component types", async () => {
    const report = exampleReports["test-failure-summary"]!;
    const html = await renderReportToHtml(report);

    expect(html).toContain("component-status");
    expect(html).toContain("component-metric");
    expect(html).toContain("component-table");
    expect(html).toContain("component-code");
    expect(html).toContain("component-section");
    expect(html).toContain("component-group");
    expect(html).toContain("component-text");
  });

  test("renders the multi-page fixture with charts and checklists", async () => {
    const result = validateReport(multiPageReport);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);

    expect(html).toContain("component-chart");
    expect(html).toContain("component-group");
    // Checklist items use ☑/☐ characters
    expect(html).toContain("☑");
    expect(html).toContain("☐");
    // Multiple sections
    const sectionCount = (html.match(/component-section/g) || []).length;
    expect(sectionCount).toBeGreaterThanOrEqual(5);
  });

  test("escapes HTML in text content", async () => {
    const result = validateReport({
      version: "1.0.0",
      title: "Test <script>alert(1)</script>",
      components: [{ type: "text", content: "Hello" }],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);
    // Title should be escaped in the HTML output
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;");
  });

  test("includes print styles", async () => {
    const report = exampleReports["test-failure-summary"]!;
    const html = await renderReportToHtml(report);

    expect(html).toContain("@media print");
    expect(html).toContain("@page");
    expect(html).toContain("table-header-group");
  });

  test("renders nested sections recursively", async () => {
    const result = validateReport({
      version: "1.0.0",
      title: "Nested",
      components: [
        {
          type: "section",
          title: "Outer",
          children: [
            {
              type: "section",
              title: "Inner",
              children: [{ type: "text", content: "Deep content" }],
            },
          ],
        },
      ],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);
    expect(html).toContain("Outer");
    expect(html).toContain("Inner");
    expect(html).toContain("Deep content");
  });
});

async function renderComponents(components: unknown[]) {
  const result = validateReport({ version: "1.0.0", title: "Components", components });
  expect(result.success).toBe(true);
  if (!result.success) return "";
  return renderReportToHtml(result.data);
}

describe("keyValues", () => {
  test("renders label/value pairs as a definition list", async () => {
    const html = await renderComponents([
      {
        type: "keyValues",
        title: "Environment",
        items: [
          { label: "Branch", value: "main", mono: true },
          { label: "Runtime", value: "Bun 1.4.0" },
        ],
      },
    ]);

    expect(html).toContain("component-keyvalues");
    expect(html).toContain("<dl");
    expect(html).toContain("<dt class=\"ar-label text-xs sm:text-sm\">Branch</dt>");
    expect(html).toContain("font-mono text-xs sm:text-sm break-words\">main");
    expect(html).toContain(">Bun 1.4.0<");
  });

  test("escapes values", async () => {
    const html = await renderComponents([
      { type: "keyValues", items: [{ label: "<b>", value: "</dl><script>x</script>" }] },
    ]);

    expect(html).not.toContain("<script>x</script>");
    expect(html).toContain("&lt;b&gt;");
  });
});

describe("steps", () => {
  test("renders an ordered sequence with status markers", async () => {
    const html = await renderComponents([
      {
        type: "steps",
        title: "What I did",
        items: [
          { title: "Reproduce", status: "done", description: "Ran the failing test." },
          { title: "Fix", status: "current" },
          { title: "Verify" },
        ],
      },
    ]);

    expect(html).toContain("component-steps");
    expect(html).toContain("<ol");
    expect(html.match(/<li class="flex min-w-0 gap-3/g)?.length).toBe(3);
    expect(html).toContain("ar-step-marker ar-tone-success");
    expect(html).toContain("ar-step-marker ar-tone-info");
    expect(html).toContain("ar-step-marker ar-tone-muted");
    expect(html).toContain(">done<");
    expect(html).toContain(">current<");
    expect(html).not.toContain(">undefined<");
    expect(html).toContain("Ran the failing test.");
  });
});

describe("fileChanges", () => {
  test("renders per-file counts, change states, and a total diffstat", async () => {
    const html = await renderComponents([
      {
        type: "fileChanges",
        title: "Changes",
        items: [
          { path: "src/a.ts", change: "modified", additions: 12, deletions: 3 },
          { path: "src/b.ts", change: "added", additions: 8, note: "New test" },
          { path: "legacy/c.ts", change: "deleted", deletions: 100 },
        ],
      },
    ]);

    expect(html).toContain("component-filechanges");
    expect(html).toContain("ar-change-badge ar-tone-info\">modified");
    expect(html).toContain("ar-change-badge ar-tone-success\">added");
    expect(html).toContain("ar-change-badge ar-tone-error\">deleted");
    expect(html).toContain(">+12<");
    expect(html).toContain(">−3<");
    expect(html).toContain(">3 files<");
    expect(html).toContain(">+20<");
    expect(html).toContain(">−103<");
    expect(html).toContain("New test");
  });

  test("omits the diffstat when no counts are known", async () => {
    const html = await renderComponents([
      { type: "fileChanges", items: [{ path: "src/a.ts" }] },
    ]);

    const figure = html.slice(html.indexOf("component-filechanges"));
    expect(figure).toContain("Files changed");
    expect(figure).toContain(">1 file<");
    expect(figure).not.toContain("ar-stat-add");
  });

  test("defaults a change state to modified", async () => {
    const html = await renderComponents([
      { type: "fileChanges", items: [{ path: "src/a.ts", additions: 1 }] },
    ]);

    expect(html).toContain("ar-tone-info\">modified");
  });
});
