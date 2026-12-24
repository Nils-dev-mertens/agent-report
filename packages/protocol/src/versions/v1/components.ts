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
  /** Optional markdown intro rendered under the heading. */
  description: markdownString.optional(),
  children: z.lazy(() => z.array(componentSchema).min(1).max(100)),
});

// ---------------------------------------------------------------------------
// Discriminated union of all components
// ---------------------------------------------------------------------------

export const componentSchema = z.discriminatedUnion("type", [
  textComponent,
  statusComponent,
  metricComponent,
  tableComponent,
  chartComponent,
  listComponent,
  codeComponent,
  imageComponent,
  groupComponent,
  sectionComponent,
]);

export type Component = z.infer<typeof componentSchema>;
export type TextComponent = z.infer<typeof textComponent>;
export type StatusComponent = z.infer<typeof statusComponent>;
export type MetricComponent = z.infer<typeof metricComponent>;
export type TableComponent = z.infer<typeof tableComponent>;
export type ChartComponent = z.infer<typeof chartComponent>;
export type ListComponent = z.infer<typeof listComponent>;
export type CodeComponent = z.infer<typeof codeComponent>;
export type ImageComponent = z.infer<typeof imageComponent>;
export type GroupComponent = z.infer<typeof groupComponent>;
export type SectionComponent = z.infer<typeof sectionComponent>;
