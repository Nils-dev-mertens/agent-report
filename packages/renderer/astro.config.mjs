import { defineConfig } from "astro/config";
import tailwind from "@astrojs/tailwind";

// The renderer is prebuilt. The CLI serves the built output and injects
// report data — no Astro dev server is started per report.
export default defineConfig({
  output: "static",
  integrations: [tailwind({ applyBaseStyles: false })],
  build: {
    inlineStylesheets: "auto",
  },
  vite: {
    build: {
      cssCodeSplit: false,
    },
  },
});
