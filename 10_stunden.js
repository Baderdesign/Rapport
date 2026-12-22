"use strict";
/* Wochenrapport / Bader Design: Teil 10_stunden (Ladereihenfolge siehe index.html) */
/* ---------- Jahres- und Monatsübersicht (Test, nur Inhaber, nur eigene Stunden) ---------- */
var JY = "wr2:jahr:",
  ZS = "wr2:zs",
  JMON = ["Jan", "Feb", "Mrz", "Apr", "Mai", "Jun", "Jul", "Aug", "Sep", "Okt", "Nov", "Dez"];
var MNAME = [
    "Januar",
    "Februar",
    "März",
    "April",
    "Mai",
    "Juni",
    "Juli",
    "August",
    "September",
    "Oktober",
    "November",
    "Dezember"
  ],
  WDS = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
/* Gesetzliche Feiertage (bezahlt, Tagessoll = 0) für Zürich, Aargau, Zug und Obwalden; die übrigen 22 Kantone und
   die Regionen (Bezirke, Gemeinden) fügt 19_feiertage_ch.js dazu. Codes «MM-TT» oder «e±n» (Tage ab Ostersonntag),
   jedes Jahr neu berechnet. Zürich, Quelle zh.ch (Ruhetags- und Ladenöffnungsgesetz): 9 gesetzliche Feiertage;
   nicht gesetzlich und darum nicht enthalten: Berchtoldstag, Sechseläuten, Knabenschiessen, Fasnachtsmontag. */
var KANTONE = {
  ZH: {
    n: "Zürich",
    q: "zh.ch (Ruhetags- und Ladenöffnungsgesetz)",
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
    ],
    x: "Nicht gesetzlich und nicht enthalten: Berchtoldstag, Sechseläuten, Knabenschiessen."
  },
  AG: {
    n: "Aargau",
    q: "ag.ch (Merkblatt Feiertage, Regierungsrat)",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+39", "Auffahrt"],
      ["08-01", "Bundesfeier"],
      ["12-25", "Weihnachten"]
    ],
    x:
      "Im Aargau gelten diese 5 Tage überall. Berchtoldstag, Ostermontag, Pfingstmontag, Fronleichnam, " +
      "Stephanstag, Allerheiligen, Mariä Himmelfahrt und Mariä Empfängnis hängen von Bezirk und Gemeinde ab " +
      "und sind hier nicht enthalten. 1. Mai ist im Aargau kein gesetzlicher Feiertag."
  },
  ZG: {
    n: "Zug",
    q: "zg.ch (Amt für Wirtschaft und Arbeit)",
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
    ],
    x:
      "Berchtoldstag, Ostermontag, Pfingstmontag und Stephanstag sind in Zug feiertagsähnliche Tage. Ihre " +
      "Bezahlung steht im Arbeitsvertrag und ist hier nicht enthalten."
  },
  OW: {
    n: "Obwalden",
    q: "ow.ch (Ruhetagsgesetz, Staatskanzlei)",
    r: [
      ["01-01", "Neujahr"],
      ["e-2", "Karfreitag"],
      ["e+39", "Auffahrt"],
      ["e+60", "Fronleichnam"],
      ["08-01", "Bundesfeier"],
      ["08-15", "Mariä Himmelfahrt"],
      ["09-25", "Bruder-Klausen-Fest"],
      ["11-01", "Allerheiligen"],
      ["12-08", "Mariä Empfängnis"],
      ["12-25", "Weihnachten"]
    ],
    x:
      "Berchtoldstag, Ostermontag, Pfingstmontag und Stephanstag sind in Obwalden nicht gesetzlich und nicht " +
      "enthalten."
  }
};
function kanton() {
  let k = "";
  try {
    if (user && memberGet()) k = localStorage.getItem("wr2:fkt") || "";
    if (!KANTONE[k]) k = localStorage.getItem("wr2:kt") || "";
  } catch (e) {
    /* Gerätespeicher gesperrt: es gilt Zürich */
  }
  return KANTONE[k] ? k : "ZH";
}
function firmaKt() {
  return !!(user && memberGet());
}
function easterSunday(y) {
  /* Gauss/Meeus */
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    d = Math.floor(b / 4),
    e = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - d - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * e + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    mo = Math.floor((h + l - 7 * m + 114) / 31),
    dy = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, dy);
}
function feierList(y, kt) {
  return fchListe(y, kt || kanton()); /* alle Kantone und Regionen: 19_feiertage_ch.js */
}
var TAGSOLL = 480; /* 8.00 Std. pro Arbeitstag, wenn die Firma kein eigenes Tagessoll hat (20_tagessoll.js) */
/* Sechseläuten / Knabenschiessen sind im Kanton Zürich nicht gesetzlich;
   nur auf true setzen, wenn der Betrieb sie bezahlt */
var HALBTAGE = false;
function halbtag(dt) {
  if (!HALBTAGE)
    return ""; /* Sechseläuten: 3. Montag im April; Knabenschiessen: Montag nach dem 2. Sonntag im September */
  if (dt.getDay() !== 1) return "";
  const m = dt.getMonth(),
    d = dt.getDate();
  if (m === 3 && d >= 15 && d <= 21) return "Sechseläuten";
  if (m === 8 && d >= 9 && d <= 15) return "Knabenschiessen";
  return "";
}
function sollDay(dt, pct) {
  const w = dt.getDay();
  if (w < 1 || w > 5) return 0;
  return Math.round((tagSollAm(dt) * pct) / 100); /* Tagessoll der Firma: 20_tagessoll.js */
}
function absSoll(dt, pct) {
  return sollDay(dt, pct) - feierDay(dt, pct);
} /* Absenz-Anrechnung: Feiertag nicht doppelt */
function feierDay(dt, pct) {
  const w = dt.getDay();
  if (w < 1 || w > 5) return 0;
  const s = tagSollAm(dt);
  return feiertag(dt)
    ? Math.round((s * pct) / (fchHalb(dt) ? 200 : 100))
    : halbtag(dt)
      ? Math.round((s * pct) / 200)
      : 0;
}
function feiertag(dt) {
  const k = pad(dt.getMonth() + 1) + "-" + pad(dt.getDate()),
    l = feierList(dt.getFullYear());
  for (let i = 0; i < l.length; i++) if (l[i][0] === k) return l[i][1];
  return "";
}
function jahrLoad(y) {
  try {
    return JSON.parse(lsGet(JY + y) || "null") || {};
  } catch (e) {
    return {};
  }
}

/* ---------- Pensum (Anstellung in %): wird nur vom Büro / Admin festgelegt und liegt in der Cloud ---------- */
var pensRows = [],
  pensOk = false,
  pensImp = false;
function pensMail() {
  return String((user && user.email) || "").toLowerCase();
}
function pensOf(em) {
  return pensRows
    .filter(function (r) {
      return r.email === em;
    })
    .sort(function (a, b) {
      return a.ab < b.ab ? -1 : a.ab > b.ab ? 1 : 0;
    });
}
function pensAt(list, y, m) {
  if (!list.length) return 0;
  let k = y + "-" + pad(m + 1),
    v = list[0].pct;
  list.forEach(function (r) {
    if (r.ab <= k) v = r.pct;
  });
  return v;
}
function pensSrv() {
  return pensOk && pensOf(pensMail()).length > 0;
} /* eigenes Pensum liegt in der Cloud */
function localPens() {
  /* bisheriges Pensum von diesem Gerät als Liste «ab Monat» */
  let out = [],
    cur = 0,
    now = new Date().getFullYear();
  for (let y = 2024; y <= now + 1; y++) {
    const o = jahrLoad(y),
      b = rate(o.pct),
      ch = o.pcts || {};
    if (b > 0 && b <= 100 && b !== cur) {
      cur = b;
      out.push({ ab: y + "-01", pct: Math.round(b) });
    }
    for (let q = 0; q < 12; q++) {
      const v = rate(ch[q]);
      if (v > 0 && v <= 100 && v !== cur) {
        cur = v;
        var k = y + "-" + pad(q + 1),
          e = out.filter(function (x) {
            return x.ab === k;
          })[0];
        if (e) e.pct = Math.round(v);
        else out.push({ ab: k, pct: Math.round(v) });
      }
    }
  }
  return out;
}
async function pensLoad() {
  if (!sb || !user || !navigator.onLine || !memberGet()) return;
  try {
    const r = await sb.rpc("pensum_list");
    if (r.error) return;
    let d = r.data || [],
      me = pensMail();
    if (
      !pensImp &&
      me &&
      !d.some(function (x) {
        return String(x.email).toLowerCase() === me;
      })
    ) {
      /* einmalig: bisheriges Pensum von diesem Gerät übernehmen */
      pensImp = true;
      const ent = localPens();
      if (ent.length) {
        const ir = await sb.rpc("pensum_import", { p_eintraege: ent });
        if (!ir.error && ir.data) {
          const r2 = await sb.rpc("pensum_list");
          if (!r2.error) d = r2.data || [];
        }
      }
    }
    pensRows = d.map(function (x) {
      return { email: String(x.email).toLowerCase(), ab: x.ab, pct: +x.pct, quelle: x.quelle, von: x.gesetzt_von };
    });
    pensOk = true;
  } catch (e) {
    logFehler("10_stunden pensLoad", e);
  }
}
function monLoad(y, m) {
  try {
    return JSON.parse(lsGet("wr2:mon:" + y + "-" + pad(m + 1)) || "null") || {};
  } catch (e) {
    return {};
  }
}
function monSave(y, m, o) {
  lsSet("wr2:mon:" + y + "-" + pad(m + 1), JSON.stringify(o));
}
function zsGet() {
  const o = lsJson(ZS) || {};
  return { h: o.h || "45.00", r1: o.r1 || "25", r2: o.r2 || "100", r3: o.r3 || "100" };
}
function pmin(s) {
  /* Std.Min wie 72.00 oder -5.30 (auch über 24 Std.) */
  s = String(s == null ? "" : s)
    .trim()
    .replace(/,/g, ".");
  const neg = /^-/.test(s),
    x = /^[-+]?\s*(\d{1,4})(?:[.:](\d{1,2}))?$/.exec(s);
  if (!x) return 0;
  const mm = x[2] ? (x[2].length === 1 ? +x[2] * 10 : +x[2]) : 0;
  if (mm > 59) return 0;
  const v = +x[1] * 60 + mm;
  return neg ? -v : v;
}
function rate(s) {
  const v = parseFloat(String(s == null ? "" : s).replace(",", "."));
  return isFinite(v) && v >= 0 ? v : 0;
}
function hmS(min) {
  min = Math.round(min);
  return (min < 0 ? "-" : "") + hm(Math.abs(min));
}
function hmB(min) {
  return min ? hmS(min) : "";
}
function ovl(a, b, c, d) {
  return Math.max(0, Math.min(b, d) - Math.max(a, c));
}
function blankDay() {
  return {
    n1: 0,
    n2: 0,
    tag: 0,
    night: 0,
    reise: 0,
    tara: 0,
    net: 0,
    ferien: 0,
    krank: 0,
    unfall: 0,
    frei: 0,
    ft: 0,
    ab: 0,
    z1: 0,
    z2: 0,
    z3: 0,
    any: false
  };
}
function dayCalc(list, sollMin, dk) {
  let o = blankDay(),
    ds = dayStats(list, dk),
    typ = typOf(list),
    am = Math.round(ds.abs * 60);
  if (absDay(list) && typeof sollMin === "number")
    am = sollMin; /* GAV: Krank / Unfall / Ferien = Tagessoll, keine Minusstunden */
  if (absDay(list)) {
    if (am) {
      if (typ === "ferien") o.ferien = am;
      else if (typ === "unfall") o.unfall = am;
      else o.krank = am;
      o.any = true;
    }
    return o;
  }
  if (am) {
    o.frei = am;
    o.any = true;
  }
  let ef = effs(list),
    r1 = 0,
    r2 = 0;
  list.forEach(function (e, ei) {
    if (!calcRow(e, ef[ei]).hasTime) return;
    const N = ef[ei].night,
      D = ef[ei].gross - N,
      p = num(e.pause),
      pD = Math.min(p, D),
      pN = Math.min(Math.max(0, p - pD), N);
    o.tag += D - pD;
    o.night += N - pN;
    r1 += ef[ei].n1 || 0;
    r2 += ef[ei].n2 || 0;
  });
  if (o.night > 0 && r1 + r2 > 0) {
    o.n1 = Math.round((o.night * r1) / (r1 + r2));
    o.n2 = o.night - o.n1;
  }
  if (ds.work > 0) {
    o.any = true;
    o.reise = ds.reise;
    o.tara = ds.tara;
    o.net = ds.net;
    o.tag = Math.max(0, o.tag - ds.reise);
  }
  return o;
}
function jahrCalc(y) {
  const jc = {};
  let sv = jahrLoad(y),
    zs = zsGet();
  jc.D = [];
  let W = [],
    i,
    d;
  jc.pct = rate(sv.pct);
  if (jc.pct <= 0 || jc.pct > 100) jc.pct = 100;
  jc.pcts = [];
  jc.srv = pensSrv();
  jc.own = pensOf(pensMail());
  (function () {
    let cur = jc.pct,
      ch = sv.pcts || {};
    for (let q = 0; q < 12; q++) {
      const v = rate(ch[q]);
      if (v > 0 && v <= 100) cur = v;
      jc.pcts.push(jc.srv ? pensAt(jc.own, y, q) || cur : cur);
    }
  })();

  for (i = 0; i < 12; i++) {
    jc.D.push({});
    W.push({});
  }

  jc.fd = null; /* erster Tag mit Daten in der App: davor wird nichts gerechnet */
  localKeys().forEach(function (wk) {
    return jahrCalcWoche(y, jc, zs, W, wk);
  });
  const M = [];
  for (i = 0; i < 12; i++) {
    let mm = monLoad(y, i),
      soll = 0,
      fth = 0,
      dd = new Date(y, i, 1),
      last = new Date(y, i + 1, 0).getDate();
    while (dd.getMonth() === i) {
      const wd = dd.getDay();
      if (wd >= 1 && wd <= 5 && jc.fd && dd >= jc.fd) {
        fth += feierDay(dd, jc.pcts[i]);
        soll += sollDay(dd, jc.pcts[i]);
      }
      dd.setDate(dd.getDate() + 1);
    }
    fth = Math.round(fth);
    soll = Math.round(soll);
    for (d = 1; d <= last; d++) {
      let c = jc.D[i][d],
        f = pmin((mm.ft || {})[d]),
        a2 = pmin((mm.ab || {})[d]),
        z3 = pmin((mm.z3 || {})[d]);
      if (f || a2 || z3) {
        c = jahrCalcGd(jc, i, d);
        c.ft = f;
        c.ab = a2;
        c.z3 = z3;
        c.any = true;
      }
      if (c) c.z2 = Math.round((c.night * rate(zs.r2)) / 100);
    }
    var m = {
      soll: soll,
      fth: fth,
      n1: 0,
      n2: 0,
      tag: 0,
      night: 0,
      reise: 0,
      tara: 0,
      net: 0,
      ferien: 0,
      krank: 0,
      unfall: 0,
      frei: 0,
      ft: 0,
      ab: 0,
      z1: 0,
      z2: 0,
      z3: 0,
      data: false
    };
    Object.keys(jc.D[i]).forEach(function (k) {
      const c2 = jc.D[i][k];
      Object.keys(m).forEach(function (f2) {
        if (typeof c2[f2] === "number" && f2 !== "soll" && f2 !== "fth") m[f2] += c2[f2];
      });
      if (c2.any || c2.z1) m.data = true;
    });
    m.k1 = pmin(mm.k1);
    m.k2 = pmin(mm.k2);
    m.k3 = pmin(mm.k3);
    M.push(m);
  }
  return jahrCalcErgebnis(y, jc, sv, zs, W, M);
}

/* Eine gespeicherte Woche in die Monate einrechnen */
function jahrCalcWoche(y, jc, zs, W, wk) {
  const o = localWeek(wk);
  if (!o) return;
  let mon = fromKey(wk),
    days = deserialize(o.days),
    wt = 0;
  if (
    days.some(function (l) {
      return dayCalc(l).any;
    }) &&
    (!jc.fd || mon < jc.fd)
  )
    jc.fd = mon;
  days.forEach(function (list, di) {
    const dt = addDays(mon, di),
      c = dayCalc(list, absSoll(dt, jahrCalcPf(jc, y, dt)), key(dt));
    wt += c.net;
    if (dt.getFullYear() === y) {
      const t = jahrCalcGd(jc, dt.getMonth(), dt.getDate());
      Object.keys(c).forEach(function (k) {
        t[k] = c[k];
      });
    }
  });
  const over = wt - pmin(zs.h),
    fri = addDays(mon, 4);
  if (over > 0 && fri.getFullYear() === y)
    jahrCalcGd(jc, fri.getMonth(), fri.getDate()).z1 = Math.round((over * rate(zs.r1)) / 100);
  const seen = {};
  for (let k = 0; k < 7; k++) {
    const dt2 = addDays(mon, k);
    if (dt2.getFullYear() !== y) continue;
    const mi = dt2.getMonth();
    if (seen[mi]) continue;
    seen[mi] = 1;
    const sun = addDays(mon, 6),
      anchor = sun.getMonth() === mi && sun.getFullYear() === y ? sun.getDate() : new Date(y, mi + 1, 0).getDate();
    if (wt > 0) W[mi][anchor] = wt;
  }
}

/* Saldo, Ferien und Übertrag des Jahres */
function jahrCalcErgebnis(y, jc, sv, zs, W, M) {
  let first = -1,
    lastM = -1,
    kum = 0,
    yr = {
      soll: 0,
      tag: 0,
      night: 0,
      reise: 0,
      tara: 0,
      net: 0,
      ferien: 0,
      krank: 0,
      unfall: 0,
      frei: 0,
      ft: 0,
      ab: 0,
      z1: 0,
      z2: 0,
      z3: 0,
      tot: 0,
      k1: 0,
      k2: 0,
      k3: 0
    };
  M.forEach(function (m, k) {
    if (m.data) lastM = k;
  });
  if (jc.fd) first = jc.fd.getFullYear() === y ? jc.fd.getMonth() : jc.fd.getFullYear() < y ? 0 : -1;
  const svj = pmin(sv.sv),
    fv = pmin(sv.fv),
    fg = pmin(sv.fg);
  M.forEach(function (m, k) {
    m.tot = m.net + m.ferien + m.krank + m.unfall + m.frei + m.ft + m.fth + m.ab + m.z1 + m.z2 + m.z3;
    m.show = k >= first && k <= lastM;
    if (m.show) {
      m.diff = m.tot - m.soll;
      kum += m.diff;
      m.kum = kum;
    }
    m.saldo = m.show
      ? kum +
        svj -
        M.slice(0, k + 1).reduce(function (s, q) {
          return s + q.k1 + q.k2;
        }, 0)
      : 0;
    Object.keys(yr).forEach(function (f) {
      yr[f] += m[f] || 0;
    });
  });
  return {
    y: y,
    pct: jc.pct,
    pcts: jc.pcts,
    fd: jc.fd,
    M: M,
    D: jc.D,
    W: W,
    yr: yr,
    first: first,
    last: lastM,
    kum: kum,
    sv: svj,
    saldo: kum + svj - yr.k1 - yr.k2,
    fv: fv,
    fg: fg,
    fuebertrag: fv + fg - yr.ferien + yr.k3,
    zs: zs,
    saved: sv
  };
}

function jahrCalcPf(jc, y, dt) {
  return jc.srv
    ? pensAt(jc.own, dt.getFullYear(), dt.getMonth()) || jc.pct
    : dt.getFullYear() === y
      ? jc.pcts[dt.getMonth()]
      : jc.pct;
}

