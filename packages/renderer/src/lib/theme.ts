/**
 * Theme layer.
 *
 * Every color the renderer emits resolves through a CSS custom property
 * (`--ar-*`) instead of a baked-in utility color. That makes reports
 * re-themable at render time — the compiled CSS never has to be rebuilt.
 *
 * Token values are stored as HSL triplets (`"142 71% 45%"`) so utilities can
 * use them with an alpha suffix: `hsl(var(--ar-success) / 0.1)`.
 */

/** Semantic color tokens. Palette names match Tailwind's `colors` keys. */
export const THEME_COLOR_TOKENS = [
  "background",
  "foreground",
  "muted",
  "muted-foreground",
  "border",
  "accent",
  "success",
  "success-text",
  "warning",
  "warning-text",
  "error",
  "error-text",
  "info",
  "info-text",
] as const;

export type ThemeColorToken = (typeof THEME_COLOR_TOKENS)[number];

export type ThemeColors = Record<ThemeColorToken, string>;

/** Number of categorical colors available to charts. */
export const CHART_SERIES_COUNT = 6;

export const DEFAULT_LIGHT_COLORS: ThemeColors = {
  background: "0 0% 100%",
  foreground: "222 47% 11%",
  muted: "210 40% 96%",
  "muted-foreground": "215 16% 47%",
  border: "214 32% 91%",
  accent: "210 40% 96%",
  success: "142 71% 45%",
  "success-text": "143 61% 20%",
  warning: "38 92% 50%",
  "warning-text": "26 83% 26%",
  error: "0 84% 60%",
  "error-text": "0 63% 31%",
  info: "199 89% 48%",
  "info-text": "224 64% 33%",
};

export const DEFAULT_LIGHT_CHART: string[] = [
  "221 83% 53%",
  "262 83% 58%",
  "142 71% 45%",
  "38 92% 50%",
  "0 84% 60%",
  "199 89% 48%",
];

export const DEFAULT_DARK_COLORS: ThemeColors = {
  background: "222 47% 8%",
  foreground: "210 40% 96%",
  muted: "217 33% 16%",
  "muted-foreground": "215 20% 66%",
  border: "217 33% 24%",
  accent: "217 33% 18%",
  success: "142 60% 52%",
  "success-text": "142 70% 80%",
  warning: "38 92% 58%",
  "warning-text": "38 95% 82%",
  error: "0 80% 66%",
  "error-text": "0 90% 84%",
  info: "199 89% 58%",
  "info-text": "199 95% 84%",
};

export const DEFAULT_DARK_CHART: string[] = [
  "217 91% 68%",
  "262 85% 74%",
  "142 62% 62%",
  "38 92% 62%",
  "0 84% 70%",
  "199 89% 64%",
];

/** A partial override of the palette, plus an optional chart palette. */
export interface ThemeVariant {
  colors?: Partial<ThemeColors>;
  chart?: string[];
}

/**
 * A theme definition. `dark` adds a `prefers-color-scheme: dark` override,
 * `print` pins the palette used by PDF export (print always wins, so a dark
 * on-screen theme still produces a light PDF).
 */
export interface Theme extends ThemeVariant {
  name?: string;
  dark?: ThemeVariant;
  print?: ThemeVariant;
}

export interface ResolvedThemeVariant {
  colors: ThemeColors;
  chart: string[];
}

export interface ResolvedTheme extends ResolvedThemeVariant {
  name: string;
  dark?: ResolvedThemeVariant;
  print?: ResolvedThemeVariant;
}

/** A theme name, a theme object, or nothing (default light theme). */
export type ThemeInput = string | Theme | undefined;

const BUILT_IN_THEMES: Record<string, () => Theme> = {
  light: () => ({ name: "light" }),
  dark: () => ({
    name: "dark",
    colors: DEFAULT_DARK_COLORS,
    chart: DEFAULT_DARK_CHART,
    print: { colors: DEFAULT_LIGHT_COLORS, chart: DEFAULT_LIGHT_CHART },
  }),
  auto: () => ({
    name: "auto",
    dark: { colors: DEFAULT_DARK_COLORS, chart: DEFAULT_DARK_CHART },
  }),
};

export const THEME_NAMES = Object.keys(BUILT_IN_THEMES);

/** CSS custom property name for a color token. */
export function tokenVar(token: ThemeColorToken): string {
  return `--ar-${token}`;
}

