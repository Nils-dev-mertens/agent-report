import {
  BUILT_IN_COMPONENT_TYPES,
  customSchemaType,
  z,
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
 * Builds a component schema from the host's Zod instance.
 *
 * Preferred over importing Zod in the component file: a component that imports
 * `@agent-report/protocol` only resolves when it sits inside a project that has
 * the package installed, whereas a factory needs no runtime import at all
 * (`import type` is erased). The host supplies `z` when registering.
 */
export type SchemaFactory = (zod: typeof z) => CustomComponentSchema;

/**
 * A locally authored component module, loaded from a components directory.
 * Registered modules extend validation and rendering without changing
 * the agent-report repo itself.
 */
export interface CustomComponentModule {
  /** Unique kebab-case discriminator, e.g. "changelog". Must not collide with built-in types. */
  type: string;
  /**
   * Zod object schema with a matching `type` literal, or a factory that receives
   * the host's Zod instance. Validates the component's props.
   */
  schema: CustomComponentSchema | SchemaFactory;
  /** Short description shown in `--prompt` output for agents. */
  description?: string;
  /** Example JSON object shown in `--prompt` output for agents. */
  example?: Record<string, unknown>;
  /** Render validated props to an HTML string. */
  render: (props: unknown, ctx: CustomComponentContext) => Promise<string> | string;
}

/** A registered module, whose schema has already been resolved to a Zod object. */
export interface RegisteredCustomComponent extends Omit<CustomComponentModule, "schema"> {
  schema: CustomComponentSchema;
}

const registry = new Map<string, RegisteredCustomComponent>();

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
  const schema = resolveSchema(module);
  if (customSchemaType(schema) !== module.type) {
    throw new Error(
      `custom component "${module.type}" schema must be a z.object with type: z.literal("${module.type}")`
    );
  }
  if (typeof module.render !== "function") {
    throw new Error(`custom component "${module.type}" must provide a render function`);
  }
  registry.set(module.type, { ...module, schema });
}

/**
 * Normalize the module's schema: either a ready Zod object, or a factory that
 * receives the host's Zod instance so the component needs no runtime import.
 */
function resolveSchema(module: CustomComponentModule): CustomComponentSchema {
  const { schema } = module;

  if (typeof schema === "function") {
    let built: unknown;
    try {
      built = schema(z);
    } catch (err) {
      throw new Error(
        `custom component "${module.type}" schema factory threw: ${err instanceof Error ? err.message : String(err)}`
      );
    }
    if (!built || typeof (built as CustomComponentSchema).safeParse !== "function") {
      throw new Error(
        `custom component "${module.type}" schema factory must return a Zod schema`
      );
    }
    return built as CustomComponentSchema;
  }

  if (!schema || typeof schema.safeParse !== "function") {
    throw new Error(
      `custom component "${module.type}" must provide a Zod schema or a (z) => schema factory`
    );
  }
  return schema;
}

/** Look up a registered custom component by type discriminator. */
export function getCustomComponent(type: string): RegisteredCustomComponent | undefined {
  return registry.get(type);
}

/** List all registered custom components, in registration order. */
export function listCustomComponents(): RegisteredCustomComponent[] {
  return [...registry.values()];
}

/** Remove all registered custom components. Intended for tests. */
export function clearCustomComponents(): void {
  registry.clear();
}
