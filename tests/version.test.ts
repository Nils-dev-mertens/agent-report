import { describe, expect, test } from "bun:test";
import { join } from "path";
import { getVersion } from "../packages/cli/src/version.ts";

const rootPackageJson = JSON.parse(
  await Bun.file(join(import.meta.dir, "../package.json")).text()
) as { version: string };

describe("CLI version", () => {
  test("reports the workspace root package.json version", async () => {
    expect(await getVersion()).toBe(rootPackageJson.version);
  });

  test("root package.json is the single source of truth", () => {
    expect(rootPackageJson.version).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
