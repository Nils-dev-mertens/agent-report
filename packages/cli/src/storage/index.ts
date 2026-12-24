import { randomBytes } from "crypto";
import { mkdir, writeFile, rm } from "fs/promises";
import { join } from "path";
import { tmpdir } from "os";
import type { Report } from "@agent-report/protocol";

export interface Session {
  /** Unguessable token required to view the report. */
  token: string;
  /** Directory where session files live. */
  dir: string;
  /** Rendered HTML. */
  html: string;
  /** The validated report object. */
  report: Report;
  /** Whether this session is preserved (--out) or temporary. */
  preserved: boolean;
  /** Remove temporary files. No-op for preserved sessions. */
  cleanup: () => Promise<void>;
}

export interface CreateSessionOptions {
  outDir?: string;
  html: string;
  report: Report;
}

/**
 * Create a report session.
 *
 * Reports are temporary by default: files live in a temp dir and are
 * cleaned up when the process exits. Using --out preserves the output.
 */
export async function createSession(options: CreateSessionOptions): Promise<Session> {
  const token = randomBytes(32).toString("hex"); // 256-bit unguessable token
  const preserved = !!options.outDir;

  const dir = options.outDir
    ? options.outDir
    : join(tmpdir(), `agent-report-${token.slice(0, 12)}`);

  await mkdir(dir, { recursive: true });

  const htmlPath = join(dir, "index.html");
  const reportPath = join(dir, "report.json");

  await writeFile(htmlPath, options.html, "utf-8");
  await writeFile(reportPath, JSON.stringify(options.report, null, 2), "utf-8");

  return {
    token,
    dir,
    html: options.html,
    report: options.report,
    preserved,
    cleanup: async () => {
      if (!preserved) {
        await rm(dir, { recursive: true, force: true });
      }
    },
  };
}