function jahrCalcGd(jc, m, dd) {
  return jc.D[m][dd] || (jc.D[m][dd] = blankDay());
}
function pctTxt(p) {
  return String(Math.round(p * 100) / 100).replace(".", ",") + "%";
}
function jahrRows(R) {
  function mv(f) {
    return R.M.map(function (m) {
      return hmB(m[f]);
    });
  }
  return [
    {
      l: "Anstellung %",
      v: R.pcts.map(pctTxt),
      j: R.pcts.every(function (x) {
        return x === R.pcts[0];
      })
        ? pctTxt(R.pcts[0])
        : "Ø " +
          pctTxt(
            R.pcts.reduce(function (a, b) {
              return a + b;
            }, 0) / 12
          )
    },
    {
      l: "Sollstunden gemäss GAV",
      v: R.M.map(function (m) {
        return m.soll ? hm(m.soll) : "";
      }),
      j: R.yr.soll ? hm(R.yr.soll) : ""
    },
    { l: "Tagarbeit 06.00–20.00", v: mv("tag"), j: hmB(R.yr.tag) },
    { l: "Nachtarbeit 20.00–06.00", v: mv("night"), j: hmB(R.yr.night) },
    { l: "Reisezeit (gesamt)", v: mv("reise"), j: hmB(R.yr.reise) },
    { l: "Reisezeitabzug", v: mv("tara"), j: hmB(R.yr.tara) },
    {
      l: "Total produktiv",
      v: R.M.map(function (m) {
        return m.net ? hmB(m.net) : "";
      }),
      j: hmB(R.yr.net),
      b: 1
    },
    { l: "Zuschlag Höchstarbeitszeit", v: mv("z1"), j: hmB(R.yr.z1) },
    {
      l: "Zuschlag Nacht/Sonn-/Feiertag",
      v: R.M.map(function (m) {
        return hmB(m.z2 + m.z3);
      }),
      j: hmB(R.yr.z2 + R.yr.z3)
    },
    {
      l: "Feiertage Art. 12.2 GAV (ft)",
      v: R.M.map(function (m) {
        return m.soll || m.fth ? hmB(m.fth) : "";
      }),
      j: R.yr.soll
        ? hmB(
            R.M.reduce(function (s2, q) {
              return s2 + (q.soll || q.fth ? q.fth : 0);
            }, 0)
          )
        : ""
    },
    { l: "Gutschrift von Hand", v: mv("ft"), j: hmB(R.yr.ft) },
    { l: "Ferien", v: mv("ferien"), j: hmB(R.yr.ferien) },
    { l: "Krankheit", v: mv("krank"), j: hmB(R.yr.krank) },
    { l: "Unfall", v: mv("unfall"), j: hmB(R.yr.unfall) },
    { l: "Frei / Überstunden", v: mv("frei"), j: hmB(R.yr.frei) },
    { l: "Weitere Absenzen", v: mv("ab"), j: hmB(R.yr.ab) },
    {
      l: "Total inkl. Zuschläge",
      v: R.M.map(function (m) {
        return m.show ? hmS(m.tot) : "";
      }),
      j: R.last >= 0 ? hmS(R.yr.tot) : "",
      b: 1
    },
    {
      l: "Stunden zu Soll",
      v: R.M.map(function (m) {
        return m.show ? hmS(m.diff) : "";
      }),
      j: R.last >= 0 ? hmS(R.kum) : "",
      b: 1
    },
    {
      l: "Stunden zu Soll kumuliert",
      v: R.M.map(function (m) {
        return m.show ? hmS(m.kum) : "";
      }),
      j: "",
      b: 1
    }
  ];
}

function buildJahrPdf(R, name, firma) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  pos.doc = new J({ orientation: "landscape", unit: "mm", format: "a4" });
  const BLUE = [221, 242, 255];
  pos.GREY = [242, 242, 242];
  pos.RED = [255, 0, 0];
  const ORG = [237, 125, 49];
  pos.BLK = [0, 0, 0];
  pos.mx = 8;
  pos.tw = 281;
  pos.cg = 34;
  let cl = 44;
  pos.cc = 8;
  pos.cj = 16;
  pos.cm = (pos.tw - pos.cg - cl - pos.cc - pos.cj) / 12;
  pos.x0 = pos.mx + pos.cg + cl + pos.cc;
  pos.rh = 3.8;
  pos.y = 8;

  pos.MM = R.M;
  const YR = R.yr;

  pos.doc.setLineWidth(0.3);
  pos.doc.rect(pos.mx, pos.y, pos.tw, 15);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(8.5);
  pos.doc.text("Arbeitszeitkontrolle für", pos.mx + 2, pos.y + 5);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(10.5);
  pos.doc.text(name || "", pos.mx + 2, pos.y + 11.5);
  pos.doc.setFontSize(14);
  pos.doc.text("Jahresübersicht " + R.y, pos.mx + 100, pos.y + 9.5);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(10.5);
  pos.doc.text(firma || "", pos.mx + pos.tw - 3, pos.y + 9.5, { align: "right" });
  pos.y += 15;
  const { yTop, any } = jahrPdfMonate(pos, BLUE, YR);
  jahrPdfStunden(R, pos, ORG, YR, any);
  jahrPdfSummen(R, pos, YR, any);
  jahrPdfFerien(R, pos, YR, yTop);
  jahrPdfUebertrag(R, pos);
  return pos.doc;
}

/* Kopfzeile mit den Monaten */
function jahrPdfMonate(pos, BLUE, YR) {
  /* Kopfzeile Monate */
  jahrPdfFill(pos, BLUE, pos.x0, pos.y, 12 * pos.cm, 5);
  pos.doc.setLineWidth(0.15);
  pos.doc.rect(pos.mx, pos.y, pos.tw, 5);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(8.5);
  pos.doc.text("Zusammenstellung", pos.mx + 1.5, pos.y + 3.8);
  for (pos.k = 0; pos.k < 12; pos.k++) {
    pos.doc.line(pos.x0 + pos.k * pos.cm, pos.y, pos.x0 + pos.k * pos.cm, pos.y + 5);
    pos.doc.setFont("helvetica", "normal");
    pos.doc.text(JMON[pos.k], pos.x0 + pos.k * pos.cm + pos.cm / 2, pos.y + 3.8, { align: "center" });
  }
  pos.doc.line(pos.x0 + 12 * pos.cm, pos.y, pos.x0 + 12 * pos.cm, pos.y + 5);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.text("Jahr", pos.x0 + 12 * pos.cm + pos.cj / 2, pos.y + 3.8, { align: "center" });
  pos.y += 5;
  const yTop = pos.y;

  const any = function (f) {
    return YR[f] ? hm(YR[f]) : "";
  };
  return { yTop, any };
}

/* Stunden und Abwesenheiten pro Monat */
function jahrPdfStunden(R, pos, ORG, YR, any) {
  const avg =
      R.pcts.reduce(function (a, b) {
        return a + b;
      }, 0) / 12,
    same = R.pcts.every(function (x) {
      return x === R.pcts[0];
    });
  jahrPdfRow(pos, "Anstellung %", "", "", R.pcts.map(pctTxt), same ? pctTxt(R.pcts[0]) : "Ø " + pctTxt(avg), { b: 1 });
  jahrPdfRow(
    pos,
    "Sollstunden gemäss GAV",
    "",
    "",
    pos.MM.map(function (m) {
      return m.soll ? hm(m.soll) : "";
    }),
    YR.soll ? hm(YR.soll) : "",
    { b: 1 }
  );
  jahrPdfRow(pos, "Produktive Stunden", "Tagarbeit 06.00 - 20.00 Uhr", "", jahrPdfMv(pos, "tag"), any("tag"));
  jahrPdfRow(pos, "", "Nachtarbeit 20.00 - 06.00 Uhr", "", jahrPdfMv(pos, "night"), any("night"));
  jahrPdfRow(pos, "", "Reisezeit (gesamt)", "", jahrPdfMv(pos, "reise"), any("reise"), { grey: 1 });
  jahrPdfRow(pos, "", "Reisezeitabzug", "", jahrPdfMv(pos, "tara"), any("tara"), { grey: 1 });
  jahrPdfRow(pos, "", "Total", "", jahrPdfMv(pos, "net"), any("net"), { b: 1 });
  jahrPdfRow(pos, "Zeitzuschläge", "aus Überschreitung Höchstarbeitszeit", "", jahrPdfMv(pos, "z1"), any("z1"));
  jahrPdfRow(
    pos,
    "",
    "aus Nacht-, Sonn-, Feiertagsarbeiten",
    "",
    jahrPdfMv(pos, "", function (m) {
      return m.z2 + m.z3 ? hm(m.z2 + m.z3) : "";
    }),
    YR.z2 + YR.z3 ? hm(YR.z2 + YR.z3) : ""
  );
  jahrPdfRow(pos, "Unproduktive Stunden", "", "", [], "", { b: 1 });
  const fthT = pos.MM.reduce(function (a, m) {
    return a + (m.soll || m.fth ? m.fth + m.ft : 0);
  }, 0);
  jahrPdfRow(
    pos,
    "",
    "Feiertage Art. 12.2 GAV",
    "ft",
    pos.MM.map(function (m) {
      return m.soll || m.fth || m.ft ? hmB(m.fth + m.ft) : "";
    }),
    hmB(fthT),
    { ind: 1 }
  );
  jahrPdfRow(pos, "", "Ferien Art. 12.1 GAV", "f", jahrPdfMv(pos, "ferien"), any("ferien"), { ind: 1 });
  jahrPdfRow(
    pos,
    "",
    "Ferien Guthabenkorrektur",
    "",
    jahrPdfMv(pos, "", function (m) {
      return hmB(m.k3);
    }),
    hmB(YR.k3),
    { ind: 2 }
  );
  jahrPdfRow(pos, "", "Absenzen, Kurzabsenzen Art. 11 GAV", "a", jahrPdfMv(pos, "ab"), any("ab"), { ind: 1 });
  jahrPdfRow(pos, "", "Krankheit Art. 13 GAV", "k", jahrPdfMv(pos, "krank"), any("krank"), { ind: 1 });
  jahrPdfRow(pos, "", "davon Karenz", ".", [], "", { ind: 2, col: ORG });
  jahrPdfRow(pos, "", "Unfall Art. 14 GAV", "u", jahrPdfMv(pos, "unfall"), any("unfall"), { ind: 1 });
  [
    ["Schwangerschaftsabsenzen Art. 15 GAV", "s"],
    ["Mutterschafts-/Vaterschaftsurlaub Art. 15 GAV", "e"],
    ["Militär-, Zivil- und Schutzdienst Art. 16 GAV", "m"],
    ["Kurzarbeit und Schlechtwetterausfälle", "ka"],
    ["betrieblich festgelegte Ausfälle", "ba"],
    ["Berufsschule", "bs"],
    ["Kurse", "ku"]
  ].forEach(function (q) {
    jahrPdfRow(pos, "", q[0], q[1], [], "", { ind: 1 });
  });
}

/* Summen und Saldo */
function jahrPdfSummen(R, pos, YR, any) {
  jahrPdfGap(pos, pos.rh);
  jahrPdfRow(pos, "Saldo Vorjahr", "Kompensation Vorjahr", "kv", [], "");
  jahrPdfRow(
    pos,
    "",
    "Auszahlung Vorjahr",
    "0",
    pos.MM.map(function (m, i) {
      return hmB(m.k1);
    }),
    hmB(YR.k1)
  );
  jahrPdfRow(pos, "", "nach Kompensation und Auszahlung", "", [], "", { grey: 1 });
  jahrPdfGap(pos, pos.rh);
  jahrPdfRow(pos, "Saldokontrolle laufendes Jahr", "Kompensation laufend", "kj", jahrPdfMv(pos, "frei"), any("frei"));
  jahrPdfRow(
    pos,
    "",
    "Auszahlung Überstunden",
    "",
    pos.MM.map(function (m) {
      return hmB(m.k2);
    }),
    hmB(YR.k2)
  );
  jahrPdfRow(pos, "Unbezahlte Absenzen", "Ferien unbezahlt", "fu", [], "", { b: 0 });
  jahrPdfRow(pos, "", "Fehlstunden (Kontrolle)", "fe", [], "");
  jahrPdfRow(
    pos,
    "Total inkl. Zeitzuschläge",
    "Stunden produktiv & unproduktiv",
    "",
    pos.MM.map(function (m) {
      return m.show ? hm(m.tot) : "";
    }),
    R.last >= 0 ? hm(YR.tot) : "",
    { b: 1, h: 4.6 }
  );
  jahrPdfRow(
    pos,
    "Vergleich",
    "Stunden zu Soll-Stunden (inkl. Vorjahresstunden)",
    "",
    pos.MM.map(function (m) {
      return m.show ? hmS(m.diff) : "";
    }),
    R.last >= 0 ? hmS(R.kum) : "",
    { neg: 1, h: 5.2 }
  );
  jahrPdfRow(
    pos,
    "",
    "Stunden zu Soll-Stunden (kumuliert)",
    "",
    pos.MM.map(function (m) {
      return m.show ? hmS(m.kum) : "";
    }),
    "",
    { neg: 1, h: 5.2 }
  );
}

/* Ferienkontrolle */
function jahrPdfFerien(R, pos, YR, yTop) {
  /* Ferienkontrolle */
  pos.doc.setLineWidth(0.1);
  pos.doc.rect(pos.mx, pos.y, pos.tw, 6.2);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(6.6);
  pos.doc.text("Ferienkontrolle", pos.mx + 1, pos.y + 4.2);
  pos.doc.text("Ferienguthaben Vorjahr", pos.mx + pos.cg + 1, pos.y + 4.2);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.text(hmS(R.fv), pos.x0 + pos.cm - 1.2, pos.y + 4.2, { align: "right" });
  pos.doc.setFont("helvetica", "bold");
  pos.doc.text("Ferienguthaben nach GAV", pos.x0 + pos.cm + 1, pos.y + 4.2);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.text(hm(R.fg), pos.x0 + 5 * pos.cm - 1.2, pos.y + 4.2, { align: "right" });
  pos.doc.setFont("helvetica", "bold");
  pos.doc.text("Ferienguthaben total", pos.x0 + 5 * pos.cm + 1, pos.y + 4.2);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.text(hmS(R.fv + R.fg), pos.x0 + 7.6 * pos.cm, pos.y + 4.2, { align: "right" });
  pos.doc.setFont("helvetica", "bold");
  pos.doc.text("Ferien bezogen", pos.x0 + 8 * pos.cm, pos.y + 4.2);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.text(hm(YR.ferien), pos.x0 + 10.4 * pos.cm, pos.y + 4.2, { align: "right" });
  pos.doc.setFont("helvetica", "bold");
  pos.doc.text("Ferien (Korrekturen)", pos.x0 + 10.6 * pos.cm, pos.y + 4.2);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.text(hmS(YR.k3), pos.x0 + 12 * pos.cm + pos.cj - 1.2, pos.y + 4.2, { align: "right" });
  pos.y += 6.2;
  pos.doc.setLineWidth(0.5);
  pos.doc.rect(pos.mx, yTop - 5, pos.tw, pos.y - yTop + 5);
}

/* Übertrag ins nächste Jahr */
function jahrPdfUebertrag(R, pos) {
  /* Übertrag */
  pos.y += 4;
  pos.doc.setLineWidth(0.3);
  pos.doc.line(pos.mx, pos.y - 1, pos.mx + pos.tw, pos.y - 1);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(9.5);
  pos.doc.text("Übertrag für das Jahr " + (R.y + 1), pos.mx + 115, pos.y + 5.2);
  jahrPdfFill(pos, pos.GREY, pos.mx + 161, pos.y, 38, 8);
  pos.doc.rect(pos.mx + 161, pos.y, 38, 8);
  pos.doc.text("Stundensaldo", pos.mx + 163, pos.y + 5.2);
  if (R.saldo < 0) jahrPdfInk(pos, pos.RED);
  pos.doc.text(hmS(R.saldo), pos.mx + 199 + 20, pos.y + 5.2, { align: "right" });
  jahrPdfInk(pos, pos.BLK);
  pos.doc.rect(pos.mx + 199, pos.y, 22, 8);
  jahrPdfFill(pos, pos.GREY, pos.mx + 223, pos.y, 34, 8);
  pos.doc.rect(pos.mx + 223, pos.y, 34, 8);
  pos.doc.text("Ferien Übertrag", pos.mx + 225, pos.y + 5.2);
  pos.doc.rect(pos.mx + 257, pos.y, 24, 8);
  pos.doc.text(hmS(R.fuebertrag), pos.mx + 279, pos.y + 5.2, { align: "right" });
  pos.y += 14;
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(7);
  pos.doc.text("Ich habe die Jahresabrechnung kontrolliert und auf ihre Richtigkeit geprüft", pos.mx, pos.y);
  pos.y += 8;
  pos.doc.setFontSize(8.5);
  pos.doc.text("Visum Mitarbeiter:in", pos.mx, pos.y);
  pos.doc.line(pos.mx + 34, pos.y, pos.mx + 100, pos.y);
  pos.doc.text("Visum vorgesetzte Stelle", pos.mx + 112, pos.y);
  pos.doc.line(pos.mx + 148, pos.y, pos.mx + 214, pos.y);
  pos.doc.text("Datum", pos.mx + 224, pos.y);
  pos.doc.line(pos.mx + 236, pos.y, pos.mx + pos.tw, pos.y);
  pos.doc.setFontSize(6);
  pos.doc.text(
    "Std.Min. Reisezeitabzug höchstens 25 Min./Tag (ab 1.4.2027: 20, ab 1.4.2028: 15). Zuschläge: " +
      R.zs.r1 +
      " % über " +
      R.zs.h +
      " Std./Woche, " +
      R.zs.r2 +
      " % Nachtarbeit (20–06 Uhr), " +
      R.zs.r3 +
      " % Sonn-/Feiertagsarbeit. Nicht geführte Zeilen bleiben leer.",
    pos.mx,
    pos.y + 5
  );
}

function jahrPdfInk(pos, c) {
  pos.doc.setTextColor(c[0], c[1], c[2]);
}

function jahrPdfFill(pos, c, x, yy, w, h) {
  pos.doc.setFillColor(c[0], c[1], c[2]);
  pos.doc.rect(x, yy, w, h, "F");
}

function jahrPdfMv(pos, f, fn) {
  return pos.MM.map(function (m, i) {
    return fn ? fn(m, i) : m[f] ? hm(m[f]) : "";
  });
}

function jahrPdfRow(pos, grp, lab, code, vals, jv, o) {
  o = o || {};
  const h = o.h || pos.rh;
  if (o.grey) {
    jahrPdfFill(pos, pos.GREY, pos.x0, pos.y, 12 * pos.cm, h);
  }
  pos.doc.setLineWidth(0.1);
  pos.doc.rect(pos.mx, pos.y, pos.tw, h);
  pos.doc.line(pos.x0 - pos.cc, pos.y, pos.x0 - pos.cc, pos.y + h);
  pos.doc.line(pos.x0, pos.y, pos.x0, pos.y + h);
  for (let q = 1; q <= 12; q++) pos.doc.line(pos.x0 + q * pos.cm, pos.y, pos.x0 + q * pos.cm, pos.y + h);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(6.6);
  if (grp) pos.doc.text(grp, pos.mx + 1, pos.y + h - 1.1);
  pos.doc.setFont("helvetica", o.b ? "bold" : "normal");
  pos.doc.setFontSize(6.4);
  if (o.col) jahrPdfInk(pos, o.col);
  pos.doc.text((o.ind ? "  " : "") + lab, pos.mx + pos.cg + 1, pos.y + h - 1.1);
  jahrPdfInk(pos, pos.BLK);
  if (code) {
    pos.doc.setFont("helvetica", "bold");
    pos.doc.text(code, pos.x0 - 1, pos.y + h - 1.1, { align: "right" });
  }
  pos.doc.setFontSize(6.4);
  vals.forEach(function (t, i) {
    if (t === "" || t == null) return;
    pos.doc.setFont("helvetica", o.b ? "bold" : "normal");
    if (o.neg && /^-/.test(t)) jahrPdfInk(pos, pos.RED);
    else if (o.col) jahrPdfInk(pos, o.col);
    pos.doc.text(t, pos.x0 + (i + 1) * pos.cm - 1.2, pos.y + h - 1.1, { align: "right" });
    jahrPdfInk(pos, pos.BLK);
  });
  if (jv !== "" && jv != null) {
    pos.doc.setFont("helvetica", "bold");
    if (o.neg && /^-/.test(jv)) jahrPdfInk(pos, pos.RED);
    pos.doc.text(jv, pos.x0 + 12 * pos.cm + pos.cj - 1.2, pos.y + h - 1.1, { align: "right" });
    jahrPdfInk(pos, pos.BLK);
  }
  pos.y += h;
}

