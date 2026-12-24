import { describe, expect, test } from "bun:test";
import { detectBrowser } from "../packages/cli/src/pdf/index.ts";

describe("PDF browser detection", () => {
  test("detectBrowser returns a result without throwing", async () => {
    const result = await detectBrowser();
    expect(typeof result.found).toBe("boolean");
    if (result.found) {
      expect(result.path).toBeTruthy();
      expect(result.name).toBeTruthy();
    }
  });
});
