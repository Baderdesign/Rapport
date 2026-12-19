"use strict";
/* Wochenrapport / Bader Design: Teil 16_abschluss_frist (Ladereihenfolge siehe index.html) */

/* Jahresabschluss mit Nachfrist (SQL «10_Abschluss_SQL_1_Nachfrist»).
 * 1. Starten (ab 20. Dezember, Admin): nichts wird gelöscht; Nachfrist (15. bis 31. Januar) und laufende Baustellen.
 * 2. Nachfrist: Hinweis für alle; Admin kann das Archiv herunterladen, Nachfrist und laufende Baustellen ändern.
 * 3. Nach der Nachfrist: fertigstellen wie bisher (Archiv, Übertrag, abschliessen).
 * Anschlüsse: openAbschluss und showCarry (10_stunden.js), pullAll (02_baustellen_konto.js). */

var JAF = { s: null, zeit: 0 }; /* letzter Stand von abschluss_status (null = kein Abschluss gestartet) */

/* «Fr 15.01.2027» aus «2027-01-15» */
function jafTag(k) {
  const d = fromKey(k);
  return ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][d.getDay()] + " " + dmy(d);
}

async function jafLaden() {
  if (!sb || !user || BADGE || isDemo()) {
    JAF.s = null;
    return null;
  }
  const r = await sb.rpc("abschluss_status");
  if (r.error) {
    if (rpcFehlt(r.error)) return null; /* SQL 10 fehlt noch: kein Hinweis, Fenster meldet es */
    throw r.error;
  }
  JAF.s = r.data || null;
  JAF.zeit = Date.now();
  return JAF.s;
}

/* Nach jedem Abgleich: Hinweis oben auf der Startseite (Stand höchstens alle 10 Minuten neu laden) */
async function jafCheck(neu) {
  try {
    if (neu || Date.now() - JAF.zeit > 600000) await jafLaden();
  } catch (e) {
    logFehler("16_abschluss_frist jafCheck", e);
    return;
  }
  jafHinweis(JAF.s);
}

/* Während der Nachfrist für alle; danach für den Admin die Erinnerung zum Fertigstellen */
function jafHinweis(s) {
  const alt = $("jafHinweis"),
    offen = !!(s && key(new Date()) <= s.frist),
    admin = !!(s && s.weiter);
  if (alt) alt.remove();
  if (!s || !user || BADGE || !(offen || admin)) return;
  const u = $("updBar");
  if (!u || !u.parentNode) return;
  const txt = offen
    ? " · Rapporte " + s.jahr + " bis " + jafTag(s.frist) + " fertig schreiben und senden"
    : " · Die Nachfrist ist vorbei: jetzt fertigstellen";
  const h = el("div", { id: "jafHinweis", "class": "bkstate warnbox", role: "status" }, [
    el("span", { "class": "bkchk", text: "!" }),
    el("span", {}, [el("b", { text: "Jahresabschluss " + s.jahr }), el("small", { text: txt })])
  ]);
  if (!offen) {
    const b = el("button", { type: "button", "class": "btn", text: "Öffnen" });
    b.addEventListener("click", function () {
      openAbschluss();
    });
    h.appendChild(b);
  }
  u.parentNode.insertBefore(h, u.nextSibling);
}

