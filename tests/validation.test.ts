import { describe, expect, test } from "bun:test";
import { validateReport } from "@agent-report/protocol";

describe("validation error quality", () => {
  test("errors include path, expected, received, and guidance", () => {
    const result = validateReport({
      version: "1.0.0",
      title: "test",
      components: [{ type: "metric", label: "x" }], // missing required `value`
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.errors[0]!;
      expect(err.path).toBeTruthy();
      expect(err.expected).toBeTruthy();
      expect(err.guidance).toBeTruthy();
      // Guidance should be actionable for an agent.
      expect(err.guidance.length).toBeGreaterThan(10);
    }
  });

  test("nested errors have precise paths", () => {
    const result = validateReport({
      version: "1.0.0",
      title: "test",
      components: [
        {
          type: "section",
          title: "s",
          children: [
            { type: "table", columns: ["a"], rows: [] }, // rows min(1)
          ],
        },
      ],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.errors[0]!;
      expect(err.path).toContain("components[0]");
      expect(err.path).toContain("children[0]");
    }
  });

  test("received values are truncated for safety", () => {
    const longString = "x".repeat(501);
    const result = validateReport({
      version: "1.0.0",
      title: longString, // exceeds max 500
      components: [{ type: "text", content: "hi" }],
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.errors.find((e) => e.path === "title");
      if (err?.received) {
        expect(err.received.length).toBeLessThanOrEqual(201); // 200 + ellipsis
      }
    }
  });
});

describe("validation of the structured components", () => {
  const report = (components: unknown[]) => ({
    version: "1.0.0",
    title: "test",
    components,
  });

  test("keyValues requires at least one pair", () => {
    const result = validateReport(report([{ type: "keyValues", items: [] }]));
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors[0]!.path).toContain("items");
      expect(result.errors[0]!.guidance).toBeTruthy();
    }
  });

  test("steps require a title per step", () => {
    const result = validateReport(
      report([{ type: "steps", items: [{ status: "done" }] }])
    );
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors[0]!.path).toContain("title");
    }
  });

  test("steps reject an unknown status with the allowed options", () => {
    const result = validateReport(
      report([{ type: "steps", items: [{ title: "Fix", status: "blocked" }] }])
    );
    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.errors[0]!;
      expect(err.expected).toContain("done");
      expect(err.expected).toContain("pending");
    }
  });

  test("fileChanges reject an unknown change state", () => {
    const result = validateReport(
      report([{ type: "fileChanges", items: [{ path: "a.ts", change: "touched" }] }])
    );
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors[0]!.expected).toContain("modified");
    }
  });

  test("fileChanges reject negative line counts", () => {
    const result = validateReport(
      report([{ type: "fileChanges", items: [{ path: "a.ts", additions: -1 }] }])
    );
    expect(result.success).toBe(false);
  });

  test("the structured components nest inside group and section", () => {
    const result = validateReport(
      report([
        {
          type: "section",
          title: "Changes",
          children: [
            {
              type: "group",
              children: [{ type: "fileChanges", items: [{ path: "a.ts" }] }],
            },
          ],
        },
      ])
    );
    expect(result.success).toBe(true);
  });
});
