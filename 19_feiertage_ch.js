"use strict";
/* Wochenrapport / Bader Design: Teil 19_feiertage_ch (Ladereihenfolge siehe index.html: direkt nach 10_stunden.js,
   weil 13_regie_sicherung.js beim Laden schon die Statuszeile und den Wochenrapport zeichnet) */

/* Feiertage aller 26 Kantone, mit Regionen (Bezirke, Gemeinden), für die Feiertagsliste in 10_stunden.js.
 * Quelle: SECO, «Anhang Feiertage Schweiz» (Stand 12.12.2024): gesetzliche und dem Sonntag gleichgestellte Tage.
 * Zürich, Zug und Obwalden bleiben wie in 10_stunden.js. Die Daten werden jedes Jahr neu berechnet
 * (Ostern, Näfelser Fahrt, Genfer Bettag, Bettagsmontag); nichts muss jährlich nachgetragen werden.
 * Region: gilt für die Firma (SQL «14_Firma_SQL_1_Tagessoll_Region», nur der Admin wählt), ohne Firma pro Gerät.
 * Bedingungen in der dritten Spalte: mo = nur an einem Montag, ai / ar = Stephanstag Appenzell,
 * h = halber Tag (ab Mittag).
 * Anschluss: feierList, feierDay, openFeiertage (10), pullSites (02), ftName (18). */

