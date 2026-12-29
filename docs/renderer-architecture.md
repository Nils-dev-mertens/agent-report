# Renderer Architecture

How a validated report becomes standalone HTML, with no per-report build step.

## Overview

The renderer is a **pure TypeScript function** that returns an HTML string. It
has no framework runtime, starts no server, and loads no client-side JavaScript.
Everything it needs — stylesheets, palette, highlighted code — is in the string.

```
┌──────────────────────────────────────────────┐
│                 CLI process                   │
│                                               │
│  1. Read + validate report JSON (Zod)         │
│  2. Resolve theme (name or JSON file)         │
│  3. renderReportToHtml(report, options)       │
│       ├─ palette      → <style>:root{--ar-*}   │
│       ├─ global.css   → <style> (precompiled)  │
│       ├─ print.css    → <style media="print">  │
│       └─ --css        → <style> (appended last)│
│  4. Returns standalone HTML string            │
│  5. Serve via localhost HTTP + session token  │
│  6. Optional: drive installed browser for PDF │
└──────────────────────────────────────────────┘
```

## Why not render through Astro components

The project originally kept a parallel set of `.astro` components as "design
reference" while production rendering used `src/lib/render.ts`. That failed in
practice:

- the `.astro` files were never imported, and the layout rendered an empty body,
  so `bun run dev` showed a report with no components;
- ten components' class lists lived in two places and drifted;
- the docs claimed the TS renderer dispatched to the `.astro` components, which
  it never did.

They have been removed. `src/lib/render.ts` is the single implementation, and
Astro is used only for the local preview (`src/pages/preview.ts`, which returns
the rendered string as a raw response, plus `src/pages/index.astro`, which
forwards to it). The preview cannot disagree with production output because it
is the same code path.

## Component dispatch

`renderComponent` in `src/lib/render.ts` switches on the `type` discriminator:

```
text    → renderText       group   → renderGroup
status  → renderStatus     section → renderSection
metric  → renderMetric     default → custom component registry
table   → renderTable              (src/lib/custom.ts)
chart   → renderChart
list    → renderList
code    → renderCode
image   → renderImage
```

`group` and `section` recurse; nesting depth becomes the heading level, capped
at `h6`.

## Styling pipeline

Two authored stylesheets, both inlined as generated string constants so the CLI
works when compiled to a single binary:

```
src/styles/global.css  ──tailwindcss CLI──▶  src/lib/compiled-tailwind.css
                                                   │
src/styles/print.css   ──────────────────────────┐ │
                                                 ▼ ▼
                            scripts/inline-css.ts
                                                 │
                        src/lib/tailwind-css.ts  +  src/lib/print-css.ts
                                                 │
                                        src/lib/styles.ts
```

Palette values are deliberately *not* part of either stylesheet. They are CSS
custom properties emitted per document from `src/lib/theme.ts`, so a report can
be re-themed at render time without rebuilding:

```ts
renderReportToHtml(report, {
  theme: { colors: { foreground: "#0f172a" } },
  css: "body{letter-spacing:.01em}",
});
```

Two consequences worth knowing:

- **Tailwind tree-shaking applies to the `.ar-*` classes too.** A class in
  `@layer components` is only emitted if its name appears verbatim in the scanned
  source, so dynamic names like `` `ar-series-${i}` `` silently vanish. Chart
  series and status tones therefore live as literal arrays/maps in `render.ts`.
- **Generated files are excluded from the content glob.** `tailwind-css.ts`
  contains the previous build's CSS; scanning it would keep every dead utility
  alive forever.

`bun test tests/styling.test.ts` guards both failure modes: every `.ar-*` class
defined in `global.css` must appear in the compiled output, and every
`var(--ar-*)` reference must resolve to a declared token.

See [theming.md](theming.md) for the token list, theme file format, and the
semantic class vocabulary.

## Responsive and print output

Layout is mobile-first utilities in `render.ts`; print overrides live in
`print.css`. Tailwind emits `sm:`/`lg:` breakpoint blocks before the `print:`
block, so print rules win even where a component sets responsive sizes.

Print is a primary output, so:

- `thead` is `table-header-group` and repeats across pages;
- rows, list items, callouts, metrics, charts, and images avoid breaking;
- code wraps (`white-space: pre-wrap`) rather than clipping;
- status banners keep icon + text label, so meaning survives greyscale printing;
- heavy tints are paired with 1px borders for printers that drop backgrounds.

## PDF / print pipeline

1. HTML is rendered with `@media print` styles and a `@media print` palette
   override, so a dark on-screen theme still prints light.
2. The CLI detects an installed Chrome/Edge/Chromium.
3. Playwright drives that browser with `printBackground: true` and
   `preferCSSPageSize: true`, so `@page` rules in `print.css` decide the page box.
4. If no browser is found, the user is directed to browser print as a fallback.
5. A browser binary is never downloaded silently.

## Performance targets

- Cold-start time: measure and optimize.
- Time to first rendered HTML: measure and optimize.
- Installation size: keep lightweight.
