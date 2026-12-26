import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "fs/promises";
import { join, resolve } from "path";
import {
  z,
  validateReport,
  reportToJsonSchema,
  BUILT_IN_COMPONENT_TYPES,
} from "../packages/protocol/src/index.ts";
import { renderReportToHtml } from "../packages/renderer/src/lib/render.ts";
import {
  registerCustomComponent,
  clearCustomComponents,
  listCustomComponents,
  type CustomComponentModule,
} from "../packages/renderer/src/lib/custom.ts";
import {
  handleNewComponent,
  defaultComponentsDir,
} from "../packages/cli/src/commands/new-component.ts";
import { loadCustomComponents } from "../packages/cli/src/components-loader.ts";

const repoRoot = resolve(import.meta.dir, "..");

const changelogModule: CustomComponentModule = {
  type: "changelog",
  schema: z.object({
    type: z.literal("changelog"),
    title: z.string().min(1).max(200),
    entries: z.array(z.string().min(1).max(500)).min(1).max(100),
  }),
  description: "A titled list of entries.",
  example: { type: "changelog", title: "What changed", entries: ["A", "B"] },
  render(props, { escapeHtml }) {
    const { title, entries } = props as { title: string; entries: string[] };
    const items = entries.map((e) => `<li>${escapeHtml(e)}</li>`).join("");
    return `<div class="component-changelog"><h2>${escapeHtml(title)}</h2><ul>${items}</ul></div>`;
  },
};

function reportWith(components: unknown[]) {
  return { version: "1.0.0", title: "Test report", components };
}

const changelogJson = {
  type: "changelog",
  title: "What changed",
  entries: ["Added dark mode", "Fixed login"],
};

afterEach(() => {
  clearCustomComponents();
});

describe("custom component registration", () => {
  test("registers a valid module", () => {
    registerCustomComponent(changelogModule);
    expect(listCustomComponents().map((m) => m.type)).toEqual(["changelog"]);
  });

  test("rejects collision with built-in types", () => {
    expect(() =>
      registerCustomComponent({ ...changelogModule, type: "text" })
    ).toThrow(/collides with a built-in/);
  });

  test("rejects invalid type names", () => {
    expect(() =>
      registerCustomComponent({ ...changelogModule, type: "ChangeLog" })
    ).toThrow(/kebab-case/);
    expect(() =>
      registerCustomComponent({ ...changelogModule, type: "change--log" })
    ).toThrow(/kebab-case/);
  });

  test("rejects duplicate registration", () => {
    registerCustomComponent(changelogModule);
    expect(() => registerCustomComponent(changelogModule)).toThrow(
      /already registered/
    );
  });

  test("rejects schema whose type literal does not match", () => {
    expect(() =>
      registerCustomComponent({
        ...changelogModule,
        schema: z.object({ type: z.literal("other") }),
      })
    ).toThrow(/z\.literal/);
  });

  test("rejects missing render function", () => {
    expect(() =>
      registerCustomComponent({ ...changelogModule, render: undefined as never })
    ).toThrow(/render function/);
  });
});

describe("custom component validation", () => {
  test("rejects custom types when no custom schemas are provided", () => {
    const result = validateReport(reportWith([changelogJson]));
    expect(result.success).toBe(false);
  });

  test("accepts custom types when custom schemas are provided", () => {
    const result = validateReport(reportWith([changelogJson]), {
      customSchemas: [changelogModule.schema],
    });
    expect(result.success).toBe(true);
  });

  test("accepts custom types nested in section and group children", () => {
    const result = validateReport(
      reportWith([
        {
          type: "section",
          title: "Changes",
          children: [changelogJson],
        },
        {
          type: "group",
          children: [changelogJson],
        },
      ]),
      { customSchemas: [changelogModule.schema] }
    );
    expect(result.success).toBe(true);
  });

  test("rejects invalid custom component props with a useful path", () => {
    const result = validateReport(
      reportWith([{ type: "changelog", title: "x", entries: [] }]),
      { customSchemas: [changelogModule.schema] }
    );
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors[0]?.path).toContain("components[0]");
    }
  });

  test("still validates built-in components when custom schemas are present", () => {
    const result = validateReport(reportWith([{ type: "metric" }]), {
      customSchemas: [changelogModule.schema],
    });
    expect(result.success).toBe(false);
  });

  test("unknown type guidance lists custom types", () => {
    const result = validateReport(reportWith([{ type: "nope" }]), {
      customSchemas: [changelogModule.schema],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const guidance = result.errors.map((e) => e.guidance).join("\n");
      expect(guidance).toContain("changelog");
      expect(guidance).toContain("text");
    }
  });

  test("JSON Schema includes custom component types", () => {
    const schema = reportToJsonSchema([changelogModule.schema]) as {
      definitions: {
        AgentReport: {
          properties: {
            components: { items: { anyOf: Array<{ properties: { type: { const: string } } }> } };
          };
        };
      };
    };
    const types = schema.definitions.AgentReport.properties.components.items.anyOf.map(
      (opt) => opt.properties.type.const
    );
    expect(types).toContain("changelog");
    for (const builtIn of BUILT_IN_COMPONENT_TYPES) {
      expect(types).toContain(builtIn);
    }
  });
});

