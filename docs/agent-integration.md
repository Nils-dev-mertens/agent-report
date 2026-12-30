# Agent Integration Guide

How coding agents integrate with `agent-report`.

## Integration paths

Agents can discover the protocol through four mechanisms:

| Mechanism | Command | Use case |
| --- | --- | --- |
| JSON Schema | `agent-report --schema` | Programmatic validation, tool input schemas |
| Agent prompt | `agent-report --prompt` | Paste into system prompt or tool description |
| MCP tool | `agent-report mcp` | Native tool calling via Model Context Protocol |
| Documentation | [`docs/protocol.md`](./protocol.md) | Human and agent reference |

## Workflow

1. **Discover** — the agent obtains the protocol via `--schema`, `--prompt`, or MCP tool discovery.
2. **Generate** — the agent produces a complete JSON report conforming to the schema.
3. **Validate** — the CLI validates the report. Invalid input returns structured errors.
4. **Correct** — if validation fails, the agent reads the errors and regenerates.
5. **Render** — the CLI renders the report and returns a local URL.

## MCP integration

When `agent-report mcp` is running, agents with MCP support see a `render_report` tool:

```
Tool: render_report
Input:  { report: Report }         — the complete report JSON
Output: { url: string }            — local URL on success
        { errors: ValidationError[] } — structured errors on failure
```

## Best practices for agents

1. **Start with `--prompt`** — it contains component rules, a component-choice
   table, and a realistic example that uses the wider vocabulary.
2. **Use `section` to organize** — group related content under titled sections.
3. **Use `group` + `metric` for KPIs** — creates a clean dashboard row.
4. **Use `status` at the top** — summarizes the overall outcome immediately.
5. **Reach for a component before writing prose.** Pairs are `keyValues`,
   sequences are `steps`, changed files are `fileChanges`, rows are `table`,
   findings are `list`, numbers are `metric`, patches are `code` with
   `"language": "diff"`.
6. **Keep `text` for narrative only** — reasoning and explanation that has no
   structure. Aim for at most one `text` component per section. A report built
   mostly from `text` renders worse than the terminal Markdown it replaces.
7. **No structure inside Markdown** — no Markdown tables, "label: value" bullet
   lists, numbered steps, or pasted diffstats in `text`.
8. **Keep table cells short** — long content belongs in `text` or a `section`
   description.
9. **Read validation errors carefully** — they include the JSON path and
   corrective guidance.

## Example: generating a report

```bash
# 1. Get the protocol
agent-report --prompt

# 2. Generate a report (the agent produces this JSON)
cat > report.json << 'EOF'
{
  "version": "1.0.0",
  "title": "Test Results",
  "components": [
    { "type": "status", "status": "success", "title": "All 142 tests pass" },
    { "type": "metric", "label": "Duration", "value": "4.2s" }
  ]
}
EOF

# 3. Render it
agent-report report.json

# Or pipe directly from the agent
some-agent --format json | agent-report
```

## Measuring agent-friendliness

The spec defines these metrics for evaluating how well agents work with the protocol:

- **First-pass validity** — % of reports that validate without correction.
- **Token use** — tokens consumed generating the report.
- **Correction rounds** — number of validate-and-fix iterations needed.

See [`tests/acceptance/`](../tests/acceptance) for the acceptance test suite.
