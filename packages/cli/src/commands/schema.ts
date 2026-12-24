import { reportToJsonSchema } from "@agent-report/protocol";

/**
 * Print the versioned JSON Schema derived from the Zod definitions.
 * Agents use this to understand the expected report structure.
 */
export async function handleSchema(): Promise<void> {
  const schema = reportToJsonSchema();
  console.log(JSON.stringify(schema, null, 2));
}
