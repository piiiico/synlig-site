#!/usr/bin/env bun
/**
 * screenshot.ts — Take screenshots of a URL for visual evaluation.
 *
 * Usage:
 *   bun screenshot.ts <url> [output-dir]
 *
 * Takes multiple screenshots:
 *   - Full page at 1280px (desktop)
 *   - Full page at 375px (mobile)
 *   - Individual sections if known selectors are found
 *
 * Requires: chromium installed (via Dockerfile.extra)
 */

import puppeteer from "puppeteer-core";
import { existsSync, mkdirSync } from "fs";
import { join } from "path";

const CHROMIUM_PATHS = [
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
];

function findChromium(): string {
  for (const p of CHROMIUM_PATHS) {
    if (existsSync(p)) return p;
  }
  throw new Error(
    "Chromium not found. Install via: apt-get install chromium\n" +
      "Or add to Dockerfile.extra for persistence."
  );
}

const url = process.argv[2];
if (!url) {
  console.error("Usage: bun screenshot.ts <url> [output-dir]");
  process.exit(1);
}

const outputDir = process.argv[3] || "/tmp/screenshots";
if (!existsSync(outputDir)) mkdirSync(outputDir, { recursive: true });

const chromiumPath = findChromium();
console.log(`Using Chromium: ${chromiumPath}`);

const browser = await puppeteer.launch({
  executablePath: chromiumPath,
  args: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-gpu",
    "--disable-dev-shm-usage",
    "--disable-software-rasterizer",
  ],
  headless: true,
});

try {
  const page = await browser.newPage();

  // Desktop screenshot (1280x800)
  console.log("📸 Desktop (1280px)...");
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(url, { waitUntil: "networkidle2", timeout: 30_000 });
  await page.screenshot({
    path: join(outputDir, "desktop-full.png"),
    fullPage: true,
  });
  console.log(`  → ${join(outputDir, "desktop-full.png")}`);

  // Above-the-fold desktop
  await page.screenshot({
    path: join(outputDir, "desktop-fold.png"),
    fullPage: false,
  });
  console.log(`  → ${join(outputDir, "desktop-fold.png")}`);

  // Mobile screenshot (375x812, iPhone-like)
  console.log("📱 Mobile (375px)...");
  await page.setViewport({ width: 375, height: 812 });
  await page.goto(url, { waitUntil: "networkidle2", timeout: 30_000 });
  await page.screenshot({
    path: join(outputDir, "mobile-full.png"),
    fullPage: true,
  });
  console.log(`  → ${join(outputDir, "mobile-full.png")}`);

  // Section-specific screenshots (if selectors exist)
  const sections = [
    { selector: ".faq", name: "faq" },
    { selector: ".contact, #kontakt", name: "contact" },
    { selector: ".benchmark, #benchmark", name: "benchmark" },
    { selector: ".hero", name: "hero" },
    { selector: ".services", name: "services" },
    { selector: ".case", name: "case-studies" },
    { selector: "footer", name: "footer" },
  ];

  // Reset to desktop for section screenshots
  await page.setViewport({ width: 1280, height: 800 });
  await page.goto(url, { waitUntil: "networkidle2", timeout: 30_000 });

  for (const { selector, name } of sections) {
    try {
      const element = await page.$(selector);
      if (element) {
        await element.screenshot({
          path: join(outputDir, `section-${name}.png`),
        });
        console.log(`  → ${join(outputDir, `section-${name}.png`)} (${name})`);
      }
    } catch {
      // Section not found, skip
    }
  }

  console.log(`\n✅ Screenshots saved to ${outputDir}`);
  console.log(
    "Read these PNGs with the Read tool to visually evaluate the page."
  );
} finally {
  await browser.close();
}
