#!/usr/bin/env bun
// TRUST ANCHOR patch: inject a third-party-verified credibility module after
// the top-cta on cold-outreach reports.
//
// Why: every cold email click lands on /r/<hash>. After the prospect sees
// their score + the 4 900 NOK CTA, they're at peak skepticism ("why should I
// trust them with this work?"). 2026-05-27 11:43 we bumped synligdigital.no
// to Level 5 (Agent-Native — top of 5) on Cloudflare's free agent readiness
// scanner. 12:08 we shipped the homepage hero-proof. This patch carries the
// same anchor into every prospect report, between top-cta and the
// recommendations wall, so the credential meets the prospect at the moment
// they're evaluating.
//
// Insertion point: between </div> of .top-cta and <!-- COMPONENT SCORES -->.
// 100 of 106 reports have that anchor; 6 legacy reports without .top-cta are
// skipped (pre-backfill, no outreach attached).
//
// Idempotent: skips files where data-trust-anchor="agent-readiness" is
// already present.
//
// Verify: bun patch-reports-trust-anchor.ts --dry-run
//         bun patch-reports-trust-anchor.ts
//         grep -l "data-trust-anchor" reports/*.html | wc -l

import { readdirSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";

// The credibility module. Inline-styled (reports have no shared CSS file).
// Uses same color tokens as report (#0c1426 darker than .card surface,
// var()-free for safety in case some legacy reports omit :root tokens).
// data-trust-anchor attr is the idempotency marker.
const TRUST_ANCHOR = `  <!-- TRUST ANCHOR — third-party verified credibility, added 2026-05-27. See patch-reports-trust-anchor.ts. -->
  <div data-trust-anchor="agent-readiness" style="background:#0c1426;border:1px solid #334155;border-radius:10px;padding:16px 20px;margin-bottom:24px;display:flex;align-items:center;gap:16px;flex-wrap:wrap">
    <div style="font-size:32px;font-weight:800;color:#22c55e;line-height:1;min-width:50px;text-align:center">5/5</div>
    <div style="flex:1;min-width:200px">
      <div style="font-size:14px;font-weight:600;color:#f1f5f9;margin-bottom:3px">synligdigital.no scorer Agent-Native (toppnivå) hos Cloudflare</div>
      <div style="font-size:12px;color:#94a3b8">Uavhengig skanner. Vi har optimalisert vår egen side først.</div>
    </div>
    <a href="/bevis/agent-readiness" rel="noopener" style="font-size:13px;color:#818cf8;text-decoration:underline;white-space:nowrap">Verifiser →</a>
  </div>

`;

// Anchor pattern: the closing </div> of .top-cta, two newlines, then the
// COMPONENT SCORES comment. Captures the </div> + whitespace + comment
// verbatim so the replacement re-emits the same structure with the trust
// anchor inserted in between.
const ANCHOR_RE = /(  <\/div>\n)(\n  <!-- COMPONENT SCORES -->)/;

const IDEMPOTENCY_RE = /data-trust-anchor="agent-readiness"/;

const dryRun = process.argv.includes("--dry-run");

let patched = 0;
let skippedAlreadyPatched = 0;
let skippedNoAnchor = 0;
const noAnchor: string[] = [];
const patchedFiles: string[] = [];

for (const fname of readdirSync(REPORTS_DIR).filter((f) => f.endsWith(".html"))) {
  const path = join(REPORTS_DIR, fname);
  const html = await Bun.file(path).text();

  if (IDEMPOTENCY_RE.test(html)) {
    skippedAlreadyPatched++;
    continue;
  }

  const m = ANCHOR_RE.exec(html);
  if (!m) {
    skippedNoAnchor++;
    noAnchor.push(fname);
    continue;
  }

  const next = html.replace(ANCHOR_RE, `$1\n${TRUST_ANCHOR}$2`);
  if (next === html) {
    skippedNoAnchor++;
    noAnchor.push(`${fname} (no-op replace)`);
    continue;
  }

  if (!dryRun) {
    await Bun.write(path, next);
  }
  patched++;
  patchedFiles.push(fname);
}

console.log(
  `patched=${patched} | already-patched=${skippedAlreadyPatched} | no-anchor=${skippedNoAnchor}${dryRun ? " [DRY RUN]" : ""}`,
);
if (noAnchor.length > 0 && noAnchor.length <= 20) {
  console.log("skipped (no top-cta → component-scores anchor):", noAnchor.join(", "));
}
if (dryRun && patchedFiles.length > 0) {
  console.log(`would patch (first 5): ${patchedFiles.slice(0, 5).join(", ")}`);
}
