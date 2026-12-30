# Protocol Specification

The `agent-report` protocol is a versioned contract between coding agents and the renderer. It is defined by Zod schemas in [`packages/protocol`](../packages/protocol) and versioned independently of the renderer implementation.

## Versioning

The current protocol version is **1.0.0**. The version string is embedded in every report and validated at render time.

## Report structure

A report is a single JSON object:

```typescript
{
  version: "1.0.0",           // required: protocol version literal
  title: string,              // required: report title (1-500 chars)
  subtitle?: string,          // optional: markdown subtitle
  metadata?: {                // optional: generation metadata
    generator?: string,
    generatedAt?: string,     // ISO 8601 datetime
    context?: Record<string, string>
  },
  components: Component[]     // required: 1-200 components
}
```

## Design principles

1. **Agent-first** — optimized for language model output, not human authoring.
2. **Component-first** — anything with structure (pairs, sequences, rows,
   changed files, numbers, states, code) has a component. `text` is the fallback
   for narrative, not the default for everything.
3. **Minimal nesting** — components nest only through `group` and `section`.
4. **No arbitrary styling** — agents describe information, never layout or design.
5. **Sanitized rich text** — Markdown is supported; raw HTML is stripped. Markdown
   is never used to fake a component: no Markdown tables, label/value bullet
   lists, numbered step lists, or pasted diffstats.
6. **Actionable errors** — validation failures include JSON path, expected structure, received value, and corrective guidance.

## Validation errors

When validation fails, the CLI returns structured errors:

```typescript
{
  path: "components[2].rows[0]",       // JSON path to the offending value
  message: "Array must contain at least 1 element(s)",
  expected: "non-empty array",
  received: "[]",
  guidance: "The value is below the minimum. Add more items or increase the length."
}
```

## Schema discovery

- `agent-report --schema` prints the JSON Schema (draft-07) derived from the Zod definitions.
- `agent-report --prompt` prints compact agent instructions with component rules and examples.
- `agent-report mcp` exposes a `render_report` tool via the Model Context Protocol.

See [components.md](./components.md) for the full component reference and [agent-integration.md](./agent-integration.md) for integration guides.
