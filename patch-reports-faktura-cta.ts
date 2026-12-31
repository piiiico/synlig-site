#!/usr/bin/env bun
// Backfill: insert the dark-theme faktura CTA into cold-outreach reports that
// were generated BEFORE the 2026-05-25 report-html.ts bake (which added the
// faktura option natively to all newly-generated reports).
//
// Why: 2026-05-25 observation — Avo + DigitallyYours form-filled handlingsplan
// then abandoned Stripe within 15-45 min of E1. Same-day chase email + the
// /priser .service-cta-faktura CTA-parity fix (deployed 14:18 UTC) addressed
// the /priser layer. But the cold-outreach REPORT is the FIRST landing page
// for every prospect — its CTA was Stripe-only. Norwegian B2B faktura-default
// buyers click the prominent green "Bestill" button on the report, land on
// Stripe, and bail. The CTA hierarchy must mirror /priser at the report layer.
//
// Mirrors the report-html.ts inline bake: a transparent bordered indigo-light
// "Få faktura — 14 dagers betalingsfrist →" link inserted between the green
// `</form><br>` and the existing mailto secondary. Two surfaces per report:
// top-cta + bottom cta-card. Form-POST variants only (cold-outreach reports
// with known prospect email); self-service / eksempel reports keep the
// existing Stripe-anchor CTA — they'll get the faktura option via
// regeneration through the updated template if they're rebuilt.
//
// Safety:
//   - Idempotent: skips files already containing "/faktura?slug=outreach-".
//   - Additive: inserts a new line; existing buttons + mailto + pricing-anchor
//     remain in place. No deploy-gate invariants disturbed.
//   - Form-POST-only: matches `</form><br>` followed by mailto; the no-email
//     anchor variant is untouched (would need a separate selector).

import { readdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";
const APPLIED_MARKER = "/faktura?slug=outreach-";

// Both top-cta and cta-card share the same `</form><br>\n    <a href="mailto:`
// shape. Capture the prospect's email + outreach slug from the immediately
// preceding hidden inputs. The regex deliberately stops just BEFORE the
// mailto-link prefix so the rest of the mailto href (subject/body) flows
// through untouched outside the match.
const PATCH_RE =
  /(<input type="hidden" name="email" value="([^"]+)">\s*\n\s*<input type="hidden" name="tier" value="handlingsplan">\s*\n\s*<input type="hidden" name="slug" value="(outreach-[^"]+)">[\s\S]*?<\/form><br>\n)(\s*)(<a href="mailto:hei@synligdigital\.no)/g;

function fakturaHtml(email: string, slug: string): string {
  const href = `https://synligdigital.no/faktura?slug=${encodeURIComponent(slug)}&email=${encodeURIComponent(email)}`;
  return `<a href="${href}" style="display:inline-block;background:transparent;color:var(--indigo-light);border:1px solid var(--indigo);text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;font-size:14px;margin-bottom:14px">Få faktura — 14 dagers betalingsfrist →</a><br>`;
}

function patchOne(html: string): { html: string; insertions: number } {
  let insertions = 0;
  // Replacement preserves: form block + closing </form><br>\n + indent +
  // <faktura><br>\n + indent + <a mailto...>. Visual order becomes
  // kort → faktura → mailto, matching the /priser .service-cta-faktura layout.
  const out = html.replace(PATCH_RE, (_full, formClose, _email, _slug, indent, mailtoPrefix) => {
    insertions += 1;
    const email = _email;
    const slug = _slug;
    return `${formClose}${indent}${fakturaHtml(email, slug)}\n${indent}${mailtoPrefix}`;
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
  console.log(`[faktura-cta-patch] patched=${patched} skipped=${skipped} no-match=${noMatch} total=${files.length}`);
  if (patchedFiles.length > 0) {
    console.log("[faktura-cta-patch] patched files:");
    for (const pf of patchedFiles) console.log(`  - ${pf}`);
  }
}

main();
