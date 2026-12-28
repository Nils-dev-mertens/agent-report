#!/usr/bin/env bun
/**
 * Regenerate the inlined CSS modules from their authored sources.
 *
 *   src/styles/print.css           → src/lib/print-css.ts
 *   src/lib/compiled-tailwind.css  → src/lib/tailwind-css.ts
 *
 * CSS is inlined as string constants so the renderer works when bundled or
 * compiled to a single binary — no runtime file reads needed.
 *
 * Run after `build:css` (which produces compiled-tailwind.css).
 * Usage: bun run scripts/inline-css.ts
 */
import { readFile, writeFile } from "fs/promises";
import { join } from "path";

const srcDir = join(import.meta.dir, "../src");
const libDir = join(srcDir, "lib");

interface Target {
  source: string;
  output: string;
  exportName: string;
  doc: string;
}

const targets: Target[] = [
  {
    source: join(libDir, "compiled-tailwind.css"),
    output: join(libDir, "tailwind-css.ts"),
    exportName: "tailwindCssRaw",
    doc: "Compiled Tailwind CSS",
  },
  {
    source: join(srcDir, "styles/print.css"),
    output: join(libDir, "print-css.ts"),
    exportName: "printCssRaw",
    doc: "Print styles",
  },
];

for (const target of targets) {
  const css = await readFile(target.source, "utf-8");

  // Escape anything that would break the generated template literal.
  const escaped = css
    .replace(/\\/g, "\\\\")
    .replace(/`/g, "\\`")
    .replace(/\$\{/g, "\\${");

  const output = `/** ${target.doc} — inlined as a string for bundling/compilation. */
/* Auto-generated from ${target.source.replace(/^.*\/src\//, "src/")} by scripts/inline-css.ts — do not edit manually. */
export const ${target.exportName} = \`${escaped}\`;
`;

  await writeFile(target.output, output, "utf-8");
  console.log(`Wrote ${target.output} (${output.length} bytes)`);
}
