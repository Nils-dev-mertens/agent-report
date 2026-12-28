/** @type {import('tailwindcss').Config} */
import { themeExtend } from "./tailwind-theme.mjs";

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
    extend: themeExtend,
  },
  plugins: [],
};
