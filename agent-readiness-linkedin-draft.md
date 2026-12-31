# LinkedIn-utkast — Cloudflare Agent Readiness Score (Level 5)

*Klar til posting. Utarbeida 2026-05-27. Voice-sjekk anbefalt før send.*

---

Cloudflare ga ut ein gratis test som scorer kor klare nettsider er for AI-agentar. Sjekken heiter Agent Readiness Score, og berre 4 % av nettsider greier dei grunnleggjande sjekkane.

Synligdigital.no scorer Level 5 av 5 — Agent-Native.

Du kan verifisere det sjølv: isitagentready.com/?url=https://synligdigital.no

Det er ikkje eit triks. Vi har implementert markdown-forhandling, MCP Server Card, A2A Agent Card, Agent Skills index, API Catalog og Link-headerar som peikar agentane rett til dei strukturerte ressursane. Når ein agent ber om text/markdown, får han markdown. Når han spør etter ein MCP-server, finn han den.

Eg meiner følgjande to ting samtidig:

Eitt: AEO og agent-beredskap er to sider av same mynt. Det første handlar om at AI skal forstå deg. Det andre handlar om at AI kan handle på vegner av kunden hjå deg.

To: dei fleste norske bedrifter scorer 0 eller 1 på denne testen. Det er ikkje vanskeleg å fikse, men nokon må gjere arbeidet. Det er mest naturleg at det same byrået som hjelper deg med AEO, hjelper deg med dette.

Vi køyrer same prosessen for kundar som vi køyrer for oss sjølve. Det er den einaste måten ein audit kan vere truverdig.

Lenke til sjekken: isitagentready.com

---

*Notes for Håkon før posting:*
- *Voice score: ikkje sjekka enno. Køyr voice-check.ts før send.*
- *Anchor: byggjer på "Skin in the game" (vi viser sjølve at det går an) og koplar AEO-pitch til agent-beredskap (ny dimensjon, same arbeid).*
- *CTA: implisitt — folk vil sjekke seg sjølv på isitagentready.com og sjå at dei scorer 0–2. Då er vi den naturlege partnaren.*
- *Pakke: kan etterfølgjast 1–2 dagar seinare av eit konkret tilbod på «agent-readiness sprint» (1 ny tier?), eller berre la den eksisterande AI-synlighetsfundament-pakka ta jobben.*
