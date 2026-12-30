import { z } from "zod";

/**
 * Protocol version identifier.
 * Versioned independently of the renderer.
 */
export const PROTOCOL_VERSION = "1.0.0" as const;

// ---------------------------------------------------------------------------
// Primitive helpers
// ---------------------------------------------------------------------------

const safeString = (max: number) =>
  z.string().max(max, `String exceeds maximum length of ${max} characters`);

/** Markdown string. Raw HTML is stripped during sanitization at render time. */
export const markdownString = safeString(50_000);

/** A safe URI: https, http, or data:image/* only. No javascript:, file:, etc. */
export const safeUri = z
  .string()
  .max(2_000)
  .refine(
    (val) => {
      try {
        const url = new URL(val);
        if (url.protocol === "https:" || url.protocol === "http:") return true;
        if (url.protocol === "data:" && val.startsWith("data:image/")) return true;
        return false;
      } catch {
        return false;
      }
    },
    { message: "URI must be http(s) or a data:image/* URI" }
  );

// ---------------------------------------------------------------------------
// Component schemas
// Each component is a discriminated union member on `type`.
// No arbitrary styling, layout, HTML, or JS is exposed to agents.
// ---------------------------------------------------------------------------

/** Sanitized rich text / Markdown block. */
export const textComponent = z.object({
  type: z.literal("text"),
  /** Markdown content. Raw HTML is disabled and sanitized. */
  content: markdownString,
});

/** Success / warning / error / info status banner. */
export const statusComponent = z.object({
  type: z.literal("status"),
  status: z.enum(["success", "warning", "error", "info"]),
  title: safeString(200),
  /** Optional markdown body. */
  description: markdownString.optional(),
});

/** A single KPI / key value. */
export const metricComponent = z.object({
  type: z.literal("metric"),
  label: safeString(200),
  value: safeString(200),
  /** Optional delta, e.g. "+12%" or "-3ms". */
  delta: safeString(100).optional(),
  /** Semantic tone of the metric. */
  tone: z.enum(["neutral", "good", "bad"]).default("neutral"),
});

/** Structured data table. */
export const tableComponent = z.object({
  type: z.literal("table"),
  /** Column header labels. */
  columns: z.array(safeString(200)).min(1).max(20),
  /** Rows; each row must match the column count. */
  rows: z
    .array(z.array(safeString(2_000)))
    .min(1)
    .max(500),
  /** Optional caption rendered above the table. */
  caption: safeString(500).optional(),
});

/** Deliberately limited chart types. */
export const chartComponent = z.object({
  type: z.literal("chart"),
  chartType: z.enum(["bar", "line", "pie"]),
  title: safeString(200),
  /** Labels for each data point (x-axis labels or pie slice names). */
  labels: z.array(safeString(100)).min(1).max(50),
  /** Numeric values aligned with `labels`. */
  values: z.array(z.number()).min(1).max(50),
});

/** Findings, results, enumerated information. */
export const listComponent = z.object({
  type: z.literal("list"),
  variant: z.enum(["unordered", "ordered", "checklist"]).default("unordered"),
  items: z
    .array(
      z.object({
        /** Markdown content for the item. */
        content: markdownString,
        /** For checklists: whether the item is checked. */
        checked: z.boolean().optional(),
      })
    )
    .min(1)
    .max(200),
});

/** Syntax-highlighted code block. */
export const codeComponent = z.object({
  type: z.literal("code"),
  /** Language hint for syntax highlighting, e.g. "ts", "python", "bash". */
  language: safeString(50).default("text"),
  code: safeString(100_000),
  /** Optional filename or title shown in the code block header. */
  title: safeString(300).optional(),
});

/** Diagram, screenshot, or other image. Remote URLs disabled by default. */
export const imageComponent = z.object({
  type: z.literal("image"),
  /** data:image/* URI or a path relative to the report input file. */
  src: safeString(100_000),
  alt: safeString(500),
  caption: safeString(500).optional(),
});

