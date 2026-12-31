#!/usr/bin/env bun
// Patch /workspace/synlig-site/reports/*.html in place: insert a "Start her —
// 3 tiltak med høyest effekt" block at the top of the recommendations card.
// Surfaces the weakest component by score-ratio + 3 recommendations from that
// component (keyword-mapped from the existing rec-list text).
//
// Why: the report's existing priority filter substring-matches "schema"/"AI"/
// "siterer" — every AEO recommendation contains at least one of those, so
// 14-17 items all carry the HØY badge. The visual signal is destroyed (every
// list item looks equally critical) and the score-gauge ("Grade B, 70/100")
// clashes with "16 høy-prioritets tiltak" — credibility loss observed on
// synligdigital.no/r/cb37871e (Cure, 2026-06-11). The Start Her block
// reuses the visitor's just-seen component-score signal (red Strukturerte
// data bar, etc.) to coherently prescribe 3 actions.
//
// Generator change baked into tools/aeo-audit/src/report-html.ts so any newly-
// generated report already includes the block. This script catches the
// 171 pre-existing report files in /workspace/synlig-site/reports/.
//
// Idempotent: skips files already containing the block signal. Safe to re-run.
//   Dry-run: bun patch-reports-quick-wins.ts --dry-run
//   Apply:   bun patch-reports-quick-wins.ts

import { readdirSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";
const SIGNAL = "Start her — 3 tiltak";

// Component → keyword mapping. Each keyword set tries to claim recommendations
// from the wall whose text contains at least one term. Order matters only for
// disambiguation when a rec matches multiple components (first wins, but we
// only filter PER-component below — so the order doesn't actually shift
// outcomes here; included for clarity).
const COMPONENT_KW: Array<{ name: string; keywords: RegExp }> = [
  { name: "Strukturerte data", keywords: /\bschema\b|JSON-LD|FAQPage|AggregateRating|openingHours|geo-koord|Person schema|Article schema|Speakable|BreadcrumbList|sameAs|LocalBusiness|@type/i },
  { name: "AI-signaler", keywords: /AI-crawlere|forfattertilskrivning|E-E-A-T|Sist oppdatert|selvbeskrivende|semantisk HTML|statistikk og kildehenvisninger|Vi tilbyr|Vi er/i },
  { name: "Innhold & siterbarhet", keywords: /FAQ-seksjon|\bH1\b|\bH2\b|500 ord|punktlister|40-60 ord|intern lenking|spørsmålsformat|tjenesteliste|presenter teamet/i },
  { name: "Meta & SEO", keywords: /\btittel\b|description|OpenGraph|sitemap|telefon|adresse|nøkkelord/i },
  { name: "Teknisk grunnlag", keywords: /HTTPS|robots\.txt|sitemap\.xml|Mobile|hastighet|Markdown for Agents/i },
];

// Parse the component-score card. Each row is rendered by componentBar() as:
//   <div class="comp-row">
//     <span class="comp-label">${label}</span>
//     <div class="comp-bar-track">…</div>
//     <span class="comp-score">${score}/${max}</span>
//   </div>
const COMP_SCORE_RE = /<span class="comp-label">([^<]+)<\/span>\s*<div class="comp-bar-track">[\s\S]*?<\/div>\s*<span class="comp-score">(\d+)\/(\d+)<\/span>/g;
// Recommendations: <li class="pri-high"><span class="badge" …>HØY</span>TEXT</li>
const REC_LIST_RE = /<ul class="rec-list">([\s\S]*?)<\/ul>/g;
const REC_LI_RE = /<li class="pri-[^"]+">[\s\S]*?<\/span>([^<]+)<\/li>/g;
// Inject after the recommendations card-header closing div (the </div> that
// closes <div class="card-header">…</div> for the 🎯 Anbefalinger card).
const REC_CARD_HEADER_RE = /(<div class="card-title">🎯 Anbefalinger<\/div>\s*<div class="score-chip">\d+ tiltak<\/div>\s*<\/div>)/;

const dryRun = process.argv.includes("--dry-run");

let patched = 0;
let skippedAlready = 0;
let skippedNoComp = 0;
let skippedNoMatch = 0;
let skippedNoAnchor = 0;
const skippedFiles: string[] = [];

