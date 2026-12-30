import { PROTOCOL_VERSION, exampleReports } from "@agent-report/protocol";
import type { CustomComponentModule } from "@agent-report/renderer/custom";

/**
 * Build the agent instructions, component rules, and example report.
 * Registered custom components are included when provided.
 */
export function buildPrompt(customComponents: CustomComponentModule[] = []): string {
  const customSection =
    customComponents.length > 0
      ? `
## Custom components (local)

These component types are registered locally via \`--components\` and are valid
in this report, at the top level and inside \`group\`/\`section\` children.

| type | Description |
| --- | --- |
${customComponents
  .map((c) => `| \`${c.type}\` | ${c.description ?? "Custom component"} |`)
  .join("\n")}

${customComponents
  .map(
    (c) =>
      `### \`${c.type}\`\n\n${c.description ?? ""}\n\nExample:\n\n\`\`\`json\n${JSON.stringify(c.example ?? { type: c.type }, null, 2)}\n\`\`\``
  )
  .join("\n\n")}
`
      : "";

  const prompt = `# agent-report protocol v${PROTOCOL_VERSION}

You are writing a structured JSON report for the \`agent-report\` CLI. It is
rendered as a styled HTML page and exported to PDF.

The component library exists so that structure survives: a row is a \`table\`,
a sequence is \`steps\`, a file diff is \`fileChanges\`. Do not hand-format these
things as Markdown inside \`text\` — that is text pretending to be a component,
and it is exactly what this protocol is meant to replace.

## Rules

1. Output a single JSON object conforming to the report schema.
2. Set \`version\` to exactly "${PROTOCOL_VERSION}".
3. Give the report a clear \`title\` (required) and optional \`subtitle\`.
4. Build the body from \`components\` — an ordered array of component objects.
5. Each component has a \`type\` discriminator. Use only the types listed below.
6. **Prefer a component over prose.** If information has a shape — pairs,
   sequences, rows, files, numbers, states, code — it gets a component.
7. **Do not encode structure in Markdown.** No Markdown tables, no "label: value"
   bullet lists, no numbered step lists, no pasted diffstats inside \`text\`.
   Use \`table\`, \`keyValues\`, \`list\`, \`steps\`, \`fileChanges\`, \`metric\`.
8. Use \`text\` only for narrative that genuinely has no structure: reasoning,
   root-cause explanation, a sentence or two of context. Aim for at most one
   \`text\` component per \`section\`, and keep it short.
9. Use Markdown only *inside* components (\`content\`, \`description\`) for
   emphasis, inline code, and links. Raw HTML is stripped.
10. Do NOT include arbitrary HTML, CSS, JavaScript, or styling properties.
11. Structure the page with \`section\`; use \`group\` for sets of 2-4 related
    components that belong side by side rather than stacked.

## Choosing a component instead of writing text

| You were about to write … | Use |
| --- | --- |
| A Markdown table | \`table\` |
| "Branch: main", "Commit: 7e7a8a1" bullet list | \`keyValues\` |
| A numbered reproduction list, plan, or timeline | \`steps\` |
| A "changed files" list or diffstat | \`fileChanges\` |
| A pasted patch / diff fence | \`code\` with \`"language": "diff"\` |
| A bullet list of findings | \`list\` |
| A checklist ("done", "todo") | \`list\` with \`"variant": "checklist"\` |
| "3 tests failing" as a sentence | \`status\` |
| "12 restarts", "97.9% pass rate" in prose | \`metric\` (several in a \`group\`) |
| Headings and paragraphs used as layout | \`section\` |
| A code sample or stack trace | \`code\` |
| A screenshot or diagram | \`image\` |
| Only unstructured explanation | \`text\` |

## Component reference

| type | Purpose | Key fields |
| --- | --- | --- |
| \`text\` | Markdown narrative, last resort | \`content\` (markdown) |
| \`status\` | Overall outcome banner | \`status\` (success\\|warning\\|error\\|info), \`title\`, \`description?\` |
| \`metric\` | Single KPI | \`label\`, \`value\`, \`delta?\`, \`tone?\` (neutral\\|good\\|bad) |
| \`keyValues\` | Label/value facts | \`title?\`, \`items\` ({label, value, mono?}) |
| \`table\` | Rows and columns | \`columns\` (string[]), \`rows\` (string[][]), \`caption?\` |
| \`list\` | Enumerated items | \`variant\` (unordered\\|ordered\\|checklist), \`items\` ({content, checked?}) |
| \`steps\` | Ordered sequence | \`title?\`, \`items\` ({title, description?, status? (done\\|current\\|pending)}) |
| \`fileChanges\` | Changed files + diffstat | \`title?\`, \`items\` ({path, change? (added\\|modified\\|deleted\\|renamed), additions?, deletions?, note?}) |
| \`code\` | Code, patches, logs | \`language\`, \`code\`, \`title?\` |
| \`chart\` | Simple chart | \`chartType\` (bar\\|line\\|pie), \`title\`, \`labels\`, \`values\` |
| \`image\` | Image | \`src\` (data:image/* or relative path), \`alt\`, \`caption?\` |
| \`group\` | Related components in an adaptive grid | \`title?\`, \`children\` (component[]) |
| \`section\` | Titled area of the report | \`title\`, \`description?\`, \`children\` (component[]) |
${customSection}
## Example

${JSON.stringify(exampleReports["task-completion"], null, 2)}

## Tips

- Open with \`status\` (the outcome) and, when there are numbers, a \`group\` of
  \`metric\` components.
- Say what changed with \`fileChanges\` and a \`code\` component using
  \`"language": "diff"\` — never a pasted diffstat in \`text\`.
- Say what you did with \`steps\`; mark finished steps \`done\` and what remains
  \`pending\`.
- Put environment, identifiers, and versions in \`keyValues\`, not in a sentence.
- Keep table cells short — long content belongs in \`text\` or a \`section\`
  description.
- A report made mostly of \`text\` components is wrong: it is the one output this
  tool renders worse than a terminal.
`;

  return prompt;
}

/**
 * Print compact agent instructions, component rules, and a realistic example.
 * Designed to be pasted into an agent's system prompt or tool description.
 */
export async function handlePrompt(
  customComponents: CustomComponentModule[] = []
): Promise<void> {
  console.log(buildPrompt(customComponents));
}
