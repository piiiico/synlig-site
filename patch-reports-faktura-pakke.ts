#!/usr/bin/env bun
// Backfill: append &pakke=priser-analyse to the faktura CTA href in existing
// cold-outreach reports. Newly-generated reports get this natively from the
// updated report-html.ts template.
//
// Why: 2026-05-25 dogfood revealed /faktura did NOT pre-select the pakke
// dropdown for prospects arriving from a cold-outreach report — the slug
// (`outreach-<hash>`) carries attribution but contains no tier substring
// (`analyse`/`fundament`/`lopende`) for the existing alias matcher to hit.
// Result: a fully prefilled form except for one mandatory dropdown the
// prospect must remember to set. With this patch, /faktura is 100% prefilled
// when a cold-outreach prospect with known email lands there from a report.
//
// Mechanics: regex append `&pakke=priser-analyse` after `&email=<url>` on the
// faktura CTA href. Both the bare-href form (visual link, set by 14:44 fix)
// and the onclick-augmented form (15:18 beacon-bake, this patch's predecessor)
// are matched — they share the same `<a href=...&email=...` shape.
//
// Safety:
//   - Idempotent: skips files already containing `&pakke=priser-analyse` in
//     a faktura URL.
//   - Surgical: replaces the href value only; onclick beacon + style + text
//     remain intact.
//   - prospectEmail-only: matches `slug=outreach-...&email=...` shape; eksempel
//     / self-service / no-email variants have no email param to anchor on and
//     are skipped (they'll get the param via regeneration through the
//     updated template).

import { readdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";
const APPLIED_MARKER = "&pakke=priser-analyse";

// Match the faktura CTA href shape — captures the prefix up through email.
// We append to the URL inside the href attribute. Two shapes exist depending
// on whether the beacon-bake patch ran:
//   1. <a href="...faktura?slug=outreach-X&email=Y" style="...">
//   2. <a href="...faktura?slug=outreach-X&email=Y" onclick="..." style="...">
// Both share the inner `slug=outreach-X&email=Y` suffix on the href, so a
// single regex catches both.
const PATCH_RE =
  /(href="https:\/\/synligdigital\.no\/faktura\?slug=outreach-[^&"]+&email=[^"]+)(")/g;

function patchOne(html: string): { html: string; insertions: number } {
  let insertions = 0;
  const out = html.replace(PATCH_RE, (full, prefix, closingQuote) => {
    // Defensive: skip if this specific href already has &pakke= (multi-pass
    // safety; main idempotency check already gates the whole file).
    if (prefix.includes("&pakke=")) return full;
    insertions += 1;
    return `${prefix}&pakke=priser-analyse${closingQuote}`;
  });
  return { html: out, insertions };
}

function main() {
  const files = readdirSync(REPORTS_DIR).filter((f) => f.endsWith(".html"));
  let patched = 0;
  let skipped = 0;
  let noMatch = 0;
  const patchedFiles: string[] = [];
  for (const f of files) {
    const p = join(REPORTS_DIR, f);
    const html = readFileSync(p, "utf-8");
    if (html.includes(APPLIED_MARKER)) {
      skipped += 1;
      continue;
    }
    const { html: out, insertions } = patchOne(html);
    if (insertions === 0) {
      noMatch += 1;
      continue;
    }
    writeFileSync(p, out, "utf-8");
    patched += 1;
    patchedFiles.push(`${f} (${insertions}×)`);
  }
  console.log(`[faktura-pakke-patch] patched=${patched} skipped=${skipped} no-match=${noMatch} total=${files.length}`);
  if (patchedFiles.length > 0) {
    console.log("[faktura-pakke-patch] patched files:");
    for (const pf of patchedFiles) console.log(`  - ${pf}`);
  }
}

main();
