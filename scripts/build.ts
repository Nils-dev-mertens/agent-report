#!/usr/bin/env bun
/**
 * Build script for agent-report distribution.
 *
 * Produces two artifacts:
 *   1. dist/npm/     — Bundled JS + package.json for npm publish
 *   2. dist/bin/     — Compiled standalone binaries (via --compile)
 *
 * Usage:
 *   bun run scripts/build.ts           # Build npm package
 *   bun run scripts/build.ts --binary  # Also build compiled binary
 *   bun run scripts/build.ts --all     # Build both
 *
 * Binary targets (--target): linux-x64, linux-arm64, macos-x64,
 * macos-arm64, windows-x64. Without --target, the host platform is used.
 * Cross-compilation is handled by bun build --compile --target.
 */
import { rm, mkdir, writeFile, copyFile } from "fs/promises";
import { join } from "path";

const root = join(import.meta.dir, "..");
const distDir = join(root, "dist");
const npmDir = join(distDir, "npm");
const binDir = join(distDir, "bin");

const args = process.argv.slice(2);
const shouldBuildNpm = !args.includes("--binary") || args.includes("--all");
const shouldBuildBinary = args.includes("--binary") || args.includes("--all");

// The workspace root package.json is the single source of truth for the
// version; the release workflow overrides it from the git tag at publish time.
const version = (
  JSON.parse(await Bun.file(join(root, "package.json")).text()) as { version: string }
).version;

async function buildNpmPackage() {
  console.log("📦 Building npm package...");

  await rm(npmDir, { recursive: true, force: true });
  await mkdir(npmDir, { recursive: true });

  // Bundle the CLI entry point with all workspace dependencies.
  // Bun's bundler resolves workspace:* protocols automatically.
  // Heavy optional deps are marked external — they're listed in package.json
  // and only loaded when the corresponding feature is used.
  console.log("  Bundling CLI + protocol + renderer...");
  const result = await Bun.build({
    entrypoints: [join(root, "packages/cli/src/index.ts")],
    outdir: npmDir,
    target: "bun",
    format: "esm",
    minify: true,
    sourcemap: "none",
    naming: "agent-report.js",
    external: [
      "playwright-core",
      "@modelcontextprotocol/sdk",
      "@modelcontextprotocol/sdk/*",
      "shiki",
      "shiki/*",
    ],
  });

  if (!result.success) {
    console.error("  Build failed:");
    for (const log of result.logs) console.error("   ", log);
    process.exit(1);
  }

  // Create the publishable package.json.
  const packageJson = {
    name: "@nilsdevmertens/agent-report",
    version,
    description:
      "Local-first CLI that turns validated, structured output from coding agents into consistent HTML reports and print-ready PDFs.",
    type: "module",
    bin: {
      "agent-report": "./agent-report.js",
    },
    main: "./agent-report.js",
    engines: {
      bun: ">=1.1.0",
    },
    dependencies: {
      "@modelcontextprotocol/sdk": "^1.0.0",
      "playwright-core": "^1.47.0",
      "shiki": "^1.16.0",
    },
    keywords: [
      "cli",
      "report",
      "coding-agent",
      "html",
      "pdf",
      "mcp",
      "developer-tools",
    ],
    license: "MIT",
    repository: {
      type: "git",
      url: "https://github.com/Nils-dev-mertens/agent-report.git",
    },
    files: ["agent-report.js", "README.md", "LICENSE"],
  };

  await writeFile(
    join(npmDir, "package.json"),
    JSON.stringify(packageJson, null, 2) + "\n",
    "utf-8"
  );

  // Copy README and LICENSE.
  try {
    await copyFile(join(root, "README.md"), join(npmDir, "README.md"));
    await copyFile(join(root, "LICENSE"), join(npmDir, "LICENSE"));
  } catch {
    // README/LICENSE are optional for the build.
  }

  // Bun's bundler already adds the shebang for target: "bun".
  // Verify it's there and the file is executable.
  const bundlePath = join(npmDir, "agent-report.js");
  const bundle = await Bun.file(bundlePath).text();
  if (!bundle.startsWith("#!")) {
    await writeFile(bundlePath, "#!/usr/bin/env bun\n" + bundle, "utf-8");
  }

  const size = (await Bun.file(bundlePath).size) / 1024;
  console.log(`  ✓ npm package built: ${npmDir} (${size.toFixed(1)} KB)`);
}

const BinaryTargets = {
  "linux-x64": { bun: "bun-linux-x64", ext: "" },
  "linux-arm64": { bun: "bun-linux-arm64", ext: "" },
  "macos-x64": { bun: "bun-darwin-x64", ext: "" },
  "macos-arm64": { bun: "bun-darwin-arm64", ext: "" },
  "windows-x64": { bun: "bun-windows-x64", ext: ".exe" },
} as const;

type BinaryTarget = keyof typeof BinaryTargets;

function hostTarget(): BinaryTarget {
  const platform =
    process.platform === "darwin"
      ? "macos"
      : process.platform === "win32"
        ? "windows"
        : process.platform;
  const target = `${platform}-${process.arch}`;
  if (target in BinaryTargets) return target as BinaryTarget;
  throw new Error(
    `unsupported host platform "${target}". Expected one of: ${Object.keys(BinaryTargets).join(", ")}`
  );
}

function parseTargetArg(): BinaryTarget | undefined {
  const index = args.indexOf("--target");
  if (index === -1) return undefined;
  const value = args[index + 1];
  if (!value || !(value in BinaryTargets)) {
    console.error(
      `  Unknown target "${value ?? ""}". Expected one of: ${Object.keys(BinaryTargets).join(", ")}`
    );
    process.exit(1);
  }
  return value as BinaryTarget;
}

async function buildBinary() {
  console.log("🔨 Building compiled binary...");

  await rm(binDir, { recursive: true, force: true });
  await mkdir(binDir, { recursive: true });

  const target = parseTargetArg() ?? hostTarget();
  const { bun: bunTarget, ext } = BinaryTargets[target];
  const outputPath = join(binDir, `agent-report-${target}${ext}`);

  console.log(`  Compiling for ${target} (${bunTarget})...`);

  const proc = Bun.spawn([
    "bun",
    "build",
    join(root, "packages/cli/src/index.ts"),
    "--compile",
    "--minify",
    `--target=${bunTarget}`,
    "--outfile",
    outputPath,
  ], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
  });

  const exitCode = await proc.exited;
  if (exitCode !== 0) {
    const stderr = await new Response(proc.stderr).text();
    console.error("  Binary build failed:", stderr);
    process.exit(1);
  }

  const size = (await Bun.file(outputPath).size) / 1024 / 1024;
  console.log(`  ✓ Binary built: ${outputPath} (${size.toFixed(1)} MB)`);
}

// Run builds.
if (shouldBuildNpm) await buildNpmPackage();
if (shouldBuildBinary) await buildBinary();

console.log("\n✅ Build complete.");
console.log(`   npm package: ${npmDir}`);
if (shouldBuildBinary) console.log(`   binary:     ${binDir}`);
