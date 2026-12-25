import { printCssRaw } from "./print-css.ts";
import { tailwindCssRaw } from "./tailwind-css.ts";

/**
 * Global styles (compiled Tailwind + custom prose styles).
 * Inlined as string constants so the renderer works when bundled or compiled
 * to a single binary — no runtime file reads needed.
 *
 * To regenerate tailwind-css.ts after changing classes:
 *   cd packages/renderer && bun run build:css && bun run scripts/inline-css.ts
 */
export const globalCss = tailwindCssRaw;

/** Print-specific styles for PDF export. */
export const printCss = printCssRaw;
