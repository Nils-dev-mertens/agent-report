import { existsSync } from "fs";
import { execFile } from "child_process";
import { promisify } from "util";

const execFileAsync = promisify(execFile);

export interface PdfOptions {
  html: string;
  outputPath: string;
  sessionToken: string;
  /** Page format. Defaults to A4. */
  format?: "A4" | "Letter";
}

interface BrowserDetection {
  found: boolean;
  path?: string;
  name?: string;
}

/**
 * Detect an installed Chrome, Edge, or Chromium browser.
 * Never downloads a browser — explicit user consent is required for installation.
 */
export async function detectBrowser(): Promise<BrowserDetection> {
  const candidates = [
    // macOS
    { name: "Google Chrome", path: "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" },
    { name: "Microsoft Edge", path: "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" },
    { name: "Chromium", path: "/Applications/Chromium.app/Contents/MacOS/Chromium" },
    // Linux
    { name: "Google Chrome", path: "/usr/bin/google-chrome" },
    { name: "Google Chrome", path: "/usr/bin/google-chrome-stable" },
    { name: "Chromium", path: "/usr/bin/chromium" },
    { name: "Chromium", path: "/usr/bin/chromium-browser" },
    { name: "Microsoft Edge", path: "/usr/bin/microsoft-edge" },
    { name: "Microsoft Edge", path: "/usr/bin/microsoft-edge-stable" },
  ];

  for (const candidate of candidates) {
    if (existsSync(candidate.path)) {
      return { found: true, path: candidate.path, name: candidate.name };
    }
  }

  // Try PATH lookup as a fallback.
  try {
    const { stdout } = await execFileAsync("which", [
      "google-chrome",
      "google-chrome-stable",
      "chromium",
      "chromium-browser",
      "microsoft-edge",
      "microsoft-edge-stable",
    ]);
    const path = stdout.trim().split("\n")[0];
    if (path) return { found: true, path, name: "Chromium-based browser" };
  } catch {
    // which failed — no browser on PATH.
  }

  return { found: false };
}

/**
 * Export the report to PDF using an installed browser via Playwright.
 *
 * If no suitable browser is found, throws an error with explicit
 * installation instructions. Never silently downloads a browser binary.
 */
export async function exportPdf(options: PdfOptions): Promise<void> {
  const browser = await detectBrowser();

  if (!browser.found || !browser.path) {
    throw new Error(
      "No suitable browser found for PDF export.\n\n" +
        "Install one of the following and try again:\n" +
        "  - Google Chrome:  https://www.google.com/chrome/\n" +
        "  - Microsoft Edge: https://www.microsoft.com/edge/\n" +
        "  - Chromium:       https://www.chromium.org/\n\n" +
        "Alternatively, open the report in your browser and use Print → Save as PDF."
    );
  }

  try {
    const { chromium } = await import("playwright-core");

    const instance = await chromium.launch({
      executablePath: browser.path,
      headless: true,
      args: ["--no-sandbox", "--disable-dev-shm-usage"],
    });

    try {
      const page = await instance.newPage();
      await page.setContent(options.html, {
        waitUntil: "networkidle",
        timeout: 30_000,
      });

      await page.pdf({
        path: options.outputPath,
        format: options.format ?? "A4",
        printBackground: true,
        preferCSSPageSize: true,
      });
    } finally {
      await instance.close();
    }
  } catch (err) {
    if (err instanceof Error && err.message.includes("playwright-core")) {
      throw new Error(
        "playwright-core is not installed. Run `bun install` in the CLI package.\n" +
          "Alternatively, open the report in your browser and use Print → Save as PDF."
      );
    }
    throw new Error(
      `PDF export failed: ${err instanceof Error ? err.message : String(err)}\n\n` +
        `Browser found: ${browser.name} at ${browser.path}\n` +
        "You can also open the report in your browser and use Print → Save as PDF."
    );
  }
}
