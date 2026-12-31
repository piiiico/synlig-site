#!/usr/bin/env bun
// One-time migration: rewrite the Verifiser → href inside the trust-anchor
// block in cold-outreach reports.
//
// Original patch-reports-trust-anchor.ts (shipped 2026-05-27 12:38) pointed
// every "Verifiser →" link at https://isitagentready.com/?url=https://synligdigital.no.
// That URL lands on Cloudflare's blank scanner — verified 2026-05-27 13:32
// curl — because the page has no ?url= pre-fill (their input field omits
// `value=`). So every prospect who clicked it at peak skepticism moment hit a
// blank input and bounced.
//
// Fix shipped same session: handleBevisRequest in bevis-handler.ts. This
// migration rewrites the 101 already-patched reports to point at the new
// /bevis/agent-readiness route.
//
// Idempotent: skips files where the href is already /bevis/agent-readiness.
// Skips files without the trust anchor block (the 6 legacy reports).
//
// Verify after run:
//   grep -l "data-trust-anchor" reports/*.html | wc -l                 # total with trust anchor
//   grep -l "/bevis/agent-readiness" reports/*.html | wc -l            # migrated
//   grep -l "isitagentready.com/?url=https://synligdigital.no" reports/*.html | wc -l   # should be 0 after run

import { readdirSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";

// Exact href substring as emitted by patch-reports-trust-anchor.ts pre-migration.
const OLD_HREF = `href="https://isitagentready.com/?url=https://synligdigital.no" target="_blank" rel="noopener"`;
const NEW_HREF = `href="/bevis/agent-readiness" rel="noopener"`;

const dryRun = process.argv.includes("--dry-run");

let migrated = 0;
let alreadyMigrated = 0;
let noTrustAnchor = 0;
const migratedFiles: string[] = [];

for (const fname of readdirSync(REPORTS_DIR).filter((f) => f.endsWith(".html"))) {
  const path = join(REPORTS_DIR, fname);
  const html = await Bun.file(path).text();

  // Only files containing the trust anchor block participate.
  if (!html.includes('data-trust-anchor="agent-readiness"')) {
    noTrustAnchor++;
    continue;
  }

  // Already migrated? — has /bevis/agent-readiness in the trust-anchor area.
  if (html.includes(NEW_HREF)) {
    alreadyMigrated++;
    continue;
  }

  if (!html.includes(OLD_HREF)) {
    // Trust anchor present but neither old nor new href — schema drift.
    // Surface so we can investigate.
    console.warn(`[migrate] ${fname}: trust anchor present but old href substring not found — skipping`);
    continue;
  }

  const next = html.replace(OLD_HREF, NEW_HREF);
  if (next === html) {
    console.warn(`[migrate] ${fname}: replace returned identical content — skipping`);
    continue;
  }

  if (!dryRun) {
    await Bun.write(path, next);
  }
  migrated++;
  migratedFiles.push(fname);
}

console.log(
  `migrated=${migrated} | already-migrated=${alreadyMigrated} | no-trust-anchor=${noTrustAnchor}${dryRun ? " [DRY RUN]" : ""}`,
);
if (dryRun && migratedFiles.length > 0) {
  console.log(`would migrate (first 5): ${migratedFiles.slice(0, 5).join(", ")}`);
}
