import { readFile } from "fs/promises";

/**
 * Read report JSON from a file path or stdin.
 *
 * If `file` is provided, reads from disk.
 * If `file` is "-" or omitted, reads from stdin.
 */
export async function readInput(file?: string): Promise<string> {
  if (file && file !== "-") {
    try {
      return await readFile(file, "utf-8");
    } catch (err) {
      throw new Error(
        `Failed to read input file: ${file}\n` +
          (err instanceof Error ? err.message : String(err))
      );
    }
  }

  // Read from stdin.
  return readStdin();
}

async function readStdin(): Promise<string> {
  // If stdin is a TTY, there's no piped input — show usage.
  if (process.stdin.isTTY) {
    throw new Error(
      "No input provided.\n\n" +
        "Usage:\n" +
        "  agent-report < report.json       (pipe from stdin)\n" +
        "  agent-report report.json         (read from file)\n" +
        "  agent-report --schema            (see expected structure)\n" +
        "  agent-report --prompt            (see agent instructions)"
    );
  }

  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks).toString("utf-8");
}
