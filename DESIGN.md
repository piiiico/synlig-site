# Synlig — designsystem «Signal» (2026-12-31, rebrand runde 2)

Håkon 12-31: «fremdeles stygg … se på nordiclithium sine nettsider og
blomsterkollektivet.no». Begge er Marte-designet; prinsippene under er
primærkildet fra begge sidenes CSS og er CONSTRAINTS, ikke smak.

## De sju reglene (delt av begge referansene)
1. ÉN karakterfull displayskrift på NORMAL vekt + én stille brødtekst-sans
   + mono-eller-sporede-versaler som etiketter.
2. Varme tonede nøytraler — aldri flat hvit / kald grå.
3. Dyp mettet blekk — aldri gråsvart.
4. Nøyaktig ÉN vivid aksent, brukt sjelden (em-ord i overskrifter, kickers).
5. Display-lh ~1.06 med svak negativ sporing; ingenting extrabold.
6. Versal-kickers ~.135em sporing.
7. Liten NAVNGITT palett (norske navn).

## Synligs identitet
- **Display:** Fraunces (variabel 400–600), vekt 430. **Tekst:** Instrument
  Sans (variabel 400–700). **Etiketter:** sporede versaler, aldri en tredje
  skrift. Selvhostet: `public/fonts/{fraunces,instrument-sans}/*-var.woff2`.
- **Wordmark:** ren tekst «Synlig» i displayskriften. Ingen skiltfirkant,
  ingen klistremerker.
- **Palett** (kanonisk i `src/styles/global.css` @theme; gamle rollenavn
  paper/ink/brand… er aliaser via var()):

  | token | hex | rolle |
  |---|---|---|
  | papir | #faf6ee | varm grunn, aldri hvit |
  | kritt | #fffcf6 | løftet kortflate |
  | sand | #f2ead9 | tonet seksjon/vask |
  | strek | #e3d9c6 | hårlinje |
  | blekk | #1c2b3a | dyp blekk — tekst, mørke paneler |
  | dempet | #51606f | sekundærtekst (5.99:1 på papir) |
  | signal | #b5470c | DEN ene aksenten — refleks-oransje, «synlig» = high-vis (5.03:1 på papir) |
  | varsel | #9b1c15 | tap/feil, semantisk |

- **Hierarki via STØRRELSE og LUFT, aldri vekt.** Tall/data står i sans
  semibold (tabular-nums), aldri i displayskriften.
- Radius 6px/4px. Ingen gradienter, ingen piller, ingen skygge-stabler.

## Håndheving
- `design-gate.ts` (BRAND): Fraunces + Instrument Sans PÅKREVD; Overpass,
  #00508f, #f6b400 REDER gaten. ≤12 farger, 1 logo, ≤3 stacks, live på
  CORE_PAGES. Test: `bun test design-gate.test.ts`.
- Legacy-sider får tokens + h1–h3-regelen via `_partials/site-chrome.ts`
  (CHROME_CSS); reports/* er frosne artefakter med egen stil (utenfor brand).
- Fredet sone: JSON-LD, llms.txt, robots, URL-er, målte tall, CTA-mål.
