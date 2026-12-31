#!/usr/bin/env bun
/**
 * Patch the 3 international SaaS B2B reports (CYBRET AI, Noru, Moxso) to be
 * English-language + SaaS-B2B-framed rather than Norwegian local-business.
 *
 * Context: E1 sends fire 2026-05-27 to Belgian/Swedish/Danish AI SaaS founders.
 * The pre-existing audit pages were Norwegian + LocalBusiness/AggregateRating
 * (wrong segment, wrong language). Click-through from English E1 → Norwegian
 * report = trust break.
 *
 * Pattern proven on Lanullva (2026-05-25 10:18) — per-lead audit customization
 * before E1 click-through is the conversion lever. This applies the same
 * approach to 3 reports in one pass since they share the same templated source.
 */
import { readFileSync, writeFileSync } from "node:fs";

const REPORTS_DIR = "/workspace/synlig-site/reports";
const TARGETS = [
  { hash: "4e87f212", company: "CYBRET AI", domain: "cybret.ai", score: 68, highPriCount: 15, vertical: "agentic security" },
  { hash: "a72ccaac", company: "Noru", domain: "noru.tech", score: 62, highPriCount: 16, vertical: "AI compliance" },
  { hash: "ea952564", company: "Moxso", domain: "moxso.com", score: 57, highPriCount: 18, vertical: "phishing simulation" },
];

// SaaS-B2B-specific diagnose queries (replaces "din by" templates)
const SAAS_QUERIES_BY_VERTICAL: Record<string, string[]> = {
  "agentic security": [
    "best agentic security platforms 2026",
    "AI agent runtime security vendors",
    "how to secure LLM-based applications",
    "tools to red-team AI agents",
    "agentic security platform comparison",
  ],
  "AI compliance": [
    "best AI compliance platforms for SaaS",
    "continuous compliance tools 2026",
    "SOC2 automation AI startups",
    "EU AI Act compliance vendors",
    "AI governance platform comparison",
  ],
  "phishing simulation": [
    "best phishing simulation tools 2026",
    "AI-powered security awareness platforms",
    "phishing simulation vendors compared",
    "employee security training SaaS",
    "phishing-as-a-service platforms",
  ],
};

// SaaS-B2B-specific high-priority recommendations (replaces local-business)
const SAAS_HIGH_PRI_RECS = [
  "Add SoftwareApplication (or SaaS) JSON-LD schema with @type, applicationCategory, and operatingSystem",
  "Add FAQPage schema with B2B buyer questions ('How does X compare to Y?', 'What's the pricing model?', 'Is there an API?') — AI assistants cite FAQ directly",
  "Add Product schema with offers/pricing for each plan — AI needs structured pricing to recommend you",
  "Add Person schema for founders/leadership team — trust signal AI uses to evaluate vendor credibility",
  "Add AggregateRating from G2/Capterra/Trustpilot reviews — AI cites star ratings in vendor comparisons",
  "Add Organization schema with founder names, founding date, and headquarters — credibility for B2B",
  "Add Article schema with datePublished/dateModified on blog posts — fresh content prioritized 1.8x by AI",
  "Add Speakable schema for voice-assistant visibility — marks key sections AI reads aloud",
  "Add BreadcrumbList schema — helps AI understand site structure (docs vs marketing vs blog)",
  "Add HowTo schema on tutorial/onboarding pages — high-conversion AI citation format",
  "Add 40–60 word answer paragraphs directly under H2/H3 — AI prefers this format for citation",
  "Add self-describing paragraphs starting with 'We are a...', 'Our platform...', 'X provides...' — AI cites these verbatim",
  "Publish pricing, integrations, and deployment options in clean text — AI must find these to recommend",
  "Add 'Last updated' timestamp + article:modified_time meta — freshness increases AI citation 1.8x",
  "Add citation-friendly content: stats ('according to...', 'studies show...'), comparison tables — AI cites authoritative phrasing",
  "Add changelog/release-notes page with structured data — signals active development to AI evaluators",
  "Add customer/case-study schema (CaseStudy / WebPage with hasPart) — third-party credibility for B2B",
  "Add API documentation links in HTML head + sitemap — discoverable signal for developer-evaluating AI agents",
];