/** CSS custom property name for a chart series color (1-based). */
export function chartVar(index: number): string {
  return `--ar-chart-${index}`;
}

function round(value: number, places = 0): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/**
 * Normalize any CSS color to an HSL triplet (`"H S% L%"`).
 *
 * Accepts hex, `rgb()`/`rgba()`, `hsl()`/`hsla()`, or an existing triplet.
 * Alpha is rejected — token values must be opaque so utilities can apply
 * their own alpha.
 */
export function toHslTriplet(value: string): string {
  const input = value.trim();
  if (input === "") throw new Error("color value is empty");

  if (/^\d+(\.\d+)?\s+\d+(\.\d+)?%\s+\d+(\.\d+)?%$/.test(input)) return input;

  const triplet = /^(\d+(\.\d+)?)\s*,?\s*(\d+(\.\d+)?)%\s*,?\s*(\d+(\.\d+)?)%$/.exec(input);
  if (triplet) {
    return `${round(Number(triplet[1]))} ${round(Number(triplet[3]))}% ${round(Number(triplet[5]))}%`;
  }

  const hsl = /^hsla?\((.*)\)$/i.exec(input);
  if (hsl) {
    const body = hsl[1] ?? "";
    if (body.includes("/")) throw new Error(`color "${value}" must not include alpha`);
    const cleaned = body.replace(/,\s*/g, " ").trim();
    const parts = cleaned.split(/\s+/);
    if (parts.length !== 3) throw new Error(`could not parse color "${value}"`);
    const [h, s, l] = parts;
    const hue = Number(String(h).replace(/deg$/, ""));
    const sat = Number(String(s).replace(/%$/, ""));
    const light = Number(String(l).replace(/%$/, ""));
    if (![hue, sat, light].every(Number.isFinite)) throw new Error(`could not parse color "${value}"`);
    return `${round(hue)} ${round(sat)}% ${round(light)}%`;
  }

  const rgb = /^rgba?\((.*)\)$/i.exec(input);
  if (rgb) {
    const body = rgb[1] ?? "";
    if (body.includes("/")) throw new Error(`color "${value}" must not include alpha`);
    const parts = body.replace(/,\s*/g, " ").trim().split(/\s+/);
    if (parts.length === 4) throw new Error(`color "${value}" must not include alpha`);
    if (parts.length !== 3) throw new Error(`could not parse color "${value}"`);
    const channels = parts.map((part) => Number(part.replace(/%$/, "")));
    if (!channels.every(Number.isFinite) || channels.length !== 3) {
      throw new Error(`could not parse color "${value}"`);
    }
    const [r, g, b] = channels as [number, number, number];
    return rgbToHslTriplet(r, g, b);
  }

  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input);
  if (hex) {
    const digits = hex[1] ?? "";
    const expanded =
      digits.length === 3
        ? digits
            .split("")
            .map((d) => d + d)
            .join("")
        : digits;
    const int = Number.parseInt(expanded, 16);
    return rgbToHslTriplet((int >> 16) & 255, (int >> 8) & 255, int & 255);
  }

  throw new Error(
    `could not parse color "${value}" — use hex (#16a34a), rgb(), hsl(), or an "H S% L%" triplet`
  );
}

function rgbToHslTriplet(r: number, g: number, b: number): string {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const lightness = (max + min) / 2;
  const delta = max - min;

  let hue = 0;
  let saturation = 0;
  if (delta !== 0) {
    saturation = lightness > 0.5 ? delta / (2 - max - min) : delta / (max + min);
    if (max === rn) hue = (gn - bn) / delta + (gn < bn ? 6 : 0);
    else if (max === gn) hue = (bn - rn) / delta + 2;
    else hue = (rn - gn) / delta + 4;
    hue *= 60;
  }

  return `${round(hue)} ${round(saturation * 100)}% ${round(lightness * 100)}%`;
}

function normalizeColors(
  input: Partial<ThemeColors> | undefined,
  base: ThemeColors,
  context: string
): ThemeColors {
  if (input === undefined) return { ...base };
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error(`${context}.colors must be an object of token → color`);
  }

  const merged: ThemeColors = { ...base };
  for (const [key, raw] of Object.entries(input as Record<string, unknown>)) {
    if (!(THEME_COLOR_TOKENS as readonly string[]).includes(key)) {
      throw new Error(
        `${context}.colors has unknown token "${key}" — valid tokens: ${THEME_COLOR_TOKENS.join(", ")}`
      );
    }
    if (typeof raw !== "string") {
      throw new Error(`${context}.colors.${key} must be a color string`);
    }
    merged[key as ThemeColorToken] = toHslTriplet(raw);
  }
  return merged;
}

