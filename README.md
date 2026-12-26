# agent-report

> Give coding agents a better final report than terminal Markdown, without requiring a frontend.

`agent-report` is a lightweight, local-first CLI that turns validated, structured output from coding agents into consistent HTML reports and print-ready PDFs.

## How it works

```
Coding agent          agent-report CLI                    Developer
     │                      │                                 │
     │  1. JSON report      │                                 │
     │ ──────────────────▶  │  2. Validate (Zod)              │
     │                      │  3. Render (Astro)              │
     │                      │  4. Serve on localhost          │
     │                      │ ─────────────────────────────▶  │  5. Review in browser
     │                      │                                 │  6. Export PDF / --out
```

The agent generates structured JSON. The CLI validates it, renders it with a prebuilt component library, and serves it at a local URL. The developer reviews the report, exports a PDF, or preserves the output.

## Packages

| Package | Description |
| --- | --- |
| [`packages/protocol`](packages/protocol) | Versioned Zod schemas, JSON Schema generation, agent-friendly validation errors. Single source of truth. |
| [`packages/renderer`](packages/renderer) | Prebuilt Astro components (one per protocol component) with browser and print styling. |
| [`packages/cli`](packages/cli) | CLI entry point, commands, localhost server, PDF export, session storage, MCP adapter. |

## Project layout

```
agent-report/
├── packages/
│   ├── protocol/              # Versioned protocol: Zod schemas, validation, JSON Schema
│   │   └── src/
│   │       ├── versions/v1/   # Protocol v1 definitions
│   │       │   ├── components.ts    # Zod schemas for all 10 components
│   │       │   ├── report.ts        # Root report schema
│   │       │   ├── examples.ts      # Realistic example reports
│   │       │   └── index.ts
│   │       ├── validate.ts          # Agent-friendly validation errors
│   │       ├── json-schema.ts       # Zod → JSON Schema
│   │       └── index.ts
│   ├── renderer/              # Prebuilt Astro renderer
│   │   └── src/
│   │       ├── components/    # Text, Status, Metric, Table, Chart, List, Code, Image, Group, Section
│   │       ├── layouts/       # Report.astro (main layout)
│   │       ├── lib/           # markdown.ts (sanitized), highlight.ts (Shiki), render.ts (dispatch)
│   │       ├── styles/        # global.css (Tailwind), print.css (PDF/print)
│   │       └── pages/         # Dev preview page
│   └── cli/                   # Command-line interface
│       └── src/
│           ├── index.ts       # Entry point + arg parsing
│           ├── commands/      # render, schema, prompt, new-component, mcp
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
| `text` | Sanitized Markdown | Preserves headings, lists, links, readable page breaks |
| `status` | Success/warning/error/info banner | Icon + label, understandable without colour |
| `metric` | Single KPI | Label and value kept together |
| `table` | Structured data | Repeating headers, controlled row splitting |
| `chart` | Bar/line/pie charts | No clipping, readable labels |
| `list` | Findings, checklists | Controlled item splitting |
| `code` | Syntax-highlighted code | Long lines wrap, page breaks handled |
| `image` | Diagrams, screenshots | No clipping, legibility preserved |
| `group` | Grid of related components | Avoids unnecessary page breaks |
| `section` | Titled content area | Consistent heading + page-break behaviour |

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
- [x] TypeScript renderer producing standalone HTML (all 10 component types)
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
- [ ] `.astro` components are design reference only — production rendering uses the TS renderer in `packages/renderer/src/lib/render.ts`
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

## License

TBD
