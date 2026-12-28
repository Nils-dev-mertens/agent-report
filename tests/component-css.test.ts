import { afterEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "fs/promises";
import { tmpdir } from "os";
import { join } from "path";
import { renderReportToHtml, globalCss } from "@agent-report/renderer";
import {
  clearCustomComponents,
  listCustomComponents,
  registerCustomComponent,
  type CustomComponentModule,
} from "@agent-report/renderer/custom";
import { compileComponentCss, defaultSearchPaths } from "../packages/cli/src/component-css.ts";
import { validateReport, z } from "../packages/protocol/src/index.ts";

const dirs: string[] = [];

async function componentDir(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "agent-report-css-"));
  dirs.push(dir);
  for (const [name, contents] of Object.entries(files)) {
    await writeFile(join(dir, name), contents, "utf-8");
  }
  return dir;
}

afterEach(async () => {
  clearCustomComponents();
  while (dirs.length > 0) {
    await rm(dirs.pop() as string, { recursive: true, force: true });
  }
});

describe("schema factories", () => {
  test("accepts a (z) => schema factory and resolves it", () => {
    const module: CustomComponentModule = {
      type: "badge",
      schema: (z) =>
        z.object({ type: z.literal("badge"), label: z.string().min(1).max(80) }),
      render: () => "<span>badge</span>",
    };

    registerCustomComponent(module);

    const [registered] = listCustomComponents();
    expect(registered?.schema.safeParse({ type: "badge", label: "Beta" }).success).toBe(true);
    expect(registered?.schema.safeParse({ type: "badge", label: "" }).success).toBe(false);
  });

  test("still accepts a plain schema object", () => {
    // Components written before factories existed import Zod themselves.
    registerCustomComponent({
      type: "badge",
      schema: z.object({ type: z.literal("badge"), label: z.string().min(1).max(80) }),
      render: () => "<span>badge</span>",
    });

    const [registered] = listCustomComponents();
    expect(registered?.schema.safeParse({ type: "badge", label: "Beta" }).success).toBe(true);
  });

  test("rejects a factory that throws, with the component named", () => {
    expect(() =>
      registerCustomComponent({
        type: "badge",
        schema: () => {
          throw new Error("boom");
        },
        render: () => "",
      } as unknown as CustomComponentModule)
    ).toThrow(/badge.*boom/);
  });

  test("rejects a factory that does not return a schema", () => {
    expect(() =>
      registerCustomComponent({
        type: "badge",
        schema: (() => ({})) as never,
        render: () => "",
      } as unknown as CustomComponentModule)
    ).toThrow(/must return a Zod schema/);
  });

  test("a factory component validates and renders end to end", async () => {
    registerCustomComponent({
      type: "badge",
      schema: (z) => z.object({ type: z.literal("badge"), label: z.string().min(1).max(80) }),
      render: (props, { escapeHtml }) =>
        `<span class="rounded-full bg-purple-100">${escapeHtml((props as { label: string }).label)}</span>`,
    });

    const schemas = listCustomComponents().map((m) => m.schema);
    const result = validateReport(
      { version: "1.0.0", title: "T", components: [{ type: "badge", label: "Beta" }] },
      { customSchemas: schemas }
    );
    expect(result.success).toBe(true);
    if (!result.success) return;

    const html = await renderReportToHtml(result.data);
    expect(html).toContain("bg-purple-100");
    expect(html).toContain("Beta");
  });
});

describe("custom component CSS compilation", () => {
  test("compiles utilities that are absent from the shipped stylesheet", async () => {
    const dir = await componentDir({
      "Badge.ts": `export const x = '<span class="rounded-full bg-purple-100 text-purple-900">x</span>';`,
    });

    const result = await compileComponentCss({ dirs: [dir], shippedCss: globalCss });

    expect(result.compiled).toBe(true);
    expect(result.css).toContain("bg-purple-100");
    expect(result.css).toContain("text-purple-900");
    expect(result.css).toContain("rounded-full");
    expect(result.missing).toEqual([]);
  });

  test("compiles responsive and print variants", async () => {
    const dir = await componentDir({
      "Card.ts": `export const x = '<div class="p-2 sm:p-6 print:hidden lg:grid-cols-4">x</div>';`,
    });

    const result = await compileComponentCss({ dirs: [dir], shippedCss: globalCss });
    expect(result.css).toContain("sm\\:p-6");
    expect(result.css).toContain("print\\:hidden");
    expect(result.css).toContain("lg\\:grid-cols-4");
  });

  test("resolves theme tokens rather than raw colors", async () => {
    const dir = await componentDir({
      "Panel.ts": `export const x = '<div class="bg-background text-muted-foreground">x</div>';`,
    });

    const result = await compileComponentCss({ dirs: [dir], shippedCss: globalCss });
    expect(result.css).toContain("var(--ar-background)");
    expect(result.css).toContain("var(--ar-muted-foreground)");
  });

  test("emits nothing for an empty directory list", async () => {
    const result = await compileComponentCss({ dirs: [], shippedCss: globalCss });
    expect(result).toEqual({ css: "", compiled: false, missing: [] });
  });

  test("falls back with an accurate missing-class list when Tailwind is absent", async () => {
    const dir = await componentDir({
      "Badge.ts": `export const x = '<span class="ar-card bg-purple-100">x</span>';`,
    });

    const result = await compileComponentCss({
      dirs: [dir],
      shippedCss: globalCss,
      searchPaths: [dir],
    });

    expect(result.compiled).toBe(false);
    expect(result.css).toBe("");
    expect(result.missing).toContain("bg-purple-100");
    // Already in the shipped stylesheet, so not reported.
    expect(result.missing).not.toContain("ar-card");
  });

  test("finds the repo's own Tailwind", async () => {
    expect(defaultSearchPaths().length).toBeGreaterThan(0);
    const dir = await componentDir({ "A.ts": `export const x = '<i class="bg-teal-200">';` });
    const result = await compileComponentCss({ dirs: [dir], shippedCss: globalCss });
    expect(result.compiled).toBe(true);
  }, 20000);
});

describe("componentCss injection order", () => {
  const report = {
    version: "1.0.0" as const,
    title: "Order",
    components: [{ type: "text" as const, content: "hi" }],
  };

  test("sits after the shipped stylesheet and before caller CSS", () => {
    const html = renderReportToHtml(report as never, {
      componentCss: ".component-x{color:red}",
      css: ".report{outline:1px}",
    });
    return html.then((out) => {
      const shipped = out.indexOf(".prose");
      const component = out.indexOf(".component-x{color:red}");
      const user = out.indexOf(".report{outline:1px}");
      expect(component).toBeGreaterThan(shipped);
      expect(user).toBeGreaterThan(component);
    });
  });

  test("omits the block when no component CSS is produced", async () => {
    const out = await renderReportToHtml(report as never);
    expect((out.match(/<style/g) || []).length).toBe(3);
  });
});
