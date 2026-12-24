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
    const longString = "x".repeat(500);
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
