/* Vergleichstest, Teil 1: Aufnahme («Golden Master»).
 * Öffnet jedes Fenster der App mit festen Testdaten (Supabase und jsPDF sind Attrappen) und bedient jedes
 * Element: Knöpfe, Links, Eingabefelder, Auswahllisten, Datei-Auswahl. Aufgezeichnet werden der sichtbare Inhalt
 * (HTML), alle Datenbank-Aufrufe, alle PDF-Befehle, ZIP-Inhalte, Downloads, Meldungen und Seitenfehler.
 * Zweck: Umbauten ohne Verhaltensänderung prüfen. Alte und neue Version aufnehmen, dann vergleichen:
 *   node tests/vergleich_aufnahme.js <Ordner alte Version> vorher.jsonl
 *   node tests/vergleich_aufnahme.js . nachher.jsonl
 *   node tests/vergleich.js vorher.jsonl nachher.jsonl
 * Optional: dritter Parameter = Filter für Fensternamen (z. B. "openRegie"), ROLLEN=admin,badge (Umgebung). */
"use strict";
const fs = require("fs");
const http = require("http");
const path = require("path");
const crypto = require("crypto");
const { chromium } = require("playwright");

const ROOT = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const OUT = process.argv[3] || "aufnahme.jsonl";
const FILTER = process.argv[4] ? new RegExp(process.argv[4]) : null;
const MAXA = 90; /* Bedienelemente pro Fenster */
const MAXB = 45; /* Bedienelemente in einem Unterfenster */
const PORT = +process.env.GPORT || 8871; /* fest, weil Links und QR-Codes die Adresse enthalten */
const ROLLEN = (process.env.ROLLEN || "admin,mitarbeiter,temporaer,badge").split(",");
const URL0 = "http://localhost:" + PORT + "/";

function server(root) {
  const typ = {
    ".js": "application/javascript",
    ".html": "text/html",
    ".css": "text/css",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".webmanifest": "application/manifest+json",
    ".woff2": "font/woff2"
  };
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
    const file = path.join(root, rel);
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": typ[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((r) => srv.listen(PORT, () => r(srv)));
}

/* jsPDF-Attrappe, die jeden Befehl mit Werten mitschreibt */
const JSPDF = `(function () {
  window.__pdf = [];
  function r(v) { return typeof v === "number" ? Math.round(v * 1000) / 1000 : v; }
  function wert(x) {
    if (typeof x === "number") return r(x);
    if (typeof x === "string") return x.length > 300 ? x.slice(0, 300) + "…" + x.length : x;
    if (typeof x === "function") return "fn";
    if (x && typeof x === "object") {
      try { return JSON.parse(JSON.stringify(x, function (k, v) { return typeof v === "number" ? r(v) : v; })); }
      catch (e) { return "obj"; }
    }
    return typeof x;
  }
  function arg(a) { try { return JSON.stringify(Array.prototype.map.call(a, wert)); } catch (e) { return "?"; } }
  function teile(s, w) {
    var n = Math.max(5, Math.floor((w || 100) / 1.7)), out = [];
    String(s || "").split("\\n").forEach(function (l) {
      while (l.length > n) { out.push(l.slice(0, n)); l = l.slice(n); }
      out.push(l);
    });
    return out;
  }
  function mk() {
    var pages = 1, o = {}, f = function () { return o; };
    var intern = {
      pageSize: { getWidth: function () { return 210; }, getHeight: function () { return 297; },
        width: 210, height: 297 },
      getNumberOfPages: function () { return pages; }, scaleFactor: 2.83
    };
    var px = new Proxy(f, { get: function (t, k) {
      if (k === "then" || k === "empty" || typeof k === "symbol") return undefined;
      if (k === "internal") return intern;
      return function () {
        window.__pdf.push(k + arg(arguments));
        var a0 = arguments[0];
        if (k === "output") return a0 === "blob" ? new Blob(["%PDF-1.4 A"], { type: "application/pdf" })
          : a0 === "datauristring" ? "data:application/pdf;base64,QQ=="
          : a0 === "arraybuffer" ? new ArrayBuffer(4) : "";
        if (k === "addPage") { pages++; return px; }
        if (k === "deletePage") { pages--; return px; }
        if (k === "getNumberOfPages") return pages;
        if (k === "getTextWidth" || k === "getStringUnitWidth") return String(a0 || "").length * 1.7;
        if (k === "splitTextToSize") return teile(a0, arguments[1]);
        if (k === "getFontSize") return 10;
        if (k === "getLineHeightFactor") return 1.15;
        if (k === "getFont") return { fontName: "helvetica", fontStyle: "normal" };
        if (k === "getCurrentPageInfo") return { pageNumber: pages };
        if (k === "getImageProperties") return { width: 100, height: 80 };
        return px;
      };
    }, set: function () { return true; } });
    return px;
  }
  window.jspdf = { jsPDF: function () { window.__pdf.push("NEW" + arg(arguments)); return mk(); } };
})();`;

