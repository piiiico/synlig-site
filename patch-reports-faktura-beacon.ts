#!/usr/bin/env bun
// Backfill: inject the faktura-intent click-beacon onclick attribute into
// cold-outreach reports that received the faktura CTA earlier today (via
// patch-reports-faktura-cta.ts at 14:44) but were baked BEFORE the
// 2026-05-25 report-html.ts onclick bake. Newly-generated reports get the
// beacon natively from the template.
//
// Why: 14:44 reflection closed the visibility gap on /priser+homepage
// (intent=faktura beacon at click time). Reports were the FIRST landing
// page in the cold-outreach funnel; they still navigated to /faktura
// silently, so if a prospect clicked "Få faktura" on the report and
// abandoned the form, Synlig saw nothing. Mirrors the same intent=faktura
// beacon now wired into /priser + homepage faktura-link click handlers.
//
// Mechanics: inline onclick attribute on the existing <a href="...faktura?...">
// element. sendBeacon fire-and-forget so navigation continues. Inline keeps
// the report self-contained (reports have no <script> section, and a global
// bundle would balloon the static HTML).
//
// Safety:
//   - Idempotent: skips files already containing `f.append('intent','faktura')`.
//   - Surgical: replaces only the existing faktura CTA <a> tag. The kort
//     form-POST, mailto secondary, and pricing-anchor remain untouched.
//   - prospectEmail-only: matches `slug=outreach-...&email=...` shape only,
//     so eksempel / self-service / no-email variants are skipped (no email
//     to beacon with). They get the beacon via regeneration through the
//     updated template.

import { readdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";
const APPLIED_MARKER = "f.append('intent','faktura')";

// Match the existing faktura CTA shape (from patch-reports-faktura-cta.ts +
// report-html.ts inline bake). Captures: href, slug, urlencoded email.
//   <a href="https://synligdigital.no/faktura?slug=outreach-XXX&email=YYY"
//      style="display:inline-block;background:transparent;..."
//      ...>Få faktura — 14 dagers betalingsfrist →</a>
const PATCH_RE =
  /<a href="(https:\/\/synligdigital\.no\/faktura\?slug=(outreach-[^&"]+)&email=([^"]+))"\s+(style="[^"]*")>Få faktura — 14 dagers betalingsfrist →<\/a>/g;

// Mirrors report-html.ts escapeJsInAttr: JS-string escape (backslash,
// apostrophe) inside the JS literal, then HTML-attribute escape (ampersand,
// quote, angle brackets) inside the surrounding onclick="...". Order matters
// — we backslash-escape FIRST so the HTML-escape pass doesn't smuggle a
// double-escaped `\\\'` into the JS literal.
function escapeJsInAttr(s: string): string {
  return s
    .replace(/\\/g, "\\\\")
    .replace(/'/g, "\\'")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function beaconOnclick(email: string, slug: string): string {
  const e = escapeJsInAttr(email);
  const s = escapeJsInAttr(slug);
  return `onclick="try{var f=new FormData();f.append('email','${e}');f.append('slug','${s}');f.append('intent','faktura');if(navigator.sendBeacon){navigator.sendBeacon('https://synligdigital.no/api/lead-capture',f);}else if(typeof fetch==='function'){fetch('https://synligdigital.no/api/lead-capture',{method:'POST',body:f,keepalive:true}).catch(function(){});}}catch(e){}"`;
}

function patchOne(html: string): { html: string; insertions: number } {
  let insertions = 0;
  const out = html.replace(PATCH_RE, (_full, href, slug, urlencodedEmail, style) => {
    insertions += 1;
    // Decode the urlencoded email back to the canonical form (matches what
    // sendFakturaIntentNotification expects in the form-POST body — the
    // server lowercases & trims anyway).
    const email = decodeURIComponent(urlencodedEmail);
    return `<a href="${href}" ${beaconOnclick(email, slug)} ${style}>Få faktura — 14 dagers betalingsfrist →</a>`;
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
  console.log(`[faktura-beacon-patch] patched=${patched} skipped=${skipped} no-match=${noMatch} total=${files.length}`);
  if (patchedFiles.length > 0) {
    console.log("[faktura-beacon-patch] patched files:");
    for (const pf of patchedFiles) console.log(`  - ${pf}`);
  }
}

main();
