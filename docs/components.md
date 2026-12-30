# Component Reference

Protocol v1 defines 13 components. Each is a discriminated union member on the `type` field. No component exposes arbitrary styling, layout, HTML, or JavaScript.

The vocabulary is deliberately wider than "text plus a table": agents report
structure — pairs, sequences, rows, changed files, numbers, states — and each of
those has a component. Anything expressed as Markdown structure inside `text`
renders worse than the same data in a component, which is the reason this
protocol exists.

Need a component the protocol doesn't have? Agents can author one locally — see [custom-components.md](custom-components.md).

## `text` — Sanitized rich text

Markdown content for explanations, context, and conclusions.

```json
{ "type": "text", "content": "## Findings\n\nThe **root cause** is..." }
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `content` | string (markdown) | yes | Max 50,000 chars. Raw HTML stripped. |

**Print:** Preserves headings, lists, links. Readable page breaks.

---

## `status` — Status banner

Success, warning, error, or informational state.

```json
{ "type": "status", "status": "warning", "title": "3 tests failing", "description": "Out of 142 tests..." }
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `status` | `success \| warning \| error \| info` | yes | |
| `title` | string | yes | Max 200 chars. |
| `description` | string (markdown) | no | |

**Print:** Icon + text label ensure understanding without colour.

---

## `metric` — Single KPI

A key value with optional delta and semantic tone.