/* Supabase-Attrappe: rpc aus window.__rpc, Tabellen aus window.__from, alle Aufrufe in window.__calls */
const SUPABASE = `(function () {
  var calls = window.__calls = [];
  var M = ["select", "order", "eq", "upsert", "in", "gte", "lte", "neq", "limit", "delete", "insert", "update",
    "match", "single", "maybeSingle"];
  function chain(t) {
    var c = {};
    M.forEach(function (m) {
      c[m] = function () { calls.push(["from:" + t + "." + m, Array.prototype.slice.call(arguments)]); return c; };
    });
    c.then = function (res) { res({ data: (window.__from && window.__from[t]) || [], error: null }); };
    return c;
  }
  function ok(d) { return Promise.resolve({ data: d, error: null }); }
  var user = { id: "11111111-1111-1111-1111-111111111111", email: "hans@x.ch", user_metadata: {} };
  var sb = {
    auth: {
      onAuthStateChange: function (cb) {
        setTimeout(function () { cb("SIGNED_IN", { user: user }); }, 50);
        return { data: { subscription: { unsubscribe: function () {} } } };
      },
      getSession: function () { return ok({ session: { user: user } }); },
      getUser: function () { return ok({ user: user }); },
      signOut: function () { calls.push(["signOut"]); return Promise.resolve({}); },
      updateUser: function (a) { calls.push(["updateUser", a]); return ok({}); },
      signInWithPassword: function (a) { calls.push(["signIn", a && a.email]); return ok({ user: user }); },
      signUp: function (a) { calls.push(["signUp", a && a.email]); return ok({ user: user }); },
      resetPasswordForEmail: function (a) { calls.push(["reset", a]); return ok({}); }
    },
    from: function (t) { return chain(t); },
    storage: { from: function () { return {
      upload: function (p) { calls.push(["upload", p]); return ok({ path: p }); },
      download: function (p) {
        calls.push(["download", p]);
        return ok(new Blob(["%PDF " + p], { type: "application/pdf" }));
      },
      remove: function (ps) { calls.push(["remove", ps]); return Promise.resolve({ error: null }); },
      createSignedUrl: function (p) { calls.push(["signedUrl", p]); return ok({ signedUrl: "http://x/" + p }); },
      list: function (p) { calls.push(["list", p]); return ok([]); }
    }; } },
    rpc: function (n, a) {
      calls.push([n, a]);
      var h = window.__rpc && window.__rpc[n], v = h ? (typeof h === "function" ? h(a) : h) : null;
      return Promise.resolve(v && v.error ? v : { data: v, error: null });
    }
  };
  window.supabase = { createClient: function () { return sb; } };
})();`;