var FCH_DATEN = {
  AG: {
    g: [
      {
        k: "aarau",
        n: "Bezirke Aarau, Brugg, Kulm, Lenzburg, Zofingen und Gemeinde Bergdietikon",
        r: [
          ["01-01", "Neujahr"],
          ["01-02", "Berchtoldstag"],
          ["e-2", "Karfreitag"],
          ["e+1", "Ostermontag"],
          ["e+39", "Auffahrt"],
          ["e+50", "Pfingstmontag"],
          ["08-01", "Bundesfeier"],
          ["12-25", "Weihnachten"],
          ["12-26", "Stephanstag"]
        ]
      },
      {
        k: "baden",
        n: "Bezirk Baden (ohne Bergdietikon)",
        r: [
          ["01-01", "Neujahr"],
          ["e-2", "Karfreitag"],
          ["e+1", "Ostermontag"],
          ["e+39", "Auffahrt"],
          ["e+50", "Pfingstmontag"],
          ["e+60", "Fronleichnam"],
          ["08-01", "Bundesfeier"],
          ["12-25", "Weihnachten"],
          ["12-26", "Stephanstag"]
        ]
      },
      {
        k: "bremgarten",
        n: "Bezirk Bremgarten",
        r: [
          ["01-01", "Neujahr"],
          ["e-2", "Karfreitag"],
          ["e+39", "Auffahrt"],
          ["e+60", "Fronleichnam"],
          ["08-01", "Bundesfeier"],
          ["08-15", "Mariä Himmelfahrt"],
          ["11-01", "Allerheiligen"],
          ["12-25", "Weihnachten"],
          ["12-26", "Stephanstag"]
        ]
      },
      {
        k: "laufenburg",
        n: "Bezirke Laufenburg und Muri",
        r: [
          ["01-01", "Neujahr"],
          ["e-2", "Karfreitag"],
          ["e+39", "Auffahrt"],
          ["e+60", "Fronleichnam"],
          ["08-01", "Bundesfeier"],
          ["08-15", "Mariä Himmelfahrt"],
          ["11-01", "Allerheiligen"],
          ["12-08", "Mariä Empfängnis"],
          ["12-25", "Weihnachten"]
        ]
      },
      {
        k: "rheinfelden1",
        n: "Hellikon, Mumpf, Obermumpf, Schupfart, Stein, Wegenstetten",
        r: [
          ["01-01", "Neujahr"],
          ["e-2", "Karfreitag"],
          ["e+39", "Auffahrt"],
          ["e+60", "Fronleichnam"],
          ["08-01", "Bundesfeier"],
          ["08-15", "Mariä Himmelfahrt"],
          ["11-01", "Allerheiligen"],
          ["12-08", "Mariä Empfängnis"],
          ["12-25", "Weihnachten"]
        ]
      },
      {
        k: "rheinfelden2",
        n: "Kaiseraugst, Magden, Möhlin, Olsberg, Rheinfelden, Wallbach, Zeiningen, Zuzgen",
        r: [
          ["01-01", "Neujahr"],
          ["e-2", "Karfreitag"],
          ["e+1", "Ostermontag"],
          ["e+39", "Auffahrt"],
          ["e+50", "Pfingstmontag"],
          ["08-01", "Bundesfeier"],
          ["11-01", "Allerheiligen"],
          ["12-25", "Weihnachten"],
          ["12-26", "Stephanstag"]
        ]
      },
      {
        k: "zurzach",
        n: "Bezirk Zurzach",
        r: [
          ["01-01", "Neujahr"],
          ["01-02", "Berchtoldstag"],
          ["e-2", "Karfreitag"],
          ["e+39", "Auffahrt"],
          ["e+60", "Fronleichnam"],
          ["08-01", "Bundesfeier"],
          ["11-01", "Allerheiligen"],
          ["12-25", "Weihnachten"],
          ["12-26", "Stephanstag"]
        ]
      }
    ],
    x:
      "Im ganzen Aargau gelten Neujahr, Karfreitag, Auffahrt, Bundesfeier und Weihnachten. " +
      "Die übrigen Feiertage hängen vom Bezirk ab (Auswahl unten). " +
      "1. Mai ist im Aargau kein Feiertag."
  },
  AI: {
    n: "Appenzell Innerrhoden",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag", "ai"]
    ],
    x: "Stephanstag nur, wenn er auf Mittwoch oder Donnerstag fällt (nicht drei Ruhetage nacheinander)."
  },
  AR: {
    n: "Appenzell Ausserrhoden",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag", "ar"]
    ],
    x: "Stephanstag entfällt, wenn Weihnachten auf einen Montag fällt."
  },
  BE: {
    n: "Bern",
    r: [
      ["01-01", "Neujahr"],
      ["01-02", "Berchtoldstag"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  BL: {
    n: "Basel-Landschaft",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["05-01", "Tag der Arbeit"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  BS: {
    n: "Basel-Stadt",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["05-01", "Tag der Arbeit"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  FR: {
    n: "Freiburg",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+39", "Auffahrt"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"]
    ],
    g: [
      {
        k: "kath",
        n: "Gemeinde mit vorwiegend katholischer Bevölkerung",
        r: [
          ["01-01", "Neujahr"],
          ["e-2", "Karfreitag"],
          ["e+39", "Auffahrt"],
          ["e+60", "Fronleichnam"],
          ["08-01", "Bundesfeier"],
          ["08-15", "Mariä Himmelfahrt"],
          ["11-01", "Allerheiligen"],
          ["12-08", "Mariä Empfängnis"],
          ["12-25", "Weihnachten"]
        ]
      },
      {
        k: "ref",
        n: "Gemeinde mit vorwiegend reformierter Bevölkerung",
        r: [
          ["01-01", "Neujahr"],
          ["01-02", "Berchtoldstag"],
          ["e-2", "Karfreitag"],
          ["e+1", "Ostermontag"],
          ["e+39", "Auffahrt"],
          ["e+50", "Pfingstmontag"],
          ["08-01", "Bundesfeier"],
          ["12-25", "Weihnachten"],
          ["12-26", "Stephanstag"]
        ]
      }
    ],
    x: "Freiburg kennt je nach Gemeinde andere Feiertage (Auswahl unten)."
  },
  GE: {
    n: "Genf",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["jeune", "Genfer Bettag"],
      ["12-25", "Weihnachten"],
      ["12-31", "Wiederherstellung der Republik"]
    ],
    x: "Genfer Bettag: Donnerstag nach dem ersten Sonntag im September."
  },
  GL: {
    n: "Glarus",
    r: [
      ["01-01", "Neujahr"],
      ["fahrt", "Näfelser Fahrt"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["08-01", "Bundesfeier"],
      ["11-01", "Allerheiligen"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ],
    x: "Näfelser Fahrt: erster Donnerstag im April (fällt er in die Karwoche, eine Woche später)."
  },
  GR: {
    n: "Graubünden",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  JU: {
    n: "Jura",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["05-01", "Tag der Arbeit"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"]
    ]
  },
  LU: {
    n: "Luzern",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+39", "Auffahrt"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["11-01", "Allerheiligen"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  NE: {
    n: "Neuenburg",
    r: [
      ["01-01", "Neujahr"],
      ["01-02", "Berchtoldstag", "mo"],
      ["03-01", "Jahrestag der Republik"],
      ["e-2", "Karfreitag"],
      ["05-01", "Tag der Arbeit"],
      ["e+39", "Auffahrt"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag", "mo"]
    ],
    g: [
      {
        k: "landeron",
        n: "Gemeinde Le Landeron",
        r: [
          ["01-01", "Neujahr"],
          ["01-02", "Berchtoldstag", "mo"],
          ["03-01", "Jahrestag der Republik"],
          ["e-2", "Karfreitag"],
          ["05-01", "Tag der Arbeit"],
          ["e+39", "Auffahrt"],
          ["e+60", "Fronleichnam"],
          ["08-01", "Bundesfeier"],
          ["12-25", "Weihnachten"],
          ["12-26", "Stephanstag", "mo"]
        ]
      }
    ],
    x: "Berchtoldstag und Stephanstag nur, wenn sie auf einen Montag fallen."
  },
  NW: {
    n: "Nidwalden",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+39", "Auffahrt"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["11-01", "Allerheiligen"],
      ["12-08", "Mariä Empfängnis"],
      ["12-25", "Weihnachten"]
    ]
  },
  SG: {
    n: "St. Gallen",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["11-01", "Allerheiligen"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  SH: {
    n: "Schaffhausen",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["05-01", "Tag der Arbeit"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  SO: {
    n: "Solothurn",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["05-01", "Tag der Arbeit", "h"],
      ["e+39", "Auffahrt"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["11-01", "Allerheiligen"],
      ["12-25", "Weihnachten"]
    ],
    g: [
      {
        k: "bucheggberg",
        n: "Bezirk Bucheggberg",
        r: [
          ["01-01", "Neujahr"],
          ["e-2", "Karfreitag"],
          ["05-01", "Tag der Arbeit", "h"],
          ["e+39", "Auffahrt"],
          ["08-01", "Bundesfeier"],
          ["12-25", "Weihnachten"]
        ]
      }
    ],
    x: "1. Mai ab Mittag: halber Feiertag."
  },
  SZ: {
    n: "Schwyz",
    r: [
      ["01-01", "Neujahr"],
      ["03-19", "Josefstag"],
      ["e-2", "Karfreitag"],
      ["e+39", "Auffahrt"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["11-01", "Allerheiligen"],
      ["12-25", "Weihnachten"]
    ]
  },
  TG: {
    n: "Thurgau",
    r: [
      ["01-01", "Neujahr"],
      ["01-02", "Berchtoldstag"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  TI: {
    n: "Tessin",
    r: [
      ["01-01", "Neujahr"],
      ["01-06", "Dreikönigstag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["11-01", "Allerheiligen"],
      ["12-25", "Weihnachten"],
      ["12-26", "Stephanstag"]
    ]
  },
  UR: {
    n: "Uri",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+39", "Auffahrt"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["11-01", "Allerheiligen"],
      ["12-08", "Mariä Empfängnis"],
      ["12-25", "Weihnachten"]
    ]
  },
  VD: {
    n: "Waadt",
    r: [
      ["01-01", "Neujahr"],
      ["01-02", "Berchtoldstag"],
      ["e-2", "Karfreitag"],
      ["e+1", "Ostermontag"],
      ["e+39", "Auffahrt"],
      ["e+50", "Pfingstmontag"],
      ["08-01", "Bundesfeier"],
      ["bettmo", "Bettagsmontag"],
      ["12-25", "Weihnachten"]
    ],
    x: "Bettagsmontag: Montag nach dem dritten Sonntag im September."
  },
  VS: {
    n: "Wallis",
    r: [
      ["01-01", "Neujahr"],
      ["03-19", "Josefstag"],
      ["e+39", "Auffahrt"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["11-01", "Allerheiligen"],
      ["12-08", "Mariä Empfängnis"],
      ["12-25", "Weihnachten"]
    ]
  }
};

var FCH_Q = "SECO, Anhang Feiertage Schweiz (Stand 12.12.2024)";
var FCH_CACHE = {};

(function fchEinbauen() {
  /* neue Kantone dazu, AG erhält die Bezirke; danach alle nach Namen sortieren (Reihenfolge der Auswahl) */
  Object.keys(FCH_DATEN).forEach(function (k) {
    const d = FCH_DATEN[k];
    if (!KANTONE[k]) KANTONE[k] = { n: d.n, q: FCH_Q, r: d.r, x: d.x || "" };
    if (d.g) KANTONE[k].g = d.g;
    if (k === "AG") {
      KANTONE[k].x = d.x;
      KANTONE[k].q += "; Bezirke: " + FCH_Q;
    }
  });
  const alle = Object.assign({}, KANTONE),
    keys = Object.keys(alle).sort(function (a, b) {
      return alle[a].n.localeCompare(alle[b].n, "de");
    });
  Object.keys(KANTONE).forEach(function (k) {
    delete KANTONE[k];
  });
  keys.forEach(function (k) {
    KANTONE[k] = alle[k];
  });
})();

/* gewählte Region des Kantons kt ("" = keine oder ungültig) */
function fchRegion(kt) {
  const K = KANTONE[kt || kanton()];
  let r = "";
  if (!K || !K.g) return "";
  try {
    const f = firmaKt() ? lsGet("wr2:frg") : null; /* null: Firma ohne SQL 14, dann gilt das Gerät */
    r = f !== null ? f : localStorage.getItem("wr2:rg") || "";
  } catch (e) {
    /* Gerätespeicher gesperrt: keine Region */
  }
  return K.g.some(function (g) {
    return g.k === r;
  })
    ? r
    : "";
}
function fchRegeln(kt) {
  const K = KANTONE[kt],
    r = fchRegion(kt);
  if (!r) return K.r;
  return K.g.filter(function (g) {
    return g.k === r;
  })[0].r;
}
function fchSonntag(y, mo, n) {
  /* n-ter Sonntag im Monat mo (0-basiert) */
  const d = new Date(y, mo, 1);
  return addDays(d, ((7 - d.getDay()) % 7) + (n - 1) * 7);
}
function fchDatum(c, y, ost) {
  if (c.charAt(0) === "e") return addDays(ost, parseInt(c.slice(1), 10));
  if (c === "jeune") return addDays(fchSonntag(y, 8, 1), 4);
  if (c === "bettmo") return addDays(fchSonntag(y, 8, 3), 1);
  if (c === "fahrt") {
    const a = new Date(y, 3, 1),
      d = addDays(a, (4 - a.getDay() + 7) % 7);
    return +d === +addDays(ost, -3) ? addDays(d, 7) : d;
  }
  const p = c.split("-");
  return new Date(y, +p[0] - 1, +p[1]);
}
function fchGilt(b, dt) {
  const w = dt.getDay();
  if (b === "mo") return w === 1;
  if (b === "ai") return w === 3 || w === 4;
  if (b === "ar") return w !== 2;
  return true;
}
/* Liste [MM-TT, Name, "h" bei halbem Tag], nach Datum sortiert */
function fchListe(y, kt) {
  const key = y + "|" + kt + "|" + fchRegion(kt);
  if (FCH_CACHE[key]) return FCH_CACHE[key];
  const ost = easterSunday(y),
    out = [];
  fchRegeln(kt).forEach(function (r) {
    const dt = fchDatum(r[0], y, ost);
    if (!fchGilt(r[2], dt)) return;
    out.push([pad(dt.getMonth() + 1) + "-" + pad(dt.getDate()), r[1], r[2] === "h" ? "h" : ""]);
  });
  out.sort(function (a, b) {
    return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0;
  });
  FCH_CACHE[key] = out;
  return out;
}
/* halber Feiertag an diesem Datum? */
function fchHalb(dt) {
  const k = pad(dt.getMonth() + 1) + "-" + pad(dt.getDate());
  return feierList(dt.getFullYear()).some(function (f) {
    return f[0] === k && f[2] === "h";
  });
}

/* Region der Firma aus der Cloud holen (pullSites) */
async function fchPull() {
  try {
    const q = await sb.rpc("firma_region");
    if (!q.error) lsSet("wr2:frg", typeof q.data === "string" ? q.data : "");
    else if (!rpcFehlt(q.error)) logFehler("19_feiertage_ch fchPull", q.error);
  } catch (e) {
    logFehler("19_feiertage_ch fchPull", e);
  }
}
async function fchSetzen(v, info) {
  if (firmaKt()) {
    try {
      const r = await sb.rpc("firma_region_set", { p_region: v });
      if (r.error) {
        info.textContent = rpcFehlt(r.error)
          ? "In Supabase fehlt noch das SQL «14 Tagessoll und Region». Die Wahl gilt vorerst nur auf diesem Gerät."
          : sharedMsg(r.error);
        if (!rpcFehlt(r.error)) return false;
      } else lsSet("wr2:frg", v);
    } catch (e) {
      logFehler("19_feiertage_ch fchSetzen", e);
      return false;
    }
  }
  try {
    localStorage.setItem("wr2:rg", v);
  } catch (e) {
    /* Gerätespeicher gesperrt: die Region gilt nur bis zum Neuladen */
  }
  return true;
}
/* nach einem Kantonswechsel: Region löschen (sie gehört zum alten Kanton) */
async function fchRegionWeg() {
  if (firmaKt() && !isAdmin()) return;
  await fchSetzen("", { textContent: "" });
}

/* Auswahl der Region im Fenster «Feiertage»; leer, wenn der Kanton keine Regionen hat */
function fchFeld(y) {
  const kt = kanton(),
    K = KANTONE[kt];
  if (!K.g) return el("span", {});
  const sel = el("select", { "aria-label": "Region" }),
    info = el("small", {}),
    cur = fchRegion(kt);
  sel.appendChild(el("option", { value: "", text: "Region wählen: nur die überall gültigen Tage" }));
  K.g.forEach(function (g) {
    const o = el("option", { value: g.k, text: g.n });
    if (g.k === cur) o.selected = true;
    sel.appendChild(o);
  });
  if (firmaKt() && !isAdmin()) sel.disabled = true;
  info.textContent = firmaKt() && !isAdmin() ? "Region vom Administrator eingestellt." : "";
  sel.addEventListener("change", async function () {
    if (await fchSetzen(sel.value, info)) openFeiertage(y);
  });
  return el("div", { "class": "fchreg" }, [sel, info]);
}
/* Text in der Stundenspalte der Feiertagsliste */
function fchStd(dt, f) {
  const w = dt.getDay();
  if (w === 0 || w === 6) return "–";
  return hm(f[2] === "h" ? Math.round(tagSollAm(dt) / 2) : tagSollAm(dt));
}
/* Registrierung: alle 26 Kantone zur Wahl (Index enthält nur die ersten vier) */
(function fchRegKt() {
  const s = document.getElementById("regKt");
  if (!s) return;
  const alt = s.value || "ZH";
  s.textContent = "";
  Object.keys(KANTONE).forEach(function (k) {
    const o = el("option", { value: k, text: KANTONE[k].n });
    if (k === alt) o.selected = true;
    s.appendChild(o);
  });
})();