/* Laufende Baustellen zum Anhaken: alle Baustellen der Firma, mit Stunden des Jahres (wenn geladen) */
function jafListe(jahr, D, U, sel) {
  const std = {},
    uu = (U && U.u) || {};
  if (D) {
    bilanz(D.rows, jahr + "-01-01", jahr + "-12-31").sites.forEach(function (s) {
      if (s.nr) std[s.nr] = s.net;
    });
  }
  const nrs = sitesList()
    .map(function (s) {
      return s.nr;
    })
    .filter(Boolean)
    .sort();
  const box = el("div", { "class": "editbox", style: "margin-top:10px" }, [
    el("div", { "class": "lbl", text: "Laufende Baustellen ins neue Jahr" }),
    el("div", {
      "class": "status",
      text:
        "Angehakte Baustellen bleiben mit Stundenvorgabe, Offerte, Farbtönen, Regie, Fotos und Dateien; " +
        "ihre Stunden " +
        jahr +
        " werden als «Übertrag " +
        jahr +
        "» gespeichert. Nicht angehakte werden beim Fertigstellen gelöscht. Baustellen, die nach dem Start " +
        "neu dazukommen, bleiben. Die neue Nummer gibst du unter Baustellen → «Ändern» ein; alles zieht mit."
    })
  ]);
  if (U && U.fehler) box.appendChild(el("div", { "class": "status bad", text: U.fehler }));
  if (!nrs.length) box.appendChild(el("div", { "class": "status", text: "Keine Baustellen gefunden." }));
  nrs.forEach(function (nr) {
    box.appendChild(jafZeile(nr, std[nr], uu[nr], sel));
  });
  return box;
}

function jafZeile(nr, min, u, sel) {
  const info = siteByNr(nr),
    cb = el("input", { type: "checkbox", "aria-label": "Baustelle " + nr + " läuft weiter" });
  cb.checked = !!sel[nr];
  cb.addEventListener("change", function () {
    if (cb.checked) sel[nr] = true;
    else delete sel[nr];
  });
  const alt = u ? " · bisher " + uebLabel(u, nr) + " " + hm(u.min) : "";
  return el("label", { "class": "srow", style: "display:flex;align-items:center;gap:10px;cursor:pointer" }, [
    cb,
    el("div", { "class": "t", style: "flex:1" }, [
      el("b", { text: nr }),
      document.createTextNode(" " + ((info && info.n) || "")),
      alt ? el("small", { text: alt }) : el("span")
    ]),
    el("div", { "class": "h", text: min === undefined ? "" : hm(min) })
  ]);
}

/* Datumsfeld für die Nachfrist (15. bis 31. Januar des neuen Jahres) */
function jafFristFeld(jahr, wert) {
  const n = jahr + 1;
  return el("input", {
    type: "date",
    min: n + "-01-15",
    max: n + "-01-31",
    value: wert || n + "-01-15",
    style: "width:100%",
    "aria-label": "Nachträge bis"
  });
}
function jafFristOk(jahr, v) {
  const n = jahr + 1;
  return /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= n + "-01-15" && v <= n + "-01-31";
}
function jafFehler(e) {
  return rpcFehlt(e) ? "In Supabase fehlt noch das SQL «10_Abschluss_SQL_1_Nachfrist»." : sharedMsg(e);
}

/* Anschluss im Fenster «Jahresabschluss». f: { ov, yi, b1, b2, b3, cf, tab, msg, sel, say, load, guard } */
function jafFenster(f) {
  const sheet = f.ov.firstChild;
  f.h2 = sheet.querySelector("h2");
  f.p = sheet.querySelector("p");
  f.akt1 = f.b1.parentNode;
  f.box = el("div", {});
  sheet.insertBefore(f.box, f.akt1.nextSibling);
  jafSicht(f, {});
  f.say("Stand wird geladen …");
  jafLaden()
    .then(function (s) {
      f.say("");
      jafZeigen(f, s);
    })
    .catch(function (e) {
      f.say("Der Stand des Jahresabschlusses ist nicht lesbar: " + jafFehler(e), "bad");
    });
}

/* sichtbare Teile: archiv (Knopf 1), pruefen (Knopf 2), abschluss (Übertrag, Bestätigung, Knopf 3) */
function jafSicht(f, t) {
  f.yi.parentNode.hidden = true;
  f.akt1.hidden = !t.archiv;
  f.b2.hidden = !t.pruefen;
  f.tab.hidden = !t.abschluss;
  f.cf.parentNode.hidden = !t.abschluss;
  f.b3.hidden = !t.abschluss;
}