/* Gleiche Abläufe bei jedem Lauf: Zufall, IDs, lange Zeitgeber und Drucken festlegen; Klick-Ziele merken */
const GLEICH = `(function () {
  var si = window.setInterval;
  window.setInterval = function (f, ms) { return ms >= 30000 ? 0 : si.apply(window, arguments); };
  var seed = 7;
  Math.random = function () { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  var uu = 0;
  try {
    crypto.randomUUID = function () { uu++; return "00000000-0000-4000-8000-" + String(uu).padStart(12, "0"); };
  } catch (e) { /* ohne */ }
  window.print = function () { (window.__extra = window.__extra || []).push("print"); };
  var ael = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (t) {
    if (this instanceof Element) (this.__ev || (this.__ev = {}))[t] = 1;
    return ael.apply(this, arguments);
  };
})();`;

/* Feste Testdaten: jede unbekannte Datenbank-Funktion liefert zwei gleichförmige Datensätze */
const DATEN = (rolle) => `(function () {
  function obj(i) { return new Proxy({}, { get: function (t, k) {
    if (k === Symbol.toPrimitive) return function () { return "Wert" + i; };
    if (typeof k === "symbol" || k === "toJSON" || k === "then") return undefined;
    var ZAHL = "id|nr|version|versionen|pct|jahr|size|w|h|pause|pause_man|min|anteil|satz|summe|std|stunden|" +
      "count|n|anzahl|sort|pos";
    if (new RegExp("^(" + ZAHL + ")$").test(k)) return i + 1;
    if (/(_am|datum|gesendet|^ab$|^bis$|^tag$|^day$|^week$|^start$|abo_bis|created|updated)$/.test(k))
      return "2026-12-0" + (i + 7);
    if (/^(ein|aus)$/.test(k)) return "2026-12-07T0" + (7 + i) + ":00:00+01:00";
    if (/^(segs|pausen|items|seiten|pfade|positionen|rows|list)$/.test(k)) return [];
    if (/^(data|who|cfg|daten)$/.test(k)) return {};
    if (k === "selbst") return ${rolle === "badge"};
    if (/^(gratis|gesperrt|deck|ok|probe|demo|archiv|erledigt|done)$/.test(k)) return false;
    if (/mail/.test(k)) return "person" + i + "@x.ch";
    if (/^(site_nr|site|nr_site)$/.test(k)) return "26-04" + (5 + i);
    return k + " " + (i + 1);
  } }); }
  var fest = {
    my_member: [{ firma: "Testfirma", rolle: "${rolle}" }], ist_betreiber: false, abo_status: null, st_cfg_get: 60,
    betreiber_email: "betreiber@x.ch", firma_code: "ABC123", speicher_info: null, firma_start_get: null,
    firma_kanton: null, uebertrag_liste: [], st_pin_status: null, firma_spesen: null
  };
  if ("${rolle}" === "badge") fest.st_woche_pub = { name: "Hans Muster", selbst_ab: "2026-12-01", heute: "2026-12-09",
    pause_def: 60, rows: [obj(0), obj(1)] };
  window.__rpc = new Proxy(fest, {
    get: function (t, k) { return k in t ? t[k] : [obj(0), obj(1)]; },
    has: function () { return true; }
  });
  window.__from = { sites: [
    { nr: "26-045", name: "Lupfig", name2: "Neubau", hin: "20", zur: "20", farben: "NCS S 0502-Y" },
    { nr: "26-051", name: "Leuthard Neubau", name2: "", hin: "", zur: "", farben: "" } ] };
})();`;