for (const fname of readdirSync(REPORTS_DIR).filter(f => f.endsWith(".html"))) {
  const path = join(REPORTS_DIR, fname);
  const html = await Bun.file(path).text();

  if (html.includes(SIGNAL)) {
    skippedAlready++;
    continue;
  }

  // Parse component scores
  const components: Array<{ name: string; score: number; max: number }> = [];
  COMP_SCORE_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = COMP_SCORE_RE.exec(html)) !== null) {
    components.push({ name: m[1].trim(), score: +m[2], max: +m[3] });
  }
  if (components.length === 0) {
    skippedNoComp++;
    skippedFiles.push(`${fname} (no-comp)`);
    continue;
  }

  // Parse all recommendations from rec-list
  const allRecs: string[] = [];
  REC_LIST_RE.lastIndex = 0;
  let listMatch: RegExpExecArray | null;
  while ((listMatch = REC_LIST_RE.exec(html)) !== null) {
    REC_LI_RE.lastIndex = 0;
    let liMatch: RegExpExecArray | null;
    while ((liMatch = REC_LI_RE.exec(listMatch[1])) !== null) {
      const text = liMatch[1].trim();
      if (text) allRecs.push(text);
    }
  }
  if (allRecs.length === 0) {
    skippedNoMatch++;
    skippedFiles.push(`${fname} (no-recs)`);
    continue;
  }

  // For each component (sorted weakest first), find recs matching its keywords.
  // Prefer the weakest component with ≥3 matched recs. Fallback to weakest
  // with ≥1 matched rec.
  const weaknessSorted = [...components].sort((a, b) => (a.score / a.max) - (b.score / b.max));
  let picked: { component: typeof components[0]; recs: string[] } | null = null;
  for (const comp of weaknessSorted) {
    const kw = COMPONENT_KW.find(k => k.name === comp.name);
    if (!kw) continue;
    const matched = allRecs.filter(r => kw.keywords.test(r));
    if (matched.length >= 3) {
      picked = { component: comp, recs: matched.slice(0, 3) };
      break;
    }
  }
  if (!picked) {
    for (const comp of weaknessSorted) {
      const kw = COMPONENT_KW.find(k => k.name === comp.name);
      if (!kw) continue;
      const matched = allRecs.filter(r => kw.keywords.test(r));
      if (matched.length >= 1) {
        picked = { component: comp, recs: matched.slice(0, 3) };
        break;
      }
    }
  }
  if (!picked) {
    skippedNoMatch++;
    skippedFiles.push(`${fname} (no-comp-rec-match)`);
    continue;
  }

  // Extract prospect email + outreach slug from the report's existing CTAs so
  // the Bestill link pre-fills /faktura (mirrors the generator's behavior).
  const emailMatch = html.match(/<input type="hidden" name="email" value="([^"]+)">/);
  const slugMatch = html.match(/<input type="hidden" name="slug" value="([^"]+)">/);
  const prospectEmail = emailMatch?.[1] || "";
  const outreachSlug = slugMatch?.[1] || "outreach-direct";
  const buyHref = prospectEmail
    ? `https://synligdigital.no/faktura?slug=${encodeURIComponent(outreachSlug)}&email=${encodeURIComponent(prospectEmail)}&pakke=priser-analyse`
    : `https://synligdigital.no/priser?ref=cold-report&utm_source=cold-report&utm_medium=html-report#lead-email-handlingsplan`;

  const recItems = picked.recs.map(r => `<li style="padding:6px 0;font-size:14px;line-height:1.5">${r}</li>`).join("");

  const block = `
    <div style="background:linear-gradient(135deg,rgba(99,102,241,0.12) 0%,rgba(99,102,241,0.03) 100%);border-left:3px solid var(--indigo);padding:18px 20px;margin-bottom:24px;border-radius:0 8px 8px 0">
      <div style="font-size:12px;color:var(--indigo-light);font-weight:700;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:8px">Start her — 3 tiltak med høyest effekt</div>
      <div style="font-size:14px;color:var(--text-muted);margin-bottom:14px">Svakeste komponent: <strong style="color:var(--text)">${picked.component.name} ${picked.component.score}/${picked.component.max}</strong>. Disse tre løfter scoren mest.</div>
      <ol style="list-style:decimal;margin:0 0 16px 22px;padding:0">
        ${recItems}
      </ol>
      <div style="font-size:13px;color:var(--text-muted);border-top:1px solid var(--surface2);padding-top:12px;margin-top:4px">
        Synlig implementerer disse + resten av handlingsplanen for <strong style="color:var(--text)">4 900 NOK</strong> på 5 virkedager. <a href="${buyHref}" style="color:var(--indigo-light);text-decoration:underline">Bestill →</a>
      </div>
    </div>`;

  const next = html.replace(REC_CARD_HEADER_RE, `$1${block}`);
  if (next === html) {
    skippedNoAnchor++;
    skippedFiles.push(`${fname} (no-anchor)`);
    continue;
  }
  if (!dryRun) {
    await Bun.write(path, next);
  }
  patched++;
}

console.log(`patched=${patched} already=${skippedAlready} no-comp=${skippedNoComp} no-match=${skippedNoMatch} no-anchor=${skippedNoAnchor}${dryRun ? " [DRY RUN]" : ""}`);
if (skippedFiles.length > 0 && skippedFiles.length <= 20) {
  console.log("skipped:", skippedFiles.join(", "));
} else if (skippedFiles.length > 20) {
  console.log(`skipped (${skippedFiles.length} files, first 20):`, skippedFiles.slice(0, 20).join(", "));
}