function jafZeigen(f, s) {
  f.box.textContent = "";
  if (!s) jafStart(f);
  else if (key(new Date()) <= s.frist) jafNachfrist(f, s);
  else jafFertig(f, s);
}

/* 1. Starten */
function jafStart(f) {
  const jahr = parseInt(f.yi.value, 10),
    wahl = {},
    frist = jafFristFeld(jahr),
    liste = el("div", {}),
    go = el("button", { type: "button", "class": "btn primary", text: "Abschluss starten" });
  f.h2.textContent = "Jahresabschluss " + jahr;
  f.p.textContent =
    "Es wird jetzt nichts gelöscht. Bis zum Ende der Nachfrist können Rapporte " +
    jahr +
    " noch geschrieben, ergänzt, gesendet und heruntergeladen werden. Danach stellst du den Abschluss fertig: " +
    "Archiv, Übertrag, Aufräumen.";
  jafSicht(f, {});
  f.box.appendChild(
    el("label", {}, [el("span", { "class": "lbl", text: "Nachträge bis (15. bis 31. Januar)" }), frist])
  );
  f.box.appendChild(liste);
  f.box.appendChild(el("div", { "class": "actions", style: "margin-top:10px" }, [go]));
  liste.appendChild(jafListe(jahr, null, null, wahl));
  jafStunden(f, jahr, liste, wahl);
  go.addEventListener("click", function () {
    jafStarten(f, jahr, frist.value, wahl, go);
  });
}

/* Stunden pro Baustelle nachladen (dauert einen Moment), dann die Liste mit Stunden zeigen */
async function jafStunden(f, jahr, liste, wahl) {
  try {
    const D = await f.load(),
      U = await uebListe();
    if (!liste.isConnected) return;
    liste.textContent = "";
    liste.appendChild(jafListe(jahr, D, U, wahl));
  } catch (e) {
    logFehler("16_abschluss_frist jafStunden", e);
  }
}

async function jafStarten(f, jahr, frist, wahl, go) {
  if (!f.guard()) return;
  if (Date.now() < new Date(jahr + "-12-20T00:00:00").getTime()) {
    f.say("Zu früh: Den Jahresabschluss " + jahr + " kannst du ab dem 20. Dezember " + jahr + " starten.", "bad");
    return;
  }
  if (!jafFristOk(jahr, frist)) {
    f.say("Die Nachfrist muss zwischen dem 15. und dem 31. Januar " + (jahr + 1) + " liegen.", "bad");
    return;
  }
  go.disabled = true;
  try {
    const r = await sb.rpc("abschluss_start", { p_jahr: jahr, p_frist: frist, p_weiter: Object.keys(wahl) });
    if (r.error) throw r.error;
    JAF.s = r.data;
    JAF.zeit = Date.now();
    jafHinweis(JAF.s);
    jafZeigen(f, JAF.s);
    f.say("Abschluss gestartet. Es wurde nichts gelöscht. Nachträge bis " + jafTag(frist) + ".", "ok");
  } catch (e) {
    f.say("Nicht gestartet: " + jafFehler(e), "bad");
  } finally {
    go.disabled = false;
  }
}

/* 2. Nachfrist läuft */
function jafNachfrist(f, s) {
  const bF = el("button", { type: "button", "class": "btn", text: "Nachfrist ändern" }),
    bL = el("button", { type: "button", "class": "btn", text: "Laufende Baustellen ändern" }),
    ed = el("div", {});
  f.yi.value = String(s.jahr);
  f.h2.textContent = "Jahresabschluss " + s.jahr;
  f.p.textContent =
    "Gestartet am " +
    dmy(fromKey(s.gestartet)) +
    " · Nachträge bis " +
    dmy(fromKey(s.frist)) +
    " · fertigstellen ab " +
    dmy(fromKey(s.fertig_ab));
  f.b1.textContent = "Archiv herunterladen";
  jafSicht(f, { archiv: true });
  f.box.appendChild(
    el("div", { "class": "actions", style: "flex-direction:column;align-items:stretch;margin-top:8px" }, [bF, bL])
  );
  f.box.appendChild(ed);
  bF.addEventListener("click", function () {
    jafFristEdit(f, s, ed);
  });
  bL.addEventListener("click", function () {
    jafListeEdit(f, s, ed);
  });
}