/**
 * Label/value pairs — the structured alternative to a Markdown bullet list of
 * "Environment: X", "Branch: Y" facts.
 */
export const keyValuesComponent = z.object({
  type: z.literal("keyValues"),
  title: safeString(200).optional(),
  items: z
    .array(
      z.object({
        label: safeString(200),
        value: safeString(2_000),
        /** Render the value in a monospace face (paths, SHAs, versions). */
        mono: z.boolean().optional(),
      })
    )
    .min(1)
    .max(50),
});

/** An ordered sequence: reproduction steps, a plan, or an activity timeline. */
export const stepsComponent = z.object({
  type: z.literal("steps"),
  title: safeString(200).optional(),
  items: z
    .array(
      z.object({
        title: safeString(300),
        /** Optional markdown detail for the step. */
        description: markdownString.optional(),
        /** Progress state, rendered as a marker independent of colour. */
        status: z.enum(["done", "current", "pending"]).optional(),
      })
    )
    .min(1)
    .max(50),
});

/** Changed files with a diffstat — the structured alternative to a pasted diff. */
export const fileChangesComponent = z.object({
  type: z.literal("fileChanges"),
  title: safeString(200).optional(),
  items: z
    .array(
      z.object({
        path: safeString(1_000),
        change: z.enum(["added", "modified", "deleted", "renamed"]).default("modified"),
        /** Lines added in this file. Omit when unknown. */
        additions: z.number().int().min(0).max(10_000_000).optional(),
        /** Lines deleted in this file. Omit when unknown. */
        deletions: z.number().int().min(0).max(10_000_000).optional(),
        /** Optional short note, e.g. what changed. */
        note: safeString(500).optional(),
      })
    )
    .min(1)
    .max(200),
});

// ---------------------------------------------------------------------------
// Explicit interfaces for recursive types.
// These break the circular dependency between componentSchema and the
// group/section schemas that reference it via z.lazy().
// ---------------------------------------------------------------------------

export interface TextComponent {
  type: "text";
  content: string;
}

export interface StatusComponent {
  type: "status";
  status: "success" | "warning" | "error" | "info";
  title: string;
  description?: string;
}

export interface MetricComponent {
  type: "metric";
  label: string;
  value: string;
  delta?: string;
  tone: "neutral" | "good" | "bad";
}

export interface TableComponent {
  type: "table";
  columns: string[];
  rows: string[][];
  caption?: string;
}

export interface ChartComponent {
  type: "chart";
  chartType: "bar" | "line" | "pie";
  title: string;
  labels: string[];
  values: number[];
}

export interface ListComponent {
  type: "list";
  variant: "unordered" | "ordered" | "checklist";
  items: Array<{ content: string; checked?: boolean }>;
}

export interface CodeComponent {
  type: "code";
  language: string;
  code: string;
  title?: string;
}

export interface ImageComponent {
  type: "image";
  src: string;
  alt: string;
  caption?: string;
}

export interface KeyValuesComponent {
  type: "keyValues";
  title?: string;
  items: Array<{ label: string; value: string; mono?: boolean }>;
}

export interface StepsComponent {
  type: "steps";
  title?: string;
  items: Array<{
    title: string;
    description?: string;
    status?: "done" | "current" | "pending";
  }>;
}

export interface FileChangesComponent {
  type: "fileChanges";
  title?: string;
  items: Array<{
    path: string;
    change: "added" | "modified" | "deleted" | "renamed";
    additions?: number;
    deletions?: number;
    note?: string;
  }>;
}

export interface GroupComponent {
  type: "group";
  title?: string;
  children: Component[];
}

export interface SectionComponent {
  type: "section";
  title: string;
  description?: string;
  children: Component[];
}

export type Component =
  | TextComponent
  | StatusComponent
  | MetricComponent
  | TableComponent
  | ChartComponent
  | ListComponent
  | CodeComponent
  | ImageComponent
  | KeyValuesComponent
  | StepsComponent
  | FileChangesComponent
  | GroupComponent
  | SectionComponent;

