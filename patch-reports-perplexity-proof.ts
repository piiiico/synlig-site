#!/usr/bin/env bun
// PERPLEXITY PROOF patch: inject Perplexity 28/28 navngivning-proof before
// <!-- COMPONENT SCORES --> in cold-outreach reports.
//
// Why: The 28/28 proof (14.8.2026, sonar, 7 kjøpsintent-spørsmål × 4
// kjøringer) is published at synligdigital.no/tjenester#navngitt. Prospects
// open /r/<hash> at peak evaluation — the proof meets them there.
//
// Fact basis (verbatim from peer-field-2026-08.md READING 2, do NOT alter):
//   "Perplexity navngir Synlig Digital i 28 av 28 svar" (26 med fullt navn,
//   2 som «Synlig» med synligdigital.no som sitert kilde). Nest mest: 20/28.
//   FORBEHOLDET ER OBLIGATORISK: "Blant kildene Perplexity siterer er våre
//   egne publiserte sider." Alle fire kjøringene er fra 14.8.2026 08:11-08:16.
//
// Insertion point: immediately before "  <!-- COMPONENT SCORES -->".
// Skips reports that already have data-proof="perplexity-28-28".
// Skips legacy reports without the <!-- COMPONENT SCORES --> marker.
//
// Idempotent: re-run safe.
//   Dry-run: bun patch-reports-perplexity-proof.ts --dry-run
//   Apply:   bun patch-reports-perplexity-proof.ts

import { readdirSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";

const PROOF_BLOCK = `  <!-- PERPLEXITY PROOF — 28/28 navngivning, 14.8.2026. See patch-reports-perplexity-proof.ts. -->
  <div data-proof="perplexity-28-28" style="background:#0d1520;border:1px solid #1a3350;border-radius:8px;padding:12px 16px;margin-bottom:20px;display:flex;align-items:center;gap:12px;flex-wrap:wrap">
    <div style="font-size:24px;font-weight:800;color:#38bdf8;line-height:1;min-width:44px;text-align:center">28/28</div>
    <div style="flex:1;min-width:180px">
      <div style="font-size:14px;font-weight:600;color:#f1f5f9;margin-bottom:3px">Perplexity navngir Synlig Digital i 28 av 28 svar (14.8.2026)</div>
      <div style="font-size:12px;color:#94a3b8">Blant kildene Perplexity siterer er våre egne publiserte sider. Nest mest navngitte norske aktør: 20 av 28.</div>
    </div>
    <a href="https://synligdigital.no/tjenester#navngitt" rel="noopener" style="font-size:13px;color:#818cf8;text-decoration:underline;white-space:nowrap">Se metode →</a>
  </div>

`;

const COMPONENT_SCORES_MARKER = "  <!-- COMPONENT SCORES -->";
const IDEMPOTENCY_MARKER = 'data-proof="perplexity-28-28"';

const dryRun = process.argv.includes("--dry-run");

let patched = 0;
let skippedAlreadyPatched = 0;
let skippedNoMarker = 0;
const patchedFiles: string[] = [];
const noMarkerFiles: string[] = [];

for (const fname of readdirSync(REPORTS_DIR).filter((f) => f.endsWith(".html"))) {
  const path = join(REPORTS_DIR, fname);
  const html = await Bun.file(path).text();

  if (html.includes(IDEMPOTENCY_MARKER)) {
    skippedAlreadyPatched++;
    continue;
  }

  if (!html.includes(COMPONENT_SCORES_MARKER)) {
    skippedNoMarker++;
    noMarkerFiles.push(fname);
    continue;
  }

  const next = html.replace(COMPONENT_SCORES_MARKER, `${PROOF_BLOCK}${COMPONENT_SCORES_MARKER}`);
  if (next === html) {
    skippedNoMarker++;
    noMarkerFiles.push(`${fname} (no-op replace)`);
    continue;
  }

  if (!dryRun) {
    await Bun.write(path, next);
  }
  patched++;
  patchedFiles.push(fname);
}

console.log(
  `patched=${patched} | already-patched=${skippedAlreadyPatched} | no-marker=${skippedNoMarker}${dryRun ? " [DRY RUN]" : ""}`,
);
if (noMarkerFiles.length > 0 && noMarkerFiles.length <= 20) {
  console.log("skipped (no COMPONENT SCORES marker):", noMarkerFiles.join(", "));
} else if (noMarkerFiles.length > 20) {
  console.log(`skipped (${noMarkerFiles.length} files, first 10):`, noMarkerFiles.slice(0, 10).join(", "));
}
if (dryRun && patchedFiles.length > 0) {
  console.log(`would patch (first 5): ${patchedFiles.slice(0, 5).join(", ")}`);
}
