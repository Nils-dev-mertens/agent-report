import { defineConfig } from "astro/config";

// The renderer is prebuilt. Astro is only used for local preview (`bun run dev`)
// and it renders through the production path (src/lib/render.ts), so there is no
// Astro-specific styling integration to keep in sync.
//
// Tailwind is compiled by `bun run build:css` into src/lib/compiled-tailwind.css
// and inlined as a string — see scripts/inline-css.ts.
export default defineConfig({
  output: "static",
  build: {
    inlineStylesheets: "auto",
  },
  vite: {
    build: {
      cssCodeSplit: false,
    },
  },
});
