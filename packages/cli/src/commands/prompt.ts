import { PROTOCOL_VERSION, exampleReports } from "@agent-report/protocol";
import type { CustomComponentModule } from "@agent-report/renderer/custom";

/**
 * Print compact agent instructions, component rules, and realistic examples.
 * Designed to be pasted into an agent's system prompt or tool description.
 * Registered custom components are included when provided.
 */
export async function handlePrompt(
  customComponents: CustomComponentModule[] = []
): Promise<void> {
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

You are generating a structured JSON report for the \`agent-report\` CLI.
The report is rendered as a styled HTML page and can be exported as PDF.

## Rules

1. Output a single JSON object conforming to the report schema.
2. Set \`version\` to exactly "${PROTOCOL_VERSION}".
3. Give the report a clear \`title\` (required) and optional \`subtitle\`.
4. Build the body from \`components\` — an ordered array of component objects.
5. Each component has a \`type\` discriminator. Use only the types listed below.
6. Use Markdown (in \`content\`, \`description\`, etc.) for rich text. Raw HTML is stripped.
7. Do NOT include arbitrary HTML, CSS, JavaScript, or styling properties.
8. Choose the clearest component for each piece of information — not every paragraph needs a card.

## Component reference

| type | Purpose | Key fields |
| --- | --- | --- |
| \`text\` | Markdown rich text | \`content\` (markdown) |
| \`status\` | Status banner | \`status\` (success\|warning\|error\|info), \`title\`, \`description?\` |
| \`metric\` | Single KPI | \`label\`, \`value\`, \`delta?\`, \`tone?\` (neutral\|good\|bad) |
| \`table\` | Data table | \`columns\` (string[]), \`rows\` (string[][]), \`caption?\` |
| \`chart\` | Simple chart | \`chartType\` (bar\|line\|pie), \`title\`, \`labels\`, \`values\` |
| \`list\` | Enumerated items | \`variant\` (unordered\|ordered\|checklist), \`items\` ({content, checked?}) |
| \`code\` | Code block | \`language\`, \`code\`, \`title?\` |
| \`image\` | Image | \`src\` (data:image/* or relative path), \`alt\`, \`caption?\` |
| \`group\` | Group components in a grid | \`title?\`, \`children\` (component[]) |
| \`section\` | Titled section | \`title\`, \`description?\`, \`children\` (component[]) |
${customSection}
## Example

${JSON.stringify(exampleReports["test-failure-summary"], null, 2)}

## Tips

- Use \`metric\` components inside a \`group\` to create a KPI dashboard row.
- Use \`section\` to organize the report into titled areas.
- Use \`status\` at the top to summarize the overall outcome.
- Use \`table\` for structured comparisons, \`list\` for findings.
- Keep table cells short — long content belongs in \`text\` or \`section\` descriptions.
`;

  console.log(prompt);
}
