/**
 * Highlight a code block using Shiki.
 * Falls back to escaped plain text if the language is unknown or shiki is unavailable.
 *
 * Shiki is loaded lazily via dynamic import so it's only fetched when a
 * code block is actually rendered — keeps cold start fast.
 */
export async function highlightCode(code: string, language: string): Promise<string> {
  try {
    const { codeToHtml } = await import("shiki");
    const html = await codeToHtml(code, {
      lang: language,
      theme: "github-light",
    });
    // Extract just the inner <code> content — we wrap it in our own <pre>.
    const match = html.match(/<code[^>]*>([\s\S]*?)<\/code>/);
    return match?.[1] ?? escapeHtml(code);
  } catch {
    return escapeHtml(code);
  }
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
