"use strict";
/* Wochenrapport / Bader Design: Teil 21_statuszeile (Ladereihenfolge siehe index.html: direkt nach 10_stunden.js,
   weil 13_regie_sicherung.js beim Laden schon die Statuszeile und den Wochenrapport zeichnet) */

/* Statuszeile unter dem Kopf: Zeile 1 Firma und Rolle (eine Zeile, zu lang wird mit … gekürzt),
 * Zeile 2 der Hinweis (darf umbrechen). Vorher stand alles in einer Zeile und lief am Handy über den Rand.
 * Anschluss: renderSitesInfo (02). */

function statusZeile(parts, mitRolle) {
  const box = $("sitesInfo"),
    a = mitRolle ? parts[0] || "" : "",
    b = (mitRolle ? parts.slice(1) : parts).join(" · ");
  box.textContent = "";
  if (a) box.appendChild(el("span", { "class": "sz1", text: a }));
  if (b) box.appendChild(el("span", { "class": "sz2", text: b }));
}
