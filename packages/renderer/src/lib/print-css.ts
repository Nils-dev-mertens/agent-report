/** Print styles — inlined as a string for bundling/compilation. */
/* Auto-generated from src/styles/print.css by scripts/inline-css.ts — do not edit manually. */
export const printCssRaw = `/* ==========================================================================
   Print styles — PDF quality is a primary requirement, not an afterthought.
   Tested against the multi-page fixture for both A4 and US Letter.

   Color values are not set here: the renderer emits a \`@media print\` palette
   override (src/lib/theme.ts) so PDFs are always printed on the theme's print
   palette, which defaults to the light one.
   ========================================================================== */

@page {
  size: A4;
  margin: 18mm 16mm;
}

@page letter {
  size: letter;
  margin: 0.75in 0.65in;
}

@media print {
  html {
    font-size: 11pt;
  }

  body {
    background: hsl(var(--ar-background));
    color: hsl(var(--ar-foreground));
  }

  /* The screen shell widens on large displays; paper always uses the full
     page box, so the responsive column is dropped here regardless of the
     order in which the compiled stylesheets are emitted. */
  .report {
    max-width: none;
    margin-inline: 0;
    padding: 0;
  }

  /* --- Page breaks ---------------------------------------------------- */

  .report-header {
    break-after: avoid;
  }

  .component-section {
    break-before: auto;
  }

  .component-section > .section-title {
    break-after: avoid;
  }

  h1, h2, h3, h4, h5, h6 {
    break-after: avoid;
  }

  /* --- Tables ---------------------------------------------------------- */

  table {
    break-inside: auto;
  }

  thead {
    display: table-header-group; /* repeat headers across pages */
  }

  tfoot {
    display: table-footer-group;
  }

  tr {
    break-inside: avoid;
  }

  /* --- Lists ----------------------------------------------------------- */

  li {
    break-inside: avoid;
  }

  /* --- Code blocks ------------------------------------------------------ */

  pre {
    break-inside: auto;
    white-space: pre-wrap;
    word-break: break-all;
    overflow: visible;
  }

  code {
    font-size: 9pt;
  }

  /* --- Charts & images --------------------------------------------------- */

  .component-chart,
  .component-image {
    break-inside: avoid;
  }

  img {
    max-width: 100%;
    max-height: 80vh;
    width: auto;
    height: auto;
  }

  /* --- Status: understandable without colour ----------------------------- */

  .component-status {
    border: 1px solid hsl(var(--ar-border));
    border-left-width: 4px;
  }

  .ar-step-marker,
  .ar-change-badge {
    border-color: hsl(var(--ar-border));
  }

  .status-icon {
    /* Icons (✓ ⚠ ✕ ℹ) carry the meaning without relying on colour. */
    font-weight: bold;
  }

  /* --- Groups & metrics --------------------------------------------------- */

  .component-group {
    break-inside: avoid;
    border: 1px solid hsl(var(--ar-border));
  }

  /* Long lists may split across pages, but their heading must not be stranded
     at the bottom of one. */
  .component-keyvalues > .ar-label,
  .component-steps > .ar-label,
  .component-filechanges > figcaption {
    break-after: avoid;
  }

  /* Fixed columns on paper: an adaptive grid would reflow per page width. */
  .ar-grid {
    gap: 0.5rem;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .component-metric {
    break-inside: avoid;
    border: 1px solid hsl(var(--ar-border));
  }

  /* --- Links ---------------------------------------------------------------- */

  a {
    color: hsl(var(--ar-foreground));
    text-decoration: underline;
  }

  a[href^="http"]::after {
    content: " (" attr(href) ")";
    font-size: 8pt;
    color: hsl(var(--ar-muted-foreground));
    word-break: break-all;
  }

  /* --- Hide non-print elements ------------------------------------------------ */

  .no-print,
  .print\\:hidden {
    display: none !important;
  }
}
`;