function normalizeChart(
  input: string[] | undefined,
  base: string[],
  context: string
): string[] {
  if (input === undefined) return [...base];
  if (!Array.isArray(input) || input.length === 0) {
    throw new Error(`${context}.chart must be a non-empty array of colors`);
  }
  const parsed = input.map((entry, index) => {
    if (typeof entry !== "string") throw new Error(`${context}.chart[${index}] must be a color string`);
    return toHslTriplet(entry);
  });

  const expanded: string[] = [];
  for (let i = 0; i < CHART_SERIES_COUNT; i += 1) {
    expanded.push(parsed[i % parsed.length] as string);
  }
  return expanded;
}

function normalizeVariant(
  input: ThemeVariant | undefined,
  base: ResolvedThemeVariant,
  context: string
): ResolvedThemeVariant | undefined {
  if (input === undefined) return undefined;
  if (typeof input !== "object" || input === null || Array.isArray(input)) {
    throw new Error(`${context} must be an object`);
  }
  return {
    colors: normalizeColors(input.colors, base.colors, context),
    chart: normalizeChart(input.chart, base.chart, context),
  };
}

function builtIn(name: string): Theme {
  const factory = BUILT_IN_THEMES[name];
  if (!factory) {
    throw new Error(`unknown theme "${name}" — built-in themes: ${THEME_NAMES.join(", ")}`);
  }
  return factory();
}

/** Resolve a theme name, object, or `undefined` into a complete palette. */
export function normalizeTheme(input: ThemeInput): ResolvedTheme {
  const theme = typeof input === "string" ? builtIn(input) : (input ?? builtIn("light"));

  const base: ResolvedTheme = {
    name: theme.name ?? (typeof input === "string" ? input : "custom"),
    colors: normalizeColors(theme.colors, DEFAULT_LIGHT_COLORS, "theme"),
    chart: normalizeChart(theme.chart, DEFAULT_LIGHT_CHART, "theme"),
  };

  const dark = normalizeVariant(
    theme.dark,
    { colors: DEFAULT_DARK_COLORS, chart: DEFAULT_DARK_CHART },
    "theme.dark"
  );
  if (dark) base.dark = dark;

  const print = normalizeVariant(theme.print, { colors: base.colors, chart: base.chart }, "theme.print");
  if (print) base.print = print;

  return base;
}

/**
 * Validate a parsed JSON document as a theme. Unknown keys are rejected so
 * typos surface immediately instead of silently falling back to defaults.
 */
export function parseThemeJson(value: unknown): Theme {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("theme file must contain a JSON object");
  }
  const allowed = new Set(["name", "colors", "chart", "dark", "print"]);
  for (const key of Object.keys(value)) {
    if (!allowed.has(key)) {
      throw new Error(`theme file has unknown key "${key}" — allowed keys: ${[...allowed].join(", ")}`);
    }
  }
  const theme = value as Theme;
  if (theme.name !== undefined && typeof theme.name !== "string") {
    throw new Error('theme "name" must be a string');
  }
  return theme;
}

function variantDeclarations(variant: ResolvedThemeVariant): string {
  const lines = THEME_COLOR_TOKENS.map(
    (token) => `    ${tokenVar(token)}: ${variant.colors[token]};`
  );
  for (let i = 0; i < CHART_SERIES_COUNT; i += 1) {
    lines.push(`    ${chartVar(i + 1)}: ${variant.chart[i] as string};`);
  }
  return `:root {\n${lines.join("\n")}\n  }`;
}

/** Emit the CSS that defines a theme's custom properties. */
export function themeToCss(theme: ResolvedTheme): string {
  const blocks = [variantDeclarations(theme)];

  if (theme.dark) {
    blocks.push(
      `@media (prefers-color-scheme: dark) {\n  ${variantDeclarations(theme.dark)}\n  }`
    );
  }
  if (theme.print) {
    blocks.push(
      `@media print {\n  ${variantDeclarations(theme.print)}\n  }`
    );
  }

  return blocks.join("\n");
}

/** Whether the rendered document should advertise a dark color-scheme. */
export function themeSupportsDark(theme: ResolvedTheme): boolean {
  return theme.dark !== undefined;
}
