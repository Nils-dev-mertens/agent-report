import { zodToJsonSchema } from "zod-to-json-schema";
import { reportSchema } from "./versions/v1/report.ts";
import { PROTOCOL_VERSION } from "./versions/v1/components.ts";

/**
 * Derive the published JSON Schema from the same Zod definitions
 * used for runtime validation. Single source of truth.
 */
export function reportToJsonSchema() {
  const schema = zodToJsonSchema(reportSchema, {
    name: "AgentReport",
    $refStrategy: "root",
    target: "jsonSchema7",
  });

  return {
    $schema: "http://json-schema.org/draft-07/schema#",
    $id: `https://agent-report.dev/schemas/v${PROTOCOL_VERSION}/report.schema.json`,
    title: "Agent Report",
    description:
      "Versioned protocol for structured coding-agent report output. " +
      "Validated by @agent-report/protocol.",
    protocolVersion: PROTOCOL_VERSION,
    ...schema,
  };
}