/** Groups related components with a visual container. */
export const groupComponent = z.object({
  type: z.literal("group"),
  title: safeString(200).optional(),
  children: z.lazy(() => z.array(componentSchema).min(1).max(50)),
});

/** Organizes report content under a heading with consistent page-break behaviour. */
export const sectionComponent = z.object({
  type: z.literal("section"),
  title: safeString(300),
  description: markdownString.optional(),
  children: z.lazy(() => z.array(componentSchema).min(1).max(100)),
});

// ---------------------------------------------------------------------------
// Discriminated union of all components.
// Wrapped in z.lazy() to break the circular reference with group/section.
// ---------------------------------------------------------------------------

export const componentSchema: z.ZodType<Component, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.discriminatedUnion("type", [
    textComponent,
    statusComponent,
    metricComponent,
    tableComponent,
    chartComponent,
    listComponent,
    codeComponent,
    imageComponent,
    keyValuesComponent,
    stepsComponent,
    fileChangesComponent,
    groupComponent,
    sectionComponent,
  ])
);

// ---------------------------------------------------------------------------
// Custom component extension point.
// Locally authored components register a Zod object schema with a `type`
// literal; createComponentSchema folds them into the union so they validate
// at the top level and inside group/section children.
// ---------------------------------------------------------------------------

/** Built-in component type discriminators. Custom types must not reuse these. */
export const BUILT_IN_COMPONENT_TYPES = [
  "text",
  "status",
  "metric",
  "table",
  "chart",
  "list",
  "code",
  "image",
  "keyValues",
  "steps",
  "fileChanges",
  "group",
  "section",
] as const;

/** Zod schema of a custom component. Must be a z.object with a `type` literal. */
export type CustomComponentSchema = z.ZodTypeAny;

/**
 * Extract the `type` literal value from a custom component schema.
 * Returns undefined when the schema is not a z.object with a string literal.
 */
export function customSchemaType(schema: CustomComponentSchema): string | undefined {
  const def = (schema as { _def?: { shape?: () => Record<string, z.ZodTypeAny> } })._def;
  const shape =
    def?.shape?.() ?? (schema as { shape?: Record<string, z.ZodTypeAny> }).shape;
  const typeField = shape?.type as
    | (z.ZodTypeAny & { value?: unknown; _def?: { value?: unknown } })
    | undefined;
  const value = typeField?.value ?? typeField?._def?.value;
  return typeof value === "string" ? value : undefined;
}

/**
 * Build a component schema extended with custom component schemas.
 * With no custom schemas, returns the built-in componentSchema unchanged.
 */
export function createComponentSchema(
  customSchemas: CustomComponentSchema[] = []
): z.ZodType<Component, z.ZodTypeDef, unknown> {
  if (customSchemas.length === 0) return componentSchema;

  const extendedSchema = z.lazy(() =>
    z.discriminatedUnion("type", [
      textComponent,
      statusComponent,
      metricComponent,
      tableComponent,
      chartComponent,
      listComponent,
      codeComponent,
      imageComponent,
      keyValuesComponent,
      stepsComponent,
      fileChangesComponent,
      extendedGroupComponent,
      extendedSectionComponent,
      ...customSchemas,
    ] as unknown as [
      z.ZodDiscriminatedUnionOption<"type">,
      ...z.ZodDiscriminatedUnionOption<"type">[],
    ])
  ) as unknown as z.ZodType<Component, z.ZodTypeDef, unknown>;

  const extendedGroupComponent = z.object({
    type: z.literal("group"),
    title: safeString(200).optional(),
    children: z.lazy(() => z.array(extendedSchema).min(1).max(50)),
  });

  const extendedSectionComponent = z.object({
    type: z.literal("section"),
    title: safeString(300),
    description: markdownString.optional(),
    children: z.lazy(() => z.array(extendedSchema).min(1).max(100)),
  });

  return extendedSchema;
}
