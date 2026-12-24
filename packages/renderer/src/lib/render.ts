import type { Report, Component } from "@agent-report/protocol";

/**
 * Render a validated report to a standalone HTML string.
 *
 * This is the entry point used by the CLI. It dispatches each component
 * to its Astro counterpart and wraps the result in the report layout.
 *
 * The renderer is prebuilt — no dev server is started per report.
 */
export async function renderReportToHtml(report: Report): Promise<string> {
  // TODO: Implement server-side Astro rendering via the container API
  // or static build + data injection. See docs/renderer-architecture.md.
  //
  // The dispatch maps each component type to its .astro component:
  //   text    -> components/Text.astro
  //   status  -> components/Status.astro
  //   metric  -> components/Metric.astro
  //   table   -> components/Table.astro
  //   chart   -> components/Chart.astro
  //   list    -> components/List.astro
  //   code    -> components/Code.astro
  //   image   -> components/Image.astro
  //   group   -> components/Group.astro
  //   section -> components/Section.astro
  //
  // All wrapped in layouts/Report.astro with print.css applied.

  throw new Error(
    "renderReportToHtml is not yet implemented. " +
      "The component stubs exist in src/components/ — wire them up via Astro's container API."
  );
}

export type { Report, Component };
