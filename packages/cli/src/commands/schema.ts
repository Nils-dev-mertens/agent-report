import { reportToJsonSchema, type CustomComponentSchema } from "@agent-report/protocol";

/**
 * Print the versioned JSON Schema derived from the Zod definitions.
 * Agents use this to understand the expected report structure.
 * Includes registered custom component schemas when provided.
 */
export async function handleSchema(
  customSchemas: CustomComponentSchema[] = []
): Promise<void> {
  const schema = reportToJsonSchema(customSchemas);
  console.log(JSON.stringify(schema, null, 2));
}
