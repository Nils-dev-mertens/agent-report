import { describe, expect, test } from "bun:test";
import { readFile } from "fs/promises";
import { join, resolve } from "path";
import { THEME_COLOR_TOKENS, CHART_SERIES_COUNT } from "@agent-report/renderer/theme";
import { renderReportToHtml } from "@agent-report/renderer";
import { exampleReports, validateReport } from "@agent-report/protocol";
import multiPageReport from "../fixtures/multi-page-report.json";

const rendererDir = resolve(import.meta.dir, "../packages/renderer");
const read = (relative: string) => readFile(join(rendererDir, relative), "utf-8");

const compiledCss = await read("src/lib/compiled-tailwind.css");
const globalCss = await read("src/styles/global.css");
const tailwindConfig = await read("tailwind.config.mjs");
const tailwindTheme = await read("tailwind-theme.mjs");
const printCssAuthored = await read("src/styles/print.css");

function escapeForRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

describe("stylesheets stay in sync with the theme", () => {
  test("every .ar-* class defined in global.css survives compilation", () => {
    const defined = new Set(
      [...globalCss.matchAll(/\.(ar-[a-z0-9-]+)/g)].map((match) => match[1] as string)
    );
    expect(defined.size).toBeGreaterThan(10);

    const missing = [...defined].filter(
      (name) => !new RegExp(`\\.${escapeForRegex(name)}[{,:]`).test(compiledCss)
    );
    expect(missing).toEqual([]);
  });

  test("no component class is emitted without being defined", () => {
    const defined = new Set(
      [...globalCss.matchAll(/\.(ar-[a-z0-9-]+)/g)].map((match) => match[1] as string)
    );
    const compiled = new Set(
      [...compiledCss.matchAll(/\.(ar-[a-z0-9-]+)[{,:]/g)].map((match) => match[1] as string)
    );
    const extra = [...compiled].filter((name) => !defined.has(name));
    expect(extra).toEqual([]);
  });

  test("every var(--ar-*) reference resolves to a declared token", () => {
    const referenced = new Set(
      [...`${globalCss}${printCssAuthored}`.matchAll(/var\(--ar-([a-z0-9-]+)/g)].map(
        (match) => match[1] as string
      )
    );
    const known = new Set<string>(THEME_COLOR_TOKENS);
    for (let i = 1; i <= CHART_SERIES_COUNT; i += 1) known.add(`chart-${i}`);
    known.add("tone");
    known.add("tone-text");

    const unknown = [...referenced].filter((name) => !known.has(name));
    expect(unknown).toEqual([]);
  });

  test("the Tailwind palette exposes exactly the theme tokens", () => {
    const wired = [...tailwindTheme.matchAll(/token\("([a-z0-9-]+)"\)/g)].map(
      (match) => match[1] as string
    );
    expect(new Set(wired)).toEqual(new Set<string>(THEME_COLOR_TOKENS));
  });

  test("the build config and the runtime compiler share one theme object", () => {
    // Both the precompiled stylesheet and render-time compilation of custom
    // component classes must read the same palette, or they drift.
    expect(tailwindConfig).toContain("tailwind-theme.mjs");
    expect(tailwindConfig).toContain("extend: themeExtend");
  });

  test("no component hardcodes a palette color", async () => {
    const source = await readFile(join(rendererDir, "src/lib/render.ts"), "utf-8");
    expect(source).not.toMatch(/\b(?:bg|text|border)-(?:red|green|amber|blue|yellow)-\d{2,3}\b/);
    expect(source).not.toContain("prose-neutral");
    expect(source).not.toContain("print:prose-sm");
    expect(compiledCss).not.toContain(".bg-green-50");
    expect(compiledCss).not.toContain(".text-red-900");
  });
});

describe("responsive layout", () => {
  test("the shell uses a mobile-first container", async () => {
    const html = await renderReportToHtml(exampleReports["test-failure-summary"]!);
    expect(html).toContain('name="viewport" content="width=device-width, initial-scale=1.0"');
    expect(html).toContain("px-4 py-6 sm:px-6 sm:py-10");
    expect(html).not.toContain("px-6 py-10 print:max-w-none");
  });

  test("tables scroll instead of overflowing", async () => {
    const result = validateReport(multiPageReport);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);
    expect(html).toContain('class="overflow-x-auto print:overflow-visible"');
    expect(html).toContain('class="ar-table text-xs sm:text-sm print:text-xs"');
  });

  test("group grids adapt to the available width", async () => {
    const html = await renderReportToHtml(exampleReports["test-failure-summary"]!);
    expect(html).toContain('<div class="ar-grid">');
    // One column on a narrow screen, more as soon as 15rem tracks fit.
    expect(compiledCss).toContain(
      ".ar-grid{display:grid;gap:.75rem;grid-template-columns:repeat(auto-fit,minmax(min(15rem,100%),1fr))}"
    );
    // Print pins the grid so page width cannot reflow it.
    expect(printCssAuthored).toContain("grid-template-columns: repeat(3, minmax(0, 1fr))");
  });

  test("chart labels shrink on narrow screens", async () => {
    const result = validateReport(multiPageReport);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);
    expect(html).toContain("w-16 flex-shrink-0 truncate text-muted-foreground sm:w-32");
  });

  test("long unbroken strings cannot force horizontal overflow", () => {
    expect(compiledCss).toContain("overflow-wrap:anywhere");
  });

  test("the breakpoints used by the shell are present in the compiled CSS", () => {
    expect(compiledCss).toContain("@media (min-width:640px)");
    expect(compiledCss).toContain("@media (min-width:1280px)");
    expect(compiledCss).toContain("@media (min-width:1536px)");
    expect(compiledCss).toContain("@media (max-width:639px)");
  });

  test("print rules override the responsive ones", () => {
    const smIndex = compiledCss.indexOf("@media (min-width:640px)");
    const printIndex = compiledCss.indexOf("@media print");
    expect(smIndex).toBeGreaterThan(-1);
    expect(printIndex).toBeGreaterThan(smIndex);
  });
});

