import {
  BUILT_IN_COMPONENT_TYPES,
  customSchemaType,
  type CustomComponentSchema,
} from "@agent-report/protocol";

/** Helpers available to custom component render functions. */
export interface CustomComponentContext {
  /** Escape a string for safe HTML interpolation. Always use this for prop values. */
  escapeHtml: (value: string) => string;
  /** Render Markdown to sanitized HTML. Raw HTML is stripped. */
  renderMarkdown: (content: string) => Promise<string>;
}

/**
 * A locally authored component module, loaded from a components directory.
 * Registered modules extend validation and rendering without changing
 * the agent-report repo itself.
 */
export interface CustomComponentModule {
  /** Unique kebab-case discriminator, e.g. "changelog". Must not collide with built-in types. */
  type: string;
  /** Zod object schema with a matching `type` literal. Validates the component's props. */
  schema: CustomComponentSchema;
  /** Short description shown in `--prompt` output for agents. */
  description?: string;
  /** Example JSON object shown in `--prompt` output for agents. */
  example?: Record<string, unknown>;
  /** Render validated props to an HTML string. */
  render: (props: unknown, ctx: CustomComponentContext) => Promise<string> | string;
}

const registry = new Map<string, CustomComponentModule>();

const TYPE_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/;

/**
 * Register a custom component module.
 * Throws on invalid type names, built-in collisions, duplicates,
 * or schemas that don't match the module's `type` literal.
 */
export function registerCustomComponent(module: CustomComponentModule): void {
  if (!module || typeof module !== "object") {
    throw new Error("custom component must be a module object");
  }
  if (typeof module.type !== "string" || !TYPE_PATTERN.test(module.type)) {
    throw new Error(
      `invalid custom component type ${JSON.stringify(module.type)}: use lowercase kebab-case, e.g. "changelog"`
    );
  }
  if ((BUILT_IN_COMPONENT_TYPES as readonly string[]).includes(module.type)) {
    throw new Error(
      `custom component type "${module.type}" collides with a built-in component type`
    );
  }
  if (registry.has(module.type)) {
    throw new Error(`custom component type "${module.type}" is already registered`);
  }
  if (!module.schema || typeof module.schema.safeParse !== "function") {
    throw new Error(`custom component "${module.type}" must provide a Zod schema`);
  }
  if (customSchemaType(module.schema) !== module.type) {
    throw new Error(
      `custom component "${module.type}" schema must be a z.object with type: z.literal("${module.type}")`
    );
  }
  if (typeof module.render !== "function") {
    throw new Error(`custom component "${module.type}" must provide a render function`);
  }
  registry.set(module.type, module);
}

/** Look up a registered custom component by type discriminator. */
export function getCustomComponent(type: string): CustomComponentModule | undefined {
  return registry.get(type);
}

/** List all registered custom components, in registration order. */
export function listCustomComponents(): CustomComponentModule[] {
  return [...registry.values()];
}

/** Remove all registered custom components. Intended for tests. */
export function clearCustomComponents(): void {
  registry.clear();
}
