# Theming and Styling

Reports are styled by a precompiled stylesheet plus a per-document palette of
CSS custom properties. Nothing about the palette is baked into the build, so a
report can be re-themed at render time — no rebuild, no toolchain.

```bash
agent-report report.json                          # default light palette
agent-report report.json --theme dark             # dark on screen, light PDF
agent-report report.json --theme auto             # follows prefers-color-scheme
agent-report report.json --theme ./theme.json     # your own palette
agent-report report.json --css ./brand.css        # full control, appended last
```

## How a report is styled

```
theme.ts        palette tokens  →  <style>:root{--ar-*}</style>
global.css      semantic classes →  <style>.prose, .ar-*</style>   (precompiled)
print.css       print rules     →  <style media="print">…</style>  (precompiled)
--css file      your overrides  →  <style>…</style>                (appended last)
```

Order matters: later stylesheets win at equal specificity. Custom CSS therefore
overrides the built-in rules, and the `@media print` block a theme emits
overrides both when printing.

The four outputs are inlined into the HTML as `<style>` elements, so a report is
one self-contained file. The CLI's CSP allows inline styles and forbids
scripts (`script-src 'none'`), so theming can never introduce JavaScript.

## Palette tokens

Every token is an HSL triplet, which is what lets utilities apply their own
alpha (`hsl(var(--ar-success) / 0.1)`).

| Token | Used for |
| --- | --- |
| `background` | Page background |
| `foreground` | Body text |
| `muted` | Panels, code blocks, table stripes |
| `muted-foreground` | Secondary text, captions, labels |
| `border` | Dividers, card and table borders |
| `accent` | Interactive/emphasized surfaces |
| `success`, `warning`, `error`, `info` | Status accents, chart colors |
| `success-text` … `info-text` | Readable text on the matching tint |
| `chart-1` … `chart-6` | Categorical chart series |

A theme may override any subset; everything else falls back to the default.

## Theme file format

```json
{
  "name": "brand",
  "colors": {
    "foreground": "#0f172a",
    "success": "#16a34a",
    "info": "#0284c7"
  },
  "chart": ["#0ea5e9", "#8b5cf6", "#10b981"],
  "dark": {
    "colors": { "background": "#0b1220" }
  }
}
```

- `colors` accepts hex (`#16a34a`), `rgb()`, `hsl()`, or a bare `"142 71% 45%"`
  triplet. Alpha is rejected — tokens carry no alpha so the stylesheet controls it.
- `chart` is a categorical palette; a list shorter than six entries cycles, so
  two brand colors are enough.
- `dark` adds a `prefers-color-scheme: dark` override, which makes the report
  adapt to the reader's system setting.
- `print` pins the palette used for PDF export. It defaults to the light
  palette, which is why `--theme dark` still produces a printable PDF.
- Unknown keys and unknown tokens are errors, not silent fallbacks — typos
  surface immediately:

```
agent-report: styling error
theme file /path/theme.json: theme.colors has unknown token "primray" —
valid tokens: background, foreground, muted, muted-foreground, border, ...
```

## Built-in themes

| Name | Screen | PDF |
| --- | --- | --- |
| `light` (default) | Light | Light |
| `dark` | Dark | Light |
| `auto` | Follows `prefers-color-scheme` | Light |

## The semantic class vocabulary

Built-in components never hardcode a palette color; they compose these classes,
which are also the supported vocabulary for custom components:

| Class | Purpose |
| --- | --- |
| `ar-card` | Bordered container |
| `ar-panel` | Tinted container (groups) |
| `ar-surface` | Tinted container (metrics) |
| `ar-label`, `ar-caption` | Secondary text |
| `ar-title` | Semibold heading text |
| `ar-value-neutral`, `ar-value-good`, `ar-value-bad` | Metric value tones |
| `ar-tone-success/warning/error/info` | Sets `--ar-tone` for the state |
| `ar-callout`, `ar-callout-text` | State banner using `--ar-tone` |
| `ar-table`, `ar-table th`, `ar-table td` | Data table |
| `ar-series-1` … `ar-series-6` | Categorical chart colors |

These are guaranteed to be in the compiled stylesheet, unlike arbitrary
Tailwind utilities, which only exist when the renderer's own source uses them.

## Layout width

The reading column is 64rem (1024px) — wide enough for four-column tables,
side-by-side charts, and three-up metric grids, still centered with margins on
large displays. It is a single design token:

```js
// packages/renderer/tailwind.config.mjs
maxWidth: { report: "64rem" }
```

To change it for a specific report without rebuilding:

```bash
agent-report report.json --css ./wider.css
```

```css
.report { max-width: 72rem }
```

Custom CSS is appended after the compiled stylesheet, and `.report` has the same
specificity as `.max-w-report`, so the later rule wins. Print is unaffected:
`print:max-w-none` already drops the column for PDF.

## Responsive behavior

Reports are mobile-first and degrade from that column:

| Element | Narrow | From 640px | Print |
| --- | --- | --- | --- |
| Page padding | `px-4 py-6` | `px-6 py-10` | none |
| Title | `text-2xl` | `text-3xl` | `text-2xl` |
| Groups | 1 column | 2, then 3 from 1024px | 3 |
| Tables | scroll sideways | same | full width, headers repeat |
| Chart labels | `w-16` | `w-32` | short |
| Code blocks | `text-xs` | `text-sm` | wraps, never clipped |

Long unbroken strings (URLs, hashes, stack frames) cannot force horizontal
overflow: prose, table cells, and metric values all break. Print rules are
emitted after the breakpoint rules, so PDF output is never affected by
responsive ones.

## Changing the design itself

Component markup lives in `packages/renderer/src/lib/render.ts` and class
definitions in `packages/renderer/src/styles/`. Both stylesheets are inlined as
string constants for bundling, so regenerate after editing either:

```bash
cd packages/renderer
bun run build:css    # recompiles Tailwind and regenerates both inlined modules
```

`src/lib/tailwind-css.ts` and `src/lib/print-css.ts` are generated — edit
`src/styles/global.css` and `src/styles/print.css` instead. A test fails if a
class defined in `global.css` is missing from the compiled output, or if a
`--ar-*` reference has no matching token.
