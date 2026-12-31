/**
 * Patch deployed reports to strip the "Diagnose: Kvifor er du ikkje nemnt?"
 * card when its AI-question rows are templated placeholders rather than
 * substituted strings.
 *
 * Background (verified 2026-06-04):
 *   Walking the NewsLab report (https://synligdigital.no/r/1cce8aed0938) end-
 *   to-end as a buyer revealed that for any site outside the SMB shortlist in
 *   diagnosis.ts's BUSINESS_TYPE_MAP (tannlege/advokat/elektriker/etc.), the
 *   pre-2026-05-31 generator emitted the section with the generic word
 *   "bedrift" (business) and the literal string "din by" (your city) as
 *   placeholders — e.g. «beste bedrift din by», «bedrift pris din by»,
 *   «hva koster bedrift». Linn Isaksen at NewsLab opened her report at 10:56
 *   UTC and replied "ikke aktuelt nå" 7h 19m later. A prospect who sees the
 *   placeholder text reads the whole report as auto-generated spam in a
 *   single glance — that's a credibility-collapse the report can't recover
 *   from later (peak attention is hero-then-CTA-then-this).
 *
 *   The fix in tools/aeo-audit/src/analyzers/diagnosis.ts (Mar 31 commit, mtime
 *   2026-05-31T15:35Z) returns an empty queriesAnalyzed array for unmappable
 *   types and the render path at report-html.ts:716 suppresses the card on
 *   length === 0. That stops NEW reports from carrying the bug. This patch
 *   repairs the 83 already-baked reports so existing share-links don't keep
 *   serving the broken section.
 *
 *   Why subtract rather than regenerate: regenerating requires the original
 *   audit JSON (not retained), and the empty-queries gate already proves the
 *   right answer is "show nothing." Removal restores credibility — every
 *   other card in these reports (component scores, per-axis breakdowns, top
 *   CTA, issues, CTA, methodology) is real and intact.
 *
 * Detection: report contains «*bedrift*» inside a diagnosis row — the noun
 *   "bedrift" only ever appears as the generic-fallback placeholder; real
 *   diagnoses substitute "tannlege" / "advokat" / etc.
 *
 * Removal: cut from `<!-- DIAGNOSIS: WHY NOT MENTIONED -->` up to (but not
 *   including) the next HTML comment line. The next section is ISSUES or CTA
 *   in every observed file — both safe boundaries.
 *
 * Idempotent: a second run finds no `<!-- DIAGNOSIS` marker in patched files
 *   and skips them.
 *
 * Run: bun /workspace/synlig-site/patch-reports-strip-broken-diagnosis.ts
 * Then rebuild + redeploy via /workspace/synlig-worker/deploy.ts.
 */
import { readFileSync, writeFileSync, readdirSync } from "fs";
import { join } from "path";

const REPORTS_DIR = "/workspace/synlig-site/reports";

// Markers that signal a broken diagnosis card. Two known placeholder leaks:
//   (1) Noun "bedrift" inside «…» — fired when BUSINESS_TYPE_MAP missed
//       (e.g. NewsLab). Patched 2026-06-04 06:xx, 81 reports.
//   (2) Literal "din by" — fired when the city was never substituted into the
//       per-business-type template (e.g. Tannlege Follegg, Bryggeloftet,
//       Elden Advokat). 8 reports observed 2026-06-04 ~19:00, missed by
//       run (1) because its regex required the "bedrift" noun.
//   Either marker, anywhere inside the diagnosis block, means the section is
//   template-broken and must be stripped.
const BEDRIFT_MARKER_RE = /«[^»]*\bbedrift\b[^»]*»/;
const DIN_BY_MARKER_RE = /\bdin by\b/;

// Cut from the diagnosis opening comment up to the next HTML comment line.
// Non-greedy + lookahead so we leave the following section's comment intact.
const DIAGNOSIS_BLOCK_RE =
  /[ \t]*<!-- DIAGNOSIS: WHY NOT MENTIONED -->[\s\S]*?(?=\n[ \t]*<!--)/;

let patched = 0;
let skipped_no_marker = 0;
let skipped_no_block = 0;
let unchanged_real_diagnosis = 0;

const files = readdirSync(REPORTS_DIR).filter(f => f.endsWith(".html"));
for (const f of files) {
  const path = join(REPORTS_DIR, f);
  const html = readFileSync(path, "utf-8");

  if (!html.includes("<!-- DIAGNOSIS: WHY NOT MENTIONED -->")) {
    skipped_no_marker++;
    continue;
  }

  // Extract the diagnosis block and test markers ONLY within it. Some legit
  // body copy on tjenester/ pages contains "din by" as an example — we must
  // not poison those by accident. Confining detection to the block matches
  // the only context where the placeholder is genuinely a bug.
  const blockMatch = html.match(DIAGNOSIS_BLOCK_RE);
  if (!blockMatch) {
    skipped_no_block++;
    console.warn(`[skip] ${f}: marker present but DIAGNOSIS_BLOCK_RE missed`);
    continue;
  }
  const block = blockMatch[0];

  if (!BEDRIFT_MARKER_RE.test(block) && !DIN_BY_MARKER_RE.test(block)) {
    // Real diagnosis with substituted noun + city — leave it.
    unchanged_real_diagnosis++;
    continue;
  }

  const next = html.replace(DIAGNOSIS_BLOCK_RE, "");
  writeFileSync(path, next, "utf-8");
  patched++;
}

console.log("");
console.log("=== Diagnosis-section strip summary ===");
console.log(`Patched (broken diagnosis removed): ${patched}`);
console.log(`Unchanged (real diagnosis kept):    ${unchanged_real_diagnosis}`);
console.log(`Skipped (no diagnosis section):     ${skipped_no_marker}`);
console.log(`Skipped (regex boundary missed):    ${skipped_no_block}`);
console.log(`Total reports scanned:              ${files.length}`);
console.log("");
console.log("Next: bun /workspace/synlig-worker/deploy.ts");
