/**
 * JSONL streaming input — DEFERRED until after the one-shot workflow,
 * PDF output, and agent integration are established.
 *
 * When implemented, streaming must:
 * - Use append-only JSONL events (one complete report per line, or
 *   an initial report followed by append events).
 * - Use the same underlying component protocol as one-shot rendering.
 * - Handle malformed events and incomplete input without crashing.
 * - Use SSE for pushing updates to the browser.
 *
 * Keyed replacement, patching, and live-updating metrics require a
 * separate explicit decision and must not be left ambiguous.
 *
 * Illustrative future usage:
 *   some-agent-command | agent-report --stream
 */
export {};
