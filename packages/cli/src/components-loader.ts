import { readdir } from "fs/promises";
import { resolve } from "path";
import {
  registerCustomComponent,
  type CustomComponentModule,
} from "@agent-report/renderer/custom";

/**
 * Load custom component modules from directories.
 * Every `.ts` file in each directory is imported and its default export
 * (or `component` named export) registered. Returns the loaded type names.
 * Throws with an agent-readable message on the first failure.
 */
export async function loadCustomComponents(dirs: string[]): Promise<string[]> {
  const loaded: string[] = [];
  for (const dir of dirs) {
    const resolvedDir = resolve(dir);
    const entries = await readdir(resolvedDir, { withFileTypes: true }).catch(() => null);
    if (!entries) {
      throw new Error(`components directory not readable: ${dir}`);
    }
    const files = entries
      .filter((entry) => entry.isFile() && entry.name.endsWith(".ts"))
      .map((entry) => entry.name)
      .sort();
    for (const file of files) {
      const filePath = resolve(resolvedDir, file);
      let imported: Record<string, unknown>;
      try {
        imported = (await import(filePath)) as Record<string, unknown>;
      } catch (err) {
        throw new Error(
          `failed to load component file ${file}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
      const candidate = (imported.default ?? imported.component) as
        | CustomComponentModule
        | undefined;
      if (!candidate) {
        throw new Error(
          `component file ${file} must export a component module as its default export`
        );
      }
      try {
        registerCustomComponent(candidate);
      } catch (err) {
        throw new Error(
          `invalid component in ${file}: ${err instanceof Error ? err.message : String(err)}`
        );
      }
      loaded.push(candidate.type);
    }
  }
  return loaded;
}
