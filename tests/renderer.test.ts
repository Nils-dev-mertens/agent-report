import { describe, expect, test } from "bun:test";
import { renderMarkdown } from "../packages/renderer/src/lib/markdown.ts";

describe("markdown sanitization", () => {
  test("renders basic markdown", async () => {
    const html = await renderMarkdown("# Hello\n\nSome **bold** text.");
    expect(html).toContain("<h1>");
    expect(html).toContain("<strong>bold</strong>");
  });

  test("strips script tags", async () => {
    const html = await renderMarkdown('Hello <script>alert("xss")</script> world');
    expect(html).not.toContain("<script>");
    expect(html).not.toContain("alert");
  });

  test("strips img tags (remote images disabled by default)", async () => {
    const html = await renderMarkdown("![alt](https://evil.com/track.png)");
    expect(html).not.toContain("<img");
  });

  test("strips iframe and object tags", async () => {
    const html = await renderMarkdown('<iframe src="https://evil.com"></iframe>');
    expect(html).not.toContain("<iframe");
  });

  test("allows safe https links", async () => {
    const html = await renderMarkdown("[link](https://example.com)");
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer nofollow"');
  });

  test("blocks javascript: URLs", async () => {
    const html = await renderMarkdown("[click](javascript:alert(1))");
    expect(html).not.toContain("javascript:");
  });

  test("renders code blocks", async () => {
    const html = await renderMarkdown("```ts\nconst x = 1;\n```");
    expect(html).toContain("<code");
  });

  test("renders tables from GFM", async () => {
    const md = "| A | B |\n|---|---|\n| 1 | 2 |";
    const html = await renderMarkdown(md);
    expect(html).toContain("<table>");
    expect(html).toContain("<td>1</td>");
  });
});
