import { describe, expect, test } from "bun:test";
import { validateReport, reportToJsonSchema, PROTOCOL_VERSION } from "@agent-report/protocol";
import validReport from "../fixtures/valid-report.json";
import multiPageReport from "../fixtures/multi-page-report.json";
import missingComponents from "../fixtures/invalid-reports/missing-components.json";
import unknownType from "../fixtures/invalid-reports/unknown-component-type.json";
import wrongVersion from "../fixtures/invalid-reports/wrong-version.json";

describe("protocol validation", () => {
  test("accepts a valid report", () => {
    const result = validateReport(validReport);
    expect(result.success).toBe(true);
  });

  test("accepts the multi-page fixture", () => {
    const result = validateReport(multiPageReport);
    expect(result.success).toBe(true);
  });

  test("rejects a report missing components", () => {
    const result = validateReport(missingComponents);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]!.path).toContain("components");
      expect(result.errors[0]!.guidance).toBeTruthy();
    }
  });

  test("rejects an unknown component type with actionable guidance", () => {
    const result = validateReport(unknownType);
    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.errors[0]!;
      expect(err.path).toContain("components[0]");
      expect(err.guidance).toContain("type");
    }
  });

  test("rejects a wrong protocol version", () => {
    const result = validateReport(wrongVersion);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.errors[0]!.path).toBe("version");
    }
  });

  test("rejects non-object input", () => {
    const result = validateReport("not an object");
    expect(result.success).toBe(false);
  });

  test("rejects null input", () => {
    const result = validateReport(null);
    expect(result.success).toBe(false);
  });
});

describe("JSON Schema generation", () => {
  test("produces a valid draft-07 schema", () => {
    const schema = reportToJsonSchema();
    expect(schema.$schema).toBe("http://json-schema.org/draft-07/schema#");
    expect(schema.protocolVersion).toBe(PROTOCOL_VERSION);
  });

  test("schema includes all component types", () => {
    const schema = reportToJsonSchema();
    const schemaStr = JSON.stringify(schema);
    for (const type of ["text", "status", "metric", "table", "chart", "list", "code", "image", "group", "section"]) {
      expect(schemaStr).toContain(`"${type}"`);
    }
  });
});
