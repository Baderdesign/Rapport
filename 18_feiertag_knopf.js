/* 18_feiertag_knopf.js – Knopf «Feiertag» im Wochenrapport.
   Erscheint nur an gesetzlichen Feiertagen im Kanton der Firma (Liste in 10_stunden.js), die auf Montag bis Freitag
   fallen; nur diese sind bezahlt (GAV Art. 12.2). Der Tag wird beschriftet und zeigt die gutgeschriebene Zeit
   (Tagessoll × Pensum) im Tag, unter der Woche («Feiertag») und im PDF (Spalte «Absenzen in Std.»). Gespeichert
   werden keine Stunden: Gutgeschrieben wird wie bisher über die Feiertagsliste (feierDay), so zählt nichts doppelt.
   Anschluss: typButtons (01), Tagesansicht, Tageszusammenfassung, Wochensumme, Klick und Wochen-PDF (03). */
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

/* Beschriftung ohne «bezahlt» (Einträge vor v379 hiessen «… (Feiertag, bezahlt)») */
function ftText(obj) {
  return String(obj || "").replace(" (Feiertag, bezahlt)", " (Feiertag)");
}

/* eigenes Pensum in % in diesem Monat, gleich wie jahrCalc (10) */
function ftPct(dt) {
  const y = dt.getFullYear(),
    q = dt.getMonth(),
    sv = jahrLoad(y),
    ch = sv.pcts || {};
  let cur = rate(sv.pct);
  if (cur <= 0 || cur > 100) cur = 100;
  for (let i = 0; i <= q; i++) {
    const v = rate(ch[i]);
    if (v > 0 && v <= 100) cur = v;
  }
  return pensSrv() ? pensAt(pensOf(pensMail()), y, q) || cur : cur;
}

/* gutgeschriebene Feiertagszeit in Minuten (Tagessoll × Pensum, halber Feiertag halb); nur Anzeige */
function ftMin(dt) {
  try {
    return dt ? feierDay(dt, ftPct(dt)) : 0;
  } catch (e) {
    logFehler("18_feiertag_knopf ftMin", e);
    return 0;
  }
}

/* Anzeige statt der Zeilen; schliesst die Tages-Section wie die Absenz-Anzeige. Erklärung hinter «i» */
function ftBox(rows, dt) {
  return (
    '<div class="absbox"><b>' +
    esc(ftText(rows[0].obj)) +
    '<button type="button" class="fti" data-fti aria-expanded="false" aria-label="Info zum Feiertag">i</button>' +
    '</b><p class="ftinfo" hidden>Gesetzlicher Feiertag: <b>' +
    hm(ftMin(dt)) +
    " Std.</b> werden gutgeschrieben. Keine Zeiten nötig. " +
    "Zum Zurücksetzen nochmals auf «Feiertag» tippen.</p></div></section>"
  );
}

/* «i» zeigt oder versteckt die Erklärung */
document.addEventListener("click", function (ev) {
  const b = ev.target.closest && ev.target.closest("[data-fti]");
  if (!b) return;
  const p = b.closest(".absbox").querySelector(".ftinfo"),
    zu = !p.hidden;
  p.hidden = zu;
  b.setAttribute("aria-expanded", String(!zu));
});

/* Tagestotal oben rechts im Tag */
function ftTotal(sec, dt) {
  sec.querySelector("[data-dt]").innerHTML = "Feiertag <b>" + hm(ftMin(dt)) + " Std.</b>";
}

/* Zusammenfassung im zugeklappten Tag */
function ftSumme(rows, dt) {
  return { t: ftText(rows[0].obj), h: hm(ftMin(dt)) + " Std.", leer: false };
}

/* Feiertagszeit der markierten Tage einer Woche (mon: Montag als Datum oder Schlüssel) */
function ftWoche(days, mon) {
  const m0 = typeof mon === "string" ? fromKey(mon) : mon;
  return days.reduce(function (s, rows, di) {
    return s + (di < 5 && ftTag(rows) ? ftMin(addDays(m0, di)) : 0);
  }, 0);
}

/* Kästchen «Feiertag» unter der Woche, nur wenn ein Tag markiert ist */
function ftWocheBox(days, mon) {
  const m = ftWoche(days, mon);
  return m ? '<div class="ftw"><span class="lbl">Feiertag</span><b>' + hm(m) + "<small>Std.</small></b></div>" : "";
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
  state.days[di] = [Object.assign(blank(), { typ: FT_TYP, obj: name + " (Feiertag)" })];
  renderAll();
  persist();
}
