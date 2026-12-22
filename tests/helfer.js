/* Wochenrapport: Hilfsfunktionen für die Browser-Tests.
 * Die App läuft im echten Browser (Chromium über Playwright). Supabase, jsPDF und das Internet
 * werden durch Attrappen ersetzt, damit die Tests ohne Konto und ohne Netz laufen. */
"use strict";
const fs = require("fs");
const http = require("http");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const TYPEN = {
  ".js": "application/javascript",
  ".html": "text/html",
  ".css": "text/css",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webmanifest": "application/manifest+json"
};

/* Kleiner Webserver für den Projektordner (Service Worker und fetch brauchen http statt file://) */
function startServer(port) {
  const srv = http.createServer((req, res) => {
    const rel = decodeURIComponent(req.url.split("?")[0]).replace(/^\/+/, "") || "index.html";
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT)) {
      res.writeHead(403);
      res.end();
      return;
    }
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end();
        return;
      }
      res.writeHead(200, { "content-type": TYPEN[path.extname(file)] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((resolve) =>
    srv.listen(port, () => resolve({ url: "http://localhost:" + port + "/", close: () => srv.close() }))
  );
}

/* Attrappe für jsPDF: nimmt alle Befehle an, zählt Seiten und liefert ein kleines PDF */
const JSPDF_ATTRAPPE = `(function () {
  function mk() {
    var pages = 1, o = {}, f = function () { return o };
    var px = new Proxy(f, { get: function (t, k) {
      if (k === "output") return function (t) { return t === "blob" ? new Blob(["%PDF-1.4 Attrappe"], { type: "application/pdf" }) : ""; };
      if (k === "addPage") return function () { pages++; return px; };
      if (k === "deletePage") return function () { pages--; return px; };
      if (k === "getTextWidth" || k === "getStringUnitWidth") return function () { return 10; };
      if (k === "getNumberOfPages") return function () { return pages; };
      if (k === "splitTextToSize") return function (t) { return String(t).split("\\n"); };
      if (k === "internal") return { pageSize: { getWidth: function () { return 210; }, getHeight: function () { return 297; } }, getNumberOfPages: function () { return pages; } };
      if (k === "then" || k === "empty") return undefined;
      return function () { return px; };
    }, set: function () { return true; } });
    return px;
  }
  window.jspdf = { jsPDF: function () { return mk(); } };
})();`;

/* Attrappe für Supabase: Antworten kommen aus window.__rpc, alle Aufrufe landen in window.__calls */
function supabaseAttrappe(email) {
  return `(function () {
  var calls = window.__calls = [];
  function chain(t) { var c = { select: function () { return c; }, order: function () { return c; }, eq: function () { return c; },
    upsert: function () { return c; }, in: function () { return c; }, gte: function () { return c; }, lte: function () { return c; },
    then: function (res) { res({ data: (window.__from && window.__from[t]) || [], error: null }); } };
    return c; }
  var user = { id: "11111111-1111-1111-1111-111111111111", email: ${JSON.stringify(email)}, user_metadata: {} };
  var sb = {
    auth: {
      onAuthStateChange: function (cb) { setTimeout(function () { cb("SIGNED_IN", { user: user }); }, 50); return { data: { subscription: { unsubscribe: function () { } } } }; },
      getSession: function () { return Promise.resolve({ data: { session: { user: user } } }); },
      getUser: function () { return Promise.resolve({ data: { user: user } }); }
    },
    from: function (t) { return chain(t); },
    storage: { from: function () { return {
      upload: function (p) { calls.push(["upload", p]); return Promise.resolve({ data: { path: p }, error: null }); },
      download: function (p) { calls.push(["download", p]); return Promise.resolve({ data: new Blob(["%PDF " + p], { type: "application/pdf" }), error: null }); },
      remove: function (ps) { calls.push(["remove", ps]); return Promise.resolve({ error: null }); }
    }; } },
    rpc: function (n, a) {
      calls.push([n, a]);
      var h = window.__rpc && window.__rpc[n], v = h ? (typeof h === "function" ? h(a) : h) : null;
      return Promise.resolve(v && v.error ? v : { data: v, error: null });
    }
  };
  window.supabase = { createClient: function () { return sb; } };
})();`;
}

function jszipQuelle() {
  const src = fs.readFileSync(require.resolve("jszip/dist/jszip.min.js"), "utf8");
  /* Dateinamen im ZIP mitschreiben, damit Tests den Inhalt prüfen können */
  return (
    src +
    `;(function () { var o = JSZip.prototype.file; window.__zf = [];
    JSZip.prototype.file = function (n, d) { if (typeof n === "string") window.__zf.push([n, typeof d === "string" ? d : ""]); return o.apply(this, arguments); }; })();`
  );
}

/* Neue Seite mit allen Attrappen.
 * opt: { url, rpc, rpcText, from, zeit, email, local, serviceWorker, echteBibliotheken, supabaseQuelle, zeitzone }
 * supabaseQuelle: eigene Supabase-Attrappe als Skript-Text (z. B. abgemeldet für Anmelden, Station)
 * zeitzone: z. B. "Europe/Zurich", damit Datumstests auf jedem Rechner gleich laufen
 * from: Inhalt von Tabellen für sb.from(Tabelle), z. B. { sites: [{ nr, name }] } */
async function neueSeite(browser, opt) {
  const ctx = await browser.newContext({
    viewport: { width: 430, height: 1200 },
    serviceWorkers: opt.serviceWorker ? "allow" : "block",
    timezoneId: opt.zeitzone
  });
  const page = await ctx.newPage();
  const fehler = [];
  page.on("pageerror", (e) => fehler.push(e.message));
  await ctx.route("**/*", async (r) => {
    const u = r.request().url();
    if (!opt.echteBibliotheken) {
      if (u.includes("/lib/jspdf")) return r.fulfill({ contentType: "application/javascript", body: JSPDF_ATTRAPPE });
      if (u.includes("/lib/jszip")) return r.fulfill({ contentType: "application/javascript", body: jszipQuelle() });
      if (u.includes("/lib/supabase"))
        return r.fulfill({
          contentType: "application/javascript",
          body: opt.supabaseQuelle || supabaseAttrappe(opt.email || "hans@x.ch")
        });
    }
    if (u.startsWith(opt.url)) return r.continue();
    return r.fulfill({ status: 200, contentType: "text/plain", body: "" }); /* kein Internet in den Tests */
  });
  if (opt.zeit) await page.clock.setFixedTime(new Date(opt.zeit));
  await page.addInitScript(
    ({ rpc, local, from }) => {
      try {
        localStorage.setItem("wr2:legal", "2026-10-31");
        Object.keys(local || {}).forEach((k) => localStorage.setItem(k, local[k]));
      } catch (e) {
        /* privater Modus: ohne */
      }
      window.__rpc = rpc || {};
      window.__from = from || {};
    },
    { rpc: opt.rpcText ? null : opt.rpc, local: opt.local, from: opt.from }
  );
  if (opt.rpcText) await page.addInitScript(opt.rpcText); /* Antworten mit Funktionen als Skript-Text */
  return { page, ctx, fehler };
}

function pruefe(bedingung, text) {
  if (!bedingung) throw new Error(text);
}

const warte = (page, ms) => page.waitForTimeout(ms);

module.exports = { startServer, neueSeite, pruefe, warte };
