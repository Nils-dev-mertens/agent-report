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

## Module anatomy

```ts
import { z } from "@agent-report/protocol";
import type { CustomComponentModule } from "@agent-report/renderer/custom";

const schema = z.object({
  type: z.literal("changelog"),
  title: z.string().min(1).max(200),
  entries: z.array(z.string().min(1).max(500)).min(1).max(100),
});

const component: CustomComponentModule = {
  type: "changelog",
  schema,
  description: "A titled list of entries.",       // shown by --prompt
  example: { type: "changelog", title: "...", entries: ["..."] }, // shown by --prompt
  render(props, { escapeHtml, renderMarkdown }) {
    const { title, entries } = props as z.infer<typeof schema>;
    // ... return an HTML string
  },
};

export default component;
```

Custom components get the theme automatically: the report's palette and
stylesheets are already inlined in the document, so `ar-*` classes and
`text-muted-foreground` resolve against the user's theme. To add styles beyond
the vocabulary, tell the user to pass a CSS file with `--css`, or ship the CSS
with the component directory — arbitrary classes are not compiled into the
renderer's stylesheet.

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
   status, metric, table, chart, list, code, image, group, section.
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

- Loading custom components requires the Bun runtime (the CLI imports `.ts`
  files directly). The compiled single-binary build does not support
  `--components`.
- The MCP adapter (`agent-report mcp`) does not load `--components` yet; custom
  components currently work with one-shot renders, `--schema`, and `--prompt`.
- Custom component modules must be able to resolve `@agent-report/protocol`
  (for `z`) — run from a project that has the package installed, or from inside
  this repo.
