import type { Report } from "./report.ts";

/**
 * Realistic examples injected into `--prompt` output so agents can
 * pattern-match against known-good reports.
 */
export const exampleReports: Record<string, Report> = {
  "task-completion": {
    version: "1.0.0",
    title: "Fix retry backoff in the API client",
    subtitle: "One commit on `fix/retry-backoff`; every check is green.",
    metadata: {
      generator: "my-coding-agent",
      context: { branch: "fix/retry-backoff", commit: "a1b2c3d" },
    },
    components: [
      {
        type: "status",
        status: "success",
        title: "All checks pass",
        description: "142 of 142 tests green, `bun run typecheck` clean.",
      },
      {
        type: "group",
        title: "At a glance",
        children: [
          { type: "metric", label: "Tests", value: "142", tone: "good" },
          { type: "metric", label: "Coverage", value: "91.4%", delta: "+0.6%", tone: "good" },
          { type: "metric", label: "Files changed", value: "3", tone: "neutral" },
        ],
      },
      {
        type: "section",
        title: "What changed",
        children: [
          {
            type: "fileChanges",
            title: "Changes",
            items: [
              {
                path: "packages/cli/src/server/retry.ts",
                change: "modified",
                additions: 34,
                deletions: 11,
              },
              { path: "tests/retry.test.ts", change: "added", additions: 48 },
              { path: "docs/retries.md", change: "modified", additions: 6, deletions: 2 },
            ],
          },
          {
            type: "code",
            language: "diff",
            title: "packages/cli/src/server/retry.ts",
            code: "-  const delay = 5000;\n+  const delay = baseDelay * 2 ** attempt;",
          },
        ],
      },
      {
        type: "section",
        title: "How I got there",
        children: [
          {
            type: "steps",
            items: [
              {
                title: "Reproduced the timeout",
                status: "done",
                description: "`bun test tests/retry.test.ts` failed on the retry path.",
              },
              {
                title: "Replaced the fixed delay with exponential backoff",
                status: "done",
              },
              {
                title: "Added a regression test and updated the docs",
                status: "done",
              },
              { title: "Watch the next nightly run", status: "pending" },
            ],
          },
          {
            type: "text",
            content:
              "The retry loop ignored its `attempt` argument and always waited 5s, so a flaky endpoint exhausted all retries inside one backoff window. The delay is now `baseDelay * 2 ** attempt`, capped at 30s.",
          },
        ],
      },
    ],
  },

  "test-failure-summary": {
    version: "1.0.0",
    title: "Test Suite Failure Report",
    subtitle: "Automated analysis of the latest CI run on `main`.",
    metadata: {
      generator: "my-coding-agent",
      context: { branch: "main", command: "bun test" },
    },
    components: [
      {
        type: "status",
        status: "error",
        title: "3 tests failing",
        description: "Out of 142 tests, 3 are failing and 139 pass.",
      },
      {
        type: "group",
        title: "Key metrics",
        children: [
          { type: "metric", label: "Pass rate", value: "97.9%", tone: "good" },
          { type: "metric", label: "Duration", value: "4.2s", tone: "neutral" },
          { type: "metric", label: "Failures", value: "3", tone: "bad" },
        ],
      },
      {
        type: "section",
        title: "Failing tests",
        children: [
          {
            type: "table",
            columns: ["Test", "File", "Error"],
            rows: [
              ["resolves user by id", "tests/user.test.ts", "Expected 200, got 500"],
              ["handles empty input", "tests/parser.test.ts", "TypeError: undefined"],
              ["retry logic", "tests/api.test.ts", "Timeout after 5000ms"],
            ],
          },
        ],
      },
      {
        type: "section",
        title: "Root cause analysis",
        children: [
          {
            type: "text",
            content:
              "The failures share a common cause: the `UserService` constructor now requires a `CacheClient` argument that is not provided in the test setup.\n\n**Recommended fix:** update the test fixtures to inject a mock cache client.",
          },
          {
            type: "code",
            language: "ts",
            title: "Suggested fix",
            code: "const service = new UserService(db, new MockCacheClient());",
          },
        ],
      },
    ],
  },

  "codebase-analysis": {
    version: "1.0.0",
    title: "Codebase Analysis: agent-report",
    metadata: {
      generator: "my-coding-agent",
      context: { repo: "agent-report", branch: "main" },
    },
    components: [
      {
        type: "status",
        status: "info",
        title: "Analysis complete",
        description: "Scanned 48 files across 3 packages.",
      },
      {
        type: "section",
        title: "Package overview",
        children: [
          {
            type: "table",
            columns: ["Package", "Files", "LOC", "Purpose"],
            rows: [
              ["protocol", "6", "1,200", "Zod schemas and validation"],
              ["renderer", "14", "2,800", "Astro components and styles"],
              ["cli", "10", "1,500", "Command-line interface"],
            ],
          },
        ],
      },
      {
        type: "section",
        title: "Dependency health",
        children: [
          {
            type: "list",
            variant: "checklist",
            items: [
              { content: "All dependencies are up to date", checked: true },
              { content: "No known vulnerabilities found", checked: true },
              { content: "`lodash` could be replaced with native helpers", checked: false },
            ],
          },
        ],
      },
    ],
  },
};