/* Hilfen im Browser: warten bis Ruhe, Bedienelemente finden und bedienen */
const BEDIENEN = `(function () {
  window.__settle = function () { return new Promise(function (res) {
    var ruhig = 0, n = 0, mo = new MutationObserver(function () { ruhig = 0; });
    mo.observe(document.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    (function tick() {
      n++;
      ruhig++;
      if (ruhig >= 4 || n > 83) { mo.disconnect(); res(); } else setTimeout(tick, 30);
    })();
  }); };
  function oben() {
    var o = document.querySelectorAll(".overlay,[role=dialog]");
    return o.length ? o[o.length - 1] : null;
  }
  window.__ovCount = function () { return document.querySelectorAll(".overlay,[role=dialog]").length; };
  window.__klick = function (re) {
    var root = oben() || document.body;
    var e = Array.prototype.filter.call(root.querySelectorAll("button,div,a,summary"), function (x) {
      return (x.tagName !== "DIV" || (x.__ev && x.__ev.click)) && re.test((x.textContent || "").trim());
    })[0];
    if (e) e.click();
    return !!e;
  };
  window.__warte = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  function art(e) {
    var tag = e.tagName, href = e.getAttribute("href");
    if (tag === "INPUT") return /^(checkbox|radio|button|submit|file)$/.test(e.type) ? "click" : "fill";
    if (tag === "TEXTAREA" || tag === "SELECT") return "fill";
    if (tag === "BUTTON" || tag === "SUMMARY" || (tag === "A" && href && !/^(mailto|tel):/.test(href)) ||
      e.getAttribute("role") === "button" || (e.__ev && e.__ev.click)) return "click";
    return null;
  }
  window.__acts = function (nurKlick, ganzeSeite) {
    var root = ganzeSeite ? document.body : oben();
    if (!root) return [];
    var out = [], els = [], seen = {};
    root.querySelectorAll("*").forEach(function (e) {
      if (!(e.offsetParent || e.getClientRects().length) || e.disabled) return;
      if (ganzeSeite && e.closest(".overlay,[role=dialog],#toast")) return;
      var kind = art(e);
      if (!kind || (nurKlick && kind !== "click")) return;
      var label = (e.getAttribute("aria-label") || e.textContent || e.getAttribute("placeholder") || e.name ||
        e.tagName).trim().replace(/\\s+/g, " ").slice(0, 40);
      if (/abmelden|neu laden|neu starten|konto löschen|app aktualisieren/i.test(label)) return;
      var dk = kind + e.tagName + label.replace(/\\d/g, "#").replace(/^(Mo|Di|Mi|Do|Fr|Sa|So)\\b/, "Wt");
      seen[dk] = (seen[dk] || 0) + 1;
      if (seen[dk] > 2) return; /* gleichartige Elemente (Tage, Zeilen): nur die ersten zwei */
      out.push(kind + ":" + e.tagName + ":" + label);
      els.push(e);
    });
    window.__actEls = els;
    return out;
  };
  function wert(e) {
    var t = e.type, im = e.inputMode || "";
    if (e.tagName === "TEXTAREA") return "Zeile A\\nZeile B";
    var fest = { number: "12", date: "2026-12-09", time: "07:30", email: "test@x.ch", month: "2026-12",
      tel: "0790000000" };
    return fest[t] || (/decimal|numeric/.test(im) ? "12,5" : "Test 1");
  }
  window.__do = function (i) {
    var e = window.__actEls[i];
    if (!e) return "fehlt";
    if (e.tagName === "SELECT") {
      e.focus();
      if (e.options.length > 1) e.selectedIndex = 1;
    } else if ((e.tagName === "INPUT" && !/^(checkbox|radio|button|submit|file)$/.test(e.type)) ||
      e.tagName === "TEXTAREA") {
      e.focus();
      e.value = wert(e);
    } else {
      e.click();
      return "klick";
    }
    e.dispatchEvent(new Event("input", { bubbles: true }));
    e.dispatchEvent(new Event("change", { bubbles: true }));
    e.blur();
    return "fuellen";
  };
})();`;

const WOCHE = JSON.stringify({
  days: {
    d0: [
      { nr: "26-045", obj: "Lupfig", von: "07:00", bis: "12:00", von2: "13:00", bis2: "16:00", pause: "", tm: "Malen" }
    ],
    d1: [{ nr: "26-051", obj: "Leuthard Neubau", von: "07:00", bis: "16:00", pause: "30" }]
  },
  name: "Hans Muster"
});

