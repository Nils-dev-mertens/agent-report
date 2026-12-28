import { existsSync } from "fs";
import { readFile } from "fs/promises";
import { resolve } from "path";
import { parseThemeJson, THEME_NAMES, type Theme } from "@agent-report/renderer/theme";

/** A built-in theme name, or a theme object loaded from a JSON file. */
export type ThemeSelection = string | Theme | undefined;

function isBuiltIn(value: string): boolean {
  return THEME_NAMES.includes(value);
}

/**
 * Resolve a `--theme` value into something the renderer understands.
 *
 * Accepts a built-in name (`light`, `dark`, `auto`) or a path to a JSON theme
 * file. Errors are actionable: they name the valid names and the file path.
 */
export async function loadTheme(value: string | undefined): Promise<ThemeSelection> {
  if (value === undefined) return undefined;
  if (isBuiltIn(value)) return value;

  const path = resolve(value);
  if (!existsSync(path)) {
    throw new Error(
      `theme "${value}" is neither a built-in theme nor a file. ` +
        `Built-in themes: ${THEME_NAMES.join(", ")}. ` +
        `Or pass a path to a JSON theme file.`
    );
  }

  const raw = await readFile(path, "utf-8");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    throw new Error(`theme file ${path} is not valid JSON: ${err instanceof Error ? err.message : String(err)}`);
  }

  try {
    return parseThemeJson(parsed);
  } catch (err) {
    throw new Error(`theme file ${path}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

/** Read a CSS file used as an escape hatch for full style overrides. */
export async function loadCss(value: string | undefined): Promise<string | undefined> {
  if (value === undefined) return undefined;
  const path = resolve(value);
  if (!existsSync(path)) {
    throw new Error(`CSS file not found: ${path}`);
  }
  const css = await readFile(path, "utf-8");
  if (css.trim() === "") {
    throw new Error(`CSS file is empty: ${path}`);
  }
  return css;
}
