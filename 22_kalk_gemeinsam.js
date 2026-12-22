"use strict";
/* Wochenrapport / Bader Design: Teil 22_kalk_gemeinsam (Ladereihenfolge siehe index.html) */

/* Die Rechner Novacolor und Naturofloor teilen Aussehen und Programm: kalk_farbe.css und kalk_farbe.js.
 * Die App zeigt die Rechner-Seite als srcdoc im iframe. Damit die Seite auch ohne Netz und in jedem Browser
 * vollständig ist, setzt kalkTeile beide Dateien direkt in die Seite ein. Allein geöffnet (kalk_*.html) lädt
 * der Browser sie selbst.
 * Anschluss: kalkSeite (12_kalkulatoren.js). */

var KALK_TEILE = [
  ["kalk_farbe.css", '<link rel="stylesheet" href="kalk_farbe.css">', "style"],
  ["kalk_farbe.js", '<script src="kalk_farbe.js"></script>', "script"]
];

/* Seite mit eingesetzten Teilen; Fehler beim Laden gehen an kalkSeite (Meldung an den Nutzer) */
async function kalkTeile(html) {
  for (const [datei, marke, tag] of KALK_TEILE) {
    if (html.indexOf(marke) < 0) continue;
    const r = await fetch(datei);
    if (!r.ok) throw new Error(datei + ": HTTP " + r.status);
    const text = await r.text();
    html = html.replace(marke, function () {
      return "<" + tag + ">\n" + text + "</" + tag + ">";
    });
  }
  return html;
}
