/**
 * Shared Tailwind theme extension.
 *
 * Imported by two consumers that must never disagree:
 *   - tailwind.config.mjs, for the precompiled stylesheet (`bun run build:css`)
 *   - packages/cli/src/component-css.ts, which compiles utilities used by
 *     custom components at render time
 *
 * Palette entries resolve through CSS custom properties emitted per document
 * (src/lib/theme.ts), so a report is re-themable without recompiling anything.
 * Keep token names in sync with THEME_COLOR_TOKENS in src/lib/theme.ts.
 */

const token = (name) => `hsl(var(--ar-${name}) / <alpha-value>)`;

export const themeExtend = {
  colors: {
    border: token("border"),
    background: token("background"),
    foreground: token("foreground"),
    muted: token("muted"),
    "muted-foreground": token("muted-foreground"),
    accent: token("accent"),
    success: token("success"),
    "success-text": token("success-text"),
    warning: token("warning"),
    "warning-text": token("warning-text"),
    error: token("error"),
    "error-text": token("error-text"),
    info: token("info"),
    "info-text": token("info-text"),
  },
  fontFamily: {
    sans: ["system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
    mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
  },
  maxWidth: {
    // Reading column, widened on large displays by the shell's breakpoints.
    // Override per report without a rebuild:
    //   agent-report report.json --css ./wider.css
    //   .report { max-width: 72rem }
    report: "64rem",
    "report-wide": "76rem",
    "report-ultra": "88rem",
  },
};
