/**
 * Anchor-landing probe. Measures, on the LIVE site, whether clicking an
 * in-page anchor leaves the target heading UNDER the sticky nav.
 *
 * Reads the CONSUMING surface: the rendered viewport after a real hash
 * navigation, not the CSS file. Fails loud if the target or nav is absent —
 * a probe that prints "fine" on a 404 is false-clean by construction.
 */
import puppeteer from "puppeteer-core";

const V = Date.now();
const CASES = [
  { url: `https://synligdigital.no/?v=${V}#tjenester`, sel: "#tjenester" },
  { url: `https://synligdigital.no/metode?v=${V}#bestill`, sel: "#bestill" },
  { url: `https://synligdigital.no/metode?v=${V}#steg-1`, sel: "#steg-1" },
  // #tjenester finnes BARE på forsiden — derfor peker footer-lenken på
  // /#tjenester (absolutt). Her måles i stedet et ekte anker på /metode.
  { url: `https://synligdigital.no/metode?v=${V}#stokastisk`, sel: "#stokastisk" },
  // leaderboard.html er et EGET kildetre (statisk fil, egen CSS, egen sticky nav).
  // Fiksen i Astro-layouten arves ikke hit. Disse tre ankrene er dem vi lenker til
  // i utgående e-post og fra forsiden, så de er de dyreste å la lande under navet.
  { url: `https://synligdigital.no/leaderboard?v=${V}#sitert`, sel: "#sitert" },
  { url: `https://synligdigital.no/leaderboard?v=${V}#webhotell`, sel: "#webhotell" },
  { url: `https://synligdigital.no/leaderboard?v=${V}#skaar-mot-sitering`, sel: "#skaar-mot-sitering" },
];

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/chromium",
  args: ["--no-sandbox", "--disable-dev-shm-usage"],
});

let checked = 0;
for (const c of CASES) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900 });
  try {
    const res = await page.goto(c.url, {
      waitUntil: "networkidle2",
      timeout: 45000,
    });
    const status = res?.status();
    if (status !== 200) {
      console.log(`${c.sel.padEnd(12)} ${c.url.split("?")[0]}  HTTP ${status} — UNMEASURABLE`);
      await page.close();
      continue;
    }
    // Re-trigger the hash so the scroll happens after layout settles.
    await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (el) el.scrollIntoView();
    }, c.sel);
    await new Promise((r) => setTimeout(r, 1200));

    const m = await page.evaluate((sel) => {
      const el = document.querySelector(sel);
      const nav = document.querySelector("nav");
      if (!el || !nav) return null;
      const e = el.getBoundingClientRect();
      const n = nav.getBoundingClientRect();
      return { top: Math.round(e.top), navBottom: Math.round(n.bottom) };
    }, c.sel);

    if (!m) {
      console.log(`${c.sel.padEnd(12)} ${c.url.split("?")[0]}  TARGET-OR-NAV MISSING — UNMEASURABLE`);
      await page.close();
      continue;
    }
    checked++;
    const clear = m.top - m.navBottom;
    console.log(
      `${c.sel.padEnd(12)} ${c.url.split("?")[0].padEnd(46)} top=${String(m.top).padStart(4)} navBottom=${m.navBottom} clearance=${String(clear).padStart(4)}px ${clear < 0 ? "❌ HIDDEN UNDER NAV" : "✅"}`
    );
  } catch (e) {
    console.log(`${c.sel.padEnd(12)} ERROR ${(e as Error).message}`);
  }
  await page.close();
}
await browser.close();

// Minimum-expected-input floor: exit loud if we measured nothing.
if (checked < CASES.length) {
  console.log(`\nFLOOR BREACH: only ${checked}/${CASES.length} cases measured.`);
  process.exit(1);
}
console.log(`\n${checked}/${CASES.length} cases measured.`);
