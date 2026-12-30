# agent-report

> Give coding agents a better final report than terminal Markdown, without requiring a frontend.

`agent-report` is a lightweight, local-first CLI that turns validated, structured output from coding agents into consistent HTML reports and print-ready PDFs.

## How it works

```
Coding agent          agent-report CLI                    Developer
     │                      │                                 │
     │  1. JSON report      │                                 │
     │ ──────────────────▶  │  2. Validate (Zod)              │
     │                      │  3. Render (HTML)               │
     │                      │  4. Serve on localhost          │
     │                      │ ─────────────────────────────▶  │  5. Review in browser
     │                      │                                 │  6. Export PDF / --out
```

The agent generates structured JSON. The CLI validates it, renders it with a prebuilt component library, and serves it at a local URL. The developer reviews the report, exports a PDF, or preserves the output.

## Packages

| Package | Description |
| --- | --- |
| [`packages/protocol`](packages/protocol) | Versioned Zod schemas, JSON Schema generation, agent-friendly validation errors. Single source of truth. |
| [`packages/renderer`](packages/renderer) | Server-side renderer: one function per protocol component, a themeable palette, and precompiled browser/print styles. |
| [`packages/cli`](packages/cli) | CLI entry point, commands, localhost server, PDF export, session storage, MCP adapter. |

## Project layout

```
agent-report/
├── packages/
│   ├── protocol/              # Versioned protocol: Zod schemas, validation, JSON Schema
│   │   └── src/
│   │       ├── versions/v1/   # Protocol v1 definitions
│   │       │   ├── components.ts    # Zod schemas for all 13 components
│   │       │   ├── report.ts        # Root report schema
│   │       │   ├── examples.ts      # Realistic example reports
│   │       │   └── index.ts
│   │       ├── validate.ts          # Agent-friendly validation errors
│   │       ├── json-schema.ts       # Zod → JSON Schema
│   │       └── index.ts
│   ├── renderer/              # Server-side renderer (one HTML string per report)
│   │   └── src/
│   │       ├── lib/           # render.ts (dispatch), theme.ts (palette), markdown.ts,
│   │       │                  # highlight.ts (Shiki), styles.ts, custom.ts (registry)
│   │       ├── styles/        # global.css (semantic layer + Tailwind), print.css (PDF/print)
│   │       └── pages/         # Dev preview (renders through the production path)
│   └── cli/                   # Command-line interface
│       └── src/
│           ├── index.ts       # Entry point + arg parsing
│           ├── commands/      # render, schema, prompt, new-component, mcp
│           ├── theme-loader.ts # --theme / --css resolution
│           ├── server/        # Localhost HTTP server (token-authenticated)
│           ├── pdf/           # Browser detection + PDF export
│           ├── storage/       # Session management, temp cleanup, --out preservation
│           └── input/         # File/stdin input (jsonl.ts deferred for streaming)
├── fixtures/                  # Example reports for testing
│   ├── valid-report.json
│   ├── multi-page-report.json # Multi-page PDF test fixture (A4 + US Letter)
│   └── invalid-reports/       # Invalid examples for validation error testing
├── tests/                     # Bun test suites
│   ├── protocol.test.ts
│   ├── validation.test.ts
│   ├── renderer.test.ts
│   ├── pdf.test.ts
│   └── acceptance/            # Real-agent acceptance tests
├── docs/                      # Protocol docs, component reference, agent integration
└── package.json               # Bun workspace root
```

## Component vocabulary (protocol v1)

| Component | Purpose | Print behaviour |
| --- | --- | --- |
| `text` | Sanitized Markdown narrative | Preserves headings, lists, links, readable page breaks |
| `status` | Success/warning/error/info banner | Icon + label, understandable without colour |
| `metric` | Single KPI | Label and value kept together |
| `keyValues` | Label/value facts (branch, commit, versions) | Pairs stay together |
| `table` | Structured data | Repeating headers, controlled row splitting |
| `list` | Findings, checklists | Controlled item splitting |
| `steps` | Ordered sequence: reproduction, plan, timeline | One step per page break at most |
| `fileChanges` | Changed files with a diffstat | Counts stay attached to their row |
| `code` | Syntax-highlighted code, patches (`diff`) | Long lines wrap, page breaks handled |
| `chart` | Bar/line/pie charts | No clipping, readable labels |
| `image` | Diagrams, screenshots | No clipping, legibility preserved |
| `group` | Adaptive grid of related components | Three columns, no page breaks inside |
| `section` | Titled content area | Consistent heading + page-break behaviour |