function jahrPdfGap(pos, h, g) {
  if (g) jahrPdfFill(pos, pos.GREY, pos.x0, pos.y, 12 * pos.cm + pos.cj, h);
  pos.doc.setLineWidth(0.1);
  pos.doc.rect(pos.mx, pos.y, pos.tw, h);
  pos.y += h;
}
function monRows(R, m) {
  let last = new Date(R.y, m + 1, 0).getDate(),
    D = R.D[m],
    W = R.W[m],
    days = [],
    d;
  for (d = 1; d <= last; d++) days.push(d);
  function dv(f) {
    return days.map(function (dd) {
      const c = D[dd];
      return c && c[f] ? hmS(c[f]) : "";
    });
  }
  return {
    last: last,
    days: days,
    rows: [
      {
        l: "Sollstunden",
        v: days.map(function (dd) {
          const dt = new Date(R.y, m, dd),
            w = dt.getDay();
          return w >= 1 && w <= 5 && R.fd && dt >= R.fd && sollDay(dt, R.pcts[m]) ? hm(sollDay(dt, R.pcts[m])) : "";
        })
      },
      {
        l: "Feiertage ft (bezahlt)",
        v: days.map(function (dd) {
          const dt = new Date(R.y, m, dd),
            f = feierDay(dt, R.pcts[m]);
          return R.fd && dt >= R.fd && f ? hm(f) : "";
        }),
        title: days.map(function (dd) {
          const q = new Date(R.y, m, dd);
          return feiertag(q) || halbtag(q);
        })
      },
      { l: "Gutschrift von Hand (Std.)", key: "ft", man: 1 },
      { l: "Tagarbeit 06.00–20.00", v: dv("tag") },
      { l: "Nachtarbeit 20.00–06.00", v: dv("night") },
      { l: "Reisezeit (gesamt)", v: dv("reise") },
      {
        l:
          "Reisezeitabzug max. " +
          taraTxt(R.y + "-" + pad(m + 1) + "-01", R.y + "-" + pad(m + 1) + "-" + pad(last)) +
          "'",
        v: dv("tara")
      },
      {
        l: "Tagestotal inkl. Reisezeit",
        v: days.map(function (dd) {
          const c = D[dd];
          return c && c.net ? hmS(c.net) : "";
        }),
        b: 1
      },
      {
        l: "Wochentotal",
        v: days.map(function (dd) {
          return W[dd] ? hmS(W[dd]) : "";
        }),
        b: 1
      },
      { l: "Zuschlag " + R.zs.r1 + "% Höchstarbeitszeit", v: dv("z1") },
      { l: "Zuschlag " + R.zs.r2 + "% Nachtarbeit", v: dv("z2") },
      { l: "Zuschlag " + R.zs.r3 + "% Sonn-/Feiertag", key: "z3", man: 1 },
      { l: "Ferien", v: dv("ferien") },
      { l: "Krankheit", v: dv("krank") },
      { l: "Unfall", v: dv("unfall") },
      { l: "Frei / Überstunden", v: dv("frei") },
      { l: "Weitere Absenzen (Std.)", key: "ab", man: 1 }
    ]
  };
}
function buildMonatPdf(R, m, name, firma) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  pos.doc = new J({ orientation: "landscape", unit: "mm", format: "a4" });
  pos.GREY = [242, 242, 242];
  pos.DGREY = [217, 217, 217];
  pos.YEL = [255, 255, 153];
  pos.RED = [192, 0, 0];
  pos.BLK = [0, 0, 0];
  pos.mx = 8;
  pos.tw = 281;
  pos.cl = 42;
  pos.cs = 9;
  pos.nd = new Date(R.y, m + 1, 0).getDate();
  pos.cw = (pos.tw - pos.cl - pos.cs) / 31;
  pos.rh = 3.5;
  pos.y = 7;
  let mm = monLoad(R.y, m),
    M = R.M[m];
  pos.D = R.D[m];
  let W = R.W[m];
  pos.xd = pos.mx + pos.cl;
  pos.xs = pos.xd + 31 * pos.cw;

  monatPdfKopf(R, m, name, firma, pos, M);

  monatPdfKalender(R, m, pos);
  monatPdfStunden(R, m, pos, M, W);
  monatPdfZuschlaege(R, m, pos);
  monatPdfKorrekturen(R, m, pos, mm);
  monatPdfFuss(R, pos, mm);
  return pos.doc;
}

/* Kopf mit Firma, Person und Monat */
function monatPdfKopf(R, m, name, firma, pos, M) {
  /* Kopf */
  pos.doc.setLineWidth(0.3);
  pos.doc.rect(pos.mx, pos.y, pos.tw, 8);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(14);
  pos.doc.text("A r b e i t s z e i t k o n t r o l l e   " + R.y, pos.mx + 2, pos.y + 5.8);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(10);
  pos.doc.text(firma || "", pos.mx + pos.tw - 2, pos.y + 5.6, { align: "right" });
  pos.y += 9.5;
  const ib = [
    ["Mitarbeiter:in", name || "", ""],
    ["Anstellung %", String(Math.round(R.pcts[m] * 100) / 100), "im " + MNAME[m]],
    ["Saldo für das Jahr", String(R.y), M.show ? hmS(M.saldo) : ""]
  ];
  pos.doc.setLineWidth(0.2);
  ib.forEach(function (r, q) {
    const yy = pos.y + q * 4.6;
    pos.doc.rect(pos.mx, yy, 34, 4.6);
    pos.doc.rect(pos.mx + 34, yy, 56, 4.6);
    pos.doc.setFont("helvetica", "bolditalic");
    pos.doc.setFontSize(7.5);
    pos.doc.text(r[0], pos.mx + 1.2, yy + 3.3);
    pos.doc.setFontSize(8.5);
    pos.doc.text(r[1], pos.mx + 34 + (r[2] ? 14 : 28), yy + 3.3, { align: "center" });
    if (r[2]) {
      pos.doc.setFontSize(8);
      if (q === 2 && M.show && M.saldo < 0) monatPdfInk(pos, pos.RED);
      pos.doc.text(r[2], pos.mx + 34 + (q === 1 ? 42 : 42), yy + 3.3, { align: "center" });
      monatPdfInk(pos, pos.BLK);
    }
  });
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(17);
  pos.doc.text(MNAME[m], pos.mx + 96, pos.y + 6.5);
  pos.doc.setFont("helvetica", "bolditalic");
  pos.doc.setFontSize(7.5);
  pos.doc.text("Saldo Monat + / -", pos.mx + 96, pos.y + 12);
  monatPdfFill(pos, pos.YEL, pos.mx + 135, pos.y + 8.4, 15, 4.6);
  pos.doc.rect(pos.mx + 135, pos.y + 8.4, 15, 4.6);
  pos.doc.setFontSize(8);
  if (M.show && M.diff < 0) monatPdfInk(pos, pos.RED);
  pos.doc.text(M.show ? hmS(M.diff) : "", pos.mx + 149, pos.y + 11.8, { align: "right" });
  monatPdfInk(pos, pos.BLK);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(7);
  pos.doc.text("Gelb = Eingabefelder (die App füllt die Zeilen aus dem Wochenrapport)", pos.mx + 155, pos.y + 11.8);
  try {
    if (spMode() === "pauschal") {
      const pv = spPausch(spEmail(), R.y, m);
      pos.doc.setFont("helvetica", "bold");
      pos.doc.setFontSize(8.5);
      pos.doc.text("Spesenpauschale " + MNAME[m] + ": CHF " + spChf(pv), pos.mx + 155, pos.y + 5.6);
      pos.doc.setFont("helvetica", "normal");
      pos.doc.setFontSize(6.5);
      pos.doc.text("Zusätzliche Spesen (Parkplatz usw.) siehe Wochenrapport", pos.mx + 155, pos.y + 8.6);
    }
  } catch (e) {
    logFehler("10_stunden thick", e);
  }
  pos.y += 15;
}

/* Kalenderwoche, Tag, Wochentag */
function monatPdfKalender(R, m, pos) {
  /* KW / Tag / Wochentag */
  let kw = [],
    i2 = 1;
  while (i2 <= pos.nd) {
    const dt = new Date(R.y, m, i2),
      wd = (dt.getDay() + 6) % 7,
      span = Math.min(pos.nd - i2 + 1, 7 - wd);
    kw.push([i2, span, isoWeek(dt).w]);
    i2 += span;
  }
  monatPdfGrid(pos, 3.4);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(6);
  pos.doc.text("Kalenderwoche", pos.mx + 1.2, pos.y + 2.6);
  kw.forEach(function (q) {
    pos.doc.text(String(q[2]), pos.xd + (q[0] - 1) * pos.cw + pos.cw / 2, pos.y + 2.6, { align: "center" });
  });
  pos.y += 3.4;
  (function () {
    const h = 5;
    for (var i = 1; i <= pos.nd; i++) {
      var di = monatPdfDinfo(R, m, i);
      if (di.we) monatPdfFill(pos, pos.GREY, pos.xd + (i - 1) * pos.cw, pos.y, pos.cw, h);
    }
    monatPdfGrid(pos, h);
    pos.doc.setFont("helvetica", "bolditalic");
    pos.doc.setFontSize(8);
    pos.doc.text("Tag", pos.mx + 1.2, pos.y + 3.8);
    for (i = 1; i <= pos.nd; i++) {
      di = monatPdfDinfo(R, m, i);
      pos.doc.setFont("helvetica", "bold");
      pos.doc.setFontSize(8);
      if (di.red) monatPdfInk(pos, pos.RED);
      pos.doc.text(pad(i), pos.xd + (i - 0.5) * pos.cw, pos.y + 3.8, { align: "center" });
      monatPdfInk(pos, pos.BLK);
    }
    pos.y += h;
  })();
  (function () {
    const h = 3;
    for (var i = 1; i <= pos.nd; i++) {
      var di = monatPdfDinfo(R, m, i);
      if (di.we) monatPdfFill(pos, pos.GREY, pos.xd + (i - 1) * pos.cw, pos.y, pos.cw, h);
    }
    monatPdfGrid(pos, h);
    pos.doc.setFontSize(5.5);
    for (i = 1; i <= pos.nd; i++) {
      di = monatPdfDinfo(R, m, i);
      pos.doc.setFont("helvetica", "normal");
      if (di.red) monatPdfInk(pos, pos.RED);
      pos.doc.text(WDS[di.wd], pos.xd + (i - 0.5) * pos.cw, pos.y + 2.3, { align: "center" });
      monatPdfInk(pos, pos.BLK);
    }
    pos.y += h;
  })();
}

/* Stunden pro Tag */
function monatPdfStunden(R, m, pos, M, W) {
  const fdOk = function (dt) {
    return R.fd && dt >= R.fd;
  };
  monatPdfLine(
    pos,
    R,
    m,
    "Sollstunden",
    function (i) {
      const d2 = monatPdfDinfo(R, m, i);
      return d2.wd >= 1 && d2.wd <= 5 && fdOk(d2.dt) ? sollDay(d2.dt, R.pcts[m]) : 0;
    },
    { red: 1, sum: M.soll }
  );
  monatPdfLine(
    pos,
    R,
    m,
    "Feiertage",
    function (i) {
      const d2 = monatPdfDinfo(R, m, i);
      return fdOk(d2.dt) ? feierDay(d2.dt, R.pcts[m]) : 0;
    },
    { red: 1 }
  );
  monatPdfThick(pos, pos.y);
  monatPdfSec(pos, "Produktivstunden");

  monatPdfLine(pos, R, m, "00.00-06.00h", monatPdfDv(pos, "n1"), { yel: 1, lab: [236, 236, 218] });
  monatPdfLine(pos, R, m, "06.00-20.00h", monatPdfDv(pos, "tag"), { yel: 1, lab: [236, 236, 218] });
  monatPdfLine(pos, R, m, "20.00-24.00h", monatPdfDv(pos, "n2"), { yel: 1, lab: [236, 236, 218] });
  monatPdfLine(pos, R, m, "Tagestotal inkl. bezahlte Reisezeit", monatPdfDv(pos, "net"), {
    b: 1,
    top: 1,
    sum: M.net,
    lfs: 6.2
  });
  monatPdfLine(
    pos,
    R,
    m,
    "Wochentotal",
    function (i) {
      return W[i] || 0;
    },
    { b: 1, nosum: 1 }
  );
  monatPdfSec(
    pos,
    "Gutschriften und Zuschläge",
    "1) " +
      R.zs.r1 +
      "% Zeitzuschlag für Überschreitung Höchstarbeitszeit        2) " +
      R.zs.r2 +
      "% Zeitzuschlag für Nachtarbeit        3) " +
      R.zs.r3 +
      "% Zeitzuschlag für Sonn- und Feiertagsarbeit"
  );
  monatPdfLine(
    pos,
    R,
    m,
    'Gutschrift "ft"',
    function (i) {
      const d2 = monatPdfDinfo(R, m, i),
        c = pos.D[i];
      return (fdOk(d2.dt) ? feierDay(d2.dt, R.pcts[m]) : 0) + (c && c.ft ? c.ft : 0);
    },
    { red: 1 }
  );
}

/* Zuschläge */
function monatPdfZuschlaege(R, m, pos) {
  monatPdfLine(pos, R, m, "Zuschlag 1)", monatPdfDv(pos, "z1"));
  monatPdfLine(pos, R, m, "Zuschlag 2)", monatPdfDv(pos, "z2"));
  monatPdfLine(pos, R, m, "Zuschlag 3)", monatPdfDv(pos, "z3"), { yel: 1 });
  monatPdfSec(pos, "Unproduktive Stunden");
  monatPdfLine(pos, R, m, "Ferien", monatPdfDv(pos, "ferien"), { yel: 1 });
  monatPdfLine(pos, R, m, "Kompensation Vorjahr", null, { yel: 1 });
  monatPdfLine(pos, R, m, "Kompensation laufend", monatPdfDv(pos, "frei"), { yel: 1 });
  monatPdfLine(pos, R, m, "Absenzen, Kurzabsenzen", monatPdfDv(pos, "ab"), { yel: 1 });
  monatPdfLine(pos, R, m, "Krankheit", monatPdfDv(pos, "krank"), { yel: 1 });
  monatPdfLine(pos, R, m, "Unfall", monatPdfDv(pos, "unfall"), { yel: 1 });
  [
    "Schwangerschaftsabsenzen",
    "Mutterschafts-/ Vaterschaftsurlaub",
    "Militär-, Zivil- und Schutzdienst",
    "Berufsschule",
    "Kurse",
    "Kurzarbeit und Schlechtwetter",
    "betrieblich festgelegte Ausfälle",
    "Ferien unbezahlt",
    "Fehlstunden unbezahlt"
  ].forEach(function (l2) {
    monatPdfLine(pos, R, m, l2, null, { yel: 1 });
  });
  monatPdfLine(
    pos,
    R,
    m,
    "Unproduktive Std. Total",
    function (i) {
      const c = pos.D[i];
      return c ? (c.ferien || 0) + (c.frei || 0) + (c.ab || 0) + (c.krank || 0) + (c.unfall || 0) : 0;
    },
    { b: 1, top: 1 }
  );
}

/* Steuerung und Korrekturen */
function monatPdfKorrekturen(R, m, pos, mm) {
  monatPdfSec(pos, "Steuerung & Korrekturen", "Korrektur-Tage mit einem x markieren =>");
  monatPdfLine(pos, R, m, "Karenztag (Krankheit)", null, { yel: 1 });
  monatPdfLine(pos, R, m, "Tag ausschliessen", null, { yel: 1 });
  monatPdfThick(pos, pos.y);
  pos.y += 2.5;
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(6.8);
  pos.doc.text("manuelle Korrekturen", pos.mx + 0.5, pos.y + 3.2);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(6.4);
  [
    ["Ausbezahlte Stunden Vorjahressaldo", mm.k1, 40, 90],
    ["Ausbezahlte Stunden laufendes Jahr (Überstunden)", mm.k2, 112, 188],
    ["Gutschrift / Abzug Ferien", mm.k3, 210, 250]
  ].forEach(function (q, i) {
    const x1 = pos.mx + q[2];
    pos.doc.text(q[0], x1, pos.y + 3.2);
    const bx = pos.mx + q[3];
    monatPdfFill(pos, pos.YEL, bx, pos.y, 17, 4.4);
    pos.doc.rect(bx, pos.y, 17, 4.4);
    pos.doc.setFont("helvetica", "bold");
    pos.doc.text(q[1] ? String(q[1]) : "", bx + 16, pos.y + 3.2, { align: "right" });
    pos.doc.setFont("helvetica", "normal");
  });
}

/* Bemerkungen und Unterschriften */
function monatPdfFuss(R, pos, mm) {
  pos.y += 7;
  monatPdfFill(pos, pos.YEL, pos.mx + 42, pos.y, pos.tw - 42, 11);
  pos.doc.setLineWidth(0.2);
  pos.doc.rect(pos.mx, pos.y, pos.tw, 11);
  pos.doc.line(pos.mx + 42, pos.y, pos.mx + 42, pos.y + 11);
  pos.doc.setFontSize(6.4);
  pos.doc.text("Bemerkungen", pos.mx + 1, pos.y + 3.2);
  const bl = pos.doc.splitTextToSize(String(mm.bem || ""), pos.tw - 48);
  bl.slice(0, 3).forEach(function (t, i) {
    pos.doc.text(t, pos.mx + 44, pos.y + 3.4 + i * 3.4);
  });
  pos.y += 14;
  pos.doc.setFontSize(6.4);
  pos.doc.text("Ich habe die Monatsabrechnung kontrolliert und auf ihre Richtigkeit geprüft", pos.mx, pos.y);
  pos.y += 6;
  pos.doc.setFontSize(8);
  pos.doc.text("Visum Mitarbeiter:in", pos.mx, pos.y);
  pos.doc.line(pos.mx + 32, pos.y, pos.mx + 100, pos.y);
  pos.doc.text("Visum vorgesetzte Stelle", pos.mx + 112, pos.y);
  pos.doc.line(pos.mx + 148, pos.y, pos.mx + 214, pos.y);
  pos.doc.text("Datum", pos.mx + 224, pos.y);
  pos.doc.line(pos.mx + 236, pos.y, pos.mx + pos.tw, pos.y);
  pos.doc.setFontSize(5.8);
  pos.doc.text(
    "Std.Min. Zuschläge: " +
      R.zs.r1 +
      " % über " +
      R.zs.h +
      " Std./Woche, " +
      R.zs.r2 +
      " % Nachtarbeit (20–06 Uhr), " +
      R.zs.r3 +
      " % Sonn-/Feiertagsarbeit. Nicht geführte Zeilen (Unfall, Berufsschule, Kurse …) bleiben leer.",
    pos.mx,
    pos.y + 4
  );
}

function monatPdfDinfo(R, m, dd) {
  const dt = new Date(R.y, m, dd),
    w = dt.getDay();
  return { dt: dt, we: w === 0 || w === 6, red: w === 0 || !!feiertag(dt), wd: w };
}

function monatPdfFill(pos, c, x, yy, w, h) {
  pos.doc.setFillColor(c[0], c[1], c[2]);
  pos.doc.rect(x, yy, w, h, "F");
}

function monatPdfInk(pos, c) {
  pos.doc.setTextColor(c[0], c[1], c[2]);
}

function monatPdfThick(pos, yy) {
  pos.doc.setLineWidth(0.5);
  pos.doc.line(pos.mx, yy, pos.mx + pos.tw, yy);
}

/* Raster-Helfer */
function monatPdfGrid(pos, h) {
  pos.doc.setLineWidth(0.1);
  pos.doc.rect(pos.mx, pos.y, pos.tw, h);
  pos.doc.line(pos.xd, pos.y, pos.xd, pos.y + h);
  for (let q = 1; q <= 31; q++) pos.doc.line(pos.xd + q * pos.cw, pos.y, pos.xd + q * pos.cw, pos.y + h);
  pos.doc.line(pos.xs, pos.y, pos.xs, pos.y + h);
}

function monatPdfLine(pos, R, m, label, fn, o) {
  o = o || {};
  let h = o.h || pos.rh,
    i,
    tot = 0,
    has = false;
  if (o.top) monatPdfThick(pos, pos.y);
  for (i = 1; i <= pos.nd; i++) {
    const di = monatPdfDinfo(R, m, i),
      bg = di.we ? (o.yel ? pos.DGREY : pos.GREY) : o.yel ? pos.YEL : null;
    if (bg) monatPdfFill(pos, bg, pos.xd + (i - 1) * pos.cw, pos.y, pos.cw, h);
  }
  if (o.yel) monatPdfFill(pos, pos.YEL, pos.xs, pos.y, pos.cs, h);
  if (o.lab) monatPdfFill(pos, o.lab, pos.mx, pos.y, pos.cl, h);
  monatPdfGrid(pos, h);
  pos.doc.setFont("helvetica", o.b ? "bold" : "normal");
  pos.doc.setFontSize(o.lfs || 6.4);
  pos.doc.text(label, pos.mx + 1.2, pos.y + h - 1.0);
  for (i = 1; i <= pos.nd; i++) {
    const v = fn ? fn(i) : 0;
    if (v) {
      const di2 = monatPdfDinfo(R, m, i);
      has = true;
      tot += v;
      pos.doc.setFont("helvetica", o.b ? "bold" : "normal");
      pos.doc.setFontSize(o.fs || 5.6);
      if (o.red && di2.red) monatPdfInk(pos, pos.RED);
      pos.doc.text(hmS(v), pos.xd + i * pos.cw - 0.5, pos.y + h - 1.0, { align: "right" });
      monatPdfInk(pos, pos.BLK);
    }
  }
  if (has && !o.nosum) {
    pos.doc.setFont("helvetica", "bold");
    pos.doc.setFontSize(5.8);
    pos.doc.text(hmS(o.sum != null ? o.sum : tot), pos.xs + pos.cs - 0.6, pos.y + h - 1.0, { align: "right" });
  }
  pos.y += h;
}

