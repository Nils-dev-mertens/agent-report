import { describe, expect, test } from "bun:test";
import { validateReport, exampleReports } from "@agent-report/protocol";

/**
 * Acceptance criteria from the spec:
 * - The target coding agent can produce a valid report without human editing.
 * - Validation errors provide enough information for the agent to correct output.
 *
 * These tests verify that the example reports (which mirror what a real
 * coding agent would produce) pass validation on the first pass, and that
 * common agent mistakes produce actionable errors.
 */
describe("acceptance: agent-generated reports", () => {
  test("all bundled example reports are valid on first pass", () => {
    for (const [name, report] of Object.entries(exampleReports)) {
      const result = validateReport(report);
      expect(result.success, `Example "${name}" should be valid`).toBe(true);
    }
  });

  test("a minimal valid report passes", () => {
    const result = validateReport({
      version: "1.0.0",
      title: "Minimal",
      components: [{ type: "text", content: "Hello, world." }],
    });
    expect(result.success).toBe(true);
  });

  test("every component type can be produced and validated", () => {
    const allComponents = {
      version: "1.0.0",
      title: "All components",
      components: [
        { type: "text", content: "Some **markdown** text." },
        { type: "status", status: "success", title: "All good" },
        { type: "metric", label: "Coverage", value: "95%", tone: "good" },
        { type: "table", columns: ["A"], rows: [["1"]] },
        { type: "chart", chartType: "bar", title: "Chart", labels: ["a"], values: [1] },
        { type: "list", variant: "unordered", items: [{ content: "item" }] },
        { type: "code", language: "ts", code: "const x = 1;" },
        { type: "image", src: "data:image/png;base64,iVBO...", alt: "diagram" },
        {
          type: "keyValues",
          items: [{ label: "Branch", value: "main", mono: true }],
        },
        {
          type: "steps",
          items: [{ title: "Reproduce", status: "done" }, { title: "Verify" }],
        },
        {
          type: "fileChanges",
          items: [{ path: "src/a.ts", change: "modified", additions: 3, deletions: 1 }],
        },
        { type: "group", children: [{ type: "text", content: "nested" }] },
        { type: "section", title: "Section", children: [{ type: "text", content: "body" }] },
      ],
    };

    const result = validateReport(allComponents);
    expect(result.success).toBe(true);
  });

  test("common agent mistake: missing required field gives corrective guidance", () => {
    const result = validateReport({
      version: "1.0.0",
      title: "Test",
      components: [
        { type: "status", status: "error" }, // missing required `title`
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.errors[0]!;
      expect(err.path).toContain("title");
      expect(err.guidance).toBeTruthy();
      // An agent should be able to read this and fix the output.
      expect(err.expected).toBeTruthy();
    }
  });

  test("common agent mistake: wrong enum value gives the allowed options", () => {
    const result = validateReport({
      version: "1.0.0",
      title: "Test",
      components: [
        { type: "status", status: "critical", title: "Oops" }, // invalid enum
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.errors[0]!;
      expect(err.expected).toContain("success");
      expect(err.expected).toContain("warning");
      expect(err.expected).toContain("error");
      expect(err.expected).toContain("info");
    }
  });
});