/* kleines PNG und kleines PDF für die Datei-Auswahl */
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP8z8DAwMDAxMDAwMDAAAANHQEDasKb6QAAAABJRU5ErkJggg==",
  "base64"
);
const PDF = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj " +
    "3 0 obj<</Type/Page/MediaBox[0 0 200 200]/Parent 2 0 R>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"
);

function norm(s) {
  return String(s || "")
    .replace(/blob:http:\/\/localhost:\d+\/[0-9a-f-]+/g, "blob:X")
    .replace(/localhost:\d+/g, "localhost:P")
    .replace(
      /data:image\/[a-z]+;base64,[A-Za-z0-9+/=]{40,}/g,
      (m) => "data:img:" + crypto.createHash("sha1").update(m).digest("hex").slice(0, 10)
    );
}

function jszipMitProtokoll() {
  const src = fs.readFileSync(path.join(ROOT, "lib/jszip-3.10.1/jszip.min.js"), "utf8");
  return (
    src +
    `;(function () { var o = JSZip.prototype.file; window.__zf = [];
    JSZip.prototype.file = function (n, d) {
      if (typeof n === "string" && arguments.length > 1)
        window.__zf.push(n + (typeof d === "string" ? ":" + d.length : ""));
      return o.apply(this, arguments);
    }; })();`
  );
}

async function seite(browser, rolle) {
  const ctx = await browser.newContext({
    viewport: { width: 430, height: 1200 },
    serviceWorkers: "block",
    acceptDownloads: true
  });
  const page = await ctx.newPage();
  const st = { fehler: [], dl: [] };
  page.on("pageerror", (e) => st.fehler.push(e.message.split("\n")[0]));
  page.on("dialog", (d) => {
    st.dl.push("dialog:" + d.type() + ":" + d.message().slice(0, 80));
    d.dismiss().catch(() => st.dl.push("dialog-fehler"));
  });
  page.on("popup", (p) => p.close().catch(() => st.dl.push("popup-fehler")));
  page.on("download", (d) =>
    st.dl.push("download:" + d.suggestedFilename().replace(/^[0-9a-f]{8}-[0-9a-f-]{27}/, "UUID"))
  );
  page.on("filechooser", async (fc) => {
    const acc =
      (await fc
        .element()
        .getAttribute("accept")
        .catch(() => st.dl.push("accept-fehler") && "")) || "";
    const pdf = /pdf/.test(acc) && !/image/.test(acc);
    st.dl.push("dateiwahl:" + acc);
    const datei = pdf
      ? { name: "offerte.pdf", mimeType: "application/pdf", buffer: PDF }
      : { name: "foto.png", mimeType: "image/png", buffer: PNG };
    await fc.setFiles(datei).catch(() => st.dl.push("dateiwahl-fehler"));
  });
  await ctx.route("**/*", async (r) => {
    const u = r.request().url();
    if (u.includes("/lib/jspdf")) return r.fulfill({ contentType: "application/javascript", body: JSPDF });
    if (u.includes("/lib/supabase")) return r.fulfill({ contentType: "application/javascript", body: SUPABASE });
    if (u.includes("/lib/jszip"))
      return r.fulfill({ contentType: "application/javascript", body: jszipMitProtokoll() });
    if (u.startsWith(URL0)) return r.continue();
    return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); /* kein Internet */
  });
  await page.clock.setFixedTime(new Date("2026-12-09T10:00:00+01:00"));
  await page.addInitScript(
    ({ w }) => {
      try {
        localStorage.setItem("wr2:legal", "2026-10-31");
        localStorage.setItem("wr2:name", "Hans Muster");
        localStorage.setItem("wr2:w:2026-12-07", w);
      } catch (e) {
        /* ohne Speicher */
      }
    },
    { w: WOCHE }
  );
  await page.addInitScript(GLEICH + DATEN(rolle) + BEDIENEN);
  return { ctx, page, st };
}

