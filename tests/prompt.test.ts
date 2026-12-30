import { describe, expect, test } from "bun:test";
import { buildPrompt } from "../packages/cli/src/commands/prompt.ts";
import { BUILT_IN_COMPONENT_TYPES } from "@agent-report/protocol";

const prompt = buildPrompt();

describe("agent prompt", () => {
  test("documents every built-in component type", () => {
    for (const type of BUILT_IN_COMPONENT_TYPES) {
      expect(prompt).toContain(`\`${type}\``);
    }
  });

  test("tells agents to prefer components over prose", () => {
    expect(prompt).toContain("Prefer a component over prose");
    expect(prompt).toContain("Do not encode structure in Markdown");
    expect(prompt).toContain("Markdown narrative, last resort");
  });

  test("maps common prose to the component that replaces it", () => {
    const choices = prompt.slice(prompt.indexOf("Choosing a component"));
    expect(choices).toContain("A Markdown table | `table`");
    expect(choices).toContain("`keyValues`");
    expect(choices).toContain("`steps`");
    expect(choices).toContain("`fileChanges`");
    expect(choices).toContain('`code` with `"language": "diff"`');
  });

  test("ships an example built from components, not paragraphs", () => {
    const example = prompt.slice(prompt.indexOf("## Example"));
    expect(example).toContain('"type": "fileChanges"');
    expect(example).toContain('"type": "steps"');
    expect(example).toContain('"type": "status"');
    const textComponents = [...example.matchAll(/"type": "text"/g)].length;
    expect(textComponents).toBeLessThanOrEqual(1);
  });

  test("custom components are appended when registered", () => {
    const custom = buildPrompt([
      {
        type: "changelog",
        schema: {} as never,
        description: "Release entries",
        example: { type: "changelog", entries: ["v1.1.0"] },
        render: () => "",
      },
    ]);

    expect(custom).toContain("## Custom components (local)");
    expect(custom).toContain("| `changelog` | Release entries |");
    expect(custom).toContain('"entries"');
  });
});
