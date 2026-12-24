/**
 * MCP adapter — exposes a `render_report` tool over the Model Context Protocol.
 *
 * The tool validates and renders a report, then returns the local report URL
 * or structured validation errors. File and stdin input remain available
 * without MCP; this is an additional adapter, not a replacement.
 *
 * Usage: agent-report mcp
 */
export async function handleMcp(): Promise<void> {
  // TODO: Implement MCP server using @modelcontextprotocol/sdk.
  //
  // Tool: render_report
  //   Input:  { report: Report }  (the full report JSON)
  //   Output: { url: string } on success
  //           { errors: ValidationError[] } on validation failure
  //
  // The MCP server runs over stdio. It shares the same validation,
  // rendering, session, and server code as the one-shot CLI path.

  console.error("agent-report: MCP adapter not yet implemented.");
  console.error("The tool schema will be: render_report({ report: Report })");
  console.error("See packages/protocol for the report schema.");
  process.exit(1);
}