async function aufnahme(page, st, info) {
  const r = await page
    .evaluate(() => {
      const o = document.querySelectorAll(".overlay,[role=dialog]");
      const ov = o.length ? o[o.length - 1] : null;
      let html = ov ? ov.outerHTML : document.body.innerHTML;
      html = html.replace(/<div id="toast"[^>]*>[\s\S]*?<\/div>/, "");
      const json = (c) => {
        try {
          return JSON.stringify(c).slice(0, 2000);
        } catch (e) {
          return String(c[0]);
        }
      };
      return {
        html,
        n: o.length,
        calls: (window.__calls || []).splice(0).map(json),
        pdf: (window.__pdf || []).splice(0),
        zip: (window.__zf || []).splice(0),
        toast: (window.__toasts || []).splice(0),
        extra: (window.__extra || []).splice(0)
      };
    })
    .catch((e) => ({
      html: "AUSWERTUNG-FEHLER " + e.message.split("\n")[0],
      calls: [],
      pdf: [],
      zip: [],
      toast: [],
      extra: [],
      n: -1
    }));
  return Object.assign(info, {
    ov: r.n,
    html: norm(r.html),
    calls: r.calls.map(norm),
    pdf: r.pdf.map(norm),
    zip: r.zip,
    toast: r.toast,
    extra: r.extra.concat(st.dl.splice(0)),
    fehler: st.fehler.splice(0)
  });
}

/* Fenster mit Parametern und Abläufe, die nur über mehrere Schritte erreichbar sind */
const FENSTER_ARGS = [
  ["openOfferte", "26-045", "Lupfig"],
  ["openRegie", { nr: "26-045" }],
  ["openRegieGen", "26-045"],
  ["openFeiertage", 2026],
  ["openDayIdx", 0],
  ["openRapport", "26-045", "2026-12-01", "2026-12-31", "WOCHEN"],
  ["openOffEdit", "26-045", "DATEIEN", null, false],
  ["openSites", "list"],
  [
    "SZ:abnahmeBearbeiten",
    "openAbnahme(); __warte(700).then(function () { __klick(/^Ohne Baustelle/); return __warte(700); })" +
      ".then(function () { __klick(/^Nr\\. 1/); })"
  ],
  [
    "SZ:abnahmeLupfig",
    "openAbnahme(); __warte(700).then(function () { __klick(/^26-045/); return __warte(700); })" +
      ".then(function () { __klick(/^Nr\\. 1/); })"
  ],
  [
    "SZ:kkOfferte",
    "openKK().then(function () { return __warte(800); }).then(function () {" +
      " kkSend('offerte', document.querySelector('iframe').contentWindow.eval('S')); })"
  ],
  [
    "SZ:kkRechnung",
    "openKK().then(function () { return __warte(800); }).then(function () {" +
      " kkSend('rechnung', document.querySelector('iframe').contentWindow.eval('S')); })"
  ]
];

function fensterName(a) {
  if (/^SZ:/.test(a[0])) return a[0];
  return (
    a[0] +
    (a.length > 1
      ? "(" +
        a
          .slice(1)
          .map((x) => JSON.stringify(x))
          .join(",") +
        ")"
      : "")
  );
}

