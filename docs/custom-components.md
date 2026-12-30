# Custom Components

Agents are good at writing components. Custom components let an agent extend a
report with a component type the protocol doesn't have — locally, without
updating the agent-report repo. If a component proves handy for more people, it
can later be promoted into the protocol proper.

## Quick start

```bash
# Scaffold a component module + agent authoring guide.
# Inside the agent-report repo this targets packages/renderer/src/components/custom;
# anywhere else it targets ./agent-report/components.
agent-report --new-component changelog

# Or pick the directory explicitly:
agent-report --new-component changelog ./my-components

# Render a report that uses the component:
agent-report report.json --components ./my-components

# Schema and agent instructions include registered custom components:
agent-report --schema --components ./my-components
agent-report --prompt --components ./my-components
```

`--new-component` creates two files:

| File | Purpose |
| --- | --- |
| `<Name>.ts` | The component module: Zod schema + render function. Edit this. |
| `PROMPT.md` | Authoring rules for agents. Point your agent at this file. Written only if absent, so your edits survive. |

## How it works

```
agent-report --new-component changelog ./my-components
        │
        ▼
my-components/Changelog.ts ──► agent-report report.json --components ./my-components
        │                              │
        │                       1. Import every .ts file in the directory
        │                       2. Register each module (type, schema, render)
        │                       3. Validate report against built-in + custom schemas
        │                       4. Render: built-in dispatch, then custom registry
        ▼
{ "type": "changelog", "title": "...", "entries": [...] }
```

- **Validation** — custom schemas join the protocol's discriminated union via
  `createComponentSchema` / `createReportSchema` in `@agent-report/protocol`.
  Custom components are valid at the top level and inside `group`/`section`
  children. Unknown types are still rejected with agent-friendly errors that
  list the known types, custom ones included.
- **Rendering** — `renderReportToHtml` falls back to the custom component
  registry (`packages/renderer/src/lib/custom.ts`) when a type isn't built-in.
- **Discovery** — `--schema` and `--prompt` include registered custom
  components, so agents learn about them through the usual channels.
- **Loading** — modules may live anywhere: a component directory is imported by
  absolute path, and the schema factory receives the host's Zod, so a component
  needs no runtime imports at runtime. (A type-only `import type` is erased and
  always resolves.)
- **Styling** — utilities used by custom components are compiled when the report
  renders, using the project's own Tailwind and the same theme
  (`packages/renderer/tailwind-theme.mjs`) as the precompiled stylesheet. So
  `p-4`, `text-sm`, `sm:`/`print:` variants, and theme tokens like `bg-muted`
  behave exactly as they do in built-in components. The `ar-*` vocabulary is
  always available even without Tailwind.

  Compilation needs `tailwindcss` in the project (`bun add -d tailwindcss`).
  Without it, reports still render; the CLI names the classes that could not be
  compiled and suggests `--css`.

## Module anatomy

```ts
import type { CustomComponentModule } from "@agent-report/renderer/custom";

const component: CustomComponentModule = {
  type: "changelog",
  schema: (z) => z.object({                      // factory: no runtime import
    type: z.literal("changelog"),
    title: z.string().min(1).max(200),
    entries: z.array(z.string().min(1).max(500)).min(1).max(100),
  }),
  description: "A titled list of entries.",       // shown by --prompt
  example: { type: "changelog", title: "...", entries: ["..."] }, // shown by --prompt
  render(props, { escapeHtml, renderMarkdown }) {
    const { title, entries } = props as { title: string; entries: string[] };
    // ... return an HTML string
  },
};

export default component;
```

Custom components get the theme automatically: the report's palette and
stylesheets are already inlined in the document, so `ar-*` classes and
`text-muted-foreground` resolve against the user's theme, and Tailwind utilities
used by the component are compiled alongside them. `--css` remains the escape
hatch for anything Tailwind cannot express.

The render context provides two helpers:

- `escapeHtml(value)` — escape a string before interpolating it into HTML.
- `renderMarkdown(content)` — render Markdown to sanitized HTML (raw HTML,
  scripts, and remote images stripped).

## Rules for component authors (and agents)

The scaffolded `PROMPT.md` carries these rules; they are reproduced here:

1. **Escape everything.** Always interpolate prop values through
   `ctx.escapeHtml`. Never interpolate raw props into HTML.
2. **Markdown stays sanitized.** Use `ctx.renderMarkdown` for Markdown fields.
3. **No client-side JS, no remote scripts/styles, no iframes.** Reports are
   standalone server-rendered HTML with a strict CSP.
4. **Style with the semantic vocabulary**, not raw palette utilities. Use
   `ar-card`, `ar-panel`, `ar-surface`, `ar-label`, `ar-caption`, `ar-title`,
   `ar-table`, `ar-value-good|bad|neutral`, `ar-callout` + `ar-tone-*`, and
   `ar-series-1..6` (see [theming.md](theming.md)). These are always present in
   the compiled stylesheet and follow the active theme. Arbitrary Tailwind
   classes only work if the renderer's own source happens to use them, so do not
   rely on them. Inline `style` is acceptable only for dynamic widths/heights
   (the chart component's pattern).
5. **Print by design.** Add `print:break-inside-avoid` to cards, rows, and
   figures so PDF pages don't split them.
6. **JSON-serializable props.** No functions or class instances.
7. **Bounded schemas.** Every string and array needs min/max limits, matching
   the built-in components' discipline.
8. **Unique kebab-case type.** Must not collide with the built-ins: text,
   status, metric, keyValues, table, list, steps, fileChanges, code, chart,
   image, group, section.
9. **Verify by rendering.** `agent-report report.json --components <dir>` with
   a report that uses the component, and run `bun test` when working in the repo.

Custom components can appear at the top level and inside `group`/`section`
children. They cannot themselves nest other components.

## Security model

Custom components are **trusted local code**. Loading a directory with
`--components` executes its `.ts` files with your own privileges — only load
directories you or your agent wrote and reviewed. This is the deliberate
trade-off of the feature: the built-in protocol forbids arbitrary HTML/JS from
*report data*; custom components move that authority to the *local module
author*, who is you. Report data flowing into a custom component must still be
escaped/sanitized per the rules above, because report JSON can come from an
agent.

## Conventions

- **Repo registry:** when you run `--new-component` inside the agent-report
  repo, the default target is `packages/renderer/src/components/custom/`.
  Components there are versioned with your checkout and loaded with
  `--components packages/renderer/src/components/custom`.
- **Promoting a component:** if a custom component is useful to everyone, add a
  proper protocol component (schema in `packages/protocol`, renderer in
  `packages/renderer`) instead of relying on the local registry.

## Limitations

Loading and rendering custom components works everywhere: any directory, with
or without a surrounding project. Styling them differs by distribution, because
compiling Tailwind utilities needs a Tailwind install the process can load:

| Distribution | Loads components | Compiles their Tailwind utilities |
| --- | --- | --- |
| In this repo (`bun run packages/cli/src/index.ts`) | yes | yes |
| npm package + `tailwindcss` in the project | yes | yes |
| npm package without `tailwindcss` | yes | no — `ar-*` and `--css` only |
| Single binary (`--binary`) | yes | no — Bun binaries cannot load external packages |

When utilities cannot be compiled, the CLI lists the classes it could not
resolve and points at the remedies, so nothing fails silently. `ar-*` classes
and `--css` work in every case.

- Loading custom components requires the Bun runtime (the CLI imports `.ts`
  files directly).
- The MCP adapter (`agent-report mcp`) does not load `--components` yet; custom
  components currently work with one-shot renders, `--schema`, and `--prompt`.
