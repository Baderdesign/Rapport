/* 18_feiertag_knopf.js – Knopf «Feiertag» im Wochenrapport.
   Erscheint nur an gesetzlichen Feiertagen im Kanton der Firma (Liste in 10_stunden.js), die auf Montag bis Freitag
   fallen; nur diese sind bezahlt (GAV Art. 12.2). Der Tag wird nur
   beschriftet: Er trägt keine Stunden, bezahlt wird er wie bisher über die Feiertagsliste. So zählt nichts doppelt.
   Anschluss: typButtons (01), Tagesansicht, Tageszusammenfassung und Klick (03). */
"use strict";

var FT_TYP = "feiertag";
ABS_T[FT_TYP] = "Feiertag";

/* Name des Feiertags an diesem Datum, sonst "" */
function ftName(dt) {
  try {
    return fchHalb(dt) ? "" : feiertag(dt) || ""; /* halber Feiertag (19): Vormittag wird gearbeitet */
  } catch (e) {
    logFehler("18_feiertag_knopf ftName", e);
    return "";
  }
}

/* Knopf in der Absenz-Reihe, nur an Feiertagen von Montag bis Freitag (cur: aktueller Typ des Tages) */
function ftKnopf(di, cur, dt) {
  if (di > 4 || !ftName(dt)) return "";
  const on = cur === FT_TYP;
  return (
    '<button type="button" class="typb ft' +
    (on ? " on" : "") +
    '" data-typ="' +
    di +
    '" data-t="' +
    FT_TYP +
    '" aria-pressed="' +
    on +
    '">Feiertag</button>'
  );
}

/* Tag ist als Feiertag markiert und hat keine Zeiten */
function ftTag(rows) {
  return (
    typOf(rows) === FT_TYP &&
    rows.every(function (e) {
      return !e.von && !e.bis && !e.von2 && !e.bis2 && !e.von3 && !e.bis3;
    })
  );
}

/* Anzeige statt der Zeilen; schliesst die Tages-Section wie die Absenz-Anzeige */
function ftBox(rows) {
  return (
    '<div class="absbox"><b>' +
    esc(rows[0].obj) +
    "</b><p>Gesetzlicher Feiertag: bezahlt und im Soll nicht verlangt. Keine Zeiten nötig. " +
    "Zum Zurücksetzen nochmals auf «Feiertag» tippen.</p></div></section>"
  );
}

/* Tagestotal oben rechts im Tag */
function ftTotal(sec) {
  sec.querySelector("[data-dt]").innerHTML = "Feiertag <b>bezahlt</b>";
}

/* Zusammenfassung im zugeklappten Tag */
function ftSumme(rows) {
  return { t: rows[0].obj, h: "bezahlt", leer: false };
}

/* Klick auf «Feiertag»: markieren oder wieder zurücksetzen */
function ftKlick(di) {
  const rows = state.days[di];
  if (typOf(rows) === FT_TYP) {
    state.days[di] = [blank()];
    renderAll();
    persist();
    return;
  }
  const name = di > 4 ? "" : ftName(addDays(fromKey(state.week), di));
  if (!name) return;
  const has = rows.some(function (e) {
    return !isEmptyEntry(e);
  });
  if (has && !confirm("Die Einträge von " + DAYS[di] + " werden durch «Feiertag» ersetzt. Weiter?")) return;
  state.days[di] = [Object.assign(blank(), { typ: FT_TYP, obj: name + " (Feiertag, bezahlt)" })];
  renderAll();
  persist();
}