describe("layout width", () => {
  test("the column widens with the viewport instead of staying narrow", () => {
    expect(compiledCss).toContain(".max-w-report{max-width:64rem}");
    expect(compiledCss).toContain("@media (min-width:1280px){.xl\\:max-w-report-wide{max-width:76rem}");
    expect(compiledCss).toContain(".\\32xl\\:max-w-report-ultra{max-width:88rem}");
  });

  test("the three widths are design tokens, not inline values", () => {
    expect(tailwindTheme).toContain('report: "64rem"');
    expect(tailwindTheme).toContain('"report-wide": "76rem"');
    expect(tailwindTheme).toContain('"report-ultra": "88rem"');
  });

  test("the shell applies the width tokens from the smallest breakpoint up", async () => {
    const html = await renderReportToHtml(exampleReports["test-failure-summary"]!);
    expect(html).toContain("mx-auto w-full max-w-report");
    expect(html).toContain("xl:max-w-report-wide");
    expect(html).toContain("2xl:max-w-report-ultra");
    expect(html).toContain("print:max-w-none");
  });

  test("print drops the responsive column so PDFs keep the full page box", () => {
    expect(printCssAuthored).toContain("max-width: none");
    const printShell = printCssAuthored.slice(printCssAuthored.indexOf(".report {"));
    expect(printShell).toContain("margin-inline: 0");
    expect(printShell).toContain("padding: 0");
  });

  test("caller CSS can widen it per report without a rebuild", async () => {
    const html = await renderReportToHtml(exampleReports["test-failure-summary"]!, {
      css: ".report{max-width:96rem}",
    });
    const override = html.indexOf(".report{max-width:96rem}");
    const widest = html.indexOf(".\\32xl\\:max-w-report-ultra{max-width:88rem}");
    const printSheet = html.indexOf('media="print"');
    expect(override).toBeGreaterThan(-1);
    // After the widest built-in breakpoint rule and after the print styles, so
    // it wins both on screen and in the PDF.
    expect(override).toBeGreaterThan(widest);
    expect(printSheet).toBeGreaterThan(widest);
    expect(printSheet).toBeLessThan(override);
  });
});

describe("charts use the categorical palette", () => {
  test("series classes cycle through the palette", async () => {
    const result = validateReport(multiPageReport);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);
    const series = [...html.matchAll(/ar-series-(\d)/g)].map((m) => m[1]);
    expect(series.length).toBeGreaterThan(0);
    expect(new Set(series).size).toBeGreaterThan(1);
    expect(html).not.toContain("bg-info h-full rounded");
  });

  test("a monochrome report still gets a distinct color per series", async () => {
    const result = validateReport({
      version: "1.0.0",
      title: "Chart",
      components: [
        {
          type: "chart",
          chartType: "pie",
          title: "Split",
          labels: ["a", "b", "c"],
          values: [1, 1, 1],
        },
      ],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);
    expect(html).toContain("ar-series-1");
    expect(html).toContain("ar-series-2");
    expect(html).toContain("ar-series-3");
  });
});