function monatPdfSec(pos, label, note) {
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(8);
  pos.doc.text(label, pos.mx + 0.5, pos.y + 3.7);
  if (note) {
    pos.doc.setFont("helvetica", "normal");
    pos.doc.setFontSize(5.8);
    pos.doc.text(note, pos.mx + 52, pos.y + 3.7);
  }
  monatPdfThick(pos, pos.y + 4.5);
  pos.y += 4.8;
}

function monatPdfDv(pos, f) {
  return function (i) {
    const c = pos.D[i];
    return c && c[f] ? c[f] : 0;
  };
}
function closeJahr() {
  const o = $("jahr");
  if (o) o.remove();
  const q = $("monat");
  if (q) q.remove();
}
async function sharePdf(doc, fn, label, msg) {
  let blob = doc.output("blob"),
    file = null;
  try {
    file = new File([blob], fn, { type: "application/pdf" });
  } catch (e) {
    logFehler("10_stunden sharePdf", e);
  }
  if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try {
      await navigator.share({ files: [file], title: fn.replace(/\.pdf$/, "") });
      return true;
    } catch (e) {
      if (e && e.name === "AbortError") return false;
    }
  }
  showFallback(blob, doc, fn, file, label);
  return false;
}
/* Regie-Rapporte und Abnahmeprotokolle samt Fotos werden 14 Tage nach der letzten Änderung gelöscht (höchstens 1x pro
   Tag und Gerät) */
async function aufraeumen() {
  try {
    if (isDemo() || !sb || !user || !navigator.onLine) return;
    const t = dmy(new Date()),
      k = "wr2:aufr:" + (user.id || user.email || "");
    if (localStorage.getItem(k) === t) return;
    const r = await sb.rpc("aufraeumen_regie");
    if (!r.error) {
      localStorage.setItem(k, t);
      spSweep();
    }
  } catch (e) {
    logFehler("10_stunden aufraeumen", e);
  }
}
function tdStyle(b) {
  return (
    "padding:3px 4px;border:1px solid var(--line);text-align:right;white-space:nowrap;font-weight:" + (b ? 700 : 400)
  );
}
function openUebersicht() {
  closeJahr();
  const ex = $("uebers");
  if (ex) ex.remove();
  const mb = el("button", { type: "button", "class": "btn primary", text: "Monat (Arbeitszeitkontrolle)" }),
    jb = el("button", { type: "button", "class": "btn primary", text: "Jahr (Jahresübersicht)" });
  const cb = el("button", { type: "button", "class": "btn", text: "Abbrechen" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Übersicht wählen" }),
    el("p", { text: "Welche Übersicht möchtest du sehen?" }),
    el("div", { "class": "actions", style: "flex-direction:column;align-items:stretch" }, [mb, jb, cb])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "uebers", role: "dialog", "aria-modal": "true", "aria-label": "Übersicht wählen" },
    [sheet]
  );
  function shut() {
    ov.remove();
  }
  mb.addEventListener("click", function () {
    shut();
    openMonat();
  });
  jb.addEventListener("click", function () {
    shut();
    openJahr();
  });
  cb.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.body.appendChild(ov);
}