/* Ein Lauf für eine Rolle: Hauptseite, dann jedes Fenster einzeln und der Reihe nach */
async function rolleLauf(browser, rolle, out) {
  const { ctx, page, st } = await seite(browser, rolle);
  const url = URL0 + (rolle === "badge" ? "#w=0123456789abcdef0123456789abcdef" : "");
  const T = { page, st, url, rec: (x) => out.push(JSON.stringify(Object.assign({ rolle }, x))) };
  T.laden = async () => {
    await page.goto(url);
    await page.waitForTimeout(7500); /* Start-Zeitgeber (bis 6 s) sollen vor dem ersten Fenster fertig sein */
    await page.evaluate(() => {
      const o = window.toast;
      window.toast = function (t) {
        (window.__toasts = window.__toasts || []).push(t);
        return o.apply(this, arguments);
      };
    });
    await page.evaluate(() => window.__settle());
  };
  T.settle = () => page.evaluate(() => window.__settle()).catch(() => st.fehler.push("settle"));
  T.navigiert = async () => {
    if (page.url() === url) return false;
    await T.laden();
    return true;
  };
  await T.laden();
  T.rec(await aufnahme(page, st, { fenster: "Start", pfad: "0" }));
  if (!FILTER || FILTER.test("Hauptseite")) await hauptseite(T);
  const namen = await page.evaluate(() =>
    Object.keys(window)
      .filter((k) => /^open[A-Z0-9]/.test(k) && typeof window[k] === "function" && window[k].length === 0)
      .sort()
  );
  const aufrufe = rolle === "badge" ? [] : namen.map((n) => [n]).concat(FENSTER_ARGS);
  for (const a of aufrufe) if (!FILTER || FILTER.test(fensterName(a))) await fensterEinzeln(T, a);
  for (const a of aufrufe) if (!FILTER || FILTER.test(fensterName(a))) await fensterReihe(T, a);
  await ctx.close();
}

async function hauptseite(T) {
  const acts = await T.page.evaluate(() => window.__acts(false, true));
  for (let i = 0; i < Math.min(acts.length, MAXA); i++) {
    const now = await T.page.evaluate(() => window.__acts(false, true));
    if (now[i] !== acts[i]) {
      T.rec({ fenster: "Hauptseite", pfad: String(i), marke: "ABWEICHUNG " + acts[i] + " / " + now[i] });
      continue;
    }
    await T.page.evaluate((i) => window.__do(i), i);
    await T.settle();
    if (await T.navigiert()) {
      T.rec({ fenster: "Hauptseite", pfad: String(i), marke: acts[i], navigiert: true });
      continue;
    }
    T.rec(await aufnahme(T.page, T.st, { fenster: "Hauptseite", pfad: String(i), marke: acts[i] }));
    await T.page.evaluate(() => document.querySelectorAll(".overlay,[role=dialog]").forEach((e) => e.remove()));
  }
}

/* Fenster frisch öffnen (alle offenen Fenster entfernen, Protokolle leeren) */
async function oeffnen(T, a) {
  if (T.page.url() !== T.url) await T.laden();
  await T.page.evaluate(() => {
    document.querySelectorAll(".overlay,[role=dialog]").forEach((e) => e.remove());
    window.__calls.splice(0);
    window.__pdf.splice(0);
    (window.__zf || []).splice(0);
    (window.__toasts || []).splice(0);
  });
  T.st.fehler.splice(0);
  T.st.dl.splice(0);
  const wochen = [{ email: "hans@x.ch", week: "2026-12-07", data: JSON.parse(WOCHE) }];
  await T.page.evaluate(
    ({ a, wochen }) => {
      const png = new File([new Uint8Array([137, 80, 78, 71])], "foto.png", { type: "image/png" });
      const args = a.slice(1).map((x) => (x === "WOCHEN" ? wochen : x === "DATEIEN" ? [png] : x));
      try {
        const r = /^SZ:/.test(a[0]) ? (0, eval)(a[1]) : window[a[0]].apply(null, args);
        if (r && r.catch) r.catch((e) => console.log("ERR " + e));
      } catch (e) {
        window.__oeffnenFehler = String(e);
      }
    },
    { a, wochen }
  );
  if (/^SZ:/.test(a[0])) await T.page.waitForTimeout(1800);
  await T.settle();
}