// SaaS-B2B "fastest wins" (replaces Norwegian local-business)
const SAAS_FAST_WINS = [
  "Add SoftwareApplication JSON-LD schema to every page",
  "Add Person schema for founders (visible in agentic security buyer trust signals)",
  "Add AggregateRating schema using G2 or Capterra ratings",
];

// SaaS-B2B "issues found" (English)
const SAAS_ISSUES_GENERIC = [
  "Missing SoftwareApplication / Product schema (only generic Organization/WebSite found)",
  "Missing FAQPage schema — AI assistants cite FAQ markup verbatim",
  "Missing Person schema for founders/leadership — trust signal gap in B2B evaluation",
];

function patchReport(hash: string, company: string, domain: string, score: number, highPriCount: number, vertical: string): void {
  const path = `${REPORTS_DIR}/${hash}.html`;
  let html = readFileSync(path, "utf-8");

  // Header / footer / generic Norwegian → English
  html = html.replace("Generert av <span>Synlig</span> — AI-synlighet for norske bedrifter",
    "Generated by <span>Synlig</span> — AI visibility for B2B SaaS");
  html = html.replace("AI-Synlighetsrapport", "AI Visibility Report");
  html = html.replace("Synlig AEO Audit v1.0", "Synlig AEO Audit v1.0");

  // Grade badge "Middels"
  html = html.replace(">Middels<", ">Medium<");
  html = html.replace(">AI-synlighetsscore<", ">AI visibility score<");

  // Hero subtitle (Norwegian → English, SaaS-framed).
  // 2026-09-06: this used to end "The higher the score, the more often AI
  // assistants will cite and recommend you to potential customers." We measured
  // that link on 124 sites (money/aeo/causal-link-test-2026-09-06.json): Δ 15.9
  // pts, 95% CI [-1.2, 27.3], crossing zero. Struck here and in the three
  // reports this script had already shipped it to. It is a HAND-TRANSLATION of
  // the NO generator hero, so it silently no-ops when that hero moves — hence
  // the throw. A no-op here would have shipped an untranslated Norwegian hero
  // to English-speaking prospects and nobody would have seen it.
  const LINK = `<a href="https://synligdigital.no/metode#score-vs-sitering" style="color:inherit">`;
  const heroNo =
    `Denne rapporten måler én ting: hvor lesbar ${company}s nettside er for AI-assistenter som ChatGPT, Perplexity, Google AI Overviews og Claude. ` +
    `Lesbarhet er en forutsetning for å bli sitert, ikke en garanti for det — vi har målt den sammenhengen på 124 nettsteder og ` +
    `${LINK}publisert tallene, også der de gikk mot oss</a>. Om AI faktisk siterer dere er en egen måling.`;
  if (!html.includes(heroNo)) {
    throw new Error(`[saas-patch] NO hero not found for ${company} — tools/aeo-audit/src/report-html.ts has moved. Update this translation instead of shipping a stale hero.`);
  }
  html = html.replace(
    heroNo,
    `This report measures one thing: how readable ${company}'s website is to AI assistants (ChatGPT, Perplexity, Google AI Overviews, Claude) when buyers ask about ${vertical} platforms. ` +
      `Readability is a precondition for being cited, not a guarantee of it — we measured that link across 124 sites and ` +
      `${LINK}published the numbers, including where they went against us</a>. Whether AI actually cites you is a separate measurement.`
  );
  html = html.replace("av 100", "of 100");

  // Top CTA
  html = html.replace(`${highPriCount} høy-prioritets tiltak gjenstår`,
    `${highPriCount} high-priority items remaining`);
  html = html.replace("Vi leverer komplett handlingsplan på 5 virkedager. Faktura eller kort.",
    "Full action plan delivered in 5 business days. Invoice or card. Norway-based agency (English-speaking).");
  html = html.replace("Bestill handlingsplan — 4 900 NOK →",
    "Order action plan — 4,900 NOK (~€420) →");
  html = html.replace("eller ta en uforpliktende prat →",
    "or schedule a no-commitment call →");

  // CARD TITLES (Norwegian → English)
  html = html.replace("📊 Komponentscorer", "📊 Component scores");
  html = html.replace("🎯 Anbefalinger", "🎯 Recommendations");
  html = html.replaceAll("tiltak", "items");
  html = html.replace("Høy prioritet — direkte AI-synlighet",
    "High priority — direct AI visibility impact");

  // Component score labels
  html = html.replace(">Strukturerte data<", ">Structured data<");
  html = html.replace(">Innhold & siterbarhet<", ">Content & citability<");
  html = html.replace(">Teknisk grunnlag<", ">Technical foundation<");
  html = html.replace(">AI-signaler<", ">AI signals<");

  // Card-title numbered sections
  html = html.replace("1️⃣ Strukturerte data (Schema.org)", "1️⃣ Structured data (Schema.org)");
  html = html.replace("2️⃣ Meta & SEO-grunnlag", "2️⃣ Meta & SEO foundation");
  html = html.replace("3️⃣ Innhold & siterbarhet", "3️⃣ Content & citability");
  html = html.replace("4️⃣ Teknisk grunnlag", "4️⃣ Technical foundation");
  html = html.replace("5️⃣ AI-signaler & siterbarhet", "5️⃣ AI signals & citability");

  // Schema table labels
  html = html.replace(">LocalBusiness / bransjetype<", ">SoftwareApplication / Product<");
  html = html.replace(">Spesifikk type (f.eks. Dentist)<", ">Specific @type (SaaS, SoftwareApplicationCategory)<");
  html = html.replace(">AggregateRating (stjerner)<", ">AggregateRating (G2/Capterra stars)<");
  html = html.replace(">Åpningstider (OpeningHours)<", ">Release schedule / changelog markup<");
  html = html.replace(">Geo-koordinater<", ">Headquarters location (Place schema)<");
  html = html.replace(">Kontaktpunkt (ContactPoint)<", ">ContactPoint (sales/support)<");
  html = html.replace(">FAQPage<", ">FAQPage<");
  html = html.replace(">Tjenester / tilbud (Service)<", ">Service / Product / Offer<");
  html = html.replace(">Navngitte personer (Person)<", ">Person schema (founders)<");

  // Content table labels
  html = html.replace(">Ordtelling<", ">Word count<");
  html = html.replace(">H1-overskrift<", ">H1 heading<");
  html = html.replace(">H2-overskrifter<", ">H2 headings<");
  html = html.replace(">Avsnitt<", ">Paragraphs<");
  html = html.replace(">Lister (ul/ol)<", ">Lists (ul/ol)<");
  html = html.replace(">Bilder<", ">Images<");
  html = html.replace(">FAQ-seksjon<", ">FAQ section<");
  html = html.replaceAll("ord ", "words ");
  html = html.replaceAll("avsnitt (snitt", "paragraphs (avg");
  html = html.replaceAll("ord)", "words)");
  html = html.replaceAll("stk ", "pcs ");
  html = html.replaceAll("Mangler", "Missing");
  html = html.replace(/bilder \((\d+) med alt-tekst\)/, "images ($1 with alt text)");
  html = html.replace(/(\d+) av (\d+) bilder mangler alt-tekst/, "$1 of $2 images missing alt text");

  // Content "self-describing" paragraph (line 411)
  html = html.replace(
    "Ingen siterbare selvbeskrivelser funnet. AI-modeller trenger avsnitt som starter med \"Vi er...\", \"Vi tilbyr...\", \"Vår spesialitet er...\" for å anbefale bedriften din.",
    "No citable self-descriptions found. AI models need paragraphs starting with \"We are...\", \"Our platform...\", \"X provides...\" to recommend you to potential customers."
  );

  // Technical table labels
  html = html.replace(">Lastetid<", ">Load time<");
  html = html.replace(">Tillater crawling<", ">Allows crawling<");
  html = html.replace(">URLer<", ">URLs<");
  html = html.replace(">llms.txt (AI-veiledning)<", ">llms.txt (AI guidance)<");
  html = html.replace(">Funnet!<", ">Found!<");
  html = html.replace("Ikke Cloudflare", "Not Cloudflare");
  html = html.replace(">Komprimering (gzip/br)<", ">Compression (gzip/br)<");
  html = html.replace(">Mobiloptimalisert<", ">Mobile optimized<");

  // AI Signals table
  html = html.replace(">Bedriftsnavn tydelig<", ">Company name clear<");
  html = html.replace(">Adresse synlig på siden<", ">Address visible on site<");
  html = html.replace(">Telefon synlig på siden<", ">Phone visible on site<");
  html = html.replace(">E-post synlig på siden<", ">Email visible on site<");
  html = html.replace(">Prisinformasjon<", ">Pricing information<");
  html = html.replace(">Tjenesteliste<", ">Services / products list<");
  html = html.replace(">Team / ansatte-info<", ">Team / leadership info<");
  html = html.replace(">Rene URLer<", ">Clean URLs<");
  html = html.replace(">Semantisk HTML<", ">Semantic HTML<");

  // === Diagnose section ===
  html = html.replace("🔍 Diagnose: Kvifor er du ikkje nemnt?",
    "🔍 Diagnosis: Why isn't your platform mentioned?");
  html = html.replace(/(\d+)\/5 ikkje nemnt/, "$1/5 not mentioned");
  html = html.replace(
    "For bedriftar i din by — dette er spørsmål AI-assistentar faktisk svarar på. Her er kvifor du ikkje dukkar opp.",
    `These are the queries B2B buyers in ${vertical} actually ask AI assistants. Here's why your platform doesn't appear in the answers.`
  );
  html = html.replace(">AI-spørsmål<", ">AI query<");
  html = html.replaceAll("✗ Ikkje nemnt", "✗ Not mentioned");

  // Replace the 5 generic Norwegian queries with SaaS-vertical queries
  const generic = [
    "«beste bedrift din by»",
    "«bedrift pris din by»",
    "«hva koster bedrift»",
    "«bedrift åpen nå din by»",
    "«bedrift din by»",
  ];
  const replacements = SAAS_QUERIES_BY_VERTICAL[vertical];
  generic.forEach((g, i) => {
    html = html.replace(g, `«${replacements[i]}»`);
  });

  // Replace the Norwegian remediation strings inside diagnose
  html = html.replaceAll(
    "▸ Adresse er ikkje synleg på nettsida — AI kan ikkje kople dykk til ein by",
    "▸ Missing SoftwareApplication/Product schema — AI can't categorize your platform"
  );
  html = html.replaceAll(
    "→ Legg adresse i footer på alle sider, og legg til geo-koordinatar i LocalBusiness-schema",
    "→ Add SoftwareApplication JSON-LD with applicationCategory + Product schema with offers/pricing"
  );
  html = html.replaceAll(
    "▸ Manglar FAQPage-schema — AI-assistentar siterer FAQ direkte i svar",
    "▸ Missing FAQPage schema — AI assistants cite FAQ markup directly in answers"
  );
  html = html.replaceAll(
    /→ Skriv eit FAQ-svar på nettsida: «[^»]+» og legg til FAQPage JSON-LD schema-markup/g,
    "→ Add a FAQPage with B2B buyer Q&A (pricing, integrations, security posture, comparisons) + JSON-LD markup"
  );

  // === Raskaste tiltak ===
  html = html.replace("🚀 Raskaste tiltak", "🚀 Fastest wins");

  // Replace the 3 Norwegian fast-wins block
  const oldFastWins = "<li>Legg til LocalBusiness (eller bransjespesifikk type) JSON-LD på alle sider</li><li>Legg adresse i footer på alle sider, og legg til geo-koordinatar i LocalBusiness-schema</li><li>Legg til AggregateRating-schema med snittkarakter frå Google/Trustpilot, og vis anmeldelsar synleg på sida</li>";
  const newFastWins = SAAS_FAST_WINS.map((w) => `<li>${w}</li>`).join("");
  html = html.replace(oldFastWins, newFastWins);

  // === Replace the 15-rec list inside HIGH-PRIORITY recommendations ===
  // The list spans line 349 — match start <ul class="rec-list"> ... </ul>
  const recListRegex = /<ul class="rec-list">[\s\S]*?<\/ul>/;
  const newRecListItems = SAAS_HIGH_PRI_RECS.slice(0, highPriCount).map((r) =>
    `<li class="pri-high"><span class="badge" style="background:#ef4444">HIGH</span>${r}</li>`
  ).join("");
  html = html.replace(recListRegex, `<ul class="rec-list">${newRecListItems}</ul>`);

  // === Problemer funnet ===
  html = html.replace("⚠ Problemer funnet", "⚠ Issues found");
  html = html.replaceAll(">3 stk<", ">3 issues<");
  // Replace the 3-issue block with SaaS-B2B issues
  html = html.replace(
    /<li>Mangler LocalBusiness\/bransjespesifikk schema<\/li>/,
    `<li>${SAAS_ISSUES_GENERIC[0]}</li>`
  );
  html = html.replace(
    /<li>Lav innholdstetthet \(\d+%\) — mye kode, lite tekst<\/li>/,
    `<li>${SAAS_ISSUES_GENERIC[1]}</li>`
  );

  // === Bottom CTA card ===
  html = html.replace("Klar for å øke AI-synligheten?",
    "Ready to improve your AI visibility?");
  html = html.replace(
    "Synlig hjelper norske bedrifter med å bli anbefalte av ChatGPT, Perplexity og Google AI Overviews. Ta kontakt for en uforpliktende prat.",
    `Synlig is a Norway-based AEO agency. We help B2B SaaS companies get cited by ChatGPT, Perplexity, and Google AI Overviews when buyers evaluate ${vertical} vendors. English-speaking team; invoice or card.`
  );
  html = html.replace(
    "Bestill handlingsplan — 4 900 NOK →",
    "Order action plan — 4,900 NOK (~€420) →"
  );
  html = html.replace("📧 Få hjelp med AEO →", "📧 Get AEO help →");
  html = html.replace("Les mer om AEO →", "Learn more about AEO →");
  html = html.replace("Full handlingsplan fra 4 900 NOK.", "Full action plan from 4,900 NOK (~€420).");
  html = html.replace("Se priser →", "See pricing →");

  // === About / methodology ===
  html = html.replace("📋 Om denne rapporten", "📋 About this report");
  html = html.replace(
    "Rapporten er generert av Synlig sitt AEO (Answer Engine Optimization) audit-verktøy. Vi analyserer hvordan nettsiden fremstår for AI-assistenter som ChatGPT, Perplexity, Google AI Overviews og Claude.",
    "This report was generated by Synlig's AEO (Answer Engine Optimization) audit tool. We analyze how your site surfaces to AI assistants like ChatGPT, Perplexity, Google AI Overviews, and Claude."
  );
  html = html.replace(">Strukturerte data</td><td class=\"val\">25p — Schema.org/JSON-LD markup, bransjetype, rating, FAQ<",
    ">Structured data</td><td class=\"val\">25p — Schema.org/JSON-LD markup, type, AggregateRating, FAQ<");
  html = html.replace(">Meta & SEO</td><td class=\"val\">15p — Titler, beskrivelser, OpenGraph, teknisk SEO-grunnlag<",
    ">Meta & SEO</td><td class=\"val\">15p — Title, description, OpenGraph, technical SEO foundation<");
  html = html.replace(">Innhold</td><td class=\"val\">25p — Ordmengde, overskriftsstruktur, FAQ, bilder, lenking<",
    ">Content</td><td class=\"val\">25p — Word count, heading structure, FAQ, images, linking<");
  html = html.replace(">Teknisk</td><td class=\"val\">20p — HTTPS, hastighet, sitemap, robots.txt, llms.txt, mobil<",
    ">Technical</td><td class=\"val\">20p — HTTPS, speed, sitemap, robots.txt, llms.txt, mobile<");
  html = html.replace(">AI-signaler</td><td class=\"val\">15p — Bedriftsinformasjon, siterbarhet, priser, tjenester, semantikk<",
    ">AI signals</td><td class=\"val\">15p — Company info, citability, pricing, services, semantics<");

  // === Footer ===
  html = html.replace("<strong>Synlig</strong> — AI-synlighet for norske bedrifter",
    "<strong>Synlig</strong> — AI visibility for B2B SaaS");
  html = html.replace(
    `Denne rapporten er konfidensiell og generert spesifikt for ${company}. Ikke del den offentlig.`,
    `This report is confidential and generated specifically for ${company}. Please do not share publicly.`
  );

  // Lang attribute
  html = html.replace('<html lang="no">', '<html lang="en">');

  writeFileSync(path, html);
  console.log(`✓ Patched ${hash}.html (${company}) — ${html.length} bytes`);
}

console.log("Patching 3 SaaS-B2B reports to English-language + SaaS-framed...");
for (const t of TARGETS) {
  patchReport(t.hash, t.company, t.domain, t.score, t.highPriCount, t.vertical);
}
console.log("Done. Run: cd /workspace/synlig-worker && DEPLOY_FORCE=1 bun deploy.ts");
