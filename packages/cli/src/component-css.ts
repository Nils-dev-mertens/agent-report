import { createRequire } from "module";
import { readdir, readFile } from "fs/promises";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { themeExtend } from "@agent-report/renderer/tailwind-theme.mjs";

/**
 * Compile the Tailwind utilities used by custom components.
 *
 * Built-in components get their classes compiled into the shipped stylesheet.
 * Custom components live outside that build, so their utilities are compiled
 * here, at render time, using the project's own Tailwind — the same theme
 * extension (packages/renderer/tailwind-theme.mjs) and the same token palette,
 * so they behave exactly like built-ins.
 *
 * Tailwind is optional: if it cannot be resolved, nothing is compiled and the
 * caller gets the list of classes that are unavailable so it can say so instead
 * of rendering unstyled markup silently.
 */

/** The subset of Tailwind's postcss plugin API this module relies on. */
type PostcssPlugin = { postcssPlugin: string };
interface Postcss {
  (plugins: unknown[]): { process: (css: string, opts: { from: undefined }) => Promise<{ css: string }> };
}
type TailwindFactory = (config: unknown) => PostcssPlugin;

interface LoadedTailwind {
  tailwindcss: TailwindFactory;
  postcss: Postcss;
}

export interface ComponentCssResult {
  /** CSS to append to the document. Empty when nothing was compiled. */
  css: string;
  /** Whether Tailwind actually ran. */
  compiled: boolean;
  /** Utilities used by components but absent from the shipped stylesheet. */
  missing: string[];
}

const COMPONENT_GLOB = "**/*.{ts,tsx,js,jsx,mjs,cjs}";

/**
 * Where to look for the project's Tailwind, in order: the working directory
 * (the common case), this package's own location (so repo development works
 * without a root-level install), and wherever the CLI bundle lives.
 */
export function defaultSearchPaths(): string[] {
  const paths = [process.cwd()];
  const selfDir = (() => {
    try {
      return dirname(fileURLToPath(import.meta.url));
    } catch {
      return null;
    }
  })();
  if (selfDir) paths.push(selfDir);

  for (const specifier of ["@agent-report/renderer", "agent-report"]) {
    try {
      paths.push(dirname(createRequire(join(process.cwd(), "package.json")).resolve(specifier)));
    } catch {
      // Not resolvable from here — fine, other candidates remain.
    }
  }

  return [...new Set(paths)];
}

function requireFrom(base: string) {
  return createRequire(base.endsWith(".json") ? base : join(base, "package.json"));
}

/**
 * Resolve tailwindcss (and its postcss) from the first location that has it.
 * Falls back silently: compiling is an optional enhancement, not a requirement.
 */
export async function loadTailwind(searchPaths: string[]): Promise<LoadedTailwind | null> {
  for (const base of searchPaths) {
    let tailwindPath: string;
    try {
      tailwindPath = requireFrom(base).resolve("tailwindcss");
    } catch {
      continue;
    }

    try {
      const tailwindcss = (await import(tailwindPath)).default as TailwindFactory;
      const postcssPath = createRequire(tailwindPath).resolve("postcss");
      const postcss = (await import(postcssPath)).default as Postcss;
      return { tailwindcss, postcss };
    } catch {
      continue;
    }
  }
  return null;
}

/** Read every component source file, so its class names can be inspected. */
async function readComponentSources(dirs: string[]): Promise<string[]> {
  const sources: string[] = [];
  for (const dir of dirs) {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => null);
    if (!entries) continue;
    for (const entry of entries) {
      if (!entry.isFile()) continue;
      if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) continue;
      const text = await readFile(join(dir, entry.name), "utf-8").catch(() => null);
      if (text !== null) sources.push(text);
    }
  }
  return sources;
}

/** Class names appearing verbatim in `class="..."` attributes and template strings. */
function extractClasses(sources: string[]): string[] {
  const found = new Set<string>();
  for (const source of sources) {
    for (const match of source.matchAll(/class(?:Name)?\s*=\s*"([^"]*)"/g)) {
      for (const token of (match[1] ?? "").split(/\s+/)) {
        if (token) found.add(token);
      }
    }
  }
  return [...found];
}

/** Escape a class name the way Tailwind writes it in a selector. */
function cssEscape(className: string): string {
  return className.replace(/[^a-zA-Z0-9_-]/g, (char) => `\\${char}`);
}

/**
 * Whether a stylesheet already defines this class.
 *
 * Tailwind groups selectors (`.ar-card,.ar-panel{...}`) and its non-minified
 * output puts a space before `{`, so the rule has to allow `,`, whitespace,
 * `{` or a pseudo-class after the name.
 */
function isShipped(className: string, css: string): boolean {
  const literal = `.${cssEscape(className)}`;
  const pattern = literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`${pattern}[\\s,{:]`).test(css);
}

export interface CompileOptions {
  /** Directories holding custom components. */
  dirs: string[];
  /** Stylesheet that ships with the renderer, used for the fallback audit. */
  shippedCss: string;
  /** Where to look for tailwindcss, in order. */
  searchPaths?: string[];
}

export async function compileComponentCss(options: CompileOptions): Promise<ComponentCssResult> {
  const { dirs, shippedCss } = options;
  if (dirs.length === 0) return { css: "", compiled: false, missing: [] };

  const loaded = await loadTailwind(options.searchPaths ?? defaultSearchPaths());
  const sources = await readComponentSources(dirs);
  const classes = extractClasses(sources);

  if (!loaded) {
    return {
      css: "",
      compiled: false,
      missing: classes.filter((name) => !isShipped(name, shippedCss)),
    };
  }

  const content = dirs.map((dir) => join(dir, COMPONENT_GLOB));
  const processor = loaded.postcss([
    loaded.tailwindcss({
      content,
      corePlugins: { preflight: false },
      theme: { extend: themeExtend },
    }),
  ]);

  const { css } = await processor.process("@tailwind utilities;", { from: undefined });

  return {
    css: css.trim(),
    compiled: true,
    missing: classes.filter(
      (name) => !isShipped(name, `${shippedCss}${css}`)
    ),
  };
}
