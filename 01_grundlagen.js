"use strict";
/* Wochenrapport / Bader Design: Teil 01_grundlagen (Ladereihenfolge siehe index.html) */
/* Fehler, die die App bewusst abfängt, trotzdem für Entwickler sichtbar machen (Browser-Konsole) */
function logFehler(ort, e) {
  try {
    console.warn("[Wochenrapport] " + ort + ":", e);
  } catch (x) {
    /* keine Konsole vorhanden: nichts zu tun */
  }
}
/* true, wenn eine Datenbank-Funktion noch nicht eingerichtet ist (SQL fehlt): dann ist das kein Lesefehler */
function rpcFehlt(e) {
  return !!e && /schema cache|could not find|does not exist/i.test(String(e.message || e));
}
var DAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
var ABS_T = { krank: "Krank", unfall: "Unfall", ferien: "Ferien", frei: "Frei / Üstd", ueber: "Überstunden" },
  ABS_BTN = ["krank", "unfall", "ferien", "frei"],
  ABS_STD = 8; /* Absenz-Tage: keine Zeiten nötig, Standard 8 Std. */
function absDay(rows) {
  return !!(rows && rows[0] && (rows[0].typ === "krank" || rows[0].typ === "unfall" || rows[0].typ === "ferien"));
} /* Frei / Üstd lässt den Tag normal (z. B. früher gegangen) */
function typOf(rows) {
  return rows && rows[0] && rows[0].typ && ABS_T[rows[0].typ] ? rows[0].typ : "";
}
function typButtons(di, rows, dt) {
  const cur = typOf(rows);
  return (
    '<div class="typs" role="group" aria-label="Absenz ' +
    DAYS[di] +
    '">' +
    (dt ? ftKnopf(di, cur, dt) : "") /* Feiertag-Knopf (18_feiertag_knopf.js) */ +
    ABS_BTN.map(function (k) {
      return (
        '<button type="button" class="typb' +
        (cur === k ? " on" : "") +
        '" data-typ="' +
        di +
        '" data-t="' +
        k +
        '" aria-pressed="' +
        (cur === k) +
        '">' +
        ABS_T[k] +
        "</button>"
      );
    }).join("") +
    "</div>"
  );
}
var MAXROWS = 5;
/* Reisezeit wird am Ende abgezogen, höchstens so viele Minuten pro Tag (GAV Art. 8.8): bis 31.3.2027 25, ab 1.4.2027
   20, ab 1.4.2028 15. Gilt nach dem Datum des Tages. */
function taraFor(dk) {
  dk = String(dk || "");
  return dk >= "2028-04-01" ? 15 : dk >= "2027-04-01" ? 20 : 25;
}
function taraTxt(a, b) {
  const x = taraFor(a),
    y = taraFor(b);
  return x === y ? String(x) : x + "/" + y;
}
var $ = function (id) {
  return document.getElementById(id);
};
var pad = function (n) {
  return (n < 10 ? "0" : "") + n;
};

/* ---------- Datum ---------- */
function mondayOf(d) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const wd = (x.getDay() + 6) % 7;
  x.setDate(x.getDate() - wd);
  return x;
}
function key(d) {
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function fromKey(k) {
  const p = k.split("-");
  return new Date(+p[0], +p[1] - 1, +p[2]);
}
function addDays(d, n) {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  x.setDate(x.getDate() + n);
  return x;
}
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const n = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - n);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return { w: Math.ceil(((t - y0) / 86400000 + 1) / 7), y: t.getUTCFullYear() };
}
function dayLbl(mon, i) {
  const d = addDays(mon, i);
  return d.getDate() + "." + pad(d.getMonth() + 1);
}
function dmy(d) {
  return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear();
}
function dm(d) {
  return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + ".";
}