function jafFristEdit(f, s, ed) {
  const feld = jafFristFeld(s.jahr, s.frist),
    ok = el("button", { type: "button", "class": "btn primary", text: "Speichern" });
  ed.textContent = "";
  ed.appendChild(
    el("label", { style: "margin-top:10px" }, [el("span", { "class": "lbl", text: "Nachträge bis" }), feld])
  );
  ed.appendChild(el("div", { "class": "actions", style: "margin-top:8px" }, [ok]));
  ok.addEventListener("click", function () {
    if (!jafFristOk(s.jahr, feld.value)) {
      f.say("Die Nachfrist muss zwischen dem 15. und dem 31. Januar " + (s.jahr + 1) + " liegen.", "bad");
      return;
    }
    jafAendern(f, { p_frist: feld.value, p_weiter: null }, ok, "Nachfrist geändert: bis " + jafTag(feld.value) + ".");
  });
}

function jafListeEdit(f, s, ed) {
  const wahl = {},
    liste = el("div", {}),
    ok = el("button", { type: "button", "class": "btn primary", text: "Speichern" });
  (s.weiter || []).forEach(function (nr) {
    wahl[nr] = true;
  });
  ed.textContent = "";
  ed.appendChild(liste);
  ed.appendChild(el("div", { "class": "actions", style: "margin-top:8px" }, [ok]));
  liste.appendChild(jafListe(s.jahr, null, null, wahl));
  jafStunden(f, s.jahr, liste, wahl);
  ok.addEventListener("click", function () {
    jafAendern(f, { p_frist: null, p_weiter: Object.keys(wahl) }, ok, "Laufende Baustellen gespeichert.");
  });
}

async function jafAendern(f, args, ok, meldung) {
  if (!f.guard()) return;
  ok.disabled = true;
  try {
    const r = await sb.rpc("abschluss_aendern", args);
    if (r.error) throw r.error;
    JAF.s = r.data;
    JAF.zeit = Date.now();
    jafHinweis(JAF.s);
    jafZeigen(f, JAF.s);
    f.say(meldung, "ok");
  } catch (e) {
    f.say("Nicht gespeichert: " + jafFehler(e), "bad");
  } finally {
    ok.disabled = false;
  }
}

/* 3. Nach der Nachfrist: fertigstellen mit den bisherigen Knöpfen; laufende Baustellen vom Start vorgewählt */
function jafFertig(f, s) {
  f.yi.value = String(s.jahr);
  f.h2.textContent = "Jahresabschluss " + s.jahr + " fertigstellen";
  f.p.textContent =
    "Gelöscht wird nur " +
    s.jahr +
    ". Baustellen, die seit dem Start neu dazugekommen sind, bleiben. Zuerst das Archiv sichern, dann den " +
    "Übertrag prüfen, zuletzt abschliessen.";
  f.b1.textContent = "1. Archiv erstellen und sichern";
  Object.keys(f.sel).forEach(function (nr) {
    delete f.sel[nr];
  });
  (s.weiter || []).forEach(function (nr) {
    f.sel[nr] = true;
  });
  jafSicht(f, { archiv: true, pruefen: true, abschluss: true });
}

/* Ergänzung zur Meldung nach dem Abschliessen */
function jafNeuText(d) {
  const n = (d && d.neu) || 0;
  return n ? " " + n + " Baustelle(n), die seit dem Start dazugekommen sind, bleiben." : "";
}