```json
{ "type": "metric", "label": "Pass rate", "value": "97.9%", "delta": "+2.1%", "tone": "good" }
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `label` | string | yes | Max 200 chars. |
| `value` | string | yes | Max 200 chars. |
| `delta` | string | no | e.g. `"+12%"`, `"-3ms"`. |
| `tone` | `neutral \| good \| bad` | no | Default `neutral`. |

**Print:** Label and value kept together.

---

## `keyValues` — Label/value facts

Facts about the run: branch, commit, runtime, environment, service, ticket. The
structured alternative to a "label: value" bullet list in `text`.

```json
{
  "type": "keyValues",
  "title": "Environment",
  "items": [
    { "label": "Branch", "value": "fix/retry-backoff", "mono": true },
    { "label": "Commit", "value": "a1b2c3d", "mono": true },
    { "label": "Runtime", "value": "Bun 1.4.0" }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | no | Max 200 chars. |
| `items` | object[] | yes | 1-50 items. Each has `label`, `value`, optional `mono`. |
| `items[].mono` | boolean | no | Renders the value in a monospace face (paths, SHAs, versions). |

**Print:** Three fixed columns; the heading is not stranded at a page bottom.

---

## `table` — Structured data

Rows and columns of string data.

```json
{
  "type": "table",
  "columns": ["Test", "Status", "Duration"],
  "rows": [["test-a", "passed", "1.2s"], ["test-b", "failed", "0.8s"]],
  "caption": "Test results"
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `columns` | string[] | yes | 1-20 columns. |
| `rows` | string[][] | yes | 1-500 rows. |
| `caption` | string | no | Rendered above the table. |

**Print:** Headers repeat across pages. Rows avoid splitting.

---

## `chart` — Data visualization

Deliberately limited to bar, line, and pie charts.

```json
{
  "type": "chart",
  "chartType": "bar",
  "title": "Restarts by namespace",
  "labels": ["api", "worker", "web"],
  "values": [28, 12, 3]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `chartType` | `bar \| line \| pie` | yes | |
| `title` | string | yes | |
| `labels` | string[] | yes | 1-50 labels. |
| `values` | number[] | yes | Aligned with `labels`. |

**Print:** No clipping. Labels remain readable.

---

## `list` — Enumerated information

Findings, results, checklists.

```json
{
  "type": "list",
  "variant": "checklist",
  "items": [
    { "content": "All tests pass", "checked": true },
    { "content": "Update documentation", "checked": false }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `variant` | `unordered \| ordered \| checklist` | no | Default `unordered`. |
| `items` | object[] | yes | 1-200 items. Each has `content` (markdown) and optional `checked`. |

**Print:** Items avoid splitting across pages.

---

## `steps` — Ordered sequence

What happened, or what will: reproduction steps, a plan, an activity timeline.
The structured alternative to a numbered Markdown list in `text`.

```json
{
  "type": "steps",
  "title": "What I did",
  "items": [
    { "title": "Reproduced the failure", "status": "done", "description": "`bun test tests/retry.test.ts` failed." },
    { "title": "Replaced the fixed delay", "status": "done" },
    { "title": "Watch the nightly run", "status": "pending" }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | no | Max 200 chars. |
| `items` | object[] | yes | 1-50 items. Each has `title`, optional `description` (markdown) and `status`. |
| `items[].status` | `done \| current \| pending` | no | Marker tone; the state word is printed too. |

**Print:** Steps never split across pages; markers keep a border and the state
word keeps the meaning without colour.

---

## `fileChanges` — Changed files and diffstat

The files a task touched, with per-file and total line counts. The structured
alternative to a pasted diffstat in `text`.

```json
{
  "type": "fileChanges",
  "title": "Changes",
  "items": [
    { "path": "packages/cli/src/server/retry.ts", "change": "modified", "additions": 34, "deletions": 11 },
    { "path": "tests/retry.test.ts", "change": "added", "additions": 48, "note": "Regression test" }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | no | Defaults to "Files changed". |
| `items` | object[] | yes | 1-200 items. |
| `items[].path` | string | yes | Shown in mono, wraps instead of overflowing. |
| `items[].change` | `added \| modified \| deleted \| renamed` | no | Default `modified`. |
| `items[].additions`, `items[].deletions` | integer | no | Per-file counts; omitted ones are not counted in the total. |
| `items[].note` | string | no | Short annotation under the path. |

**Print:** Rows never split, and the caption with totals stays with the list.

---

## `code` — Code block

Syntax-highlighted code with optional title.

```json
{
  "type": "code",
  "language": "ts",
  "title": "Suggested fix",
  "code": "const service = new UserService(db, new MockCache());"
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `language` | string | no | Default `text`. Used for Shiki highlighting. Use `diff` for patches. |
| `code` | string | yes | Max 100,000 chars. |
| `title` | string | no | Shown in the block header. |

**Print:** Long lines wrap. Page breaks handled.

---

## `image` — Image

Diagrams, screenshots. Remote URLs disabled by default.

```json
{
  "type": "image",
  "src": "data:image/png;base64,...",
  "alt": "Architecture diagram",
  "caption": "Figure 1: System overview"
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `src` | string | yes | `data:image/*` URI or path relative to input file. |
| `alt` | string | yes | Alt text for accessibility. |
| `caption` | string | no | |

**Print:** No clipping. Legibility preserved.

---

## `group` — Component group

Groups related components in an adaptive grid (e.g. a KPI dashboard row): as
many columns as fit the available width, each at least 15rem, so four metrics
fill one row on a wide screen and stack on a phone.

```json
{
  "type": "group",
  "title": "Key metrics",
  "children": [
    { "type": "metric", "label": "A", "value": "1" },
    { "type": "metric", "label": "B", "value": "2" }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | no | |
| `children` | Component[] | yes | 1-50 child components. |

**Print:** Three fixed columns, no page breaks inside the group.

---

## `section` — Content section

Organizes report content under a heading.

```json
{
  "type": "section",
  "title": "Root cause analysis",
  "description": "The failures share a common cause...",
  "children": [
    { "type": "text", "content": "..." },
    { "type": "code", "language": "ts", "code": "..." }
  ]
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `title` | string | yes | Rendered as a heading. |
| `description` | string (markdown) | no | Rendered under the heading. |
| `children` | Component[] | yes | 1-100 child components. |

**Print:** Consistent heading and page-break behaviour.
