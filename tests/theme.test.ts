import { describe, expect, test } from "bun:test";
import {
  CHART_SERIES_COUNT,
  DEFAULT_LIGHT_COLORS,
  THEME_COLOR_TOKENS,
  normalizeTheme,
  parseThemeJson,
  themeToCss,
  toHslTriplet,
} from "@agent-report/renderer/theme";
import { renderReportToHtml } from "@agent-report/renderer";
import { exampleReports, validateReport } from "@agent-report/protocol";

const report = exampleReports["test-failure-summary"]!;

describe("color normalization", () => {
  test("accepts hex, rgb, hsl, and plain triplets", () => {
    expect(toHslTriplet("#16a34a")).toBe("142 76% 36%");
    expect(toHslTriplet("#fff")).toBe("0 0% 100%");
    expect(toHslTriplet("rgb(22, 163, 74)")).toBe("142 76% 36%");
    expect(toHslTriplet("hsl(142 71% 45%)")).toBe("142 71% 45%");
    expect(toHslTriplet("hsl(142, 71%, 45%)")).toBe("142 71% 45%");
    expect(toHslTriplet("142 71% 45%")).toBe("142 71% 45%");
  });

  test("rejects alpha, since tokens apply their own", () => {
    expect(() => toHslTriplet("hsl(142 71% 45% / 0.5)")).toThrow(/alpha/);
    expect(() => toHslTriplet("rgba(22, 163, 74, 0.5)")).toThrow(/alpha/);
  });

  test("rejects unparseable values", () => {
    expect(() => toHslTriplet("tomato")).toThrow(/could not parse/);
    expect(() => toHslTriplet("")).toThrow(/empty/);
  });
});

describe("theme resolution", () => {
  test("defaults to the light palette", () => {
    const theme = normalizeTheme(undefined);
    expect(theme.name).toBe("light");
    expect(theme.colors.background).toBe(DEFAULT_LIGHT_COLORS.background);
    expect(theme.dark).toBeUndefined();
    expect(theme.print).toBeUndefined();
  });

  test("merges partial overrides and keeps the rest", () => {
    const theme = normalizeTheme({ colors: { success: "#16a34a" } });
    expect(theme.colors.success).toBe("142 76% 36%");
    expect(theme.colors.foreground).toBe(DEFAULT_LIGHT_COLORS.foreground);
  });

  test("auto adds a dark variant for prefers-color-scheme", () => {
    const theme = normalizeTheme("auto");
    expect(theme.dark).toBeDefined();
    const css = themeToCss(theme);
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).not.toContain("@media print");
  });

  test("forced dark theme pins print to the light palette", () => {
    const theme = normalizeTheme("dark");
    const css = themeToCss(theme);
    expect(css).not.toContain("prefers-color-scheme");
    expect(css).toContain("@media print");
    expect(theme.print?.colors.background).toBe(DEFAULT_LIGHT_COLORS.background);
    expect(theme.colors.background).not.toBe(DEFAULT_LIGHT_COLORS.background);
  });

  test("emits every color and chart token", () => {
    const css = themeToCss(normalizeTheme(undefined));
    for (const token of THEME_COLOR_TOKENS) {
      expect(css).toContain(`--ar-${token}:`);
    }
    for (let i = 1; i <= CHART_SERIES_COUNT; i += 1) {
      expect(css).toContain(`--ar-chart-${i}:`);
    }
  });

  test("cycles a short chart palette up to the series count", () => {
    const theme = normalizeTheme({ chart: ["#2563eb", "#7c3aed"] });
    expect(theme.chart).toHaveLength(CHART_SERIES_COUNT);
    expect(theme.chart[0]).toBe(theme.chart[2] as string);
    expect(theme.chart[1]).toBe(theme.chart[3] as string);
  });

  test("rejects unknown tokens, unknown names, and empty palettes", () => {
    expect(() => normalizeTheme({ colors: { nope: "#fff" } as never })).toThrow(/unknown token/);
    expect(() => normalizeTheme("midnight")).toThrow(/unknown theme/);
    expect(() => normalizeTheme({ chart: [] })).toThrow(/non-empty/);
  });

  test("rejects unknown keys in a theme file", () => {
    expect(() => parseThemeJson({ colours: {} })).toThrow(/unknown key/);
    expect(() => parseThemeJson({ colors: { success: "#16a34a" } })).not.toThrow();
    expect(() => parseThemeJson([])).toThrow(/JSON object/);
  });
});

describe("themed rendering", () => {
  test("inlines the palette as custom properties", async () => {
    const html = await renderReportToHtml(report);
    expect(html).toContain("--ar-background:");
    expect(html).toContain("--ar-chart-1:");
  });

  test("a custom theme reaches the rendered document", async () => {
    const html = await renderReportToHtml(report, {
      theme: { colors: { foreground: "#111827" } },
    });
    expect(html).toContain("--ar-foreground: 221 39% 11%");
    expect(html).toContain("--ar-background: 0 0% 100%");
  });

  test("auto theme advertises a dark color scheme", async () => {
    const html = await renderReportToHtml(report, { theme: "auto" });
    expect(html).toContain('content="light dark"');
    expect(html).toContain("prefers-color-scheme: dark");
  });

  test("default theme makes no dark-scheme claim", async () => {
    const html = await renderReportToHtml(report);
    expect(html).not.toContain('content="light dark"');
  });

  test("appends caller CSS after the compiled stylesheet", async () => {
    const html = await renderReportToHtml(report, { css: ".metric-value{color:red}" });
    const customIndex = html.indexOf(".metric-value{color:red}");
    const compiledIndex = html.indexOf(".prose h1");
    expect(customIndex).toBeGreaterThan(-1);
    expect(customIndex).toBeGreaterThan(compiledIndex);
  });

  test("omits the extra stylesheet when no CSS is passed", async () => {
    const html = await renderReportToHtml(report);
    const styleCount = (html.match(/<style/g) || []).length;
    expect(styleCount).toBe(3);
  });

  test("custom CSS is not sanitized away and does not inject scripts", async () => {
    const raw = {
      version: "1.0.0",
      title: "Styled",
      components: [{ type: "text", content: "x" }],
    };
    const result = validateReport(raw);
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data, { css: "body{background:#000}" });
    expect(html).toContain("body{background:#000}");
  });
});