/* ---------- Gleitzeit-Auswertung pro Mitarbeiter (nur Administratoren) ---------- */
function gleitCalc(rows, y, mo) {
  let zs = zsGet(),
    end = new Date(y, mo + 1, 0),
    P = {},
    locP = null,
    meM = pensMail() || "ich";
  function pctF(p, dt) {
    /* Pensum der Person; fehlt es, wird mit 100 % gerechnet und die Person als «fehlt» markiert */
    let l = pensOf(p.em),
      v = pensAt(l, dt.getFullYear(), dt.getMonth());
    if (v) return v;
    if (p.em === meM && !pensSrv()) {
      locP =
        locP ||
        localPens().map(function (x) {
          return x;
        });
      v = pensAt(locP, dt.getFullYear(), dt.getMonth());
      if (v) return v;
      return 100;
    } /* eigenes Gerät ohne Cloud-Pensum */
    p.fehlt = true;
    return 100;
  }
  rows.forEach(function (r) {
    const em = String(r.email || "").toLowerCase(),
      d = r.data || {},
      p = P[em] || (P[em] = { em: em, name: "", D: {}, fd: null });
    if (String(d.name || "").trim()) p.name = String(d.name).trim();
    let mon = fromKey(r.week),
      days = deserialize(d.days),
      wt = 0;
    days.forEach(function (list, di) {
      const dt = addDays(mon, di),
        c = dayCalc(list, absSoll(dt, pctF(p, dt)), key(dt));
      wt += c.net;
      if (c.any && (!p.fd || dt < p.fd)) p.fd = dt;
      if (dt.getFullYear() === y && dt <= end) {
        c.z2 = Math.round((c.night * rate(zs.r2)) / 100);
        p.D[key(dt)] = c;
      }
    });
    const over = wt - pmin(zs.h),
      fri = addDays(mon, 4);
    if (over > 0 && fri.getFullYear() === y && fri <= end) {
      const k = key(fri);
      (p.D[k] || (p.D[k] = blankDay())).z1 = Math.round((over * rate(zs.r1)) / 100);
    }
  });
  return Object.keys(P)
    .map(function (em) {
      const p = P[em],
        o = {
          em: em,
          name: p.name,
          fehlt: false,
          pct: 0,
          work: 0,
          abs: 0,
          zus: 0,
          soll: 0,
          kum: 0,
          fth: 0,
          fer: 0,
          frj: 0,
          has: !!p.fd,
          D: p.D
        };
      if (!p.fd) return o;
      let dd = new Date(Math.max(p.fd.getTime(), new Date(y, 0, 1).getTime())),
        ksoll = 0,
        kist = 0,
        now0 = new Date(),
        t0 = new Date(now0.getFullYear(), now0.getMonth(), now0.getDate()),
        /* Überstunden nur wochenweise: gezählt wird bis und mit dem letzten Freitag einer abgeschlossenen Woche */
        tdy = addDays(t0, -((t0.getDay() + 2) % 7 || 7));
      o.lim = tdy;
      while (dd <= end && dd <= tdy) {
        let c = p.D[key(dd)],
          pc = pctF(p, dd),
          so = sollDay(dd, pc),
          ist = 0;
        if (c) ist = c.net + c.ferien + c.krank + c.unfall + c.frei + c.z1 + c.z2;
        ksoll += so;
        kist += ist + feierDay(dd, pc);
        if (dd.getMonth() === mo) {
          o.soll += so;
          o.fth += feierDay(dd, pc);
          o.pct = pc;
          if (c) {
            o.work += c.net;
            o.abs += c.ferien + c.krank + c.unfall + c.frei;
            o.zus += c.z1 + c.z2;
          }
        }
        if (c) {
          o.fer += c.ferien;
          o.frj += c.frei;
        }
        dd.setDate(dd.getDate() + 1);
      }
      o.fehlt = !!p.fehlt;
      o.ist = o.work + o.abs + o.zus + o.fth;
      o.saldo = o.ist - o.soll;
      o.kum = kist - ksoll;
      return o;
    })
    .sort(function (a, b) {
      return (a.name || a.em).localeCompare(b.name || b.em);
    });
}
function closeFeier() {
  const o = $("feier");
  if (o) o.remove();
}
/* ---------- Jahresabschluss (nur Admin): Archiv auf dem Gerät, Überträge ins neue Jahr, Aufräumen ---------- */
var AB_JSZIP = "lib/jszip-3.10.2/jszip.min.js";
function abName(t) {
  return (
    String(t == null ? "" : t)
      .replace(/[\\/:*?"<>|\r\n]+/g, "_")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 60) || "ohne_Name"
  );
}
function abB64(d) {
  d = String(d || "");
  const i = d.indexOf("base64,");
  return i >= 0 ? d.slice(i + 7) : d;
}
function abExt(mime, name) {
  const m = /\.([A-Za-z0-9]{2,5})$/.exec(String(name || ""));
  if (m) return "";
  return (
    { "application/pdf": ".pdf", "image/jpeg": ".jpg", "image/png": ".png" }[String(mime || "").toLowerCase()] || ""
  );
}
async function abData(yy) {
  const r = await sb.rpc("firma_wochen", {
    p_von: key(mondayOf(new Date(yy, 0, 1))),
    p_bis: key(new Date(yy, 11, 31))
  });
  if (r.error) throw new Error(sharedMsg(r.error));
  await pensLoad();
  const D = { y: yy, rows: r.data || [], tmpMail: {}, members: [], kx: {}, P: [], emps: [], tmps: [], warn: [] };
  try {
    const ml = await sb.rpc("members_list");
    if (ml.error) throw ml.error;
    D.members = Array.isArray(ml.data) ? ml.data : [];
    D.members.forEach(function (x) {
      if (x.rolle === "temporaer") D.tmpMail[String(x.email).toLowerCase()] = 1;
    });
  } catch (e) {
    logFehler("Jahresabschluss: members_list", e);
    D.warn.push("Mitarbeiterliste nicht gelesen");
  }
  try {
    const kr = await sb.rpc("konten_list", { p_jahr: yy });
    if (kr.error && !rpcFehlt(kr.error)) throw kr.error;
    if (Array.isArray(kr.data))
      kr.data.forEach(function (x) {
        D.kx[String(x.email).toLowerCase()] = x;
      });
  } catch (e) {
    logFehler("Jahresabschluss: konten_list", e);
    D.warn.push("Stundenkonten (Übertrag Vorjahr) nicht gelesen");
  }
  const emps = {},
    tmps = {};
  for (let mo = 0; mo < 12; mo++) {
    const all = gleitCalc(D.rows, yy, mo);
    D.P.push(all);
    all.forEach(function (o) {
      const tgt = D.tmpMail[o.em] ? tmps : emps;
      if (!tgt[o.em]) tgt[o.em] = { em: o.em, name: o.name || "" };
      if (o.name) tgt[o.em].name = o.name;
    });
  }
  function lst(m) {
    return Object.keys(m)
      .map(function (k) {
        return m[k];
      })
      .sort(function (a, b) {
        return String(a.name || a.em).localeCompare(String(b.name || b.em), "de");
      });
  }
  D.emps = lst(emps);
  D.tmps = lst(tmps);
  return D;
}
function abCarry(D) {
  /* Überstunden und Ferien am Jahresende pro Mitarbeiter (Temporäre haben keine Konten) */
  const dec = D.P[11] || [],
    by = {},
    ems = {},
    out = [];
  dec.forEach(function (o) {
    by[o.em] = o;
    if (!D.tmpMail[o.em]) ems[o.em] = 1;
  });
  Object.keys(D.kx).forEach(function (e) {
    if (!D.tmpMail[e]) ems[e] = 1;
  });
  Object.keys(ems)
    .sort()
    .forEach(function (em) {
      const o = by[em] || {},
        K = D.kx[em] || {},
        ue0 = pmin(K.ue_vorjahr),
        us0 = pmin(K.ue_start),
        fa = Math.round(rate(K.f_anspruch) * 480),
        fv0 = Math.round(rate(K.f_vortrag) * 480);
      const ue = Math.round(ue0 + us0 + (o.kum || 0) - (o.frj || 0)),
        rest = Math.max(0, fa + fv0 - (o.fer || 0));
      const tage = String(Math.round((rest / 480) * 100) / 100);
      out.push({
        em: em,
        name:
          o.name ||
          (
            D.emps.filter(function (x) {
              return x.em === em;
            })[0] || {}
          ).name ||
          "",
        ue: ue,
        tage: tage,
        fa: K.f_anspruch || ""
      });
    });
  return out;
}
async function abZip(D, say) {
  const zz = {};
  await expLoad(AB_JSZIP, function () {
    return window.JSZip;
  });
  let yy = D.y,
    z = new window.JSZip();
  zz.fehler = [];
  zz.crit = 0;
  let firma = (memberGet() || {}).firma || "";
  const von = yy + "-01-01",
    bis = yy + "-12-31";

  (D.warn || []).forEach(function (w) {
    abZipBad(zz, w, 1);
  });
  const J = {
    app: "wochenrapport",
    archiv: yy,
    erstellt: new Date().toISOString(),
    firma: firma,
    mitarbeiter: D.members,
    wochen: D.rows,
    konten: D.kx
  };
  say("Baustellen und Rapporte werden gelesen …");
  zz.sites = [];
  try {
    let sr = await sb.from("sites").select("nr,name,name2,hin,zur,farben");
    if (sr.error) sr = await sb.from("sites").select("nr,name,name2,hin,zur");
    if (sr.error) throw sr.error;
    zz.sites = sr.data || [];
  } catch (e) {
    abZipBad(zz, "Baustellenliste nicht gelesen", 1);
  }
  J.baustellen = zz.sites;
  try {
    const rr = await sb.rpc("firma_reports", { p_von: von, p_bis: bis });
    if (rr.error) throw rr.error;
    J.baustellenrapporte = rr.data || [];
  } catch (e) {
    abZipBad(zz, "Baustellenrapporte nicht gelesen", 1);
  }
  try {
    const sp = await sb.rpc("firma_spesen");
    if (!sp.error) J.spesen_einstellung = sp.data;
    else if (abZipLerr(sp.error)) abZipBad(zz, "Spesen-Einstellung nicht gelesen");
  } catch (e) {
    logFehler("Jahresabschluss: firma_spesen", e);
    abZipBad(zz, "Spesen-Einstellung nicht gelesen");
  }
  try {
    const kl = await sb.rpc("kalk_list");
    if (!kl.error) J.kalkulator = kl.data;
    else if (abZipLerr(kl.error)) abZipBad(zz, "Kalkulationen nicht gelesen", 1);
  } catch (e) {
    abZipBad(zz, "Kalkulationen nicht gelesen", 1);
  }
  try {
    const al = await sb.rpc("ausmass_list");
    if (!al.error) J.ausmass = al.data;
    else if (abZipLerr(al.error)) abZipBad(zz, "Ausmass nicht gelesen", 1);
  } catch (e) {
    abZipBad(zz, "Ausmass nicht gelesen", 1);
  }
  J.regie = [];
  J.stundenvorgaben = {};
  const nrs = zz.sites.map(function (x) {
    return String(x.nr);
  });
  zz.fileN = 0;
  await abZipBaustellen(say, zz, z, J, nrs);
  /* Rapport-Eingang des Jahres (gesendete Wochenrapporte als PDF);
     null = SQL «Jahresabschluss_SQL_2» fehlt, dann wird er auch nicht aufgeräumt */
  zz.eIds = null;
  await abZipEingang(say, zz, yy, z, J);
  await abZipStempel(say, zz, yy, z, von, bis, J);
  say("Excel wird erstellt …");
  await abZipGleitzeit(D, say, zz, yy, z, firma, von, bis);
  z.file("Sicherung_" + yy + ".json", JSON.stringify(J));
  const carry = abCarry(D);
  abZipLiesmich(zz, yy, z, firma, carry);
  say("ZIP-Datei wird gepackt …");
  const blob = await z.generateAsync(
    { type: "blob", compression: "DEFLATE", compressionOptions: { level: 3 } },
    function (m) {
      say("ZIP-Datei wird gepackt … " + Math.round(m.percent) + " %");
    }
  );
  return { blob: blob, fehler: zz.fehler, crit: zz.crit, files: zz.fileN, eIds: zz.eIds };
}

/* Pro Baustelle: Rapporte, Regie, Abnahmen, Fotos, Dateien */
async function abZipBaustellen(say, zz, z, J, nrs) {
  for (let i = 0; i < nrs.length; i++) {
    var nr = nrs[i],
      sn = abName(nr + " " + ((zz.sites[i] && zz.sites[i].name) || ""));
    say("Baustelle " + (i + 1) + " von " + nrs.length + ": " + nr + " …");
    try {
      const rg = await sb.rpc("regie_list", { p_site: nr });
      if (rg.error) throw rg.error;
      (rg.data || []).forEach(function (x) {
        J.regie.push({ site_nr: nr, nr: x.nr, data: x.data, updated: x.updated, autor: x.autor });
      });
    } catch (e) {
      abZipBad(zz, "Regie " + nr + " nicht gelesen", 1);
    }
    try {
      const so = await sb.rpc("soll_get", { p_site: nr });
      if (!so.error && so.data && so.data[0]) J.stundenvorgaben[nr] = so.data[0];
      else if (so.error && abZipLerr(so.error)) abZipBad(zz, "Stundenvorgabe Baustelle " + nr + " nicht gelesen");
    } catch (e) {
      logFehler("Jahresabschluss: soll_get " + nr, e);
      abZipBad(zz, "Stundenvorgabe Baustelle " + nr + " nicht gelesen");
    }
    try {
      const dl = await sb.rpc("dateien_list", { p_site: nr });
      if (dl.error && abZipLerr(dl.error)) abZipBad(zz, "Dateiliste " + nr + " nicht gelesen", 1);
      if (!dl.error && Array.isArray(dl.data))
        for (let q = 0; q < dl.data.length; q++) {
          const f = dl.data[q];
          try {
            const g = await dateiGet(f.id);
            const gd = Array.isArray(g.data) ? g.data[0] : g.data;
            if (g.error || !gd) throw 0;
            const nm = abName(gd.name || f.name || "Datei" + f.id);
            z.file("Dateien/" + sn + "/" + abName(f.ordner || "") + "/" + nm + abExt(gd.mime, nm), abB64(gd.data), {
              base64: true
            });
            zz.fileN++;
          } catch (e) {
            abZipBad(zz, "Datei " + (f.name || f.id) + " (" + nr + ") nicht gelesen", 1);
          }
        }
    } catch (e) {
      abZipBad(zz, "Dateien " + nr + " nicht gelesen");
    }
    try {
      const ofr = await offRpc("offerte_get", { p_site: nr });
      const od = ofr && !ofr.er && (Array.isArray(ofr.data) ? ofr.data[0] : ofr.data);
      if (od && Array.isArray(od.o_seiten))
        od.o_seiten.forEach(function (pg, k) {
          z.file("Offerten/" + sn + "/Offerte_Seite" + (k + 1) + ".jpg", abB64(pg), { base64: true });
          zz.fileN++;
        });
    } catch (e) {
      abZipBad(zz, "Offerte " + nr + " nicht gelesen");
    }
    for (let kk = 0; kk < 2; kk++) {
      const kd = ["rapport", "regie"][kk];
      try {
        const fl = await sb.rpc("foto_list_site", { p_kind: kd, p_site: nr });
        if (fl.error && abZipLerr(fl.error)) abZipBad(zz, "Fotoliste " + nr + " nicht gelesen", 1);
        if (!fl.error && Array.isArray(fl.data))
          for (let u = 0; u < fl.data.length; u++) {
            const x = fl.data[u];
            try {
              const gf = await fotoHole(x.id);
              const fd = Array.isArray(gf.data) ? gf.data[0] : gf.data;
              if (gf.error || !fd) throw 0;
              const pr = String(x.ref || "").split("|");
              z.file("Fotos/" + sn + "/" + kd + "/" + abName((pr[2] || "") + "_" + x.id) + ".jpg", abB64(fd.data), {
                base64: true
              });
              zz.fileN++;
            } catch (e) {
              abZipBad(zz, "Foto " + x.id + " (" + nr + ") nicht gelesen", 1);
            }
          }
      } catch (e) {
        abZipBad(zz, "Fotoliste " + nr + " nicht gelesen", 1);
      }
    }
  }
}

/* Rapport-Eingang mit PDF */
async function abZipEingang(say, zz, yy, z, J) {
  try {
    say("Rapport-Eingang wird gelesen …");
    const er = await sb.rpc("eingang_alt", { p_start: yy + 1 + "-01-01" });
    if (er.error) {
      if (abZipLerr(er.error)) abZipBad(zz, "Rapport-Eingang nicht gelesen: " + sharedMsg(er.error), 1);
    } else {
      let el0 = er.data || [],
        okIds = [];
      J.rapport_eingang = el0;
      let bm = {},
        bOk = true; /* Spesenbelege-PDFs (Zusatz-SQL «Spesen_SQL_1»); fehlt sie, gibt es keine zweiten PDFs */
      try {
        const br = await sb.rpc("rapport_belege_alt", { p_start: yy + 1 + "-01-01" });
        if (br.error) {
          if (abZipLerr(br.error)) {
            bOk = false;
            abZipBad(zz, "Spesenbelege-PDFs nicht gelesen: " + sharedMsg(br.error), 1);
          }
        } else
          (br.data || []).forEach(function (x) {
            if (x.path2) bm[x.id] = x.path2;
          });
      } catch (e) {
        bOk = false;
        abZipBad(zz, "Spesenbelege-PDFs nicht gelesen", 1);
      }
      for (let ei = 0; ei < el0.length; ei++) {
        const ex = el0[ei];
        say("Rapport-Eingang " + (ei + 1) + " von " + el0.length + " …");
        try {
          const dd = await spDownload(ex.path);
          if (dd.error) throw 0;
          const base =
            "Rapport-Eingang/" +
            abName(ex.name || ex.email) +
            "/" +
            String(ex.week) +
            "_v" +
            ex.version +
            "_" +
            abName(ex.status);
          let d2 = null;
          if (bm[ex.id]) {
            d2 = await spDownload(bm[ex.id]);
            if (d2.error) throw 0;
          }
          z.file(base + ".pdf", dd.blob);
          zz.fileN++;
          if (d2) {
            z.file(base + "_Spesenbelege.pdf", d2.blob);
            zz.fileN++;
          }
          okIds.push(ex.id);
        } catch (e) {
          abZipBad(zz, "Rapport-PDF " + (ex.name || ex.email) + " " + ex.week + " nicht gelesen", 1);
        }
      }
      if (!bOk) okIds = []; /* ohne gelesene Belege-Liste nichts löschen */
      if (okIds.length === el0.length) zz.eIds = okIds;
    }
  } catch (e) {
    abZipBad(zz, "Rapport-Eingang nicht gelesen", 1);
  }
}

/* Stempeldaten des Jahres als Tabelle */
async function abZipStempel(say, zz, yy, z, von, bis, J) {
  try {
    /* Stempeldaten (Badge, QR, Handy) des Jahres als Tabelle; kein SQL nötig, die Abfrage gibt es schon */
    say("Stempeldaten werden gelesen …");
    const sd = await sb.rpc("st_admin_tage", { p_d1: von, p_d2: bis });
    if (sd.error) {
      if (abZipLerr(sd.error)) abZipBad(zz, "Stempeldaten nicht gelesen: " + sharedMsg(sd.error), 1);
    } else {
      let sdr = sd.data || [],
        sk = null;
      J.stempel = sdr;
      try {
        const skr = await sb.rpc("st_admin_korr", { p_d1: von, p_d2: bis });
        if (!skr.error) {
          sk = skr.data || [];
          J.stempel_korrekturen = sk;
        } else if (abZipLerr(skr.error)) abZipBad(zz, "Korrektur-Protokoll der Stempelzeiten nicht gelesen", 1);
      } catch (e) {
        logFehler("Jahresabschluss: st_admin_korr", e);
        abZipBad(zz, "Korrektur-Protokoll der Stempelzeiten nicht gelesen", 1);
      }
      const zf = new Intl.DateTimeFormat("de-CH", {
        timeZone: "Europe/Zurich",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      });
      const hm = function (t) {
        return t ? zf.format(new Date(t)) : "";
      };
      const cs = function (v) {
        v = String(v == null ? "" : v);
        return /[;"\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      };
      const ln = [
        "Datum;Name;E-Mail;Baustelle Nr;Baustelle;Ein;Aus;Pausen;Pause manuell (Min);Korrektur;Wechsel " +
          "(Baustelle ab Uhrzeit)"
      ];
      sdr.forEach(function (t) {
        const ps = (t.pausen || [])
          .map(function (q) {
            return hm(q.von) + "-" + hm(q.bis);
          })
          .join(" | ");
        const sg = (t.segs || [])
          .map(function (q) {
            return hm(q.von) + " " + (q.nr || "") + (q.obj ? " " + q.obj : "");
          })
          .join(" | ");
        ln.push(
          [
            t.tag,
            t.name,
            t.chip_email,
            t.nr,
            t.obj,
            hm(t.ein),
            hm(t.aus),
            ps,
            t.pause_man == null ? "" : t.pause_man,
            t.korr,
            sg
          ]
            .map(cs)
            .join(";")
        );
      });
      z.file("Stempeldaten_" + yy + ".csv", "\ufeff" + ln.join("\r\n"));
      zz.fileN++;
      J.stempel_anzahl = sdr.length;
    }
  } catch (e) {
    abZipBad(zz, "Stempeldaten nicht gelesen", 1);
  }
}

/* Gleitzeit-Jahresübersicht als PDF und Tabelle */
async function abZipGleitzeit(D, say, zz, yy, z, firma, von, bis) {
  try {
    await expLoad(AB_JSZIP, function () {
      return window.JSZip;
    });
    const X = await expCollect(D.rows, von, bis, "*", true, true);
    const xb = await expXlsx(X);
    z.file("Auswertung_" + yy + ".xlsx", xb);
  } catch (e) {
    abZipBad(zz, "Excel nicht erstellt: " + ((e && e.message) || e), 1);
  }
  say("Stundenübersicht (PDF) wird erstellt …");
  try {
    const pd = buildGleitYearPdf({ y: yy, P: D.P, emps: D.emps, tmps: D.tmps, kx: D.kx }, firma, "");
    if (!pd) throw new Error("PDF-Bibliothek nicht geladen");
    if (pd.empty) abZipBad(zz, "Stundenübersicht: keine Daten für das Jahr");
    else z.file("Stundenuebersicht_" + yy + ".pdf", pd.output("arraybuffer"));
  } catch (e) {
    abZipBad(zz, "Stundenübersicht nicht erstellt: " + ((e && e.message) || e), 1);
  }
}

/* LIESMICH.txt im Archiv */
function abZipLiesmich(zz, yy, z, firma, carry) {
  z.file(
    "LIESMICH.txt",
    "Archiv Wochenrapport " +
      yy +
      " (" +
      firma +
      ")\r\nErstellt am " +
      dmy(new Date()) +
      "\r\n\r\n" +
      "Auswertung_" +
      yy +
      ".xlsx  Stunden pro Tag, Baustelle und Mitarbeiter, Spesen, Regie (zum Nachschauen in Excel)\r\n" +
      "Stundenuebersicht_" +
      yy +
      ".pdf  Jahresübersicht pro Mitarbeiter mit Überstunden und Ferien\r\n" +
      "Sicherung_" +
      yy +
      ".json  alle Rohdaten (Wochen, Baustellen, Rapporte, Regie, Konten); mit jedem Texteditor lesbar\r\n" +
      "Dateien, Offerten, Fotos  abgelegte Dateien, Offerten ohne Preise und Fotos pro Baustelle\r\n" +
      "Stempeldaten_" +
      yy +
      ".csv  alle Stempelzeiten (Badge, QR, Handy) mit Pausen und Baustellenwechsel, in Excel öffnen\r\n" +
      "Rapport-Eingang  die ans Büro gesendeten Wochenrapporte als PDF (alle Versionen), pro Mitarbeiter\r\n\r\n" +
      "Übertrag ins Jahr " +
      (yy + 1) +
      ":\r\n" +
      carry
        .map(function (c) {
          return " " + (c.name || c.em) + ": Überstunden " + hmS(c.ue) + " Std.Min, Ferien " + c.tage + " Tage";
        })
        .join("\r\n") +
      (zz.fehler.length ? "\r\n\r\nHinweise:\r\n- " + zz.fehler.join("\r\n- ") : "") +
      "\r\n"
  );
}

function abZipBad(zz, t, c) {
  zz.fehler.push(t);
  if (c) zz.crit++;
}

function abZipLerr(e) {
  return !!e && !/schema cache|could not find|does not exist/i.test(String(e.message || ""));
}
function abFallback(blob, fn, file) {
  /* ZIP zum Speichern anbieten (über dem Abschluss-Fenster) */
  showFallback(
    blob,
    {
      output: function () {
        return "";
      }
    },
    fn,
    file,
    "Archiv"
  );
  const so = $("sheet");
  if (!so) return;
  so.style.zIndex = "100";
  const ln = so.querySelector("a.btn.primary");
  if (ln) {
    ln.setAttribute("download", fn);
    ln.removeAttribute("target");
    ln.textContent = "Archiv speichern";
  }
  const pp = so.querySelector("p");
  if (pp)
    pp.textContent =
      "Tippe auf «Archiv speichern». Die ZIP-Datei landet im Ordner «Downloads» beziehungsweise unter «In " +
      "Dateien sichern». Am PC entpacken und ablegen. " +
      fn;
  Array.prototype.forEach.call(so.querySelectorAll("button"), function (bt) {
    if (/Vorschau/.test(bt.textContent)) bt.remove();
  });
}
function openAbschluss() {
  const ctx = {};
  const old = $("abschl");
  if (old) old.remove();
  const now = new Date(),
    yy0 = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  ctx.yi = el("input", {
    type: "number",
    inputmode: "numeric",
    min: "2020",
    max: "2100",
    value: String(yy0),
    "aria-label": "Jahr, das abgeschlossen wird"
  });
  const b1 = el("button", { type: "button", "class": "btn primary", text: "1. Archiv erstellen und sichern" }),
    b2 = el("button", { type: "button", "class": "btn", text: "2. Übertrag prüfen" });
  ctx.cf = el("input", {
    type: "text",
    autocomplete: "off",
    autocapitalize: "characters",
    placeholder: "ABSCHLIESSEN",
    "aria-label": "Zur Bestätigung ABSCHLIESSEN schreiben"
  });
  ctx.b3 = el("button", { type: "button", "class": "btn primary", text: "3. Jahr abschliessen" });
  const cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  ctx.msg = el("div", { "class": "status", role: "status" });
  ctx.tab = el("div", {});
  ctx.D = null;
  ctx.arch = false;
  ctx.archY = 0;
  ctx.archSig = "";
  ctx.archE = null;
  ctx.U = { u: {}, fehler: "" };
  ctx.sel = {}; /* laufende Baustellen: {Nr: true} */
  ctx.b3.disabled = true;

  ctx.cf.addEventListener("input", abschlussUpd.bind(null, ctx));
  ctx.yi.addEventListener("input", function () {
    ctx.arch = false;
    abschlussUpd(ctx);
  });

  b1.addEventListener("click", function () {
    return abschlussArchiv(ctx, b1);
  });
  b2.addEventListener("click", function () {
    return abschlussUebertrag(ctx, b2);
  });
  ctx.b3.addEventListener("click", function () {
    return abschlussAbschliessen(ctx, b1, b2);
  });
  const sheet = el("div", { "class": "sheet", style: "max-height:90vh;overflow:auto" }, [
    el("h2", { text: "Jahresabschluss" }),
    el("p", {
      text:
        "So beginnt das neue Jahr leer. Zuerst das Archiv des alten Jahres auf dem Gerät sichern, dann den " +
        "Übertrag prüfen, zuletzt abschliessen. Es bleiben nur Mitarbeiter, Überstunden und Ferien (als " +
        "Übertrag) sowie die Einstellungen. Alles andere (Baustellen, Stunden, Rapporte, Regie, Offerten, " +
        "Dateien, Fotos, gesendete Rapporte im Rapport-Eingang) wird entfernt. Die Stempeldaten kommen als " +
        "Tabelle ins Archiv, bleiben aber in der App stehen, ebenso das Pensum. Laufende Baustellen hakst " +
        "du nach dem Archiv an: Sie bleiben ganz erhalten, ihre Stunden gehen als Übertrag ins neue Jahr."
    }),
    el("label", {}, [el("span", { "class": "lbl", text: "Jahr, das abgeschlossen wird" }), ctx.yi]),
    el("div", { "class": "actions", style: "flex-direction:column;align-items:stretch;margin-top:8px" }, [b1, b2]),
    ctx.tab,
    el("label", { style: "margin-top:12px" }, [
      el("span", { "class": "lbl", text: "Zur Bestätigung ABSCHLIESSEN schreiben (nicht rückgängig zu machen)" }),
      ctx.cf
    ]),
    el("div", { "class": "actions", style: "flex-direction:column;align-items:stretch;margin-top:8px" }, [ctx.b3, cl]),
    ctx.msg
  ]);
  ctx.ov = el(
    "div",
    { "class": "overlay sites", id: "abschl", role: "dialog", "aria-modal": "true", "aria-label": "Jahresabschluss" },
    [sheet]
  );
  ctx.ov.style.zIndex = "60";

  cl.addEventListener("click", abschlussShut.bind(null, ctx));
  ctx.ov.addEventListener("click", function (e) {
    if (e.target === ctx.ov) abschlussShut(ctx);
  });
  document.body.appendChild(ctx.ov);
  jafFenster({
    ov: ctx.ov,
    yi: ctx.yi,
    b1,
    b2,
    b3: ctx.b3,
    cf: ctx.cf,
    tab: ctx.tab,
    msg: ctx.msg,
    sel: ctx.sel,
    say: abschlussSay.bind(null, ctx),
    load: abschlussLoad.bind(null, ctx),
    guard: abschlussGuard.bind(null, ctx)
  });
}

/* 1. Archiv erstellen und sichern */
async function abschlussArchiv(ctx, b1) {
  if (!abschlussGuard(ctx)) return;
  b1.disabled = true;
  ctx.arch = false;
  abschlussUpd(ctx);
  try {
    abschlussSay(ctx, "Daten werden geladen …");
    await abschlussLoad(ctx);
    const R = await abZip(ctx.D, function (t) {
      abschlussSay(ctx, t);
    });
    let fn = "Archiv_" + ctx.D.y + "_Wochenrapport.zip",
      file = null;
    try {
      file = new File([R.blob], fn, { type: "application/zip" });
    } catch (e) {
      logFehler("10_stunden b1 click", e);
    }
    let archOk = !R.crit,
      shared = true;
    if (R.crit) {
      abschlussSay(
        ctx,
        "Das Archiv ist unvollständig (" +
          R.fehler.slice(0, 3).join("; ") +
          "). Bitte nochmals versuchen, bevor du abschliesst.",
        "bad"
      );
    }
    if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({ files: [file], title: fn });
      } catch (e) {
        if (e && e.name === "AbortError") shared = false;
        else abFallback(R.blob, fn, file);
      }
    } else abFallback(R.blob, fn, file);
    if (archOk && shared) {
      ctx.arch = true;
      ctx.archY = ctx.D.y;
      ctx.archSig = abschlussAbSig(ctx.D);
      ctx.archE = R.eIds;
      abschlussSay(
        ctx,
        "Archiv fertig (" +
          Math.round((R.blob.size / 1024 / 1024) * 10) / 10 +
          " MB, " +
          R.files +
          " Dateien)" +
          (R.fehler.length
            ? ". Hinweis: " + R.fehler.length + " Datei(en) konnten nicht gelesen werden, siehe LIESMICH.txt im Archiv."
            : ".") +
          " Bitte jetzt am PC ablegen und kontrollieren.",
        "ok"
      );
    } else if (archOk) {
      abschlussSay(
        ctx,
        "Das Teilen wurde abgebrochen, das Archiv ist nicht gesichert. Bitte nochmals «1. Archiv erstellen» " +
          "tippen und die Datei speichern.",
        "bad"
      );
    }
    abschlussShowCarry(ctx);
  } catch (e) {
    abschlussSay(ctx, "Das Archiv konnte nicht erstellt werden: " + ((e && e.message) || e), "bad");
  } finally {
    b1.disabled = false;
    abschlussUpd(ctx);
  }
}

/* 2. Übertrag prüfen */
async function abschlussUebertrag(ctx, b2) {
  if (!abschlussGuard(ctx)) return;
  b2.disabled = true;
  try {
    abschlussSay(ctx, "Wird berechnet …");
    await abschlussLoad(ctx);
    abschlussShowCarry(ctx);
    if (ctx.arch && (ctx.D.y !== ctx.archY || abschlussAbSig(ctx.D) !== ctx.archSig)) {
      ctx.arch = false;
      abschlussSay(ctx, "Seit dem Archiv haben sich Daten geändert. Bitte das Archiv nochmals erstellen.", "bad");
    } else abschlussSay(ctx, "");
  } catch (e) {
    abschlussSay(ctx, (e && e.message) || String(e), "bad");
  } finally {
    b2.disabled = false;
    abschlussUpd(ctx);
  }
}

/* 3. Jahr abschliessen (nicht umkehrbar, mit Rückfrage) */
async function abschlussAbschliessen(ctx, b1, b2) {
  if (!abschlussGuard(ctx) || !ctx.D || !ctx.arch) return;
  if (ctx.cf.value.trim().toUpperCase() !== "ABSCHLIESSEN") return;
  if (Date.now() < new Date(ctx.D.y + "-12-20T00:00:00").getTime()) {
    abschlussSay(
      ctx,
      "Zu früh: Der Jahresabschluss ist erst ab dem 20. Dezember " +
        ctx.D.y +
        " möglich. Das Archiv kannst du schon jetzt erstellen.",
      "bad"
    );
    return;
  }
  ctx.b3.disabled = true;
  b1.disabled = true;
  b2.disabled = true;
  try {
    await abschlussLoad(ctx);
    if (ctx.D.y !== ctx.archY || abschlussAbSig(ctx.D) !== ctx.archSig) {
      ctx.arch = false;
      throw new Error(
        "Seit dem Archiv haben sich Daten geändert. Bitte das Archiv nochmals erstellen. Es wurde nichts gelöscht."
      );
    }
    const C = abCarry(ctx.D),
      ny = ctx.D.y + 1;
    if (ctx.archE && ctx.archE.length) {
      /* Rapport-Eingang: seit dem Archiv darf nichts Neues dazugekommen sein, sonst ginge es verloren */
      const er2 = await sb.rpc("eingang_alt", { p_start: ny + "-01-01" });
      if (er2.error)
        throw new Error("Rapport-Eingang nicht lesbar: " + sharedMsg(er2.error) + " Es wurde noch nichts gelöscht.");
      if (
        (er2.data || []).some(function (x) {
          return ctx.archE.indexOf(x.id) < 0;
        })
      ) {
        ctx.arch = false;
        throw new Error(
          "Seit dem Archiv sind neue Rapporte im Rapport-Eingang angekommen. Bitte das Archiv nochmals " +
            "erstellen. Es wurde nichts gelöscht."
        );
      }
    }
    for (let i = 0; i < C.length; i++) {
      abschlussSay(ctx, "Überträge werden gespeichert (" + (i + 1) + " von " + C.length + ") …");
      const kr = await sb.rpc("konten_set", {
        p_email: C[i].em,
        p_jahr: ny,
        p_ue: hmS(C[i].ue),
        p_fa: C[i].fa,
        p_fv: C[i].tage,
        p_us: ""
      });
      if (kr.error)
        throw new Error(
          "Übertrag für " +
            (C[i].name || C[i].em) +
            " nicht gespeichert: " +
            sharedMsg(kr.error) +
            " Es wurde noch nichts gelöscht."
        );
    }
    let weiter = [],
      stHint = "";
    if (Object.keys(ctx.sel).length) {
      abschlussSay(ctx, "Laufende Baustellen werden vorbereitet …");
      const st = await stPull(ctx.D.y + "-01-01", ctx.D.y + "-12-31");
      if (!st)
        stHint =
          " Die Stempelzeiten der Temporären konnten nicht gelesen werden; der Übertrag der Baustellen " +
          "enthält nur die Wochenrapporte.";
      weiter = uebPayload(ctx.D, st, ctx.sel);
    }
    abschlussSay(ctx, "Jahr wird abgeschlossen …");
    const ar = await sb.rpc("jahresabschluss2", {
      p_start: ny + "-01-01",
      p_confirm: "ABSCHLIESSEN",
      p_weiter: weiter
    });
    if (ar.error)
      throw new Error(
        rpcFehlt(ar.error)
          ? "In Supabase fehlt noch das SQL «8_Baustellen_SQL_1_Weiterfuehren». Die Überträge sind " +
            "gespeichert, gelöscht wurde nichts."
          : sharedMsg(ar.error)
      );
    const nW = (ar.data && ar.data.weiter) || 0;
    let eTxt = "";
    if (ctx.archE && ctx.archE.length) {
      /* gesendete Rapporte des alten Jahres samt PDF entfernen (sie liegen im Archiv) */
      try {
        const ea = await sb.rpc("eingang_abschluss", { p_start: ny + "-01-01", p_ids: ctx.archE });
        if (ea.error) throw ea.error;
        const eps = ea.data || [];
        for (let pi = 0; pi < eps.length; pi++) await spRemove(eps[pi]);
        eTxt = " Der Rapport-Eingang des alten Jahres (" + eps.length + " Rapporte) ist entfernt.";
      } catch (e) {
        eTxt = " Der Rapport-Eingang konnte nicht aufgeräumt werden (" + sharedMsg(e) + "). Er liegt im Archiv.";
      }
    } else if (ctx.archE === null)
      eTxt = " Der Rapport-Eingang blieb stehen, weil das SQL «Jahresabschluss_SQL_2» in Supabase noch fehlt.";
    try {
      await spSweep();
    } catch (e) {
      logFehler("10_stunden b3 click", e);
    }
    try {
      await pullAll();
    } catch (e) {
      logFehler("10_stunden b3 click", e);
    }
    ctx.arch = false;
    ctx.archE = null;
    ctx.tab.textContent = "";
    ctx.cf.value = "";
    abschlussSay(
      ctx,
      "Jahr " +
        ctx.D.y +
        " ist abgeschlossen. Die Überträge für " +
        ny +
        " sind gespeichert. Baustellen, Rapporte und Stunden " +
        ctx.D.y +
        " sind entfernt" +
        (nW ? ", ausser bei " + nW + " laufenden Baustellen (Stunden " + ctx.D.y + " als Übertrag gespeichert)" : "") +
        "; auf den Geräten verschwinden die alten Wochen beim nächsten Start der App." +
        eTxt +
        stHint +
        jafNeuText(ar.data),
      "ok"
    );
    toast("Jahr abgeschlossen ✓");
    jafCheck(true);
  } catch (e) {
    abschlussSay(ctx, (e && e.message) || String(e), "bad");
  } finally {
    b1.disabled = false;
    b2.disabled = false;
    abschlussUpd(ctx);
  }
}

function abschlussAbSig(d) {
  let t = JSON.stringify((d && d.rows) || []),
    h = 0,
    i;
  for (i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0;
  return t.length + ":" + h;
}

function abschlussSay(ctx, t, c) {
  ctx.msg.textContent = t;
  ctx.msg.className = "status" + (c ? " " + c : "");
}

function abschlussUpd(ctx) {
  ctx.b3.disabled = !(ctx.arch && ctx.D && ctx.cf.value.trim().toUpperCase() === "ABSCHLIESSEN");
}

function abschlussYr(ctx) {
  const v = parseInt(ctx.yi.value, 10);
  return v >= 2020 && v <= 2100 ? v : 0;
}

function abschlussGuard(ctx) {
  if (isDemo()) {
    abschlussSay(ctx, DEMO_MSG, "bad");
    return false;
  }
  if (!sb || !user || !navigator.onLine) {
    abschlussSay(ctx, "Dafür brauchst du Internet und die Anmeldung.", "bad");
    return false;
  }
  if (!abschlussYr(ctx)) {
    abschlussSay(ctx, "Bitte ein gültiges Jahr eingeben.", "bad");
    return false;
  }
  return true;
}

async function abschlussLoad(ctx) {
  try {
    await flush();
  } catch (e) {
    logFehler("10_stunden load", e);
  }
  ctx.D = await abData(abschlussYr(ctx));
  ctx.U = await uebListe();
  return ctx.D;
}

function abschlussShowCarry(ctx) {
  ctx.tab.textContent = "";
  const C = abCarry(ctx.D);
  ctx.tab.appendChild(
    el("div", { "class": "lbl", style: "margin-top:10px", text: "Übertrag ins Jahr " + (ctx.D.y + 1) })
  );
  if (!C.length) ctx.tab.appendChild(el("div", { "class": "status", text: "Keine Mitarbeiter mit Daten gefunden." }));
  C.forEach(function (c) {
    ctx.tab.appendChild(
      el("div", { "class": "srow stack", style: "font-variant-numeric:tabular-nums" }, [
        el("b", { text: c.name || c.em }),
        el("div", {
          "class": "status",
          text:
            "Überstunden " +
            hmS(c.ue) +
            " Std.Min · Ferien " +
            c.tage +
            " Tage" +
            (c.fa ? " · Anspruch bleibt " + c.fa + " Tage" : "")
        })
      ])
    );
  });
  ctx.tab.appendChild(
    el("div", {
      "class": "status",
      text:
        "Diese Werte werden als Konten " +
        (ctx.D.y + 1) +
        " gespeichert (bereits eingetragene Werte für dieses Jahr werden ersetzt). Den Ferienanspruch " +
        (ctx.D.y + 1) +
        " prüfst du danach unter «Stunden pro Mitarbeiter» → «Konten bearbeiten»."
    })
  );
  ctx.tab.appendChild(jafListe(ctx.D.y, ctx.D, ctx.U, ctx.sel));
}

function abschlussShut(ctx) {
  ctx.ov.remove();
}
function openLegal() {
  const old = $("legal");
  if (old) old.remove();
  const T = [
    [
      "Privater Testbetrieb",
      "«Wochenrapport» von Bader Design (David Bader, Stüdlerstrasse 23, 8913 Ottenbach, Tel. 079 889 89 " +
        "46, davidbader@gmx.ch) ist ein privater Test mit einem kleinen, persönlich eingeladenen " +
        "Personenkreis. Es gibt keinen Anspruch auf Verfügbarkeit, Richtigkeit, Support oder Weiterbetrieb. " +
        "Die Nutzung erfolgt auf eigenes Risiko. Die App kann jederzeit geändert, unterbrochen oder eingestellt werden."
    ],
    [
      "Berechnungen sind unverbindlich",
      "Stunden, Pausen, Reisezeiten, Überstunden, Saldi, Regie-Auswertungen und Kalkulationen sind " +
        "Hilfsmittel und nicht rechtsverbindlich. Massgebend sind die offiziellen Unterlagen des " +
        "Arbeitgebers. Bitte Eingaben prüfen, bevor ein Rapport oder PDF weitergegeben wird, und wichtige " +
        "Daten zusätzlich über «Sicherung» speichern."
    ],
    [
      "Haftung",
      "Der Anbieter haftet, soweit gesetzlich zulässig, nicht für Schäden aus der Nutzung oder Nichtnutzung " +
        "der App. Dazu zählen falsche oder fehlende Berechnungen, Datenverlust, Ausfälle, weitergegebene " +
        "Rapporte und PDFs, Ausfälle von Drittdiensten sowie indirekte Schäden. Vorbehalten bleiben Absicht " +
        "und grobe Fahrlässigkeit."
    ],
    [
      "Pflichten",
      "Zugangsdaten geheim halten, keine fremden Konten oder Daten nutzen, keine unnötigen Personendaten " +
        "Dritter erfassen. Der Zugang kann jederzeit gesperrt oder gelöscht werden. Es gilt Schweizer " +
        "Recht, Gerichtsstand Zürich."
    ],
    [
      "Datenschutz: welche Daten",
      "Konto (E-Mail, Name, Rolle, Passwort nur verschlüsselt), Arbeitszeiten, Absenzen, Baustellen, " +
        "Wochen- und Regie-Rapporte, Fotos und Belege, Unterschriften, Kalkulationen, Offerten ohne Preise " +
        "und Stundenvorgaben pro Baustelle sowie technische Angaben beim Aufruf (z. B. IP-Adresse). Keine " +
        "Werbung, kein Tracking, keine Standortdaten."
    ],
    [
      "Offerten und Stundenvorgaben",
      "Offerten werden als Foto oder PDF abgelegt. Die Preise werden zuvor auf dem eigenen Gerät abgedeckt; " +
        "das ist nicht rückgängig zu machen, die Preise gelangen nie auf den Server. Die Offerte darf nur " +
        "von Admin und Büro abgelegt oder gelöscht werden, alle Mitarbeitenden der Firma dürfen sie " +
        "ansehen. Die Stundenvorgabe (Summe, Anteil, Stundensatz, Stunden) ist nur für Admin und Büro " +
        "sichtbar. Es erfolgt keine Auswertung durch künstliche Intelligenz und keine Weitergabe an Dritte."
    ],
    [
      "Temporäre Personen",
      "Temporäre Personen melden sich mit Code und PIN an, eine E-Mail-Adresse ist nicht nötig. Gespeichert " +
        "werden Name, Code und die PIN nur verschlüsselt. Admin und Büro können den Zugang jederzeit " +
        "sperren; bereits erfasste Rapporte bleiben bestehen."
    ],
    [
      "Jahreswechsel",
      "Zum Jahresende sichert der Administrator die Daten des alten Jahres (Stunden, Baustellen, Rapporte, " +
        "Regie, Offerten, Dateien, Fotos, gesendete Rapporte im Rapport-Eingang) als Archiv auf seinem " +
        "Gerät. Danach werden sie aus der App entfernt. Nur Überstunden- und Ferienkonten werden ins neue " +
        "Jahr übertragen. Das Archiv liegt allein beim Administrator beziehungsweise Arbeitgeber; für " +
        "Auskunft oder Herausgabe genügt eine Mail an davidbader@gmx.ch."
    ],
    [
      "Kamera",
      "Die Kamera wird nur geöffnet, wenn Sie selbst auf «Foto» tippen, nie im Hintergrund. Alle " +
        "Hilfsbibliotheken und Schriften liefert die App selbst aus; dafür werden keine Daten an weitere " +
        "Anbieter übertragen."
    ],
    [
      "Wer die Daten sieht",
      "Sie sehen Ihre eigenen Daten. Büro, Admin und Inhaber sehen je nach Rolle die Daten der " +
        "Mitarbeitenden ihrer Firma. Der Anbieter hat als Entwickler und Betreiber technisch Zugriff auf " +
        "alle Daten. Er nutzt ihn nur für Betrieb, Support und Fehlerbehebung und gibt die Daten nicht " +
        "weiter. Rapporte und PDFs geben Sie selbst weiter."
    ],
    [
      "Dienstleister",
      "Supabase (Datenbank und Anmeldung, Standort Zürich), GitHub Pages (Bereitstellung der App). Dabei " +
        "können Daten ins Ausland gelangen. Die Datenbank wird nachts automatisch gesichert. Die " +
        "Sicherungen liegen in einem privaten Speicher bei GitHub und werden nach 30 Tagen gelöscht, eine " +
        "gelöschte Person kann deshalb noch bis zu 30 Tage darin enthalten sein. Auf Ihrem Gerät speichert " +
        "die App Einträge und einen Zwischenspeicher, damit sie auch ohne Empfang startet."
    ],
    [
      "Ihre Rechte",
      "Auskunft, Berichtigung, Löschung und Herausgabe Ihrer Daten sowie Widerruf einer Einwilligung: Mail " +
        "an davidbader@gmx.ch. Beschwerde ist beim Eidg. Datenschutz- und Öffentlichkeitsbeauftragten " +
        "(EDÖB) möglich. Bei Ende des Tests oder auf Verlangen werden die Daten gelöscht, soweit keine " +
        "Aufbewahrungspflicht des Arbeitgebers besteht."
    ]
  ];
  const kids = [el("h2", { text: "Nutzung & Datenschutz" })];
  T.forEach(function (t) {
    kids.push(el("h3", { text: t[0], style: "margin:14px 0 4px;font-size:15px" }));
    kids.push(el("p", { text: t[1], style: "margin:0;font-size:14px;line-height:1.5" }));
  });
  kids.push(el("p", { text: "Stand: 2. November 2026", style: "margin:14px 0 0;font-size:12px;color:var(--muted)" }));
  const cl = el("button", { type: "button", "class": "btn primary", text: "Schliessen" });
  kids.push(el("div", { "class": "actions", style: "margin-top:14px" }, [cl]));
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "legal",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Nutzung und Datenschutz"
    },
    [el("div", { "class": "sheet", style: "max-height:88vh;overflow:auto" }, kids)]
  );
  ov.style.zIndex = "100001";
  function shut() {
    ov.remove();
  }
  cl.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.body.appendChild(ov);
}
window.__openLegal = openLegal;
function openFeiertage(y) {
  closeFeier();
  y = y || new Date().getFullYear();
  const WD = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
  const list = el("div", { "class": "slist", role: "list" }),
    foot = el("div", { "class": "status" }),
    h = el("h2", { text: "" });
  const pv = el("button", { type: "button", "class": "btn", text: "‹ " + (y - 1) }),
    nx = el("button", { type: "button", "class": "btn", text: y + 1 + " ›" }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const ktSel = el("select", { "aria-label": "Kanton" });
  Object.keys(KANTONE).forEach(function (k) {
    const o = el("option", { value: k, text: KANTONE[k].n });
    if (k === kanton()) o.selected = true;
    ktSel.appendChild(o);
  });
  if (firmaKt() && !isAdmin()) ktSel.disabled = true;
  ktSel.addEventListener("change", async function () {
    const v = ktSel.value;
    if (firmaKt()) {
      try {
        const r = await sb.rpc("firma_kanton_set", { p_kanton: v });
        if (r.error) {
          ktInfo.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message))
            ? "In Supabase fehlt noch das Zusatz-SQL «Kanton». Die Wahl gilt vorerst nur auf diesem Gerät."
            : sharedMsg(r.error);
        } else {
          lsSet("wr2:fkt", v);
        }
      } catch (e) {
        logFehler("10_stunden ktSel change", e);
      }
    }
    try {
      localStorage.setItem("wr2:kt", v);
    } catch (e) {
      /* Gerätespeicher gesperrt: der bisherige Kanton bleibt */
    }
    await fchRegionWeg(); /* Region gehört zum alten Kanton */
    openFeiertage(y);
  });
  var ktInfo = el("small", {
    text:
      (firmaKt()
        ? isAdmin()
          ? "Sitz der Firma. Die Wahl gilt für alle Mitarbeiter. "
          : "Sitz der Firma, vom Administrator eingestellt. "
        : "") +
      "Quelle: " +
      KANTONE[kanton()].q +
      ". " +
      KANTONE[kanton()].x
  });
  const sheet = el("div", { "class": "sheet bil" }, [
    h,
    el("p", {
      text:
        "Gesetzliche Feiertage. Sie sind bezahlt und werden im Soll nicht verlangt. Fällt ein Feiertag auf " +
        "Samstag oder Sonntag, gibt es keinen Ausgleich."
    }),
    ktSel,
    ktInfo,
    fchFeld(y),
    tsFeld(y),
    list,
    foot,
    el("div", { "class": "actions" }, [pv, nx, cl])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "feier", role: "dialog", "aria-modal": "true", "aria-label": "Feiertage" },
    [sheet]
  );
  let n = 0,
    KT = kanton();
  h.textContent = "Feiertage Kanton " + KANTONE[KT].n + " " + y;
  feierList(y).forEach(function (f) {
    const p = f[0].split("-"),
      dt = new Date(y, +p[0] - 1, +p[1]),
      we = dt.getDay() === 0 || dt.getDay() === 6;
    if (!we) n++;
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: pad(dt.getDate()) + "." + pad(dt.getMonth() + 1) + "." + y + "  " + f[1] }));
    const zu = we ? " · fällt aufs Wochenende" : f[2] === "h" ? " · halber Tag, ab Mittag" : " · bezahlt, Soll 0";
    t.appendChild(el("small", { text: WD[dt.getDay()] + zu }));
    list.appendChild(
      el("div", { "class": "srow", role: "listitem" }, [t, el("div", { "class": "h", text: fchStd(dt, f) })])
    );
  });
  foot.textContent = n + " Feiertage unter der Woche, " + feierList(y).length + " gesetzliche insgesamt.";
  pv.addEventListener("click", function () {
    openFeiertage(y - 1);
  });
  nx.addEventListener("click", function () {
    openFeiertage(y + 1);
  });
  cl.addEventListener("click", closeFeier);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeFeier();
  });
  document.body.appendChild(ov);
}