/* Jedes Element einzeln auf dem frisch geöffneten Fenster; öffnet es ein neues Fenster, dessen Elemente auch */
async function fensterEinzeln(T, a) {
  const name = fensterName(a);
  await oeffnen(T, a);
  T.rec(await aufnahme(T.page, T.st, { fenster: name, pfad: "0", marke: "offen" }));
  const acts = await T.page.evaluate(() => window.__acts(false));
  const n0 = await T.page.evaluate(() => window.__ovCount());
  for (let i = 0; i < Math.min(acts.length, MAXA); i++) {
    await oeffnen(T, a);
    const now = await T.page.evaluate(() => window.__acts(false));
    if (now[i] !== acts[i]) {
      T.rec({ fenster: name, pfad: String(i + 1), marke: "ABWEICHUNG " + acts[i] + " / " + now[i] });
      continue;
    }
    await T.page.evaluate((i) => window.__do(i), i);
    await T.settle();
    if (await T.navigiert()) {
      T.rec({ fenster: name, pfad: String(i + 1), marke: acts[i], navigiert: true });
      continue;
    }
    const info = await aufnahme(T.page, T.st, { fenster: name, pfad: String(i + 1), marke: acts[i] });
    T.rec(info);
    const nach = await T.page.evaluate(() => window.__acts(false));
    const neu = nach.filter((x) => !acts.includes(x)).length;
    if ((info.ov > n0 || neu >= 5) && /^click/.test(acts[i])) await unterfenster(T, a, i);
  }
}

async function unterfenster(T, a, i) {
  const name = fensterName(a);
  const sub0 = await T.page.evaluate(() => window.__acts(false));
  for (let j = 0; j < Math.min(sub0.length, MAXB); j++) {
    if (j > 0) {
      await oeffnen(T, a);
      await T.page.evaluate(() => window.__acts(false));
      await T.page.evaluate((i) => window.__do(i), i);
      await T.settle();
      const sub = await T.page.evaluate(() => window.__acts(false));
      if (sub[j] !== sub0[j]) {
        T.rec({ fenster: name, pfad: i + 1 + ">" + j, marke: "ABWEICHUNG " + sub0[j] + " / " + sub[j] });
        continue;
      }
    }
    await T.page.evaluate((j) => window.__do(j), j);
    await T.settle();
    if (await T.navigiert()) {
      T.rec({ fenster: name, pfad: i + 1 + ">" + j, marke: sub0[j], navigiert: true });
      continue;
    }
    T.rec(await aufnahme(T.page, T.st, { fenster: name, pfad: i + 1 + ">" + j, marke: sub0[j] }));
  }
}

/* Alle Elemente der Reihe nach im selben Fenster (der Zustand bleibt erhalten) */
async function fensterReihe(T, a) {
  const name = fensterName(a);
  await oeffnen(T, a);
  for (let i = 0; i < MAXA; i++) {
    const acts = await T.page.evaluate(() => window.__acts(false));
    if (i >= acts.length) break;
    await T.page.evaluate((i) => window.__do(i), i);
    await T.settle();
    if (await T.navigiert()) {
      T.rec({ fenster: name, pfad: "s" + i, marke: acts[i], navigiert: true });
      break;
    }
    const inf = await aufnahme(T.page, T.st, { fenster: name, pfad: "s" + i, marke: acts[i] });
    T.rec(inf);
    if (inf.ov === 0) break;
  }
}

(async () => {
  const t0 = Date.now();
  const srv = await server(ROOT);
  const browser = await chromium.launch();
  const outs = {};
  await Promise.all(ROLLEN.map((r) => rolleLauf(browser, r, (outs[r] = []))));
  fs.writeFileSync(OUT, ROLLEN.map((r) => outs[r].join("\n")).join("\n") + "\n");
  await browser.close();
  srv.close();
  const n = ROLLEN.map((r) => r + " " + outs[r].length).join(", ");
  console.log("Aufnahmen: " + n + " → " + OUT + " (" + Math.round((Date.now() - t0) / 1000) + " s)");
})();
