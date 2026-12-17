/* ---------- Laufende Baustellen: Stunden aus den Vorjahren («Übertrag») ----------
 * Beim Jahresabschluss hakt der Administrator laufende Baustellen an. Sie bleiben erhalten, ihre Stunden des alten
 * Jahres speichert die Datenbank als Übertrag (Tabelle site_uebertrag, SQL 8_Baustellen_SQL_1_Weiterfuehren).
 * u.min  = Minuten wie die Auswertung pro Baustelle (Wochenrapporte, mit Reisezeit-Abzug)
 * u.who  = Minuten pro Person; «stempel:…» = Temporäre aus der Zeiterfassung (zählen im Rapport mit) */

async function uebListe() {
  /* { u: {Baustellen-Nr: Übertrag}, fehler: "" } – fehlt das SQL noch, gibt es einfach keinen Übertrag */
  const out = { u: {}, fehler: "" };
  if (!sb || !user) return out;
  try {
    const r = await sb.rpc("uebertrag_liste");
    if (r.error) {
      if (!rpcFehlt(r.error)) out.fehler = "Übertrag aus dem Vorjahr nicht geladen: " + sharedMsg(r.error);
      return out;
    }
    (r.data || []).forEach(function (u) {
      out.u[String(u.site_nr)] = u;
    });
  } catch (e) {
    logFehler("uebertrag_liste", e);
    out.fehler = "Übertrag aus dem Vorjahr nicht geladen: " + sharedMsg(e);
  }
  return out;
}
function uebStart(u) {
  /* erster Tag nach dem Übertrag: ab hier zählen die Stunden aus den Wochenrapporten */
  return Number(u.bis_jahr) + 1 + "-01-01";
}
function uebLabel(u, nr) {
  const j = Number(u.von_jahr) === Number(u.bis_jahr) ? String(u.bis_jahr) : u.von_jahr + "–" + u.bis_jahr;
  return "Übertrag " + j + (u.alt_nr && u.alt_nr !== nr ? " (Nr. " + u.alt_nr + ")" : "");
}
function uebWer(u) {
  /* [{k, n, m}] nach Minuten absteigend */
  const w = (u && u.who) || {};
  return Object.keys(w)
    .map(function (k) {
      return { k: k, n: String((w[k] && w[k].n) || k), m: Number((w[k] && w[k].m) || 0) };
    })
    .filter(function (x) {
      return x.m > 0;
    })
    .sort(function (a, b) {
      return b.m - a.m;
    });
}
function uebAlle(u) {
  /* Minuten inkl. Temporäre aus der Zeiterfassung (wie der Baustellenrapport) */
  return uebWer(u).reduce(function (s, x) {
    return s + x.m;
  }, 0);
}
async function uebWochen(von, bis) {
  const r = await sb.rpc("firma_wochen", { p_von: key(mondayOf(fromKey(von))), p_bis: bis });
  if (r.error) throw r.error;
  return r.data || [];
}
function uebNetto(rows, nr, von, bis) {
  /* Minuten einer Baustelle, gleiche Rechnung wie die Auswertung */
  let m = 0;
  bilanz(rows, von, bis).sites.forEach(function (s) {
    if (String(s.nr) === String(nr)) m = s.net;
  });
  return m;
}

/* Jahresabschluss: Liste der Baustellen zum Anhaken (sel: {Nr: true}) */
function uebBox(D, U, sel) {
  const yy = D.y,
    res = bilanz(D.rows, yy + "-01-01", yy + "-12-31"),
    da = {};
  res.sites.forEach(function (s) {
    if (s.nr) da[s.nr] = s;
  });
  Object.keys(U.u || {}).forEach(function (nr) {
    if (!da[nr] && siteByNr(nr)) da[nr] = { nr: nr, name: "", net: 0 };
  });
  const nrs = Object.keys(da).sort();
  const box = el("div", { "class": "editbox", style: "margin-top:10px" }, [
    el("div", { "class": "lbl", text: "Laufende Baustellen ins neue Jahr" }),
    el("div", {
      "class": "status",
      text:
        "Angehakte Baustellen bleiben erhalten mit Stundenvorgabe, Offerte, Farbtönen, Regie, Fotos und Dateien. " +
        "Ihre Stunden " +
        yy +
        " werden als «Übertrag " +
        yy +
        "» gespeichert. Die neue Nummer gibst du im neuen Jahr unter Baustellen → «Ändern» ein; alles zieht mit."
    })
  ]);
  if (U.fehler) box.appendChild(el("div", { "class": "status bad", text: U.fehler }));
  if (!nrs.length) box.appendChild(el("div", { "class": "status", text: "Keine Baustellen mit Stunden gefunden." }));
  nrs.forEach(function (nr) {
    const s = da[nr],
      info = siteByNr(nr),
      cb = el("input", { type: "checkbox", "aria-label": "Baustelle " + nr + " läuft weiter" });
    cb.checked = !!sel[nr];
    cb.addEventListener("change", function () {
      if (cb.checked) sel[nr] = true;
      else delete sel[nr];
    });
    const alt = U.u && U.u[nr] ? " · bisher " + uebLabel(U.u[nr], nr) + " " + hm(U.u[nr].min) : "";
    box.appendChild(
      el("label", { "class": "srow", style: "display:flex;align-items:center;gap:10px;cursor:pointer" }, [
        cb,
        el("div", { "class": "t", style: "flex:1" }, [
          el("b", { text: nr }),
          document.createTextNode(" " + ((info && info.n) || s.name || "")),
          alt ? el("small", { text: alt }) : el("span")
        ]),
        el("div", { "class": "h", text: hm(s.net) })
      ])
    );
  });
  return box;
}

