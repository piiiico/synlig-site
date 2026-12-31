import { test, expect } from "bun:test";
import { readFileSync, existsSync } from "fs";
import { measure } from "./design-gate";

// Fixture: the «Signal» brand (2026-12-31) inlined minimal — Fraunces display,
// Instrument Sans text, warm-paper palette.
const A = `<html><style>@font-face{font-family:Fraunces;src:url(a.woff2)}@font-face{font-family:"Instrument Sans";src:url(b.woff2)}
:root{--papir:#faf6ee;--blekk:#1c2b3a;--signal:#b5470c;--serif:Fraunces,Georgia,serif;--sans:"Instrument Sans",sans-serif;--mono:ui-monospace,monospace}
body{font:400 19px/1.55 var(--sans)}</style><a class="logo" href="/">Synlig<sup>[1]</sup></a></html>`;

test("one-system page is green", () => expect(measure({ "/": A, "/x": A }).breaches).toEqual([]));
test("a fourth font in shorthand reds", () =>
  expect(measure({ "/": A.replace("</style>", "p{font:400 12px Arial}</style>") }).breaches).toEqual(["font stacks 4 > 3"]));
test("the OLD brand reds the gate (bidirectional)", () => {
  const old = A.replaceAll(/Fraunces/g, "Overpass").replace("#b5470c", "#00508f");
  const b = measure({ "/": old });
  expect(b.breaches).toContain("brand font missing: fraunces");
  expect(b.breaches).toContain("dead brand font present: overpass");
  expect(b.breaches).toContain("dead brand colour present: #00508f");
});
test("oklch counts as a colour", () => {
  const extra = Array.from({ length: 9 }, (_, i) => `.c${i}{color:oklch(0.${i + 1} 0.1 20)}`).join("");
  expect(measure({ "/": A.replace("</style>", extra + "</style>") }).breaches).toEqual([]); // 3 hex + 9 oklch = 12
  expect(measure({ "/": A.replace("</style>", extra + ".z{color:#010203}</style>") }).breaches).toEqual(["colors 13 > 12"]);
});
test("a second logo name reds", () =>
  expect(measure({ "/": A, "/b": A.replace(">Synlig<sup>", ">Synlig Digital<sup>") }).breaches).toEqual(["logo variants 2 ≠ 1"]));
test("a page with no logo reds", () =>
  expect(measure({ "/": A, "/b": A.replace('class="logo"', 'class="brand"') }).breaches).toEqual(["logo variants 2 ≠ 1"]));
test("zero pages is never green", () => expect(measure({}).breaches.length).toBeGreaterThan(0));
test("JSON-LD and comments do not paint", () =>
  expect(measure({ "/": A.replace("</html>", '<script type="application/ld+json">{"c":"#abcdef"}</script><!-- #fedcba --></html>') }).breaches).toEqual([]));
