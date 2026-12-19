/* Vergleichstest, Teil 2: zwei Aufnahmen von vergleich_aufnahme.js vergleichen.
 * Aufruf: node tests/vergleich.js vorher.jsonl nachher.jsonl [Anzahl gezeigter Unterschiede]
 * Ergebnis «GLEICH»: jedes Fenster sieht nach jeder Bedienung gleich aus und macht dieselben Datenbank-Aufrufe,
 * PDF-Befehle, Downloads und Meldungen. Datenbank-Aufrufe, die nur in einem anderen Schritt kommen (Zeitpunkt),
 * gelten als gleich, wenn sie im selben Fenster insgesamt gleich sind. */
"use strict";
const fs = require("fs");

const lesen = (f) =>
  fs
    .readFileSync(f, "utf8")
    .trim()
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l));
const A = lesen(process.argv[2]);
const B = lesen(process.argv[3]);
const MAX = +process.argv[4] || 8;
const FELDER = ["marke", "html", "calls", "pdf", "zip", "toast", "extra", "fehler", "navigiert", "ov"];
const key = (e) => e.rolle + " | " + e.fenster + " | " + e.pfad;

/* Datenbank-Aufrufe je Rolle und Fenster als sortierte Liste */
function gruppe(L) {
  const m = new Map();
  for (const e of L) {
    const k = e.rolle + "|" + e.fenster;
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(...(e.calls || []));
  }
  for (const [k, v] of m) m.set(k, JSON.stringify(v.sort()));
  return m;
}

function zeigen(a, f, x, y) {
  let i = 0;
  while (i < x.length && x[i] === y[i]) i++;
  console.log("ANDERS: " + key(a) + " | Feld " + f + " | " + a.marke);
  console.log("   vorher:  …" + x.slice(Math.max(0, i - 150), i + 250));
  console.log("   nachher: …" + y.slice(Math.max(0, i - 150), i + 250));
}

const gA = gruppe(A);
const gB = gruppe(B);
const mb = new Map(B.map((e) => [key(e), e]));
const betroffen = new Set();
let diff = 0;
let gezeigt = 0;
let zeitpunkt = 0;
for (const a of A) {
  const b = mb.get(key(a));
  if (!b) {
    diff++;
    betroffen.add(a.fenster);
    if (gezeigt++ < MAX) console.log("FEHLT nachher: " + key(a));
    continue;
  }
  mb.delete(key(a));
  for (const f of FELDER) {
    const x = JSON.stringify(a[f]);
    const y = JSON.stringify(b[f]);
    if (x === y) continue;
    const g = a.rolle + "|" + a.fenster;
    if (f === "calls" && gA.get(g) === gB.get(g)) {
      zeitpunkt++;
      continue;
    }
    diff++;
    betroffen.add(a.fenster);
    if (gezeigt++ < MAX) zeigen(a, f, String(x), String(y));
  }
}
for (const k of mb.keys()) {
  diff++;
  betroffen.add(k.split(" | ")[1]);
  if (gezeigt++ < MAX) console.log("NEU nachher: " + k);
}
if (zeitpunkt) console.log("Hinweis: " + zeitpunkt + " Aufnahmen mit gleichen Datenbank-Aufrufen in anderem Schritt");
if (diff === 0) console.log("GLEICH: " + A.length + " Aufnahmen identisch");
else console.log("UNTERSCHIEDE: " + diff + " (von " + A.length + " Aufnahmen) in: " + [...betroffen].join(", "));
process.exit(diff === 0 ? 0 : 1);
