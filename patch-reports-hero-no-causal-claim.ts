#!/usr/bin/env bun
/**
 * 2026-09-06 — strike the score→anbefalinger causal claim from every SHIPPED
 * report.
 *
 * The hero of every generated report asserted "Jo høyere score, desto større
 * sjanse for at AI-er anbefaler bedriften din til potensielle kunder" (EN: "The
 * higher the score, the more likely AI systems will recommend your business").
 * That is the claim post@stavangerterapihus.no asked us to evidence on
 * 2026-06-02, before buying. We measured it on 2026-09-06 across 124 sites and
 * six category panels (money/aeo/causal-link-test-2026-09-06.json): the cited
 * set beats the skipped set by 15.9 points with a 95% CI of [-1.2, 27.3],
 * crossing zero — and our own site scores 96/100 while being cited in 1 of 8
 * category questions. The claim does not survive our own data.
 *
 * The generator (tools/aeo-audit/src/report-html.ts) is fixed. This patches the
 * ~190 reports already on disk and already linked from sent e-mails, because a
 * generator fix only changes reports nobody has received yet.
 *
 * Run: bun synlig-site/patch-reports-hero-no-causal-claim.ts [--dry]
 * Then: bun synlig-site/build.ts && bun synlig-worker/deploy.ts
 */
import { readdirSync } from "node:fs";

const DRY = process.argv.includes("--dry");
// ../synlig-worker/reports is a stale shadow of reports/ (three files written to
// the wrong dir on 2026-08-12; the build only guards their EXISTENCE, not their
// content). Not served, but patched anyway so no future session resurrects the
// claim from a copy that looks canonical.
const DIRS = ["rapport", "reports", "../synlig-worker/reports"];
const LINK = `<a href="https://synligdigital.no/metode#score-vs-sitering" style="color:inherit">`;

const RULES: { name: string; re: RegExp; to: string }[] = [
  {
    name: "no",
    // Two genitive forms in the wild: "Ackers nettside" (generated) and
    // "Storhaug Elektroinstallasjon sin nettside" (hand-edited), and the tail
    // appears both as "bedriften din" and "bedriften". One file carried the
    // hand-edited pair and survived the first, stricter pass — it was caught by
    // the read-back below, not by the replace count.
    re: /Denne rapporten viser hvor godt (.{1,120}?)(s|\s+sin) nettside er optimalisert for AI-assistenter som ChatGPT, Perplexity, Google AI Overviews og Claude\.\s*Jo høyere score, desto større sjanse for at AI-er anbefaler bedriften(?: din)? til potensielle kunder\./g,
    to:
      `Denne rapporten måler én ting: hvor lesbar $1$2 nettside er for AI-assistenter som ChatGPT, Perplexity, Google AI Overviews og Claude. ` +
      `Lesbarhet er en forutsetning for å bli sitert, ikke en garanti for det — vi har målt den sammenhengen på 124 nettsteder og ` +
      `${LINK}publisert tallene, også der de gikk mot oss</a>. Om AI faktisk siterer dere er en egen måling.`,
  },
  {
    name: "en",
    re: /This report shows how well (.{1,120}?)'s website is optimized for AI assistants like ChatGPT, Perplexity, Google AI Overviews, and Claude\.\s*The higher the score, the more likely AI systems will recommend your business to potential customers\./g,
    to:
      `This report measures one thing: how readable $1's website is to AI assistants like ChatGPT, Perplexity, Google AI Overviews, and Claude. ` +
      `Readability is a precondition for being cited, not a guarantee of it — we measured that link across 124 sites and ` +
      `${LINK}published the numbers, including where they went against us</a>. Whether AI actually cites you is a separate measurement.`,
  },
  {
    // Third variant, found only AFTER the first run reported "✅ claim absent":
    // patch-saas-b2b-reports.ts hand-translated the hero for the US SaaS cohort
    // and paraphrased the claim ("the more OFTEN AI assistants will CITE and
    // recommend"), so both the replace rules and the read-back check —
    // which tested the two known strings — passed clean over three live files.
    // The dead string is the wrong handle. The residual check below now tests
    // the CLAIM SHAPE (score → citation/recommendation), not three phrasings.
    name: "en-saas",
    re: /This report analyzes how well (.{1,120}?)'s website surfaces to AI assistants \(ChatGPT, Perplexity, Google AI Overviews, Claude\) when buyers ask about (.{1,80}?) platforms\.\s*The higher the score, the more often AI assistants will cite and recommend you to potential customers\./g,
    to:
      `This report measures one thing: how readable $1's website is to AI assistants (ChatGPT, Perplexity, Google AI Overviews, Claude) when buyers ask about $2 platforms. ` +
      `Readability is a precondition for being cited, not a guarantee of it — we measured that link across 124 sites and ` +
      `${LINK}published the numbers, including where they went against us</a>. Whether AI actually cites you is a separate measurement.`,
  },
];

let touched = 0;
const perRule = new Map(RULES.map((r) => [r.name, 0]));
const files: string[] = [];
for (const d of DIRS) {
  for (const f of readdirSync(`${import.meta.dir}/${d}`)) {
    if (f.endsWith(".html")) files.push(`${import.meta.dir}/${d}/${f}`);
  }
}
if (files.length < 100) {
  console.error(`FLOOR: only ${files.length} report files found — expected ~200. Refusing to run.`);
  process.exit(1);
}

for (const path of files) {
  const before = await Bun.file(path).text();
  let after = before;
  for (const r of RULES) {
    const n = (after.match(r.re) ?? []).length;
    if (n) perRule.set(r.name, (perRule.get(r.name) ?? 0) + n);
    after = after.replace(r.re, r.to);
  }
  if (after !== before) {
    touched++;
    if (!DRY) await Bun.write(path, after);
  }
}

console.log(`${DRY ? "DRY " : ""}files scanned: ${files.length}, rewritten: ${touched}`);
for (const [k, v] of perRule) console.log(`  rule ${k}: ${v} hit(s)`);

// The point of the run is that the claim is GONE. Verify by reading it back,
// not by trusting the replace count.
if (!DRY) {
  let residual = 0;
  for (const path of files) {
    const t = await Bun.file(path).text();
    // Claim SHAPE, not phrasing: "<comparative about the score> … <citation or
    // recommendation outcome>" within one sentence. Catches paraphrases the
    // string-level rules above will never have seen.
    if (/(jo høyere score|høyere score|bedre score|higher the score|higher your score)[^<.]{0,200}(anbefal|siter|recommend|cite|henvendels|kunder|customers)/i.test(t)) {
      residual++;
      console.error(`  RESIDUAL: ${path}`);
    }
  }
  console.log(residual === 0 ? "✅ claim absent from every report file" : `❌ ${residual} file(s) still carry it`);
  if (residual > 0) process.exit(1);
}
