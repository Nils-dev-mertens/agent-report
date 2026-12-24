/** Print styles — exported as a string for inlining into rendered HTML. */
export const printCssRaw = `
/* ==========================================================================
   Print styles — PDF quality is a primary requirement, not an afterthought.
   Tested against the multi-page fixture for both A4 and US Letter.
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
  html { font-size: 11pt; }
  body { background: white; color: black; }

  .report-header { break-after: avoid; }
  .component-section { break-before: auto; }
  .component-section > .section-title { break-after: avoid; }
  h1, h2, h3, h4, h5, h6 { break-after: avoid; }

  table { break-inside: auto; }
  thead { display: table-header-group; }
  tfoot { display: table-footer-group; }
  tr { break-inside: avoid; }
  li { break-inside: avoid; }

  pre {
    break-inside: auto;
    white-space: pre-wrap;
    word-break: break-all;
    overflow: visible;
  }
  code { font-size: 9pt; }

  .component-chart, .component-image { break-inside: avoid; }
  img { max-width: 100%; max-height: 80vh; width: auto; height: auto; }

  .component-status { border: 1px solid #999; border-left-width: 4px; }
  .status-icon { font-weight: bold; }

  .component-group { break-inside: avoid; border: 1px solid #ccc; }
  .component-metric { break-inside: avoid; border: 1px solid #ccc; }

  a { color: black; text-decoration: underline; }
  a[href^="http"]::after {
    content: " (" attr(href) ")";
    font-size: 8pt;
    color: #555;
    word-break: break-all;
  }

  .no-print, .print\\:hidden { display: none !important; }
}
`;
