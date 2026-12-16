/* Service Worker: macht die App installierbar und startet sie auch ohne Netz. Liegt im selben Ordner wie index.html. */
var CACHE = "wochenrapport-v3-364";
var MUST = ["index.html", "station.html", "app.css", "qr.js", "01_grundlagen.js", "02_baustellen_konto.js", "03_darstellung_pdf.js", "04_rapport_eingang.js", "05_verwaltung.js", "06_zeiterfassung_offerte.js", "07_export_kunden.js", "08_rapporte_regie.js", "09_speicher_menue.js", "10_stunden.js", "11_dateien_speicher.js", "12_kalkulatoren.js", "13_regie_sicherung.js", "14_start.js", "kalk_maler.html", "kalk_novacolor.html", "kalk_naturofloor.html", "startbild.jpg", "startbild_feiertag.jpg"]; /* ohne diese Dateien wird nicht installiert: der alte, funktionierende Stand bleibt (index.html, app.css und alle Teile 01 bis 14 gehören zusammen) */
var CORE = ["./", "manifest.webmanifest", "icon-192.png", "icon-512.png", "icon-maskable-512.png", "apple-touch-icon.png", "favicon-64.png"];
var LIBS = [
  "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js"
];
self.addEventListener("install", function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(MUST.map(function (u) { return c.add(new Request(u, { cache: "reload" })); }))
      .then(function () { return Promise.all(CORE.map(function (u) { return c.add(new Request(u, { cache: "reload" })).catch(function () { }); })
      .concat(LIBS.map(function (u) { return fetch(u).then(function (r) { if (r && r.ok) return c.put(u, r); }).catch(function () { }); }))); });
  }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function tmo(p, ms) { return new Promise(function (res, rej) { var t = setTimeout(function () { rej(new Error("timeout")); }, ms); p.then(function (r) { clearTimeout(t); res(r); }, function (e) { clearTimeout(t); rej(e); }); }); }
self.addEventListener("fetch", function (e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin === self.location.origin) {
    /* eigene Dateien: sofort die gespeicherte Kopie zeigen (kein weisser Bildschirm bei schwachem Netz) und im Hintergrund die neueste Version holen */
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (m) {
      var upd = fetch(new Request(req.url, { cache: "reload" })).then(function (r) {
        if (r && r.ok) { var copy = r.clone(); e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }).catch(function () { })); }
        return r;
      });
      if (m) { e.waitUntil(upd.catch(function () { })); return m; }
      return upd.catch(function () { return req.mode === "navigate" ? caches.match("index.html") : undefined; });
    }));
  } else if (LIBS.indexOf(req.url) >= 0 || /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(req.url)) {
    /* PDF-, Cloud-Bibliothek und Schriften: zuerst gespeicherte Kopie; ohne Kopie max. 3 s warten, damit die App nie haengt */
    e.respondWith(caches.match(req).then(function (m) {
      return m || tmo(fetch(req), 3000).then(function (r) { if (r && r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); } return r; }).catch(function () { return new Response("", { status: 504 }); });
    }));
  }
});
/* Mitteilungen (Push): zeigt eine Nachricht und öffnet beim Antippen die Aufgaben */
self.addEventListener("push", function (e) {
  var d = {}; try { d = e.data.json(); } catch (x) { d = { title: "Wochenrapport", body: e.data ? e.data.text() : "" }; }
  e.waitUntil(self.registration.showNotification(d.title || "Wochenrapport", { body: d.body || "", tag: d.tag || undefined, icon: "icon-192.png", badge: "icon-192.png", vibrate: [250, 120, 250], renotify: !!d.tag, data: { url: d.url || "./?aufgaben=1" } }));
});
self.addEventListener("notificationclick", function (e) {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(function (cl) {
    for (var i = 0; i < cl.length; i++) { if ("focus" in cl[i]) { cl[i].postMessage({ aufgaben: 1 }); return cl[i].focus(); } }
    return self.clients.openWindow("./?aufgaben=1");
  }));
});