describe("custom component rendering", () => {
  test("renders a registered custom component", async () => {
    registerCustomComponent(changelogModule);
    const result = validateReport(reportWith([changelogJson]), {
      customSchemas: [changelogModule.schema],
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    const html = await renderReportToHtml(result.data);
    expect(html).toContain("component-changelog");
    expect(html).toContain("Added dark mode");
  });

  test("renders custom components nested in sections", async () => {
    registerCustomComponent(changelogModule);
    const result = validateReport(
      reportWith([
        { type: "section", title: "Changes", children: [changelogJson] },
      ]),
      { customSchemas: [changelogModule.schema] }
    );
    expect(result.success).toBe(true);
    if (!result.success) return;
    const html = await renderReportToHtml(result.data);
    expect(html).toContain("component-changelog");
    expect(html).toContain("section-title");
  });

  test("escapes prop values via ctx.escapeHtml", async () => {
    registerCustomComponent(changelogModule);
    const result = validateReport(
      reportWith([
        { ...changelogJson, entries: ["<img src=x onerror=alert(1)>"] },
      ]),
      { customSchemas: [changelogModule.schema] }
    );
    expect(result.success).toBe(true);
    if (!result.success) return;
    const html = await renderReportToHtml(result.data);
    expect(html).not.toContain("<img src=x");
    expect(html).toContain("&lt;img src=x");
  });

  test("unknown types still render as an HTML comment", async () => {
    const html = await renderReportToHtml({
      version: "1.0.0",
      title: "T",
      components: [{ type: "mystery" } as never],
    });
    expect(html).toContain("<!-- unknown component type: mystery -->");
  });
});

describe("--new-component scaffold", () => {
  async function tempDir(): Promise<string> {
    return mkdtemp(join(repoRoot, "tests/.tmp-components-"));
  }

  test("scaffolds a module and agent guide", async () => {
    const dir = await tempDir();
    try {
      const result = await handleNewComponent({ name: "changelog", dir });
      expect(result.type).toBe("changelog");
      expect(result.file).toBe(join(dir, "Changelog.ts"));
      const loaded = await loadCustomComponents([dir]);
      expect(loaded).toEqual(["changelog"]);
      expect(listCustomComponents().map((m) => m.type)).toEqual(["changelog"]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("scaffolded component validates and renders end-to-end", async () => {
    const dir = await tempDir();
    try {
      await handleNewComponent({ name: "changelog", dir });
      await loadCustomComponents([dir]);
      const module = listCustomComponents()[0]!;
      const result = validateReport(reportWith([changelogJson]), {
        customSchemas: [module.schema],
      });
      expect(result.success).toBe(true);
      if (!result.success) return;
      const html = await renderReportToHtml(result.data);
      expect(html).toContain("component-changelog");
      expect(html).toContain("Added dark mode");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("scaffolded component escapes HTML in props", async () => {
    const dir = await tempDir();
    try {
      await handleNewComponent({ name: "changelog", dir });
      await loadCustomComponents([dir]);
      const module = listCustomComponents()[0]!;
      const result = validateReport(
        reportWith([
          { ...changelogJson, entries: ["<script>alert(1)</script>"] },
        ]),
        { customSchemas: [module.schema] }
      );
      expect(result.success).toBe(true);
      if (!result.success) return;
      const html = await renderReportToHtml(result.data);
      expect(html).not.toContain("<script>alert(1)</script>");
      expect(html).toContain("&lt;script&gt;");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("does not overwrite an existing PROMPT.md", async () => {
    const dir = await tempDir();
    try {
      await writeFile(join(dir, "PROMPT.md"), "custom rules\n");
      await handleNewComponent({ name: "changelog", dir });
      const loaded = await loadCustomComponents([dir]);
      expect(loaded).toEqual(["changelog"]);
      const prompt = await Bun.file(join(dir, "PROMPT.md")).text();
      expect(prompt).toBe("custom rules\n");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("rejects invalid names and built-in collisions", async () => {
    const dir = await tempDir();
    try {
      await expect(handleNewComponent({ name: "bad_name", dir })).rejects.toThrow(
        /kebab-case/
      );
      await expect(handleNewComponent({ name: "1bad", dir })).rejects.toThrow(
        /kebab-case/
      );
      await expect(handleNewComponent({ name: "text", dir })).rejects.toThrow(
        /built-in/
      );
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("normalizes mixed-case names to lowercase", async () => {
    const dir = await tempDir();
    try {
      const result = await handleNewComponent({ name: "ChangeLog", dir });
      expect(result.type).toBe("changelog");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("rejects scaffolding over an existing component file", async () => {
    const dir = await tempDir();
    try {
      await handleNewComponent({ name: "changelog", dir });
      await expect(
        handleNewComponent({ name: "changelog", dir })
      ).rejects.toThrow(/already exists/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("kebab-case names map to PascalCase files", async () => {
    const dir = await tempDir();
    try {
      const result = await handleNewComponent({ name: "change-log", dir });
      expect(result.file).toBe(join(dir, "ChangeLog.ts"));
      expect(result.type).toBe("change-log");
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("defaults to the renderer registry inside the repo", () => {
    expect(defaultComponentsDir()).toBe(
      join(repoRoot, "packages/renderer/src/components/custom")
    );
  });
});

describe("components directory loading", () => {
  test("throws on a missing directory", async () => {
    await expect(loadCustomComponents(["/nonexistent-dir-xyz"])).rejects.toThrow(
      /not readable/
    );
  });

  test("throws on files without a component default export", async () => {
    const dir = await mkdtemp(join(repoRoot, "tests/.tmp-components-"));
    try {
      await writeFile(join(dir, "bad.ts"), "export const x = 1;\n");
      await expect(loadCustomComponents([dir])).rejects.toThrow(/default export/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  test("throws on invalid component modules", async () => {
    const dir = await mkdtemp(join(repoRoot, "tests/.tmp-components-"));
    try {
      await writeFile(
        join(dir, "bad.ts"),
        'export default { type: "text", schema: null, render: () => "" };\n'
      );
      await expect(loadCustomComponents([dir])).rejects.toThrow(/collides|invalid/);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
