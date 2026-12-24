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
