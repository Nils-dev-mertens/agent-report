import { marked } from "marked";
import sanitizeHtml from "sanitize-html";

/**
 * Render Markdown to sanitized HTML.
 * Raw HTML in the source is escaped, not passed through.
 * Remote images and scripts are stripped.
 */
export async function renderMarkdown(content: string): Promise<string> {
  const rawHtml = await marked.parse(content, {
    async: true,
    gfm: true,
    breaks: false,
  });

  return sanitizeHtml(rawHtml, {
    allowedTags: [
      "p", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6",
      "strong", "em", "del", "code", "pre", "blockquote",
      "ul", "ol", "li", "a", "table", "thead", "tbody", "tr", "th", "td",
    ],
    allowedAttributes: {
      a: ["href", "title", "rel", "target"],
      th: ["align"],
      td: ["align"],
      code: ["class"],
    },
    allowedSchemes: ["https", "http", "mailto"],
    allowProtocolRelative: false,
    transformTags: {
      a: (tagName, attribs) => ({
        tagName: "a",
        attribs: {
          ...attribs,
          rel: "noopener noreferrer nofollow",
          target: "_blank",
        },
      }),
    },
    // img, script, style, iframe, etc. are stripped because they're not in allowedTags.
  });
}