function pensInfo(y, mo) {
  /* Mitarbeiter: Pensum nur ansehen */
  let l = pensOf(pensMail()),
    v = pensAt(l, y, mo),
    sel = "";
  l.forEach(function (r) {
    if (r.ab <= y + "-" + pad(mo + 1)) sel = r.ab;
  });
  const t = el(
    "div",
    {
      style: "padding:10px 12px;border:1px solid var(--line);border-radius:10px;background:var(--surface);opacity:.85"
    },
    [
      el("span", { "class": "lbl", text: "Anstellung in %" }),
      el("div", { style: "font-weight:700;font-size:1.1em", text: v + " %" }),
      el("small", {
        text:
          "Vom Büro festgelegt" +
          (sel ? " (seit " + MNAME[+sel.slice(5) - 1] + " " + sel.slice(0, 4) + ")" : "") +
          ". Nur das Büro kann es ändern."
      })
    ]
  );
  return t;
}
function closePensum() {
  const o = $("pensum");
  if (o) o.remove();
}
async function openPensum(pre) {
  /* Büro / Admin: Pensum pro Mitarbeiter festlegen */
  closePensum();
  if (!isStaff()) return;
  const msg = el("div", { "class": "status", role: "status" }),
    sel = el("select", { "aria-label": "Mitarbeiter" }),
    list = el("div", { "class": "slist", role: "list" }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const mi = el("input", { type: "month", "aria-label": "Gilt ab Monat" }),
    pi = el("input", {
      type: "text",
      inputmode: "numeric",
      autocomplete: "off",
      placeholder: "z. B. 80",
      "aria-label": "Pensum in Prozent"
    }),
    sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" });
  const now = new Date();
  mi.value = now.getFullYear() + "-" + pad(now.getMonth() + 1);
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Pensum festlegen" }),
    el("p", {
      text:
        "Anstellung in % pro Mitarbeiter, mit «gilt ab Monat». Sie bleibt gültig, bis du sie änderst. Gilt " +
        "für Sollstunden, bezahlte Feiertage und Absenzen. Der Mitarbeiter sieht sein Pensum nur."
    }),
    sel,
    list,
    el("div", { "class": "lbl", text: "Neu / ändern" }),
    el("label", {}, [el("span", { "class": "lbl", text: "Gilt ab Monat" }), mi]),
    el("label", {}, [el("span", { "class": "lbl", text: "Pensum in %" }), pi]),
    msg,
    el("div", { "class": "actions" }, [sv, cl])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "pensum", role: "dialog", "aria-modal": "true", "aria-label": "Pensum festlegen" },
    [sheet]
  );
  ov.style.zIndex = "60";
  const say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  cl.addEventListener("click", closePensum);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closePensum();
  });
  document.body.appendChild(ov);
  say("Einen Moment …");
  const names = {};
  try {
    const ml = await sb.rpc("members_list");
    if (!ml.error && Array.isArray(ml.data))
      ml.data.forEach(function (x) {
        if (x.rolle !== "temporaer") names[String(x.email).toLowerCase()] = x.name || "";
      });
  } catch (e) {
    logFehler("10_stunden ov click", e);
  }
  await pensLoad();
  pensRows.forEach(function (r) {
    if (!(r.email in names)) names[r.email] = "";
  });
  if (pre && !(pre in names)) names[pre] = "";
  const ems = Object.keys(names).sort();
  if (!ems.length) {
    say("Keine Mitarbeiter gefunden.", "bad");
    return;
  }
  ems.forEach(function (e) {
    sel.appendChild(
      el("option", {
        value: e,
        text: (names[e] ? names[e] + " · " : "") + e + (pensOf(e).length ? "" : "  (Pensum fehlt)")
      })
    );
  });
  if (pre) sel.value = pre;
  function draw() {
    list.textContent = "";
    const l = pensOf(sel.value);
    if (!l.length)
      list.appendChild(
        el("div", {
          "class": "status bad",
          text: "Noch kein Pensum festgelegt. Ohne Pensum wird mit 100 % gerechnet und die Person als «fehlt» markiert."
        })
      );
    l.forEach(function (r) {
      const t = el("div", { "class": "t" });
      t.appendChild(
        el("b", { text: "ab " + MNAME[+r.ab.slice(5) - 1] + " " + r.ab.slice(0, 4) + ":  " + r.pct + " %" })
      );
      t.appendChild(el("small", { text: r.quelle === "handy" ? "vom Handy übernommen" : "vom Büro" }));
      const dl = el("button", { type: "button", "class": "btn", text: "Löschen", "aria-label": "Eintrag löschen" });
      dl.addEventListener("click", async function () {
        if (!confirm("Eintrag «ab " + r.ab + "» löschen?")) return;
        const x = await sb.rpc("pensum_del", { p_email: r.email, p_ab: r.ab });
        if (x.error) {
          say(sharedMsg(x.error), "bad");
          return;
        }
        await pensLoad();
        say("");
        draw();
      });
      list.appendChild(el("div", { "class": "srow", role: "listitem" }, [t, dl]));
    });
    say("");
  }
  sel.addEventListener("change", draw);
  sv.addEventListener("click", async function () {
    if (isDemo()) {
      say(DEMO_MSG, "bad");
      return;
    }
    const v = +String(pi.value).trim().replace(",", ".");
    if (!/^\d{4}-\d{2}$/.test(mi.value)) {
      say("Bitte den Monat wählen.", "bad");
      return;
    }
    if (!isFinite(v) || v < 1 || v > 100 || Math.round(v) !== v) {
      say("Bitte ein Pensum zwischen 1 und 100 eingeben (ganze Zahl).", "bad");
      return;
    }
    sv.disabled = true;
    try {
      const x = await sb.rpc("pensum_set", { p_email: sel.value, p_ab: mi.value, p_pct: v });
      if (x.error) {
        say(
          /pensum_set|schema cache|does not exist|could not find/i.test(String(x.error.message || ""))
            ? "In Supabase fehlt noch «Pensum_SQL_1». Bitte zuerst ausführen."
            : sharedMsg(x.error),
          "bad"
        );
        return;
      }
      pi.value = "";
      await pensLoad();
      draw();
      say("Gespeichert.", "ok");
    } catch (e) {
      say(sharedMsg(e), "bad");
    } finally {
      sv.disabled = false;
    }
  });
  draw();
}
function closeGleit() {
  const o = $("gleit");
  if (o) o.remove();
}
function editKonten(o, y, K, again) {
  const old = $("konten");
  if (old) old.remove();
  const iu = el("input", {
      type: "text",
      inputmode: "decimal",
      autocomplete: "off",
      placeholder: "z. B. 12.30 oder -5.00",
      "aria-label": "Überstunden letztes Jahr"
    }),
    ia = el("input", {
      type: "text",
      inputmode: "decimal",
      autocomplete: "off",
      placeholder: "z. B. 25",
      "aria-label": "Ferienanspruch in Tagen"
    }),
    iv = el("input", {
      type: "text",
      inputmode: "decimal",
      autocomplete: "off",
      placeholder: "z. B. 3",
      "aria-label": "Ferien-Übertrag in Tagen"
    }),
    is = el("input", {
      type: "text",
      inputmode: "decimal",
      autocomplete: "off",
      placeholder: "z. B. 45.30 oder -5.00",
      "aria-label": "Überstunden dieses Jahr vor dem Start der App"
    });
  iu.value = K.ue_vorjahr || "";
  is.value = K.ue_start || "";
  ia.value = K.f_anspruch || "";
  iv.value = K.f_vortrag || "";
  const msg = el("div", { "class": "status", role: "status" }),
    sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
    cl = el("button", { type: "button", "class": "btn", text: "Abbrechen" });
  function lb(t, i) {
    return el("label", {}, [el("span", { "class": "lbl", text: t }), i]);
  }
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Konten " + y }),
    el("p", { text: (o.name || o.em) + ". Überstunden in Std.Min (Minus mit «-»), Ferien in Tagen (1 Tag = 8 Std.)." }),
    lb("Überstunden letztes Jahr", iu),
    lb("Überstunden dieses Jahr vor dem Start der App (Stand z. B. Ende September)", is),
    lb("Ferienanspruch " + y + " (Tage)", ia),
    lb("Ferien-Übertrag aus dem Vorjahr (Tage)", iv),
    el("div", { "class": "actions" }, [sv, cl]),
    msg
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "konten", role: "dialog", "aria-modal": "true", "aria-label": "Konten bearbeiten" },
    [sheet]
  );
  ov.style.zIndex = "60";
  function shut() {
    ov.remove();
  }
  cl.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  sv.addEventListener("click", async function () {
    if (isDemo()) {
      msg.textContent = DEMO_MSG;
      msg.className = "status bad";
      return;
    }
    const u = iu.value.trim().replace(",", "."),
      a = ia.value.trim().replace(",", "."),
      v = iv.value.trim().replace(",", "."),
      us = is.value.trim().replace(",", ".");
    if (
      (us && !/^[-+]?\d{1,4}([.:][0-5]?\d)?$/.test(us)) ||
      (u && !/^[-+]?\d{1,4}([.:][0-5]?\d)?$/.test(u)) ||
      (a && !/^\d{1,3}(\.\d{1,2})?$/.test(a)) ||
      (v && !/^\d{1,3}(\.\d{1,2})?$/.test(v))
    ) {
      msg.textContent =
        "Bitte nur Zahlen eingeben. Überstunden z. B. 12.30 (Minuten höchstens 59), Ferien in Tagen z. B. 25.";
      msg.className = "status bad";
      return;
    }
    try {
      let r = await sb.rpc("konten_set", { p_email: o.em, p_jahr: y, p_ue: u, p_fa: a, p_fv: v, p_us: us });
      if (r.error && /schema cache|could not find|does not exist/i.test(String(r.error.message || ""))) {
        if (us) {
          msg.textContent = "In Supabase fehlt noch das Zusatz-SQL «konten_start». Bitte zuerst ausführen.";
          msg.className = "status bad";
          return;
        }
        r = await sb.rpc("konten_set", { p_email: o.em, p_jahr: y, p_ue: u, p_fa: a, p_fv: v });
      }
      if (r.error) {
        msg.textContent = sharedMsg(r.error);
        msg.className = "status bad";
        return;
      }
      shut();
      toast("Konten gespeichert ✓");
      again();
    } catch (e) {
      msg.textContent = sharedMsg(e);
      msg.className = "status bad";
    }
  });
  document.body.appendChild(ov);
  iu.focus();
}
/* Stundenübersicht als PDF (gleiche Zahlen wie auf dem Bildschirm) */
function buildGleitPdf(L, firma) {
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  const doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  let mx = 16,
    W = 178,
    top = 26,
    bottom = 280,
    LH = 5.2,
    y = top,
    y0 = L.y,
    mo = L.mo;
  function head() {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("Stundenübersicht " + MNAME[mo] + " " + y0 + "  (Std. dezimal)", mx, 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text((firma ? firma + "  ·  " : "") + "Stand " + dmy(new Date()), mx + W, 16, { align: "right" });
    doc.setLineWidth(0.3);
    doc.line(mx, 19.5, mx + W, 19.5);
  }
  function row(l, v, b) {
    doc.setFont("helvetica", b ? "bold" : "normal");
    doc.setFontSize(10);
    doc.text(String(l), mx + 3, y + 3.8);
    doc.text(String(v), mx + W - 3, y + 3.8, { align: "right" });
    y += LH;
  }
  function sec(t) {
    y += 1.5;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.text(t.toUpperCase(), mx + 3, y + 3.5);
    y += LH;
  }
  function tg(m) {
    return " (" + String(Math.round((m / 480) * 10) / 10).replace(".", ",") + " Tage)";
  }
  function sep() {
    y += 1.5;
    doc.setLineWidth(0.15);
    doc.line(mx, y, mx + W, y);
    y += 6;
  }
  function title(o) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.text(o.name || o.em, mx, y + 4.5);
    y += 6.5;
    if (o.name && o.em) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(String(o.em), mx, y + 3);
      y += 4.5;
    }
  }
  function room(h) {
    if (y + h > bottom) {
      doc.addPage();
      head();
      y = top;
    }
  }
  head();
  let any = false;
  L.res.forEach(function (o) {
    any = true;
    const K = L.kx[o.em] || {},
      ue0 = pmin(K.ue_vorjahr),
      us0 = pmin(K.ue_start),
      fa = Math.round(rate(K.f_anspruch) * 480),
      fv0 = Math.round(rate(K.f_vortrag) * 480),
      fer = o.fer || 0;
    const kto = !!(o.has || ue0 || us0 || fa || fv0);
    room(o.has ? (kto ? 100 : 56) : 22 + (kto ? 44 : 0));
    title(o);
    if (o.has && o.lim) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(
        "Gerechnet bis und mit KW " + isoWeek(o.lim).w + " (nur ganze Wochen, die laufende Woche zählt ab Samstag).",
        mx + 3,
        y + 3.3
      );
      y += 5;
    }
    if (!o.has) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.text("Noch keine Daten.", mx + 3, y + 3.8);
      y += LH;
    } else
      [
        ["Gearbeitet", hd(o.work)],
        ["Absenzen (Ferien/Krank/Unfall/Frei)", hd(o.abs)],
        ["Zuschläge", hd(o.zus)],
        ["Feiertage bezahlt", hd(o.fth)],
        ["Ist-Konto", hd(o.ist), 1],
        ["Soll-Konto", hd(o.soll), 1],
        ["Saldo Monat +/−", hdS(o.saldo), 1],
        ["Saldo Jahr kumuliert", hdS(o.kum), 1]
      ].forEach(function (x) {
        row(x[0], x[1], x[2]);
      });
    if (kto) {
      const frj = o.frj || 0,
        vjAb = Math.min(frj, Math.max(ue0, 0));
      sec("Überstunden-Konto");
      row("Überstunden letztes Jahr", hdS(ue0 - vjAb), 1);
      row("Überstunden aktuelles Jahr", hdS(us0 + (o.kum || 0) - frj + vjAb), 1);
      if (frj) row("Frei bezogen (zuerst vom letzten Jahr abgezogen)", hdS(frj));
      sec("Ferien-Konto");
      row("Anspruch " + y0, hdS(fa) + tg(fa));
      row("Übertrag letztes Jahr", hdS(fv0) + tg(fv0));
      row("Bezogen", hdS(fer) + tg(fer));
      row("Rest Ferien", hdS(fa + fv0 - fer) + tg(fa + fv0 - fer), 1);
    }
    sep();
  });
  if (L.tmps.length) {
    any = true;
    room(30);
    sec("Temporäre · nur Gesamtzeit im Monat");
    y += 1;
    L.tmps.forEach(function (o) {
      room(8);
      row(o.name || o.em, o.has ? hd(o.work) : "Noch keine Daten", 1);
    });
  }
  if (!any) return { empty: true };
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(
      "Bader Design  ·  Stundenübersicht  ·  unverbindliche Hilfsrechnung, es gelten die offiziellen " +
        "Unterlagen des Arbeitgebers",
      mx,
      289
    );
    doc.text("Seite " + p + " / " + n, mx + W, 289, { align: "right" });
  }
  return doc;
}
/* Stundenübersicht für das ganze Jahr als PDF: pro Mitarbeiter eine Seite mit allen Monaten
   (oder nur ein Mitarbeiter) */
