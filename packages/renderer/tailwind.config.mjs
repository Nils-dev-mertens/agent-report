/** @type {import('tailwindcss').Config} */

// Palette entries resolve through CSS custom properties so a report can be
// re-themed at render time without recompiling this file. The property values
// are emitted per document by packages/renderer/src/lib/theme.ts — keep the
// token names in sync with THEME_COLOR_TOKENS there.
const token = (name) => `hsl(var(--ar-${name}) / <alpha-value>)`;

export default {
  content: [
    "./src/**/*.{astro,html,js,jsx,md,mdx,ts,tsx}",
    // Generated stylesheets must not be scanned: they contain the previous
    // build's class names and would keep dead utilities alive forever.
    "!./src/lib/tailwind-css.ts",
    "!./src/lib/print-css.ts",
    "!./src/lib/compiled-tailwind.css",
  ],
  theme: {
    extend: {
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
        // Reading column. Override per report without a rebuild:
        //   agent-report report.json --css ./wider.css
        //   .report { max-width: 72rem }
        report: "64rem",
      },
    },
  },
  plugins: [],
};
