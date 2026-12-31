#!/usr/bin/env bun
// Patch all vertical landing pages to add Synlig Lite (990 NOK) as the
// featured entry-point tier — closes the 5th and final surface in the
// post-Lite-launch funnel sweep (after hero 19:36Z, /audit 20:12Z,
// case pages 20:45Z, /priser 19:16Z).
//
// Changes per file:
//  1) CSS pricing-grid: 1fr 1fr 1fr → repeat(auto-fit, minmax(220px, 1fr))
//     (gracefully wraps to 2×2 on mid-viewport, 1×4 on mobile)
//  2) FAQ JSON-LD line 89: "Tre pakker" → "Fire pakker" + insert Lite sentence
//  3) <h2> "Tre pakker..." → "Fire pakker..."
//  4) <div class="price-card featured"> on first existing card → remove "featured"
//  5) Insert NEW first card: Synlig Lite 990 kr (featured), tier=lite, slug per vertical
//
// Slug convention: tjenester-aeo-for-{vertical}-lite (matches existing pattern,
// "lite" check fires before "aeo" in checkout-handler.ts L1733).

import { readFileSync, writeFileSync } from "fs";

interface Vertical {
  slug: string;            // "tannleger", "saas-bedrifter", etc.
  file: string;            // absolute path
  liteHookCopy: string;    // 1-line hook in FAQ answer
  liteHint: string;        // visual hint above bullets ("f.eks. akutt-siden")
  // The 5 bullets shared verbatim across all verticals (matches /priser exactly):
}

const SITE = "/workspace/synlig-site/tjenester";

const VERTICALS: Vertical[] = [
  {
    slug: "tannleger",
    file: `${SITE}/aeo-for-tannleger.html`,
    liteHookCopy: "Synlig Lite fra 990 NOK er FAQPage-schema for én klinikkside du velger (f.eks. akutt-siden eller behandlingen du vil bli funnet på), levering på e-post innen 1 virkedag.",
    liteHint: "F.eks. akutt-siden eller en behandlingsside",
  },
  {
    slug: "saas-bedrifter",
    file: `${SITE}/aeo-for-saas-bedrifter.html`,
    liteHookCopy: "Synlig Lite fra 990 NOK er FAQPage-schema for én produktside du velger (f.eks. prising, integrasjon eller en alternative-to-side), levering på e-post innen 1 virkedag.",
    liteHint: "F.eks. prising, integrasjon eller alternative-to",
  },
  {
    slug: "eiendomsmeglere",
    file: `${SITE}/aeo-for-eiendomsmeglere.html`,
    liteHookCopy: "Synlig Lite fra 990 NOK er FAQPage-schema for én kontorside du velger (f.eks. bydel eller boligvurdering), levering på e-post innen 1 virkedag.",
    liteHint: "F.eks. bydel eller boligvurdering",
  },
  {
    slug: "regnskap",
    file: `${SITE}/aeo-for-regnskap.html`,
    liteHookCopy: "Synlig Lite fra 990 NOK er FAQPage-schema for én byråside du velger (f.eks. årsoppgjør eller fastpris), levering på e-post innen 1 virkedag.",
    liteHint: "F.eks. årsoppgjør eller fastpris",
  },
  {
    slug: "kiropraktor",
    file: `${SITE}/aeo-for-kiropraktor.html`,
    liteHookCopy: "Synlig Lite fra 990 NOK er FAQPage-schema for én klinikkside du velger (f.eks. en spesifikk behandling eller akutt rygg), levering på e-post innen 1 virkedag.",
    liteHint: "F.eks. en behandlingsside eller akutt rygg",
  },
];

// The new Lite card HTML, parametric in slug only.
function liteCardHtml(verticalSlug: string, liteHint: string): string {
  const slug = `tjenester-aeo-for-${verticalSlug}-lite`;
  return `        <div class="price-card featured">
          <div class="price-name">Synlig Lite</div>
          <div class="price-amount">990 kr</div>
          <div class="price-note">FAQPage for én side, levering 1 virkedag</div>
          <ul class="price-list">
            <li>FAQPage-schema for én side du velger</li>
            <li>3–5 spørsmål–svar-par grunnet i innholdet ditt</li>
            <li>JSON-LD-blob klar til innliming i &lt;head&gt;</li>
            <li>${liteHint}</li>
            <li>Engangsbetaling — ingen oppfølging</li>
          </ul>
          <form method="POST" action="/api/lead-capture" class="lead-form">
            <input type="email" name="email" class="lead-form-input" placeholder="din@firma.no" required autocomplete="email" maxlength="254" aria-label="E-postadresse">
            <input type="hidden" name="tier" value="lite">
            <input type="hidden" name="slug" value="${slug}">
            <button type="submit" class="price-cta">Bestill med kort →</button>
          </form>
          <a href="/faktura?slug=${slug}" class="price-cta-secondary">Send forespørsel (faktura)</a>
        </div>

`;
}

let totalChanges = 0;

for (const v of VERTICALS) {
  let html = readFileSync(v.file, "utf-8");
  const before = html;
  let changes = 0;

  // (1) CSS pricing-grid: support 4 cards via auto-fit
  // Match both "1fr 1fr 1fr" with and without trailing space variations.
  const cssBefore = html;
  html = html.replace(
    /grid-template-columns: 1fr 1fr 1fr;/,
    "grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));"
  );
  if (html !== cssBefore) changes++;

  // (2) FAQ answer: prepend Lite + bump "Tre" → "Fire"
  // Pattern: "Tre pakker. AI-synlighetsanalyse fra 4 900 NOK ..."
  const faqBefore = html;
  html = html.replace(
    /"text": "Tre pakker\. AI-synlighetsanalyse/,
    `"text": "Fire pakker. ${v.liteHookCopy} AI-synlighetsanalyse`
  );
  if (html !== faqBefore) changes++;

  // (3) H2 visible heading
  const h2Before = html;
  html = html.replace(
    /<h2>Tre pakker\. Faste priser\. Bestilling med kort\.<\/h2>/,
    "<h2>Fire pakker. Faste priser. Bestilling med kort.</h2>"
  );
  if (html !== h2Before) changes++;

  // (4) Remove "featured" from first existing card (used to be Handlingsplan).
  // Strategy: replace ONLY the first occurrence of `<div class="price-card featured">`.
  const featBefore = html;
  html = html.replace(
    /<div class="price-card featured">/,
    `<div class="price-card">`
  );
  if (html !== featBefore) changes++;

  // (5) Insert NEW Lite card BEFORE the just-de-featured Handlingsplan card.
  // We anchor on the unique marker:
  //   <div class="pricing-grid">\n        <div class="price-card">
  // (After step 4, this is the new sequence — was "featured" before.)
  const insertBefore = html;
  const anchor = `<div class="pricing-grid">`;
  const lite = liteCardHtml(v.slug, v.liteHint);
  html = html.replace(
    anchor,
    `${anchor}\n${lite.replace(/\n$/, "")}`
  );
  if (html !== insertBefore) changes++;

  if (html === before) {
    console.log(`SKIP  ${v.slug}: no changes`);
    continue;
  }

  writeFileSync(v.file, html);
  totalChanges += changes;
  console.log(`OK    ${v.slug}: ${changes} edits applied`);
}

console.log(`\nTotal edits: ${totalChanges} across ${VERTICALS.length} files`);
