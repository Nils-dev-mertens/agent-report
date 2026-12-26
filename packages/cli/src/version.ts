import { join } from "path";
import rootPackageJson from "../../../package.json" with { type: "json" };

/**
 * Report the CLI version. The workspace root package.json is the single
 * source of truth; the git tag overrides it at release time.
 *
 * Resolution order:
 * 1. package.json next to the running entry point — published bundles sit
 *    next to a package.json that the release workflow stamps from the tag.
 * 2. Workspace root package.json — used when running from source.
 * 3. The root version embedded at build time — fallback for compiled
 *    binaries, which have no package.json next to them.
 */
export async function getVersion(): Promise<string> {
  const candidates = [
    join(import.meta.dir, "package.json"),
    join(import.meta.dir, "../../../package.json"),
  ];
  for (const path of candidates) {
    try {
      const pkg = JSON.parse(await Bun.file(path).text()) as { version?: unknown };
      if (typeof pkg.version === "string" && pkg.version.length > 0) {
        return pkg.version;
      }
    } catch {
      // Try the next candidate.
    }
  }
  return rootPackageJson.version;
}
