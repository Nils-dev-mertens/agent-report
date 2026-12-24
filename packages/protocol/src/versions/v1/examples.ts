import type { Report } from "./report.ts";

/**
 * Realistic examples injected into `--prompt` output so agents can
 * pattern-match against known-good reports.
 */
export const exampleReports: Record<string, Report> = {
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