function buildGleitYearPdf(Y, firma, only) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  pos.doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  pos.mx = 16;
  pos.W = 178;
  pos.top = 26;
  pos.bottom = 280;
  pos.LH = 5.4;
  pos.y = pos.top;
  pos.yr = Y.y;
  pos.COLS = [
    ["Monat", 34],
    ["Gearbeitet", 18],
    ["Absenzen", 18],
    ["Zuschläge", 18],
    ["Feiertage", 18],
    ["Ist", 18],
    ["Soll", 18],
    ["Saldo", 18],
    ["Kumuliert", 18]
  ];

  gleitPdfHead(pos, firma);
  let first = true,
    any = false;
  Y.emps.forEach(function (e) {
    if (only && e.em !== only) return;
    any = true;
    if (!first) gleitPdfNewPage(pos, firma);
    first = false;
    gleitPdfTitle(pos, e.name, e.em);
    gleitPdfTrow(
      pos,
      ["Monat", "Gearbeitet", "Absenzen", "Zuschläge", "Feiertage", "Ist", "Soll", "Saldo", "Kumuliert"],
      true,
      0.3
    );
    let sw = 0,
      sa = 0,
      sz = 0,
      sf = 0,
      si = 0,
      ss = 0,
      sm = 0,
      kum = 0,
      lastO = null;
    for (let mo = 0; mo < 12; mo++) {
      const o = gleitPdfFind(Y, mo, e.em);
      if (!o || !o.has || !(o.work || o.abs || o.zus || o.fth || o.soll)) {
        gleitPdfTrow(pos, [MNAME[mo], "–"], false, 0.1);
        continue;
      }
      lastO = o;
      sw += o.work;
      sa += o.abs;
      sz += o.zus;
      sf += o.fth;
      si += o.ist;
      ss += o.soll;
      sm += o.saldo;
      kum = o.kum;
      gleitPdfTrow(
        pos,
        [MNAME[mo], hd(o.work), hd(o.abs), hd(o.zus), hd(o.fth), hd(o.ist), hd(o.soll), hdS(o.saldo), hdS(o.kum)],
        false,
        0.1
      );
    }
    gleitPdfTrow(
      pos,
      ["Total " + pos.yr, hd(sw), hd(sa), hd(sz), hd(sf), hd(si), hd(ss), hdS(sm), hdS(kum)],
      true,
      0.3
    );
    const K = Y.kx[e.em] || {},
      ue0 = pmin(K.ue_vorjahr),
      us0 = pmin(K.ue_start),
      fa = Math.round(rate(K.f_anspruch) * 480),
      fv0 = Math.round(rate(K.f_vortrag) * 480);
    if (lastO || ue0 || us0 || fa || fv0) {
      const o2 = lastO || {},
        fer = o2.fer || 0,
        frj = o2.frj || 0;
      const vjAb = Math.min(frj, Math.max(ue0, 0));
      gleitPdfRoom(pos, firma, 60);
      gleitPdfSec(pos, "Überstunden-Konto (Stand Ende des letzten Monats mit Daten)");
      gleitPdfRow(pos, "Überstunden letztes Jahr", hdS(ue0 - vjAb), 1);
      gleitPdfRow(pos, "Überstunden aktuelles Jahr", hdS(us0 + (o2.kum || 0) - frj + vjAb), 1);
      if (frj) gleitPdfRow(pos, "Frei bezogen (zuerst vom letzten Jahr abgezogen)", hdS(frj));
      gleitPdfSec(pos, "Ferien-Konto");
      gleitPdfRow(pos, "Anspruch " + pos.yr, hdS(fa) + gleitPdfTg(fa));
      gleitPdfRow(pos, "Übertrag letztes Jahr", hdS(fv0) + gleitPdfTg(fv0));
      gleitPdfRow(pos, "Bezogen", hdS(fer) + gleitPdfTg(fer));
      gleitPdfRow(pos, "Rest Ferien", hdS(fa + fv0 - fer) + gleitPdfTg(fa + fv0 - fer), 1);
    }
  });
  if (!only && Y.tmps.length) {
    if (!first) gleitPdfNewPage(pos, firma);
    first = false;
    any = true;
    pos.doc.setFont("helvetica", "bold");
    pos.doc.setFontSize(13);
    pos.doc.text("Temporäre · Gesamtzeit pro Monat", pos.mx, pos.y + 4.5);
    pos.y += 9;
    Y.tmps.forEach(function (e) {
      gleitPdfRoom(pos, firma, 12 * pos.LH + 14);
      pos.doc.setFont("helvetica", "bold");
      pos.doc.setFontSize(11);
      pos.doc.text(e.name || e.em, pos.mx, pos.y + 4);
      pos.y += 6.5;
      let tot = 0;
      for (let mo = 0; mo < 12; mo++) {
        const o = gleitPdfFind(Y, mo, e.em);
        if (o && o.has && o.work) {
          tot += o.work;
          gleitPdfRow(pos, MNAME[mo], hd(o.work));
        }
      }
      gleitPdfRow(pos, "Total " + pos.yr, hd(tot), 1);
      pos.y += 3;
    });
  }
  if (!any) return { empty: true };
  const n = pos.doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    pos.doc.setPage(p);
    pos.doc.setFont("helvetica", "normal");
    pos.doc.setFontSize(8);
    pos.doc.text(
      "Bader Design  ·  Stundenübersicht " +
        pos.yr +
        "  ·  unverbindliche Hilfsrechnung, es gelten die offiziellen Unterlagen des Arbeitgebers",
      pos.mx,
      289
    );
    pos.doc.text("Seite " + p + " / " + n, pos.mx + pos.W, 289, { align: "right" });
  }
  return pos.doc;
}

function gleitPdfHead(pos, firma) {
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(16);
  pos.doc.text("Stundenübersicht " + pos.yr + "  (Std. dezimal)", pos.mx, 16);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9);
  pos.doc.text((firma ? firma + "  ·  " : "") + "Stand " + dmy(new Date()), pos.mx + pos.W, 16, { align: "right" });
  pos.doc.setLineWidth(0.3);
  pos.doc.line(pos.mx, 19.5, pos.mx + pos.W, 19.5);
}

function gleitPdfNewPage(pos, firma) {
  pos.doc.addPage();
  gleitPdfHead(pos, firma);
  pos.y = pos.top;
}

function gleitPdfTitle(pos, name, em) {
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(13);
  pos.doc.text(name || em, pos.mx, pos.y + 4.5);
  pos.y += 7;
  if (name && em) {
    pos.doc.setFont("helvetica", "normal");
    pos.doc.setFontSize(9);
    pos.doc.text(String(em), pos.mx, pos.y + 2.5);
    pos.y += 5;
  }
  pos.y += 1;
}

function gleitPdfTrow(pos, cells, bold, line) {
  let x = pos.mx;
  pos.doc.setFont("helvetica", bold ? "bold" : "normal");
  pos.doc.setFontSize(9);
  pos.COLS.forEach(function (c, i) {
    const v = cells[i] == null ? "" : String(cells[i]);
    if (i === 0) pos.doc.text(v, x + 1, pos.y + 3.8);
    else pos.doc.text(v, x + c[1] - 1, pos.y + 3.8, { align: "right" });
    x += c[1];
  });
  pos.y += pos.LH;
  if (line) {
    pos.doc.setLineWidth(line);
    pos.doc.line(pos.mx, pos.y - 0.6, pos.mx + pos.W, pos.y - 0.6);
  }
}

function gleitPdfRow(pos, l, v, b) {
  pos.doc.setFont("helvetica", b ? "bold" : "normal");
  pos.doc.setFontSize(10);
  pos.doc.text(String(l), pos.mx + 3, pos.y + 3.8);
  pos.doc.text(String(v), pos.mx + pos.W - 3, pos.y + 3.8, { align: "right" });
  pos.y += pos.LH;
}

function gleitPdfSec(pos, t) {
  pos.y += 2;
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(9);
  pos.doc.text(t.toUpperCase(), pos.mx + 3, pos.y + 3.5);
  pos.y += pos.LH;
}

function gleitPdfTg(m) {
  return " (" + String(Math.round((m / 480) * 10) / 10).replace(".", ",") + " Tage)";
}

function gleitPdfRoom(pos, firma, h) {
  if (pos.y + h > pos.bottom) gleitPdfNewPage(pos, firma);
}

