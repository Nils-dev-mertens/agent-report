import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { loadCss, loadTheme } from "../packages/cli/src/theme-loader.ts";

const dirs: string[] = [];

async function tmpFile(name: string, contents: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "agent-report-theme-"));
  dirs.push(dir);
  const path = join(dir, name);
  await writeFile(path, contents, "utf-8");
  return path;
}

afterEach(async () => {
  while (dirs.length > 0) {
    await rm(dirs.pop() as string, { recursive: true, force: true });
  }
});

describe("theme loader", () => {
  test("passes built-in theme names through", async () => {
    expect(await loadTheme("dark")).toBe("dark");
    expect(await loadTheme("auto")).toBe("auto");
    expect(await loadTheme("light")).toBe("light");
    expect(await loadTheme(undefined)).toBeUndefined();
  });

  test("loads a theme file", async () => {
    const path = await tmpFile(
      "theme.json",
      JSON.stringify({ colors: { foreground: "#111827" }, chart: ["#2563eb"] })
    );
    const theme = await loadTheme(path);
    expect(theme).toEqual({ colors: { foreground: "#111827" }, chart: ["#2563eb"] });
  });

  test("reports an unknown name with the valid options", async () => {
    await expect(loadTheme("midnight")).rejects.toThrow(/Built-in themes: light, dark, auto/);
  });

  test("reports invalid JSON with the file path", async () => {
    const path = await tmpFile("theme.json", "{ nope");
    await expect(loadTheme(path)).rejects.toThrow(/not valid JSON/);
  });

  test("reports schema problems from the theme file", async () => {
    const path = await tmpFile("theme.json", JSON.stringify({ colours: {} }));
    await expect(loadTheme(path)).rejects.toThrow(/unknown key/);
  });

  test("loads extra CSS and rejects missing or empty files", async () => {
    const path = await tmpFile("brand.css", "body{letter-spacing:.01em}");
    expect(await loadCss(path)).toBe("body{letter-spacing:.01em}");
    expect(await loadCss(undefined)).toBeUndefined();
    await expect(loadCss("/definitely/not/here.css")).rejects.toThrow(/not found/);

    const empty = await tmpFile("empty.css", "   \n");
    await expect(loadCss(empty)).rejects.toThrow(/empty/);
  });
});
