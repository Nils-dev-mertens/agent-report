import { existsSync, readFileSync } from "fs";
import { mkdir, writeFile } from "fs/promises";
import { join, resolve } from "path";
import { BUILT_IN_COMPONENT_TYPES } from "@agent-report/protocol";

export interface NewComponentOptions {
  /** Component name, kebab-case, e.g. "changelog". */
  name: string;
  /** Target directory. If omitted, uses the repo registry or ./agent-report/components. */
  dir?: string;
}

export interface NewComponentResult {
  type: string;
  dir: string;
  file: string;
  promptFile: string;
}

const NAME_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

function isRepoRoot(dir: string): boolean {
  try {
    const pkg = JSON.parse(
      readFileSync(join(dir, "packages/renderer/package.json"), "utf8")
    ) as { name?: string };
    return pkg.name === "@agent-report/renderer";
  } catch {
    return false;
  }
}

/**
 * Default scaffold target: the renderer's component registry when run inside
 * the agent-report repo, otherwise a local ./agent-report/components directory.
 */
export function defaultComponentsDir(): string {
  let current = process.cwd();
  for (let depth = 0; depth < 5; depth++) {
    if (isRepoRoot(current)) {
      return join(current, "packages/renderer/src/components/custom");
    }
    const parent = resolve(current, "..");
    if (parent === current) break;
    current = parent;
  }
  return join(process.cwd(), "agent-report", "components");
}

function toFileName(name: string): string {
  return (
    name
      .split("-")
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join("") + ".ts"
  );
}

function componentTemplate(name: string): string {
  return `import type { CustomComponentModule } from "@agent-report/renderer/custom";

// No runtime imports: the schema factory receives the host's Zod instance, so
// this file loads the same way wherever it lives. (A type-only import is erased
// before execution and therefore always resolves.)
const component: CustomComponentModule = {
  type: "${name}",
  schema: (z) => z.object({
    type: z.literal("${name}"),
    title: z.string().min(1).max(200),
    entries: z.array(z.string().min(1).max(500)).min(1).max(100),
  }),
  description: "A titled list of entries.",
  example: {
    type: "${name}",
    title: "What changed",
    entries: ["First entry", "Second entry"],
  },
  render(props, { escapeHtml }) {
    const { title, entries } = props as { title: string; entries: string[] };
    const items = entries
      .map((entry) => \`      <li class="print:break-inside-avoid">\${escapeHtml(entry)}</li>\`)
      .join("\\n");
    return \`<section class="component component-${name} ar-card p-3 sm:p-4 print:break-inside-avoid print:p-3">
  <h2 class="ar-title mb-3 text-lg sm:text-xl print:text-base">\${escapeHtml(title)}</h2>
  <ul class="list-disc space-y-2 pl-5 print:space-y-1">
\${items}
  </ul>
</section>\`;
  },
};

export default component;
`;
}

const PROMPT_MD = `# Custom component authoring guide

This directory holds local custom components for agent-report. Agents read this
guide before writing or editing a component module. Components here are picked
up with the \`--components <dir>\` flag — no changes to the agent-report repo
are required.

## Module anatomy

Each component is a single \`.ts\` file with a default export:

- \`type\` — unique kebab-case discriminator (e.g. \`"changelog"\`). Must not
  collide with a built-in type: text, status, metric, keyValues, table,
  list, steps, fileChanges, code, chart, image, group, section.
- \`schema\` — a Zod object with \`type: z.literal("<type>")\` plus the
  component's props. Bound every string and array (max lengths/counts), the
  same way built-in components do.
- \`description\` and \`example\` — shown to agents via \`agent-report --prompt\`.
- \`render(props, ctx)\` — returns an HTML string. \`ctx.escapeHtml\` escapes
  interpolated values; \`ctx.renderMarkdown\` renders sanitized Markdown.

## Rules

1. Always escape prop values with \`ctx.escapeHtml\` before interpolating them
   into HTML. Never interpolate raw props.
2. Use \`ctx.renderMarkdown\` for any Markdown field — it strips raw HTML,
   scripts, and remote images.
3. No client-side JavaScript, no remote scripts or stylesheets, no \`<iframe>\`.
   Reports must render as standalone server-side HTML.
4. Style with the semantic classes from docs/theming.md — \`ar-card\`, \`ar-panel\`,
   \`ar-surface\`, \`ar-label\`, \`ar-caption\`, \`ar-title\`, \`ar-table\`,
   \`ar-value-good|bad|neutral\`, \`ar-callout\` + \`ar-tone-*\`, \`ar-series-1..6\` —
   and with ordinary Tailwind utilities (\`p-4\`, \`text-sm\`, \`sm:\`/\`print:\`
   variants). Utilities used here are compiled when the report renders, as long
   as \`tailwindcss\` is installed in the project; the semantic classes always
   work. Prefer theme tokens (\`bg-muted\`, \`text-foreground\`) over raw palette
   colors so the component follows the active theme. Avoid inline \`style\`
   except for dynamic widths/heights (see the chart component).
5. Keep atomic blocks printable: add \`print:break-inside-avoid\` to cards,
   rows, and figures so PDF pages don't split them.
6. Props must be JSON-serializable — no functions, class instances, or
   undefined required fields.
7. Custom components can appear at the top level of a report and inside
   \`group\`/\`section\` children. They cannot nest other components themselves.
8. Import nothing at runtime. Build the schema with the factory
   (\`schema: (z) => z.object({...})\`) so the module loads from any directory,
   including outside a project. A type-only import is fine — it is erased.
9. After editing, verify by rendering a report that uses the component:
   \`agent-report report.json --components <this dir>\`.
`;

/**
 * Scaffold a local custom component module plus the agent authoring guide.
 * Throws on invalid names, built-in collisions, or existing files.
 */
export async function handleNewComponent(
  options: NewComponentOptions
): Promise<NewComponentResult> {
  const name = options.name.trim().toLowerCase();
  if (!NAME_PATTERN.test(name)) {
    throw new Error(
      `invalid component name "${options.name}": use lowercase kebab-case, e.g. "changelog"`
    );
  }
  if ((BUILT_IN_COMPONENT_TYPES as readonly string[]).includes(name)) {
    throw new Error(`"${name}" is a built-in component type; choose a different name`);
  }

  const dir = resolve(options.dir ?? defaultComponentsDir());
  const file = join(dir, toFileName(name));
  const promptFile = join(dir, "PROMPT.md");

  if (existsSync(file)) {
    throw new Error(`component file already exists: ${file}`);
  }

  await mkdir(dir, { recursive: true });
  await writeFile(file, componentTemplate(name), { flag: "wx" });
  if (!existsSync(promptFile)) {
    await writeFile(promptFile, PROMPT_MD, { flag: "wx" });
  }

  return { type: name, dir, file, promptFile };
}
