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
| `ar-tone-success/warning/error/info/muted` | Sets `--ar-tone` for the state |
| `ar-callout`, `ar-callout-text` | State banner using `--ar-tone` |
| `ar-change-badge` | Change-state chip; combine with an `ar-tone-*` class |
| `ar-stat-add`, `ar-stat-del` | Diffstat counts |
| `ar-step-marker` | Numbered marker of the `steps` component |
| `ar-grid` | Adaptive grid: as many 15rem columns as fit |
| `ar-table`, `ar-table th`, `ar-table td` | Data table |
| `ar-series-1` … `ar-series-6` | Categorical chart colors |

These are guaranteed to be in the compiled stylesheet, unlike arbitrary
Tailwind utilities, which only exist when the renderer's own source uses them.

## Layout width

The column grows with the viewport instead of staying a narrow reading measure:
reports are data-dense, and a 1024px cap wasted half of a desktop display.

| Viewport | Column | Gutters |
| --- | --- | --- |
| < 640px | full width | `px-4` |
| ≥ 640px | `max-w-report` (64rem) | `px-6` |
| ≥ 1280px | `max-w-report-wide` (76rem) | `px-10` |
| ≥ 1536px | `max-w-report-ultra` (88rem) | `px-10` |

The three widths are design tokens in one place:

```js
// packages/renderer/tailwind-theme.mjs
maxWidth: { report: "64rem", "report-wide": "76rem", "report-ultra": "88rem" }
```

To change the column for a single report without rebuilding:

```bash
agent-report report.json --css ./wider.css
```

```css
.report { max-width: 96rem }
```

Custom CSS is appended after the compiled stylesheet, and `.report` has the same
specificity as the `max-w-*` utilities, so the later rule wins — including at the
breakpoints that set the responsive widths, because it comes after them.

Print is unaffected by any of this: `print:max-w-none` drops the column, and
`src/styles/print.css` restates `max-width: none`, zero margins and zero padding
on `.report` in a stylesheet emitted after the screen one, so a PDF always uses
the full page box no matter which width won on screen.

## Adaptive grids

`group` and the `keyValues` pairs lay out in `.ar-grid`:
`repeat(auto-fit, minmax(min(15rem, 100%), 1fr))`. Columns are not fixed per
breakpoint — as many 15rem columns as fit *in the container* are used, and empty
tracks collapse, so three metrics show three up while four show four up instead
of leaving an orphan on a second row. Sizing against the container, not the
viewport, keeps the same grid correct inside a nested group or a narrow card,
and `min(15rem, 100%)` means a track never overflows a phone narrower than
15rem. On paper the grid is pinned to three columns (`print.css`), so page width
cannot reflow the layout.

## Responsive behavior

Reports are mobile-first and degrade from that column:

| Element | Narrow | From 640px | From 1280px | Print |
| --- | --- | --- | --- | --- |
| Page padding | `px-4 py-6` | `px-6 py-10` | `px-10` | none |
| Column | full width | `64rem` | `76rem`, `88rem` from 1536px | full page box |
| Title | `text-2xl` | `text-3xl` | same | `text-2xl` |
| Groups | 1 column | as many 15rem columns as fit | same | 3 |
| Tables | scroll sideways | same | same | full width, headers repeat |
| Key/value pairs | 1 column | 2 | 3 | 3 |
| Chart labels | `w-16` | `w-32` | same | short |
| Code blocks | `text-xs` | `text-sm` | same | wraps, never clipped |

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