function gleitPdfFind(Y, mo, em) {
  const a = Y.P[mo] || [];
  for (let i = 0; i < a.length; i++) {
    if (a[i].em === em) return a[i];
  }
  return null;
}
function xmlEsc(t) {
  return String(t == null ? "" : t)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
function xlsxSheet(rows, widths) {
  let x =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ' +
    'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>';
  widths.forEach(function (w, i) {
    x += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>';
  });
  x += "</cols><sheetData>";
  rows.forEach(function (r, ri) {
    x += '<row r="' + (ri + 1) + '">';
    r.cells.forEach(function (v, ci) {
      const ref = String.fromCharCode(65 + ci) + (ri + 1);
      if (v === "" || v == null) return;
      if (typeof v === "number") x += '<c r="' + ref + '" s="' + (r.b ? 3 : 1) + '"><v>' + v + "</v></c>";
      else
        x +=
          '<c r="' +
          ref +
          '" t="inlineStr" s="' +
          (r.h || r.b ? 2 : 0) +
          '"><is><t xml:space="preserve">' +
          xmlEsc(v) +
          "</t></is></c>";
    });
    x += "</row>";
  });
  return x + "</sheetData></worksheet>";
}
/* Formate der Lohn-Excel: 0 Text, 1 Zahl, 2 Text fett, 3 Zahl fett */
var XLSX_STYLES_LOHN =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ' +
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz ' +
  'val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name ' +
  'val="Calibri"/></font></fonts><fills count="2"><fill><patternFill ' +
  'patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders ' +
  'count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs ' +
  'count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf ' +
  'numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="2" fontId="0" fillId="0" ' +
  'borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" ' +
  'xfId="0" applyFont="1"/><xf numFmtId="2" fontId="1" fillId="0" borderId="0" xfId="0" ' +
  'applyNumberFormat="1" applyFont="1"/></cellXfs></styleSheet>';
async function buildLohnXlsx(L) {
  const Z = new window.JSZip(),
    mo = L.mo;
  const H1 = [
    "Mitarbeiter",
    "Gearbeitet (inkl. Reisezeit)",
    "Reisezeit gesamt",
    "Reisezeitabzug",
    "Absenzen",
    "Zuschläge",
    "Feiertage",
    "Ist",
    "Soll",
    "Saldo Monat",
    "Saldo Jahr kumuliert"
  ];
  let r1 = [{ cells: H1, h: 1 }],
    tot = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    n = 0;
  const r2 = [
    {
      cells: [
        "Mitarbeiter",
        "Datum",
        "Arbeitszeit (inkl. Reisezeit)",
        "Reisezeit gesamt",
        "Reisezeitabzug",
        "Ferien",
        "Krank",
        "Unfall",
        "Frei / Üstd",
        "Zuschläge"
      ],
      h: 1
    }
  ];
  L.res.forEach(function (o) {
    if (!o.has) return;
    let rz = 0,
      tz = 0,
      D = o.D || {},
      nm = o.name || o.em;
    Object.keys(D)
      .sort()
      .forEach(function (k) {
        if (+k.slice(5, 7) - 1 !== mo) return;
        const c = D[k],
          zz = (c.z1 || 0) + (c.z2 || 0);
        if (!(c.net || c.reise || c.ferien || c.krank || c.unfall || c.frei || zz)) return;
        rz += c.reise || 0;
        tz += c.tara || 0;
        r2.push({
          cells: [
            nm,
            k.slice(8, 10) + "." + k.slice(5, 7) + "." + k.slice(0, 4),
            hdn(c.net || 0),
            hdn(c.reise || 0),
            hdn(c.tara || 0),
            hdn(c.ferien || 0),
            hdn(c.krank || 0),
            hdn(c.unfall || 0),
            hdn(c.frei || 0),
            hdn(zz)
          ]
        });
      });
    const v = [o.work, rz, tz, o.abs, o.zus, o.fth, o.ist, o.soll, o.saldo, o.kum].map(hdn);
    v.forEach(function (q, i) {
      tot[i] += q;
    });
    r1.push({ cells: [nm].concat(v) });
    n++;
  });
  if (n > 1)
    r1.push({
      cells: ["Total"].concat(
        tot.map(function (q) {
          return Math.round(q * 100) / 100;
        })
      ),
      b: 1
    });
  if (L.tmps.length) {
    r1.push({ cells: [""] });
    r1.push({ cells: ["Temporäre (nur Gesamtzeit im Monat)", "Gesamtzeit"], h: 1 });
    L.tmps.forEach(function (o) {
      if (o.has) r1.push({ cells: [o.name || o.em, hdn(o.work)] });
    });
  }
  r1.push({ cells: [""] });
  r1.push({ cells: ["Stunden dezimal (8 Std. 15 Min. = 8.25). Monat: " + MNAME[mo] + " " + L.y + "."] });
  Z.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types ' +
      'xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ' +
      'ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ' +
      'ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override ' +
      'PartName="/xl/worksheets/sheet1.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override ' +
      'PartName="/xl/worksheets/sheet2.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override ' +
      'PartName="/xl/styles.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'
  );
  Z.file("_rels/.rels", XLSX_RELS);
  Z.file(
    "xl/workbook.xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ' +
      'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet ' +
      'name="Übersicht" sheetId="1" r:id="rId1"/><sheet name="Tage" sheetId="2" r:id="rId2"/></sheets></workbook>'
  );
  Z.file(
    "xl/_rels/workbook.xml.rels",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships ' +
      'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" ' +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
      'Target="worksheets/sheet1.xml"/><Relationship Id="rId2" ' +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
      'Target="worksheets/sheet2.xml"/><Relationship Id="rId3" ' +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" ' +
      'Target="styles.xml"/></Relationships>'
  );
  Z.file("xl/styles.xml", XLSX_STYLES_LOHN);
  Z.file("xl/worksheets/sheet1.xml", xlsxSheet(r1, [34, 16, 14, 14, 12, 12, 12, 10, 10, 12, 16]));
  Z.file("xl/worksheets/sheet2.xml", xlsxSheet(r2, [30, 12, 16, 14, 14, 10, 10, 10, 12, 12]));
  return Z.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
}
async function shareXlsx(blob, fn) {
  let file = null;
  try {
    file = new File([blob], fn, { type: blob.type });
  } catch (e) {
    logFehler("10_stunden shareXlsx", e);
  }
  if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try {
      await navigator.share({ files: [file], title: fn.replace(/\.xlsx$/, "") });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = fn;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () {
    a.remove();
    URL.revokeObjectURL(a.href);
  }, 4000);
}
function openGleit() {
  const ctx = {};
  closeGleit();
  let now = new Date();
  ctx.busy = false;
  ctx.adm = isAdmin();
  let mine = memberGet();
  ctx.meMail = String((user && user.email) || "").toLowerCase();
  ctx.meTemp = !!(mine && mine.rolle === "temporaer");
  ctx.mi = el("input", { type: "month", "aria-label": "Monat" });
  ctx.mi.value = now.getFullYear() + "-" + pad(now.getMonth() + 1);
  let go = el("button", { type: "button", "class": "btn primary", text: "Anzeigen" }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" }),
    pdfB = el("button", { type: "button", "class": "btn", text: "Monat als PDF" }),
    yB = el("button", { type: "button", "class": "btn", text: "Ganzes Jahr als PDF" }),
    xB = el("button", { type: "button", "class": "btn", text: "Export Lohnbuchhaltung (Excel)" });
  ctx.selE = el("select", { "aria-label": "Mitarbeiter für das Jahres-PDF" });
  ctx.last = null;
  ctx.selE.hidden = true;
  ctx.msg = el("div", { "class": "status", role: "status" });
  ctx.list = el("div", { "class": "slist", role: "list" });
  ctx.list.style.maxHeight = "58vh";
  yB.addEventListener("click", function () {
    return gleitJahrPdf(ctx, yB);
  });
  xB.addEventListener("click", function () {
    return gleitExcel(ctx);
  });
  pdfB.addEventListener("click", function () {
    return gleitMonatPdf(ctx);
  });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Stundenübersicht" }),
    el("p", {
      text: ctx.adm
        ? "Alle Mitarbeiter: Soll (8 Std./Tag) gegen Ist, Feiertage bezahlt, ab dem ersten Tag mit Daten. Bei " +
          "Temporären nur die Gesamtzeit pro Monat. Alle Zahlen in Stunden (dezimal)."
        : ctx.meTemp
          ? "Deine Gesamtzeit pro Monat (Stunden dezimal)."
          : "Deine Stunden: Soll (8 Std./Tag) gegen Ist, Feiertage bezahlt, ab dem ersten Tag mit Daten. Alle " +
            "Zahlen in Stunden (dezimal)."
    }),
    ctx.mi,
    el("div", { "class": "actions" }, ctx.adm ? [go, pdfB, yB, xB, cl] : [go, pdfB, yB, cl]),
    ctx.selE,
    ctx.msg,
    ctx.list
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "gleit", role: "dialog", "aria-modal": "true", "aria-label": "Stundenübersicht" },
    [sheet]
  );

  go.addEventListener("click", gleitLoad.bind(null, ctx));
  ctx.mi.addEventListener("change", gleitLoad.bind(null, ctx));
  cl.addEventListener("click", closeGleit);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeGleit();
  });
  document.body.appendChild(ov);
  gleitLoad(ctx);
}

/* Ganzes Jahr als PDF */
async function gleitJahrPdf(ctx, yB) {
  if (!ctx.last) {
    ctx.msg.textContent = "Bitte zuerst «Anzeigen» tippen.";
    return;
  }
  const yy = ctx.last.y,
    warn = [];
  ctx.msg.textContent = "Das Jahr wird berechnet …";
  yB.disabled = true;
  try {
    let rowsAll,
      tmpMail = {};
    if (ctx.adm) {
      if (!sb || !navigator.onLine) {
        ctx.msg.textContent = "Keine Verbindung.";
        return;
      }
      const r = await sb.rpc("firma_wochen", {
        p_von: key(mondayOf(new Date(yy, 0, 1))),
        p_bis: key(new Date(yy, 11, 31))
      });
      if (r.error) {
        ctx.msg.textContent = sharedMsg(r.error);
        return;
      }
      rowsAll = r.data || [];
      try {
        const ml = await sb.rpc("members_list");
        if (ml.error) throw ml.error;
        (ml.data || []).forEach(function (x) {
          if (x.rolle === "temporaer") tmpMail[String(x.email).toLowerCase()] = 1;
        });
      } catch (e) {
        logFehler("Stundenübersicht: members_list", e);
        warn.push("Die Mitarbeiterliste konnte nicht geladen werden: Temporäre stehen bei den Mitarbeitern.");
      }
    } else {
      rowsAll = [];
      localKeys().forEach(function (wk) {
        const o = localWeek(wk);
        if (o) rowsAll.push({ email: ctx.meMail || "ich", week: wk, data: o });
      });
      if (ctx.meTemp) tmpMail[ctx.meMail || "ich"] = 1;
    }
    const kx = {};
    let kOk = false;
    if (sb && user && navigator.onLine) {
      try {
        const kr = await sb.rpc("konten_list", { p_jahr: yy });
        if (kr.error && !rpcFehlt(kr.error)) throw kr.error;
        if (Array.isArray(kr.data))
          kr.data.forEach(function (x) {
            kx[String(x.email).toLowerCase()] = x;
          });
        kOk = true;
      } catch (e) {
        logFehler("Stundenübersicht: konten_list", e);
      }
    }
    if (!kOk && sb && user)
      warn.push(
        "Die Stundenkonten (Übertrag aus dem Vorjahr) konnten nicht geladen werden: Die Salden sind ohne Übertrag."
      );
    await pensLoad();
    const P = [],
      emps = {},
      tmps = {};
    for (let mo = 0; mo < 12; mo++) {
      const all = gleitCalc(rowsAll, yy, mo);
      P.push(all);
      all.forEach(function (o) {
        const tgt = tmpMail[o.em] ? tmps : emps;
        if (!tgt[o.em]) tgt[o.em] = { em: o.em, name: o.name || "" };
        if (o.name) tgt[o.em].name = o.name;
      });
    }
    function lst(m) {
      return Object.keys(m)
        .map(function (k) {
          return m[k];
        })
        .sort(function (a, b) {
          return String(a.name || a.em).localeCompare(String(b.name || b.em), "de");
        });
    }
    const d = buildGleitYearPdf(
      { y: yy, P: P, emps: lst(emps), tmps: lst(tmps), kx: kx },
      (memberGet() || {}).firma || "",
      ctx.selE.hidden ? "" : ctx.selE.value
    );
    if (!d) {
      ctx.msg.textContent = "Die PDF-Bibliothek ist nicht geladen. Bitte Internet prüfen.";
      return;
    }
    if (d.empty) {
      ctx.msg.textContent = "Für dieses Jahr gibt es keine Daten.";
      return;
    }
    ctx.msg.textContent = warn.join(" ");
    ctx.msg.className = "status" + (warn.length ? " bad" : "");
    await sharePdf(
      d,
      "Stundenuebersicht_" +
        yy +
        (ctx.selE.hidden || !ctx.selE.value ? "" : "_" + ctx.selE.value.split("@")[0]) +
        ".pdf",
      "Stundenübersicht " + yy
    );
  } catch (e) {
    ctx.msg.textContent = sharedMsg(e);
  } finally {
    yB.disabled = false;
  }
}

/* Export für die Lohnbuchhaltung (Excel) */
async function gleitExcel(ctx) {
  if (!ctx.last) {
    ctx.msg.textContent = "Bitte zuerst «Anzeigen» tippen.";
    return;
  }
  try {
    ctx.msg.textContent = "Excel wird erstellt …";
    await expLoad(AB_JSZIP, function () {
      return window.JSZip;
    });
    const xb = await buildLohnXlsx(ctx.last);
    ctx.msg.textContent = "";
    await shareXlsx(xb, "Lohn_" + ctx.last.y + "-" + pad(ctx.last.mo + 1) + ".xlsx");
  } catch (e) {
    ctx.msg.textContent = sharedMsg(e);
  }
}

/* Monat als PDF */
async function gleitMonatPdf(ctx) {
  if (!ctx.last) {
    ctx.msg.textContent = "Bitte zuerst «Anzeigen» tippen.";
    return;
  }
  const d = buildGleitPdf(ctx.last, (memberGet() || {}).firma || "");
  if (!d) {
    ctx.msg.textContent = "Die PDF-Bibliothek ist nicht geladen. Bitte Internet prüfen.";
    return;
  }
  if (d.empty) {
    ctx.msg.textContent = "Keine Daten für dieses PDF.";
    return;
  }
  ctx.msg.textContent = "";
  await sharePdf(d, "Stundenuebersicht_" + ctx.last.y + "-" + pad(ctx.last.mo + 1) + ".pdf", "Stundenübersicht");
}

function gleitLine(l, v, b) {
  return el(
    "div",
    {
      style:
        "display:flex;justify-content:space-between;gap:8px;font-variant-numeric:tabular-nums" +
        (b ? ";font-weight:700" : "")
    },
    [el("span", { text: l }), el("span", { text: v })]
  );
}

async function gleitLoad(ctx) {
  if (ctx.busy) return;
  const p = (ctx.mi.value || "").split("-");
  if (p.length < 2) return;
  const y = +p[0],
    mo = +p[1] - 1;
  if (ctx.adm && !sb) {
    ctx.msg.textContent = "Bitte zuerst anmelden.";
    return;
  }
  if (ctx.adm && !navigator.onLine) {
    ctx.msg.textContent = "Keine Verbindung.";
    return;
  }
  ctx.busy = true;
  ctx.msg.textContent = "Einen Moment …";
  ctx.last = null;
  const warn = [];
  try {
    let rowsAll,
      tmpMail = {};
    if (ctx.adm) {
      /* Administrator: alle Mitarbeiter der Firma */
      const r = await sb.rpc("firma_wochen", {
        p_von: key(mondayOf(new Date(y, 0, 1))),
        p_bis: key(new Date(y, mo + 1, 0))
      });
      if (r.error) {
        ctx.msg.textContent = sharedMsg(r.error);
        return;
      }
      rowsAll = r.data || [];
      try {
        const ml = await sb.rpc("members_list");
        if (ml.error) throw ml.error;
        (ml.data || []).forEach(function (x) {
          if (x.rolle === "temporaer") tmpMail[String(x.email).toLowerCase()] = 1;
        });
      } catch (e) {
        logFehler("Stundenübersicht: members_list", e);
        warn.push("Die Mitarbeiterliste konnte nicht geladen werden: Temporäre stehen bei den Mitarbeitern.");
      }
    } else {
      /* alle anderen: nur die eigenen Stunden */
      rowsAll = [];
      localKeys().forEach(function (wk) {
        const o = localWeek(wk);
        if (o) rowsAll.push({ email: ctx.meMail || "ich", week: wk, data: o });
      });
      if (ctx.meTemp) tmpMail[ctx.meMail || "ich"] = 1;
    }
    const kx = {};
    let kOk = false;
    if (sb && user && navigator.onLine) {
      try {
        const kr = await sb.rpc("konten_list", { p_jahr: y });
        if (kr.error && !rpcFehlt(kr.error)) throw kr.error;
        if (Array.isArray(kr.data))
          kr.data.forEach(function (x) {
            kx[String(x.email).toLowerCase()] = x;
          });
        kOk = true;
      } catch (e) {
        logFehler("Stundenübersicht: konten_list", e);
      }
    }
    if (!kOk && sb && user)
      warn.push(
        "Die Stundenkonten (Übertrag aus dem Vorjahr) konnten nicht geladen werden: Die Salden sind ohne Übertrag."
      );
    await pensLoad();
    ctx.msg.textContent = warn.join(" ");
    ctx.msg.className = "status" + (warn.length ? " bad" : "");
    ctx.list.textContent = "";
    const allP = gleitCalc(rowsAll, y, mo),
      res = allP.filter(function (o) {
        return !tmpMail[o.em];
      }),
      tmps = allP.filter(function (o) {
        return tmpMail[o.em];
      });
    ctx.last = { y: y, mo: mo, res: res, tmps: tmps, kx: kx };
    (function () {
      const old = ctx.selE.value;
      ctx.selE.textContent = "";
      ctx.selE.appendChild(el("option", { value: "", text: "Jahres-PDF: alle Mitarbeiter" }));
      res.forEach(function (o) {
        ctx.selE.appendChild(el("option", { value: o.em, text: "Jahres-PDF: nur " + (o.name || o.em) }));
      });
      ctx.selE.value = old;
      if (ctx.selE.value !== old) ctx.selE.value = "";
      ctx.selE.hidden = !(ctx.adm && res.length > 1);
    })();
    if (!res.length && !tmps.length)
      ctx.list.appendChild(el("div", { "class": "status", role: "listitem", text: "Keine Daten." }));
    res.forEach(function (o) {
      return gleitPerson(ctx, y, kx, o);
    });
    if (tmps.length) {
      /* Temporäre: nur die Gesamtzeit im Monat, ohne Soll, Saldo und Gleitzeit */
      ctx.list.appendChild(
        el("div", { "class": "lbl", style: "margin-top:10px", text: "Temporäre · nur Gesamtzeit im Monat" })
      );
      tmps.forEach(function (o) {
        const c = el("div", { "class": "srow stack", role: "listitem" }, [
          el("b", { text: o.name || o.em }),
          el("div", { "class": "status", text: o.name ? o.em : "" })
        ]);
        if (!o.has) c.appendChild(el("div", { "class": "status", text: "Noch keine Daten." }));
        else c.appendChild(gleitLine("Gesamtzeit im Monat", hd(o.work), 1));
        ctx.list.appendChild(c);
      });
    }
  } catch (e) {
    ctx.msg.textContent = sharedMsg(e);
  } finally {
    ctx.busy = false;
  }
}

/* Gleitzeit einer Person: Saldo, Monate, Korrekturen */
function gleitPerson(ctx, y, kx, o) {
  const c = el("div", { "class": "srow stack", role: "listitem" }, [
    el("b", { text: o.name || o.em }),
    el("div", { "class": "status", text: o.name ? o.em : "" })
  ]);
  c.appendChild(
    el("div", {
      "class": o.fehlt ? "status bad" : "status",
      text: o.fehlt ? "Pensum fehlt (gerechnet mit 100 %). Bitte festlegen." : o.pct ? "Pensum " + o.pct + " %" : ""
    })
  );
  if (o.has && o.lim)
    c.appendChild(
      el("div", {
        "class": "status",
        text:
          "Gerechnet bis und mit KW " + isoWeek(o.lim).w + " (nur ganze Wochen, die laufende Woche zählt ab Samstag)."
      })
    );
  if (!o.has) c.appendChild(el("div", { "class": "status", text: "Noch keine Daten." }));
  else
    [
      ["Gearbeitet", hd(o.work)],
      ["Absenzen (Ferien/Krank/Unfall/Frei)", hd(o.abs)],
      ["Zuschläge", hd(o.zus)],
      ["Feiertage bezahlt", hd(o.fth)],
      ["Ist-Konto", hd(o.ist), 1],
      ["Soll-Konto", hd(o.soll), 1],
      ["Saldo Monat +/−", hdS(o.saldo), 1],
      ["Saldo Jahr kumuliert", hdS(o.kum), 1]
    ].forEach(function (x) {
      c.appendChild(gleitLine(x[0], x[1], x[2]));
    });
  const K = kx[o.em] || {},
    ue0 = pmin(K.ue_vorjahr),
    us0 = pmin(K.ue_start),
    fa = Math.round(rate(K.f_anspruch) * 480),
    fv0 = Math.round(rate(K.f_vortrag) * 480),
    fer = o.fer || 0;
  function tg(m) {
    return " (" + String(Math.round((m / 480) * 10) / 10).replace(".", ",") + " Tage)";
  }
  if (o.has || ue0 || us0 || fa || fv0) {
    c.appendChild(el("div", { "class": "lbl", style: "margin-top:10px", text: "Überstunden-Konto" }));
    const frj = o.frj || 0,
      /* Frei / Üstd wird zuerst von den Überstunden des letzten Jahres abgezogen, der Rest von denen dieses Jahres */
      vjAb = Math.min(frj, Math.max(ue0, 0));
    c.appendChild(gleitLine("Überstunden letztes Jahr", hdS(ue0 - vjAb), 1));
    c.appendChild(gleitLine("Überstunden aktuelles Jahr", hdS(us0 + (o.kum || 0) - frj + vjAb), 1));
    if (frj) c.appendChild(gleitLine("Frei bezogen (zuerst vom letzten Jahr abgezogen)", hdS(frj)));
    c.appendChild(el("div", { "class": "lbl", style: "margin-top:10px", text: "Ferien-Konto" }));
    c.appendChild(gleitLine("Anspruch " + y, hdS(fa) + tg(fa)));
    c.appendChild(gleitLine("Übertrag letztes Jahr", hdS(fv0) + tg(fv0)));
    c.appendChild(gleitLine("Bezogen", hdS(fer) + tg(fer)));
    c.appendChild(gleitLine("Rest Ferien", hdS(fa + fv0 - fer) + tg(fa + fv0 - fer), 1));
  }
  if (ctx.adm) {
    const kb = el("button", {
      type: "button",
      "class": "btn",
      style: "margin-top:10px",
      text: "Konten bearbeiten"
    });
    kb.addEventListener("click", function () {
      editKonten(o, y, K, gleitLoad.bind(null, ctx));
    });
    c.appendChild(kb);
  }
  if (isStaff()) {
    const pb = el("button", {
      type: "button",
      "class": "btn",
      style: "margin-top:10px",
      text: "Pensum festlegen"
    });
    pb.addEventListener("click", function () {
      openPensum(o.em);
    });
    c.appendChild(pb);
  }
  ctx.list.appendChild(c);
}
