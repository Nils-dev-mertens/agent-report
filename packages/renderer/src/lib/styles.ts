import { printCssRaw } from "./print-css.ts";
import { tailwindCssRaw } from "./tailwind-css.ts";

/**
 * Stylesheets inlined as string constants so the renderer works when bundled
 * or compiled to a single binary — no runtime file reads needed.
 *
 * Both files are generated from their authored sources:
 *   src/lib/compiled-tailwind.css  → tailwind-css.ts
 *   src/styles/print.css           → print-css.ts
 *
 * Regenerate after changing classes or print rules:
 *   cd packages/renderer && bun run build:css
 *
 * Palette values are not part of either stylesheet — they are CSS custom
 * properties emitted per document by ./theme.ts.
 */
export const globalCss = tailwindCssRaw;

/** Print-specific styles for PDF export. */
export const printCss = printCssRaw;