The vocabulary is the product: `text` is the fallback for narrative, and every
kind of structure — pairs, sequences, rows, changed files, numbers, states — has
a component of its own. `agent-report --prompt` tells agents this explicitly,
including a "instead of writing this in Markdown, use that component" table.

## Principles

- **Agent-first** — the protocol is optimized for language models, not human-authored JSON.
- **Opinionated presentation** — agents describe information, never frontend design.
- **Local-first** — no accounts, cloud, database, or remote service.
- **PDF quality by design** — print is a primary output, tested throughout development.
- **Security** — no arbitrary HTML/JS/CSS, sanitized Markdown, localhost-only server with unguessable tokens.

## Status

**MVP core implemented and tested.** 32 tests passing across 6 test files.

### Working

- [x] Bun + TypeScript CLI with file/stdin input
- [x] Versioned protocol with Zod validation (v1.0.0)
- [x] Published JSON Schema derived from Zod definitions
- [x] `--schema` and `--prompt` discovery modes
- [x] One-shot JSON input from file or stdin
- [x] TypeScript renderer producing standalone HTML (all 13 component types)
- [x] Themeable palette via CSS custom properties (`--theme light|dark|auto|<file>`)
- [x] Responsive layout: mobile-first column widening to 88rem on large displays, adaptive grids, scrolling tables
- [x] Sanitized Markdown (scripts, iframes, remote images stripped)
- [x] Syntax highlighting via Shiki
- [x] Print styles (A4 + US Letter, repeating table headers, break controls)
- [x] Localhost server with 256-bit session token + CSP headers
- [x] Temporary session cleanup and `--out` preservation
- [x] PDF export with browser detection + Playwright (graceful fallback)
- [x] MCP `render_report` adapter (stdio transport)
- [x] Agent-friendly validation errors (path, expected, received, guidance)

### Known limitations

- [ ] PDF export requires an installed Chrome/Edge/Chromium (none in CI)
- [ ] Streaming JSONL input deferred
- [ ] No real-agent acceptance testing yet

### Quick start

```bash
bun install

# Render a report
bun run packages/cli/src/index.ts fixtures/valid-report.json

# From stdin
cat fixtures/valid-report.json | bun run packages/cli/src/index.ts

# Preserve output
bun run packages/cli/src/index.ts fixtures/valid-report.json --out ./output

# JSON Schema for agents
bun run packages/cli/src/index.ts --schema

# Agent instructions
bun run packages/cli/src/index.ts --prompt

# MCP server
bun run packages/cli/src/index.ts mcp

# Run tests
bun test
```

## Custom components

Agents can author local component types without this repo having to be updated
each time:

```bash
# Scaffold a component module + an agent authoring guide (PROMPT.md)
agent-report --new-component changelog

# Render a report that uses it
agent-report report.json --components ./agent-report/components
```

Custom components extend validation and rendering locally — at the top level and
inside `group`/`section` children — and are included in `--schema` and `--prompt`
output. Inside this repo, `--new-component` defaults to
`packages/renderer/src/components/custom`. See
[docs/custom-components.md](docs/custom-components.md) for the module format,
authoring rules, and security model.

## Theming

Reports resolve every color through CSS custom properties, so a palette can be
changed at render time without rebuilding anything:

```bash
agent-report report.json --theme dark          # dark on screen, light PDF
agent-report report.json --theme auto          # follows prefers-color-scheme
agent-report report.json --theme ./theme.json  # your own palette
agent-report report.json --css ./brand.css     # full control, appended last
```

```json
{
  "colors": { "foreground": "#0f172a", "success": "#16a34a" },
  "chart": ["#0ea5e9", "#8b5cf6", "#10b981"],
  "dark": { "colors": { "background": "#0b1220" } }
}
```

Palette values are HSL triplets (hex, `rgb()`, and `hsl()` are converted), which
lets utilities tint them. `print` defaults to the light palette so PDFs stay
printable. See [docs/theming.md](docs/theming.md) for the token list, the
responsive rules, and the semantic class vocabulary used by components.

## License

TBD