/* ---------- Rechnen ---------- */
function tmin(s) {
  s = String(s == null ? "" : s)
    .trim()
    .replace(/[,;]/g, ".");
  let h, m, x;
  if ((x = /^(\d{1,2})[:.](\d{2})$/.exec(s))) {
    h = +x[1];
    m = +x[2];
  } else if ((x = /^(\d{1,2})$/.exec(s))) {
    h = +x[1];
    m = 0;
  } else if ((x = /^(\d{1,2})(\d{2})$/.exec(s))) {
    h = +x[1];
    m = +x[2];
  } else return null;
  return h < 24 && m < 60 ? h * 60 + m : null;
}
function fmtT(min) {
  if (min >= 1440) min -= 1440;
  return Math.floor(min / 60) + "." + pad(min % 60);
}
function num(s) {
  const v = parseFloat(String(s == null ? "" : s).replace(",", "."));
  return isFinite(v) && v > 0 ? v : 0;
}
function hm(min) {
  min = Math.round(min);
  return Math.floor(min / 60) + "." + pad(min % 60);
}
function hdn(min) {
  return Math.round((Math.round(min) / 60) * 100) / 100;
}
function hd(min) {
  return hdn(min).toFixed(2);
}
function hdS(min) {
  const v = hdn(min);
  return (v < 0 ? "-" : "") + Math.abs(v).toFixed(2);
}
function fmtAbs(v) {
  return v ? String(Math.round(v * 100) / 100).replace(".", ",") : "";
}
function wins(e) {
  /* bis zu 3 Zeitfenster pro Eintrag: von/bis, von2/bis2, von3/bis3 */
  const out = [];
  ["", "2", "3"].forEach(function (k) {
    const v = e["von" + k],
      bs = e["bis" + k];
    if (!v && !bs) return;
    let a = tmin(v),
      b = tmin(bs);
    if (e.nacht && a !== null && b !== null && b < a) b += 1440; /* Nachtschicht: «bis» liegt am nächsten Tag */
    const bad = !!((v && a === null) || (bs && b === null) || (a !== null && b !== null && b <= a));
    out.push({ a: a, b: b, bad: bad, ok: a !== null && b !== null && b > a });
  });
  return out;
}
function effs(rows) {
  /* Überschneidungen: jede Minute zählt nur einmal, und zwar für das kürzeste (genaueste) Zeitfenster */
  const R = rows.map(function (e) {
    return wins(e).filter(function (x) {
      return x.ok;
    });
  });
  let out = rows.map(function () {
      return { gross: 0, night: 0 };
    }),
    pts = [];
  R.forEach(function (l) {
    l.forEach(function (x) {
      pts.push(x.a, x.b);
    });
  });
  pts = pts
    .filter(function (v, i) {
      return pts.indexOf(v) === i;
    })
    .sort(function (u, v) {
      return u - v;
    });
  for (let i = 0; i + 1 < pts.length; i++) {
    var p = pts[i],
      q = pts[i + 1],
      best = -1,
      bl = 1e9;
    R.forEach(function (l, k) {
      l.forEach(function (x) {
        if (x.a <= p && x.b >= q && x.b - x.a < bl) {
          bl = x.b - x.a;
          best = k;
        }
      });
    });
    if (best >= 0) {
      out[best].gross += q - p;
      out[best].night += ovl(p, q, 0, 360) + ovl(p, q, 1200, 1440) + ovl(p, q, 1440, 1800) + ovl(p, q, 2640, 2880);
      out[best].n1 = (out[best].n1 || 0) + ovl(p, q, 0, 360) + ovl(p, q, 1440, 1800);
      out[best].n2 = (out[best].n2 || 0) + ovl(p, q, 1200, 1440) + ovl(p, q, 2640, 2880);
    }
  }
  return out;
}
function calcRow(e, ef) {
  let ws = wins(e),
    ok = ws.filter(function (x) {
      return x.ok;
    }),
    gross = 0,
    work = 0;
  const invalid = ws.some(function (x) {
    return x.bad;
  });
  const a = ok.length
      ? Math.min.apply(
          null,
          ok.map(function (x) {
            return x.a;
          })
        )
      : null,
    b = ok.length
      ? Math.max.apply(
          null,
          ok.map(function (x) {
            return x.b;
          })
        )
      : null;
  if (ok.length) {
    gross = ef
      ? ef.gross
      : ok.reduce(function (t, x) {
          return t + x.b - x.a;
        }, 0);
    work = Math.max(0, gross - num(e.pause));
  }
  const hin = num(e.hin),
    zur = num(e.zur);
  return {
    gross: gross,
    work: work,
    pause: num(e.pause),
    hin: hin,
    zur: zur,
    reise: hin + zur,
    abs: num(e.abs),
    invalid: invalid,
    hasTime: ok.length > 0 && !invalid,
    von: a,
    bis: b,
    wins: ok
  };
}
function rowTara(ds, c) {
  /* Reisezeit-Abzug gehört zur Baustelle, bei der die Reisezeit eingetragen ist (insgesamt höchstens der Tagesabzug) */
  return ds.reise > 0 ? Math.min(c.work, (ds.tara * c.reise) / ds.reise) : 0;
}
function dayStats(rows, dk) {
  const s = { gross: 0, work: 0, pause: 0, hin: 0, zur: 0, reise: 0, abs: 0 };
  const ef = effs(rows);
  rows.forEach(function (e, i) {
    const c = calcRow(e, ef[i]);
    s.gross += c.gross;
    s.work += c.work;
    s.pause += c.pause;
    s.hin += c.hin;
    s.zur += c.zur;
    s.reise += c.reise;
    s.abs += c.abs;
  });
  s.tara = Math.min(s.reise, taraFor(dk), s.work);
  s.net = s.work - s.tara;
  s.frei = typOf(rows) === "frei" ? Math.round(s.abs * 60) : 0;
  s.tot = s.net + s.frei; /* Frei / Üstd zählt als Tagestotal */
  return s;
}
function totals(days, mon) {
  /* mon: Montag der Woche (Datum oder "JJJJ-MM-TT"), nötig für den Reisezeitabzug nach Datum */
  const m0 = mon ? (typeof mon === "string" ? fromKey(mon) : mon) : null;
  const t = { gross: 0, work: 0, pause: 0, hin: 0, zur: 0, reise: 0, abs: 0, tara: 0, net: 0, frei: 0, tot: 0 };
  days.forEach(function (d, i) {
    const s = dayStats(d, m0 ? key(addDays(m0, i)) : "");
    Object.keys(t).forEach(function (k) {
      t[k] += s[k];
    });
  });
  return t;
}
function blank() {
  return {
    nr: "",
    obj: "",
    obj2: "",
    von: "",
    bis: "",
    von2: "",
    bis2: "",
    von3: "",
    bis3: "",
    pause: "",
    hin: "",
    zur: "",
    abs: "",
    nacht: ""
  };
}
function emptyWeek() {
  return DAYS.map(function () {
    return [blank()];
  });
}
function isEmptyEntry(e) {
  return !(e.nr || e.obj || e.von || e.bis || e.pause || e.hin || e.zur || e.abs);
}

