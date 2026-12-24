# Renderer Architecture

How the prebuilt Astro renderer works without a per-report dev server.

## Overview

The renderer is **prebuilt** — Astro compiles the component library once at install/build time. The CLI never starts an Astro dev server for individual reports.

```
┌─────────────────────────────────────────────┐
│                 CLI process                  │
│                                              │
│  1. Read + validate report JSON              │
│  2. Call renderReportToHtml(report)          │
│  3. Astro renders components server-side     │
│  4. Returns standalone HTML string           │
│  5. Serve via localhost HTTP + session token │
│  6. Optional: drive browser for PDF          │
└─────────────────────────────────────────────┘
```

## Rendering approaches (to be decided during implementation)

### Option A: Astro Container API (recommended)

Use Astro's experimental Container API to render `.astro` components to HTML strings directly from the CLI process, without a server.

```typescript
import { experimental_AstroContainer as AstroContainer } from "astro/container";
import Text from "./components/Text.astro";

const container = await AstroContainer.create();
const html = await container.renderToString(Text, {
  props: { component: { type: "text", content: "Hello" } },
});
```

**Pros:** Full Astro component model, server-side rendering, no build step per report.
**Cons:** Container API is experimental in Astro 4.x.

### Option B: Static build + data injection

Build the renderer to static HTML/JS/CSS. The CLI injects the report JSON into a `<script>` tag and the page hydrates client-side.

**Pros:** Simple, well-understood, fast cold start.
**Cons:** More client-side JS than ideal; spec prefers server-side rendering.

### Option C: Server build + per-request rendering

Build the renderer as an Astro server build. The CLI imports the built server entry and calls it per report.

**Pros:** Full SSR, production-grade.
**Cons:** Heavier build output, more complex integration.

## Component dispatch

The `renderReportToHtml` function in `packages/renderer/src/lib/render.ts` maps each component type to its Astro component:

```
text    → components/Text.astro
status  → components/Status.astro
metric  → components/Metric.astro
table   → components/Table.astro
chart   → components/Chart.astro
list    → components/List.astro
code    → components/Code.astro
image   → components/Image.astro
group   → components/Group.astro
section → components/Section.astro
```

All components are wrapped in `layouts/Report.astro` which applies `global.css` (Tailwind) and `print.css` (print/PDF styles).

## Print / PDF pipeline

1. HTML is rendered with print styles applied via `@media print`.
2. For PDF export, the CLI detects an installed Chrome/Edge/Chromium.
3. Playwright (playwright-core) drives the installed browser to print to PDF.
4. If no browser is found, the user is directed to browser print as a fallback.
5. Never silently downloads a browser binary.

## Performance targets

- Cold-start time: measure and optimize.
- Time to first rendered HTML: measure and optimize.
- Installation size: keep lightweight.
