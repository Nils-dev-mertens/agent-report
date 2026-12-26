import { z } from "zod";
import {
  reportSchema,
  createReportSchema,
  type Report,
} from "./versions/v1/report.ts";
import {
  BUILT_IN_COMPONENT_TYPES,
  customSchemaType,
  type CustomComponentSchema,
} from "./versions/v1/components.ts";

/** A single structured validation error with corrective guidance for agents. */
export interface ValidationError {
  /** JSON path to the offending value, e.g. "components[2].rows[0]". */
  path: string;
  /** Human-readable description of what went wrong. */
  message: string;
  /** The expected structure or type. */
  expected: string;
  /** The received value (truncated for safety). */
  received?: string;
  /** Actionable guidance for correcting the error. */
  guidance: string;
}

export type ValidationResult =
  | { success: true; data: Report }
  | { success: false; errors: ValidationError[] };

const MAX_RECEIVED_LENGTH = 200;

function truncate(value: unknown): string {
  const str = typeof value === "string" ? value : JSON.stringify(value);
  if (str === undefined) return String(value);
  return str.length > MAX_RECEIVED_LENGTH
    ? str.slice(0, MAX_RECEIVED_LENGTH) + "…"
    : str;
}

/** Build a JSON-path-style string from a Zod issue path. */
function formatPath(path: (string | number)[]): string {
  if (path.length === 0) return "(root)";
  return path.reduce<string>((acc, segment) => {
    if (typeof segment === "number") return `${acc}[${segment}]`;
    return acc === "" ? segment : `${acc}.${segment}`;
  }, "");
}

/** Map a Zod issue code to agent-friendly corrective guidance. */
function guidanceFor(issue: z.ZodIssue, knownTypes: string[]): string {
  switch (issue.code) {
    case "invalid_type":
      return `Change the value to the expected type. Remove or replace the field at this path.`;
    case "invalid_literal":
      return `Use exactly the expected literal value. Check the component \`type\` discriminator or version string.`;
    case "invalid_union_discriminator":
      return `The \`type\` field must be one of the known component types: ${knownTypes.join(", ")}.`;
    case "too_small":
      return `The value is below the minimum. Add more items or increase the length.`;
    case "too_big":
      return `The value exceeds the maximum. Remove items or shorten the content.`;
    case "invalid_enum_value":
      return `Use one of the allowed enum values listed in the expected field.`;
    case "unrecognized_keys":
      return `Remove the unrecognized keys. Only the documented fields are allowed per component.`;
    default:
      return `Fix the value at this path to match the expected schema.`;
  }
}

/** Extract the value at a given path from an object. */
function getValueAtPath(obj: unknown, path: (string | number)[]): unknown {
  let current = obj;
  for (const segment of path) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== "object") return undefined;
    current = (current as Record<string | number, unknown>)[segment];
  }
  return current;
}

/** Options for validateReport. */
export interface ValidateReportOptions {
  /** Schemas of locally registered custom components to accept. */
  customSchemas?: CustomComponentSchema[];
}

/**
 * Validate an unknown value against the report schema.
 * Returns structured, agent-actionable errors on failure.
 */
export function validateReport(
  input: unknown,
  options: ValidateReportOptions = {}
): ValidationResult {
  const customSchemas = options.customSchemas ?? [];
  const schema =
    customSchemas.length > 0 ? createReportSchema(customSchemas) : reportSchema;
  const knownTypes: string[] = [
    ...BUILT_IN_COMPONENT_TYPES,
    ...customSchemas
      .map((s) => customSchemaType(s))
      .filter((t): t is string => typeof t === "string"),
  ];
  const result = schema.safeParse(input);
  if (result.success) {
    return { success: true, data: result.data };
  }

  const errors: ValidationError[] = result.error.issues.map((issue) => {
    const expected =
      issue.code === "invalid_type"
        ? (issue as z.ZodInvalidTypeIssue).expected
        : issue.code === "invalid_enum_value"
          ? (issue as z.ZodInvalidEnumValueIssue).options.join(" | ")
          : issue.code === "invalid_literal"
            ? JSON.stringify((issue as z.ZodInvalidLiteralIssue).expected)
            : issue.message;

    // Try to get the actual received value at the error path.
    const receivedValue =
      (issue as { received?: unknown }).received !== undefined
        ? (issue as { received?: unknown }).received
        : getValueAtPath(input, issue.path);

    return {
      path: formatPath(issue.path),
      message: issue.message,
      expected,
      received: truncate(receivedValue),
      guidance: guidanceFor(issue, knownTypes),
    };
  });

  return { success: false, errors };
}
