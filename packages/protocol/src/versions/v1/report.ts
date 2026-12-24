import { z } from "zod";
import { componentSchema, PROTOCOL_VERSION, markdownString } from "./components.ts";

/**
 * Root report schema — the complete document an agent produces.
 */
export const reportSchema = z.object({
  /** Protocol version this report conforms to. */
  version: z.literal(PROTOCOL_VERSION),
  /** Report title shown at the top of the rendered output. */
  title: z.string().min(1).max(500),
  /** Optional subtitle or summary line. */
  subtitle: markdownString.optional(),
  /** Metadata about how and when the report was generated. */
  metadata: z
    .object({
      /** Name of the agent or tool that generated the report. */
      generator: z.string().max(200).optional(),
      /** ISO 8601 timestamp of generation. */
      generatedAt: z.string().datetime().optional(),
      /** Arbitrary key-value context (repo name, branch, command, etc). */
      context: z.record(z.string(), z.string().max(500)).optional(),
    })
    .optional(),
  /** The ordered list of components making up the report body. */
  components: z.array(componentSchema).min(1).max(200),
});

export type Report = z.infer<typeof reportSchema>;
export type ReportMetadata = z.infer<typeof reportSchema>["metadata"];