/* Jahresabschluss: Übertrag der angehakten Baustellen berechnen (Minuten des abgeschlossenen Jahres) */
function uebPayload(D, stamps, sel) {
  const yy = D.y,
    a = yy + "-01-01",
    b = yy + "-12-31",
    res = bilanz(D.rows, a, b),
    out = {};
  Object.keys(sel).forEach(function (nr) {
    const info = siteByNr(nr);
    out[nr] = { nr: nr, name: (info && info.n) || "", min: 0, who: {} };
  });
  res.sites.forEach(function (s) {
    const o = out[s.nr];
    if (!o) return;
    if (!o.name) o.name = s.name || "";
    o.min = Math.round(s.net);
    Object.keys(s.who).forEach(function (em) {
      o.who[em] = { n: res.people[em] || em, m: Math.round(s.who[em]) };
    });
  });
  if (stamps && stamps.rows)
    stamps.rows.forEach(function (r) {
      if (r.tag < a || r.tag > b) return;
      stSegRows(r, stamps.cfg).forEach(function (g) {
        const o = out[String(g.nr == null ? "" : g.nr).trim()];
        if (!o || !g.work) return;
        const k = "stempel:" + r.chip_id,
          w = o.who[k] || (o.who[k] = { n: r.name, m: 0 });
        w.m += Math.round(g.work);
      });
    });
  return Object.keys(out).map(function (nr) {
    return out[nr];
  });
}

/* Auswertung pro Baustelle: Übertrag und «Total seit Beginn» je Baustelle */
async function uebAuswertung(sites, bis) {
  /* { ueb: {Nr: {label, min, seit}}, fehler } */
  const U = await uebListe(),
    out = { ueb: {}, fehler: U.fehler };
  const nrs = Object.keys(U.u);
  if (!nrs.length) return out;
  let start = "";
  nrs.forEach(function (nr) {
    const s = uebStart(U.u[nr]);
    if (!start || s < start) start = s;
  });
  let rows = [];
  if (start <= bis) {
    try {
      rows = await uebWochen(start, bis);
    } catch (e) {
      logFehler("Auswertung: Wochen seit Übertrag", e);
      out.fehler = "«Total seit Beginn» nicht berechnet: " + sharedMsg(e);
      rows = null;
    }
  }
  nrs.forEach(function (nr) {
    const u = U.u[nr],
      s = uebStart(u);
    out.ueb[nr] = {
      label: uebLabel(u, nr),
      min: Number(u.min) || 0,
      seit: rows === null ? null : (Number(u.min) || 0) + (s <= bis ? uebNetto(rows, nr, s, bis) : 0)
    };
  });
  return out;
}

/* Baustellenrapport: Übertrag inkl. Temporäre und «Total seit Beginn» */
async function uebRapport(nr, bis) {
  /* null (kein Übertrag) oder {label, min, wer, seit, fehler} */
  const U = await uebListe(),
    u = U.u[nr];
  if (!u) return U.fehler ? { label: "", min: 0, wer: [], seit: null, fehler: U.fehler } : null;
  const o = { label: uebLabel(u, nr), min: uebAlle(u), wer: uebWer(u), seit: null, fehler: "" },
    s = uebStart(u);
  if (s > bis) {
    o.seit = o.min;
    return o;
  }
  try {
    const rows = await uebWochen(s, bis),
      st = await stPull(s, bis);
    o.seit = o.min + rpBuild(nr, s, bis, rows, [], st).sum;
  } catch (e) {
    logFehler("Baustellenrapport: Total seit Beginn", e);
    o.fehler = "«Total seit Beginn» nicht berechnet: " + sharedMsg(e);
  }
  return o;
}