/* ---------- QR-Code ---------- */
/* qrMatrix() steht jetzt in qr.js (gemeinsam mit station.html) */

/* ---------- Zustand ---------- */
var state = { week: key(mondayOf(new Date())), name: "", days: emptyWeek(), sp: {}, sig: { m: null, v: null } };
var index = {}; /* weekKey -> Gesamtminuten */
var pendingRun = null,
  dirty = false,
  saveTimer = null,
  sb = null,
  user = null,
  flushing = Promise.resolve(),
  syncBusy = false,
  syncErr = "",
  cloudOff = "";

function serialize() {
  const o = {};
  state.days.forEach(function (d, i) {
    o["d" + i] = d;
  });
  return o;
}
function deserialize(o) {
  const out = emptyWeek();
  if (o)
    DAYS.forEach(function (_, i) {
      const d = o["d" + i];
      if (Array.isArray(d) && d.length)
        out[i] = d.slice(0, MAXROWS).map(function (e) {
          return Object.assign(blank(), e);
        });
    });
  return out;
}
/* Badge-Ansicht (Link mit #w=…): alles nur im Arbeitsspeicher, nichts wird auf dem Gerät gespeichert oder vermischt */
var BADGE = (function () {
    const m = /^#w=([0-9a-f]{32})$/.exec(location.hash || "");
    return m ? m[1] : null;
  })(),
  MEMS = {},
  badgeReady = false,
  badgeInfo = null;
function lsGet(k) {
  if (BADGE) return Object.prototype.hasOwnProperty.call(MEMS, k) ? MEMS[k] : null;
  try {
    return localStorage.getItem(k);
  } catch (e) {
    return null;
  }
}
function lsSet(k, v) {
  if (BADGE) {
    MEMS[k] = String(v);
    return true;
  }
  try {
    localStorage.setItem(k, v);
    return true;
  } catch (e) {
    window.__lsFail = true;
    return false;
  }
}
/* Gespeicherten JSON-Wert lesen; fehlt er oder ist er beschädigt, kommt null zurück */
function lsJson(k) {
  const v = lsGet(k);
  if (!v) return null;
  try {
    return JSON.parse(v);
  } catch (e) {
    return null;
  }
}
/* Eintrag im Gerätespeicher löschen; ist der Speicher gesperrt, gibt es nichts zu löschen */
function lsDel(k) {
  try {
    localStorage.removeItem(k);
    return true;
  } catch (e) {
    return false;
  }
}
/* Element in den sichtbaren Bereich holen (reine Bedienhilfe) */
function zeigen(n, opt) {
  if (n && n.scrollIntoView) n.scrollIntoView(opt);
}
/* Blob-Adresse einer Vorschau freigeben */
function urlFrei(u) {
  if (u) URL.revokeObjectURL(u);
}
function setStatus(msg, cls) {
  const s = $("status");
  s.textContent = msg;
  s.className = "status" + (cls ? " " + cls : "");
}

/* ---------- Speichern: lokal zuerst, Cloud (Supabase) sobald angemeldet ---------- */
var WK = "wr2:w:",
  QK = "wr2:q";
function qGet() {
  try {
    return JSON.parse(lsGet(QK) || "[]");
  } catch (e) {
    return [];
  }
}
function qSet(a) {
  lsSet(QK, JSON.stringify(a));
}
function qAdd(wk) {
  const q = qGet();
  if (q.indexOf(wk) < 0) {
    q.push(wk);
    qSet(q);
  }
}
function qDrop(wk) {
  qSet(
    qGet().filter(function (x) {
      return x !== wk;
    })
  );
}
function localWeek(wk) {
  try {
    return JSON.parse(lsGet(WK + wk) || "null");
  } catch (e) {
    return null;
  }
}
function localKeys() {
  const a = [];
  if (BADGE) return a;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.indexOf(WK) === 0) a.push(k.slice(WK.length));
    }
  } catch (e) {
    /* Gerätespeicher gesperrt: keine Wochen auf dem Gerät */
  }
  return a;
}
function nowHM() {
  const d = new Date();
  return pad(d.getHours()) + ":" + pad(d.getMinutes());
}
