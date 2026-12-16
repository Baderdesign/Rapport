"use strict";
/* Wochenrapport / Bader Design: Teil 11_dateien_speicher (Ladereihenfolge siehe index.html) */
  /* ---------- Dateien ablegen (Rapporte als PDF/Foto, unverändert) ---------- */
  function dateiOpen(d) {
    var old = $("dviewer"); if (old) old.remove();
    var body = el("div", { "class": "status", text: "Wird geladen …" }), cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
    var sheet = el("div", { "class": "sheet bil" }, [el("h2", { text: d.name }), body, el("div", { "class": "actions" }, [cl])]);
    var ov = el("div", { "class": "overlay sites", id: "dviewer", role: "dialog", "aria-modal": "true", "aria-label": d.name }, [sheet]); ov.style.zIndex = "60";
    var url = "";
    function shut() { ov.remove(); if (url) try { URL.revokeObjectURL(url); } catch (e) { /* nur Bedienkomfort: ohne weiter */ } }
    cl.addEventListener("click", shut); ov.addEventListener("click", function (e) { if (e.target === ov) shut(); });
    document.body.appendChild(ov);
    dateiGet(d.id).then(function (g) {
      if (g.error || !g.data || !g.data[0]) { body.textContent = "Datei nicht gefunden."; body.className = "status bad"; return; }
      var x = g.data[0], bin = atob(x.data), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      url = URL.createObjectURL(new Blob([u8], { type: x.mime })); body.textContent = ""; body.className = "";
      var isImg = /^image\//.test(x.mime), view;
      if (isImg) { view = el("img", { src: url, alt: x.name }); view.style.cssText = "width:100%;height:auto;display:block;border-radius:8px"; }
      else { view = el("iframe", { src: url, title: x.name }); view.style.cssText = "width:100%;height:60vh;border:1px solid var(--line,#ccc);border-radius:8px;background:#fff"; }
      body.appendChild(view);
      var op = el("a", { "class": "btn primary", href: url, target: "_blank", rel: "noopener", text: "Gross öffnen / Teilen" }); op.style.cssText = "display:block;text-align:center;margin-top:10px;text-decoration:none";
      body.appendChild(op);
    }).catch(function (e) { body.textContent = String((e && e.message) || e); body.className = "status bad"; });
  }
  /* Liste der abgelegten Dateien einer Baustelle (nur Administratoren) in einen Container zeichnen */
  async function dateienLoad(nr, ordner, box) {
    box.textContent = ""; if (!nr || !isStaff() || !sb || !user || !navigator.onLine) return;
    try {
      var r = await sb.rpc("dateien_list", { p_site: nr }); if (r.error || !r.data) return;
      var l = r.data.filter(function (d) { return d.ordner === ordner; }); if (!l.length) return;
      box.appendChild(el("div", { "class": "lbl", text: "Abgelegte Dateien" }));
      var ls = el("div", { "class": "slist", role: "list" });
      l.forEach(function (d) {
        var t = el("div", { "class": "t" }); t.appendChild(el("b", { text: d.name })); t.appendChild(el("small", { text: dmy(new Date(d.created)) }));
        ls.appendChild(tapRow(t, function () { dateiOpen(d); }));
      });
      box.appendChild(ls);
    } catch (e) { logFehler("11_dateien_speicher dateienLoad", e); }
  }
  function closeDateien() { var o = $("dateien"); if (o) o.remove(); }
  function openDateien() {
    closeDateien(); var busy = false;
    var sl = sitesList(), ss = el("select", { "aria-label": "Baustelle" }, sl.map(function (x) { return el("option", { value: x.nr, text: x.nr + " " + (x.n || "") }); }));
    var adm = isStaff(), os = el("select", { "aria-label": "Ordner" }, (adm ? [el("option", { value: "rapport", text: "Baustellenrapport" }), el("option", { value: "regie", text: "Regie" })] : []).concat([el("option", { value: "offerte", text: "Offerte (Preise werden abgedeckt)" })]));
    var fi = el("input", { type: "file", accept: "application/pdf,image/*", multiple: "multiple", "aria-label": "Datei wählen" });
    var go = el("button", { type: "button", "class": "btn primary", text: "Ablegen" }), cl = el("button", { type: "button", "class": "btn", text: "Schliessen" }), camB = el("button", { type: "button", "class": "btn", text: "Foto aufnehmen" }), fcD = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });
    var msg = el("div", { "class": "status", role: "status" }), list = el("div", { "class": "slist", role: "list" }); list.style.maxHeight = "40vh";
    var sheet = el("div", { "class": "sheet" }, [el("h2", { text: "Dateien ablegen" }), el("p", { text: "Rapporte als PDF oder Foto zur Baustelle legen. Sie werden nicht verändert. Bei «Offerte» deckst du die Preise ab. Danach sehen alle Mitarbeiter die Offerte ohne Preise." }), ss, os, fi, fcD, el("div", { "class": "actions" }, [go, camB, cl]), msg, list]);
    var ov = el("div", { "class": "overlay sites", id: "dateien", role: "dialog", "aria-modal": "true", "aria-label": "Dateien ablegen" }, [sheet]);
    var say = function (t, c) { msg.textContent = t || ""; msg.className = "status" + (c ? " " + c : ""); };
    async function show() {
      list.textContent = ""; if (!ss.value) { say("Keine Baustelle vorhanden.", "bad"); return; }
      if (os.value === "offerte") {
        var q = await offRpc("offerte_get", { p_site: ss.value }); if (q.er) { say(q.er, "bad"); return; }
        var od = Array.isArray(q.data) ? q.data[0] : q.data;
        if (od && Array.isArray(od.o_seiten)) {
          var nmx = el("span", { text: "Offerte ohne Preise · " + (od.o_updated ? dmy(new Date(od.o_updated)) + " · " : "") + od.o_seiten.length + (od.o_seiten.length === 1 ? " Seite" : " Seiten") }); nmx.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere";
          var dx = el("button", { type: "button", "class": "btn", text: "Löschen" }), rw = el("div", { "class": "srow tap", role: "listitem" }, [nmx, dx]);
          rowTap(rw, function () { openOfferte(ss.value, (siteByNr(ss.value) || {}).n || ""); });
          dx.addEventListener("click", async function (e) { e.stopPropagation(); if (!confirm("Die Offerte dieser Baustelle wirklich löschen?")) return; var z = await offRpc("offerte_delete", { p_site: ss.value }); if (z.er) { say(z.er, "bad"); return; } show(); });
          list.appendChild(rw);
        } else list.appendChild(el("div", { "class": "status", text: "Für diese Baustelle ist noch keine Offerte hinterlegt." }));
        say(""); return;
      }
      try {
        var r = await sb.rpc("dateien_list", { p_site: ss.value });
        if (r.error) { say(/dateien_list/i.test(String(r.error.message)) ? "Dateien sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)." : sharedMsg(r.error), "bad"); return; }
        (r.data || []).forEach(function (d) {
          var nm = el("span", { text: (d.ordner === "regie" ? "Regie · " : "Rapport · ") + d.name + " · " + dmy(new Date(d.created)) }); nm.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere";
          var del = el("button", { type: "button", "class": "btn", text: "Löschen" });
          var row = el("div", { "class": "srow tap", role: "listitem" }, [nm, del]);
          rowTap(row, function () { dateiOpen(d); });
          del.addEventListener("click", async function (e) {
            e.stopPropagation(); if (!confirm("«" + d.name + "» wirklich löschen?")) return;
            var q = await dateiDel(d.id); if (q.error) { say(sharedMsg(q.error), "bad"); return; } show();
          });
          list.appendChild(row);
        });
        if (!(r.data || []).length) list.appendChild(el("div", { "class": "status", text: "Noch keine Dateien bei dieser Baustelle." }));
        say("");
      } catch (e) { say(sharedMsg(e), "bad"); }
    }
    go.addEventListener("click", async function () {
      if (os.value === "offerte") {
        var ff = Array.prototype.slice.call(fi.files || []); if (!ff.length) { say("Bitte zuerst ein Foto oder PDF der Offerte wählen.", "bad"); return; }
        fi.value = ""; openOffEdit(ss.value, ff, function () { show(); }); return;
      }
      if (isDemo()) { say(DEMO_MSG, "bad"); return; }
      if (busy) return; var fs = Array.prototype.slice.call(fi.files || []); if (!fs.length) { say("Bitte zuerst eine Datei wählen.", "bad"); return; }
      if (!navigator.onLine) { say("Keine Verbindung.", "bad"); return; }
      busy = true; var ok = 0;
      try {
        for (var i = 0; i < fs.length; i++) {
          if (fs[i].size > 10000000) { say("«" + fs[i].name + "» ist zu gross (max. 10 MB).", "bad"); continue; }
          say("Wird abgelegt … " + (i + 1) + "/" + fs.length);
          var r = await dateiPut(fs[i], ss.value, os.value);
          if (r.error) { say(/datei_save/i.test(String(r.error.message)) ? "Dateien sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)." : sharedMsg(r.error), "bad"); busy = false; return; }
          ok++;
        }
        fi.value = ""; if (ok) say(ok + " Datei(en) abgelegt.", "ok"); await show(); if (ok) say(ok + " Datei(en) abgelegt.", "ok");
      } catch (e) { say(sharedMsg(e), "bad"); }
      busy = false;
    });
    var goLbl = function () { go.textContent = os.value === "offerte" ? "Offerte laden" : "Ablegen"; camB.hidden = os.value !== "offerte"; }; goLbl();
    camB.addEventListener("click", function () { fcD.value = ""; fcD.click(); });
    fcD.addEventListener("change", function () { if (fcD.files && fcD.files.length) openOffEdit(ss.value, Array.prototype.slice.call(fcD.files), function () { show(); }, true); });
    os.addEventListener("change", function () { goLbl(); show(); });
    ss.addEventListener("change", show); cl.addEventListener("click", closeDateien); ov.addEventListener("click", function (e) { if (e.target === ov) closeDateien(); });
    document.body.appendChild(ov); show();
  }

  /* ---------- Quadratmeter-Rechner (Ausmass) ---------- */
  var FV_UG = [["Bereits gestrichene, glatte Wand", 1], ["Neuer Putz / Gipskarton / Raufaser (saugend)", 1.3], ["Rauputz / Strukturputz", 1.4], ["Glatte Tapete / Vlies (gestrichen)", 1], ["Holz (grundiert)", 0.9], ["Fassade (mineralisch)", 1.4]];
  /* ---------- Fotos (Regie-Rapport, Ausmass, Offerte) ---------- */
  var FOTOC = {};
  function fotoRid() { return Math.random().toString(36).slice(2, 10); }
  /* ---------- Offline-Warteschlange: Regie, Abnahme und deren Fotos werden ohne Netz im Handy gespeichert und automatisch hochgeladen ---------- */
  var OQ = { db: null, busy: false };
  function oqOpen() {
    return new Promise(function (res, rej) {
      if (OQ.db) return res(OQ.db); if (!window.indexedDB) return rej(new Error("kein IndexedDB"));
      var rq = indexedDB.open("wr2q", 2); rq.onupgradeneeded = function () { var d = rq.result; if (!d.objectStoreNames.contains("q")) d.createObjectStore("q", { keyPath: "id" }); if (!d.objectStoreNames.contains("c")) d.createObjectStore("c", { keyPath: "id" }); };
      rq.onsuccess = function () { OQ.db = rq.result; res(OQ.db); }; rq.onerror = function () { rej(rq.error); };
    });
  }
  function oqRun(mode, fn) {
    return oqOpen().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction("q", mode), rq = fn(tx.objectStore("q")); tx.oncomplete = function () { res(rq && rq.result); }; tx.onerror = tx.onabort = function () { rej(tx.error); }; }); });
  }
  function oqAll() { return oqRun("readonly", function (st) { return st.getAll(); }).then(function (a) { return a || []; }); }
  function oqPut(o) { return oqRun("readwrite", function (st) { return st.put(o); }).then(function (x) { oqDot(); return x; }); }
  function oqDel(id) { return oqRun("readwrite", function (st) { return st.delete(id); }).then(function (x) { oqDot(); return x; }); }
  /* kleiner gelber Punkt am Menü-Knopf, solange noch etwas aufs Netz wartet */
  var APP_VER = "1.3";
  async function oqDot() {
    try {
      var b = document.getElementById("menuBtn"); if (!b) return;
      var n = 0; if (window.indexedDB && user) { var uid = oqUid(); n = (await oqAll()).filter(function (x) { return x.uid === uid; }).length; }
      var d = document.getElementById("oqdot");
      if (!n) { if (d) d.remove(); b.removeAttribute("data-wait"); return; }
      if (!d) { b.style.position = "relative"; d = document.createElement("span"); d.id = "oqdot"; d.setAttribute("role", "img"); d.style.cssText = "position:absolute;top:6px;right:6px;width:12px;height:12px;border-radius:50%;background:#e0a800;border:2px solid #fff;box-shadow:0 0 0 1px #e0a80088;pointer-events:none"; b.appendChild(d); }
      d.setAttribute("aria-label", n + " Eintrag" + (n > 1 ? "e" : "") + " noch nicht hochgeladen");
    } catch (e) { logFehler("11_dateien_speicher oqDot", e); }
  }
  function oqUid() { return user ? String(user.id || user.email || "") : ""; }
  function isNetErr(e) { var m = String((e && e.message) || e || ""); return !navigator.onLine || /failed to fetch|networkerror|network request failed|load failed|timeout|fetch/i.test(m); }
  async function oqPutRec(o) { o.id = "r:" + o.qid; o.t = "rec"; o.uid = oqUid(); o.ts = Date.now(); await oqPut(o); }
  async function oqSync() {
    if (OQ.busy || !sb || !user || !navigator.onLine || isDemo() || !window.indexedDB) return {};
    OQ.busy = true; var done = {};
    try {
      var uid = oqUid(), all = (await oqAll()).filter(function (x) { return x.uid === uid; });
      var recs = all.filter(function (x) { return x.t === "rec"; }).sort(function (a, b) { return a.ts - b.ts; }), fotos = all.filter(function (x) { return x.t === "foto"; });
      async function up(f, ref) {
        var r = await fotoPut(f.kind, ref, f.note || "", f.thumb, f.data, f.w, f.h);
        if (r.error) throw r.error; await oqDel(f.id); f.gone = true;
      }
      for (var i = 0; i < recs.length; i++) {
        if (OQ.fails && OQ.fails[String(recs[i].id)] >= 5) continue; var q = recs[i], r = await sb.rpc(q.rpc, { p_site: q.site, p_nr: q.nr, p_data: q.data });
        if (r.error) { if (isNetErr(r.error)) return done; var fk = String(q.id); OQ.fails = OQ.fails || {}; OQ.fails[fk] = (OQ.fails[fk] || 0) + 1; if (OQ.fails[fk] === 5) { try { toast("Ein gespeicherter Eintrag konnte nicht gesendet werden: " + sharedMsg(r.error)); } catch (e) { logFehler("Warteschlange: Meldung", e); } } continue; }
        var nr = r.data, nref = q.abn ? "ABN|" + q.site + "|" + nr : q.site + "|" + nr;
        if (q.rpc === "aufgabe_save") {
          if (q.tmp && nr) { var sf = ["v", "e"]; for (var si = 0; si < sf.length; si++) { var oref = "AUF|" + sf[si] + "|n" + q.tmp, nrf = "AUF|" + nr + "|" + sf[si]; try { await sb.rpc("foto_move", { p_kind: "regie", p_old: oref, p_new: nrf }); } catch (e) { logFehler("Warteschlange: foto_move Aufgabe", e); } for (var sk2 = 0; sk2 < fotos.length; sk2++) { var sf1 = fotos[sk2]; if (!sf1.gone && sf1.ref === oref) await up(sf1, nrf); } } }
          await oqDel(q.id); done[q.qid] = nr; pushNotify({ typ: "aufgabe", id: nr }); continue;
        }
        if (q.from && q.from !== nref) { try { await sb.rpc("foto_move", { p_kind: q.kind, p_old: q.from, p_new: nref }); } catch (e) { logFehler("Warteschlange: foto_move", e); } }
        for (var k = 0; k < fotos.length; k++) { var f = fotos[k]; if (!f.gone && (f.ref === q.from || f.ref === nref) && f.kind === q.kind) await up(f, nref); }
        await oqDel(q.id); done[q.qid] = nr;
        if (q.rpc === "abnahme_mangel_ok" || (q.rpc === "abnahme_save" && q.abn)) pushMae(q.site, nr, q.rpc === "abnahme_mangel_ok" ? { maengel: [{ ok: true }] } : q.data);
      }
      for (var m = 0; m < fotos.length; m++) {
        var g = fotos[m]; if (g.gone) continue;
        if (/\|n[0-9a-z]{4,8}$/.test(g.ref) && Date.now() - g.ts > 86400000) { await oqDel(g.id); continue; }
        if (/\|n[0-9a-z]{4,8}$/.test(g.ref)) continue;
        await up(g, g.ref);
      }
    } catch (e) {
      logFehler("Warteschlange senden", e);
      if (!isNetErr(e) && !OQ.warned) { OQ.warned = true; toast("Ein gespeicherter Eintrag oder ein Foto konnte noch nicht gesendet werden. Die App versucht es später nochmals."); }
    } finally { OQ.busy = false; }
    try { Object.keys(FOTOC).forEach(function (k) { var c = FOTOC[k]; if (c && c.items && c.items.some(function (x) { return x.q; })) { c.items = c.items.filter(function (x) { return !x.q; }); c.loaded = false; c.load(); } }); } catch (e) { logFehler("11_dateien_speicher up", e); }
    return done;
  }
  window.addEventListener("online", function () { setTimeout(oqSync, 1500); setTimeout(rcPrefetch, 5000); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) setTimeout(oqSync, 1000); });
  setInterval(function () { oqSync(); oqDot(); rcPrefetch(); aufCount(); nameSync(); }, 45000); setTimeout(function () { oqSync(); oqDot(); rcPrefetch(); aufCount(); nameSync(); }, 6000);

  /* ---------- Lese-Cache: Listen und Dateien werden bei Internet gespeichert und ohne Netz aus dem Handy angezeigt ---------- */
  var RC_READ = /^(regie_list|abnahme_list|abnahme_alle|aufgabe_list|personen_liste|kalk_list|ausmass_list|dateien_list|datei_get|kunden_list|konten_list|members_list|firma_wochen|firma_reports|firma_spesen|reports_mine|foto_list|foto_list_site|foto_get|soll_get|firma_start_get|firma_kanton|firma_frei|firma_personen_tag|pending_users|speicher_info|inhaber_firmen|inhaber_abo_liste|my_member|abo_status|firma_code)$/;
  function rcOn() { return navigator.onLine || !!window.indexedDB; }
  function rcStore(mode, fn) {
    return oqOpen().then(function (db) { return new Promise(function (res, rej) { var tx = db.transaction("c", mode), rq = fn(tx.objectStore("c")); tx.oncomplete = function () { res(rq && rq.result); }; tx.onerror = tx.onabort = function () { rej(tx.error); }; }); });
  }
  function rcKey(name, args) { return oqUid() + "|" + name + "|" + JSON.stringify(args || {}); }
  async function rcSet(name, args, data) {
    try {
      if (!user || !window.indexedDB) return; var txt = JSON.stringify(data); if (txt && txt.length > 6000000) return;
      await rcStore("readwrite", function (st) { return st.put({ id: rcKey(name, args), uid: oqUid(), name: name, ts: Date.now(), data: data }); });
    } catch (e) { logFehler("11_dateien_speicher rcSet", e); }
  }
  async function rcGet(name, args) { try { if (!user || !window.indexedDB) return null; return (await rcStore("readonly", function (st) { return st.get(rcKey(name, args)); })) || null; } catch (e) { return null; } }
  async function rcClear() { try { await rcStore("readwrite", function (st) { return st.clear(); }); } catch (e) { logFehler("11_dateien_speicher rcClear", e); } try { localStorage.removeItem("wr2:pf"); } catch (e2) { /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */ } }
  async function rcPrune() {
    try {
      var all = await rcStore("readonly", function (st) { return st.getAll(); }); if (!all || all.length < 500) return;
      all.sort(function (a, b) { return a.ts - b.ts; }); var del = all.slice(0, all.length - 400);
      for (var i = 0; i < del.length; i++) { var id = del[i].id; await rcStore("readwrite", function (st) { return st.delete(id); }); }
    } catch (e) { logFehler("11_dateien_speicher rcPrune", e); }
  }
  function rcWrap(client) {
    var orig0 = client.rpc.bind(client);
    var orig = function (n, a, o) { /* Zeitlimit: nach 20 Sekunden ohne Antwort wie ein Netzfehler behandeln */
      var tm; return Promise.race([Promise.resolve(orig0(n, a, o)), new Promise(function (res) { tm = setTimeout(function () { res({ data: null, error: { message: "Failed to fetch (Zeitüberschreitung)" } }); }, 20000); })]).then(function (r) { clearTimeout(tm); return r; }, function (e) { clearTimeout(tm); throw e; });
    };
    client.rpc = async function (name, args, opt) {
      if (!RC_READ.test(name)) return orig(name, args, opt);
      var fromCache = async function (err) { var c = await rcGet(name, args); if (c) return { data: c.data, error: null, count: null, status: 200, statusText: "OK" }; return err || { data: null, error: { message: "Failed to fetch (offline)" } }; };
      if (!navigator.onLine) return fromCache();
      try {
        var r = await orig(name, args, opt);
        if (r && !r.error) rcSet(name, args, r.data);
        else if (r && r.error && isNetErr(r.error)) return fromCache(r);
        return r;
      } catch (e) { var c2 = await fromCache(null); if (c2.error) throw e; return c2; }
    };
  }
  /* Am Morgen mit WLAN: wichtige Listen im Voraus laden, damit sie auf der Baustelle ohne Netz da sind (höchstens alle 6 Stunden) */
  var RC_PF = false;
  async function rcPrefetch(force) {
    if (RC_PF || !sb || !user || !navigator.onLine || isDemo() || !window.indexedDB) return;
    var k = "wr2:pf:" + oqUid(), last = +(localStorage.getItem(k) || 0); if (!force && Date.now() - last < 6 * 3600 * 1000) return;
    RC_PF = true;
    try {
      var pick = function (n, a) { return sb.rpc(n, a).catch(function (e) { logFehler("11_dateien_speicher pick", e); }); };
      await pick("my_member"); await pick("kalk_list"); await pick("ausmass_list"); await pick("soll_get");
      await pick("abnahme_alle"); await pick("aufgabe_list"); await pick("personen_liste"); if (isStaff()) { await pick("kunden_list"); }
      var sl = []; try { sl = sitesList() || []; } catch (e) { logFehler("11_dateien_speicher pick", e); }
      var cnt = 0;
      for (var i = 0; i < sl.length && cnt < 80; i++) { if (!navigator.onLine) return; var nr = sl[i].nr || sl[i][0]; if (!nr) continue; await pick("dateien_list", { p_site: nr }); cnt++; await new Promise(function (r) { setTimeout(r, 120); }); }
      localStorage.setItem(k, String(Date.now())); rcPrune();
    } catch (e) { logFehler("11_dateien_speicher pick", e); } finally { RC_PF = false; }
  }
  /* ---------- Speicher (Supabase Storage): grosse Fotos und Dateien liegen als Datei im privaten Speicher, nur der Eintrag in der Datenbank.
     Ältere Fotos/Dateien (Text in der Datenbank) werden weiter gelesen. Fehlt das Speicher-SQL, wird wie bisher in die Datenbank geschrieben. ---------- */
  var SPB = "firmendateien";
  function spMissing(e) { return /does not exist|could not find|schema cache|PGRST202/i.test(String((e && (e.message || e.code)) || e || "")); }
  function tmo(p, ms) { var t; return Promise.race([Promise.resolve(p), new Promise(function (res) { t = setTimeout(function () { res({ data: null, error: { message: "Failed to fetch (Zeitüberschreitung)" } }); }, ms); })]).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function dataUrlToBlob(u) { var p = String(u).split(","), m = /data:([^;]+)/.exec(p[0]), bin = atob(p[1] || ""), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: m ? m[1] : "application/octet-stream" }); }
  function blobToDataUrl(b) { return new Promise(function (res, rej) { var r = new FileReader(); r.onload = function () { res(String(r.result)); }; r.onerror = function () { rej(r.error); }; r.readAsDataURL(b); }); }
  async function fileB64(f) { return (await blobToDataUrl(f)).split(",")[1] || ""; }
  async function spUpload(blob, ext, ctype) { /* -> {path} | {legacy:true} | {error} */
    var pr; try { pr = await sb.rpc("speicher_pfad", { p_ext: ext }); } catch (e) { return { error: e }; }
    if (pr.error) return spMissing(pr.error) ? { legacy: true } : { error: pr.error };
    var up; try { up = await tmo(sb.storage.from(SPB).upload(pr.data, blob, { contentType: ctype, upsert: false }), 60000); } catch (e) { return { error: e }; }
    if (up.error) return { error: up.error };
    return { path: pr.data };
  }
  async function spRemove(path) { if (!path || typeof path !== "string") return; try { await sb.storage.from(SPB).remove([path]); } catch (e) { logFehler("11_dateien_speicher spRemove", e); } }
  /* Aufräumen: Dateien im Speicher, zu denen es keinen Datenbank-Eintrag mehr gibt (nur Admin/Büro; nur Dateien über 1 Stunde alt) */
  async function spSweep() {
    try {
      if (!sb || !user || isDemo() || !navigator.onLine) return 0;
      var r = await sb.rpc("speicher_waisen"); if (r.error || !Array.isArray(r.data) || !r.data.length) return 0;
      var names = r.data.map(function (x) { return x.name; }).filter(Boolean), n = 0;
      for (var i = 0; i < names.length; i += 50) { var part = names.slice(i, i + 50), d = await sb.storage.from(SPB).remove(part); if (!d.error) n += part.length; }
      return n;
    } catch (e) { return 0; }
  }
  /* Umzug: bisherige Fotos/Dateien (Text in der Datenbank) in den neuen Speicher kopieren. Die alten Daten bleiben bestehen. */
  function b64ToBlob(b64, mime) { var bin = atob(b64 || ""), a = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i); return new Blob([a], { type: mime || "application/octet-stream" }); }
  async function umzugEins(it) { /* -> "ok" | "schon" | Fehlertext */
    var g, blob, ext, mime, size;
    if (it.art === "offerte") {
      g = await sb.rpc("offerte_get2", { p_site: it.name }); if (g.error || !g.data || !g.data[0]) return "Offerte nicht lesbar";
      var og = g.data[0]; if (Array.isArray(og.o_pfade) && og.o_pfade.length) return "schon";
      if (!Array.isArray(og.o_seiten) || !og.o_seiten.length) return "Offerte leer";
      var op = [];
      async function oUndo() { for (var q = 0; q < op.length; q++) await spRemove(op[q]); }
      for (var oi = 0; oi < og.o_seiten.length; oi++) {
        var ob = dataUrlToBlob(og.o_seiten[oi]), ou = await spUpload(ob, "jpg", "image/jpeg");
        if (ou.error) { await oUndo(); return sharedMsg(ou.error); } if (ou.legacy) { await oUndo(); return "Speicher-SQL fehlt"; }
        op.push(ou.path); var od2 = await spDownload(ou.path);
        if (od2.error || !od2.blob || od2.blob.size !== ob.size) { await oUndo(); return "Prüfung fehlgeschlagen"; }
      }
      var os = await sb.rpc("umzug_offerte_setzen", { p_site: it.name, p_pfade: op });
      if (os.error || os.data !== true) { await oUndo(); return os.error ? sharedMsg(os.error) : "Nicht umgestellt"; }
      return "ok";
    }
    if (it.art === "foto") {
      g = await sb.rpc("foto_get2", { p_id: it.id }); if (g.error || !g.data || !g.data[0]) return "Foto nicht lesbar";
      if (g.data[0].storage_path) return "schon"; if (!g.data[0].data) return "Foto leer";
      blob = dataUrlToBlob(g.data[0].data); mime = blob.type || "image/jpeg"; ext = /png/.test(mime) ? "png" : "jpg";
    } else {
      g = await sb.rpc("datei_get2", { p_id: it.id }); if (g.error || !g.data || !g.data[0]) return "Datei nicht lesbar";
      if (g.data[0].storage_path) return "schon"; if (!g.data[0].data) return "Datei leer";
      mime = g.data[0].mime || "application/octet-stream"; blob = b64ToBlob(g.data[0].data, mime); ext = (/\.([A-Za-z0-9]{1,5})$/.exec(g.data[0].name || "") || [])[1] || "bin";
    }
    size = blob.size;
    var u = await spUpload(blob, ext, mime); if (u.error) return sharedMsg(u.error); if (u.legacy) return "Speicher-SQL fehlt";
    var d = await spDownload(u.path); if (d.error || !d.blob || d.blob.size !== size) { spRemove(u.path); return "Prüfung fehlgeschlagen"; }
    var s2 = await sb.rpc("umzug_setzen", { p_art: it.art, p_id: it.id, p_path: u.path, p_size: size });
    if (s2.error || s2.data !== true) { spRemove(u.path); return s2.error ? sharedMsg(s2.error) : "Nicht umgestellt"; }
    return "ok";
  }
  function umzugBox(body) {
    var box = el("div", { style: "border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-top:12px" }), t = el("b", { text: "Umzug in den neuen Speicher" }), st = el("div", { "class": "mut", style: "font-size:.85rem;margin:4px 0", text: "Wird geprüft …" }), go = el("button", { type: "button", "class": "btn primary", text: "Umzug starten" });
    go.style.display = "none"; box.appendChild(t); box.appendChild(st); box.appendChild(go); body.appendChild(box);
    var list = [];
    function zeige(d) { var nf = list.filter(function (x) { return x.art === "foto"; }).length, no = list.filter(function (x) { return x.art === "offerte"; }).length, nd = list.length - nf - no; st.textContent = d || (list.length ? "Noch in der Datenbank: " + nf + " Fotos, " + nd + " Dateien, " + no + " Offerten. Beim Umzug wird nichts gelöscht, die alten Daten bleiben vorerst bestehen." : "Alles ist bereits im neuen Speicher."); go.style.display = list.length ? "" : "none"; }
    (async function () {
      try { var r = await sb.rpc("umzug_liste"); if (r.error) { st.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message || "")) ? "Der Umzug ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)." : sharedMsg(r.error); return; } list = r.data || []; zeige(); } catch (e) { st.textContent = sharedMsg(e); }
    })();
    go.addEventListener("click", async function () {
      if (!navigator.onLine) { st.textContent = "Keine Verbindung."; return; }
      go.disabled = true; var ok = 0, bad = 0, last = "";
      try {
        for (var i = 0; i < list.length; i++) {
          st.textContent = "Umzug: " + (i + 1) + " von " + list.length + " …";
          var e1; try { e1 = await umzugEins(list[i]); } catch (e) { e1 = sharedMsg(e); }
          if (e1 === "ok" || e1 === "schon") ok++; else { bad++; last = e1; if (/Speicher-SQL fehlt/.test(e1)) break; }
        }
        var r2 = await sb.rpc("umzug_liste"); list = (r2 && r2.data) || [];
        zeige(ok + " umgezogen" + (bad ? ", " + bad + " nicht (" + last + "). Nochmal auf «Umzug starten» tippen." : ". Fertig.") + (list.length ? " Noch offen: " + list.length + "." : ""));
      } catch (e) { zeige("Abgebrochen: " + sharedMsg(e) + ". Nochmal auf «Umzug starten» tippen."); } finally { go.disabled = false; }
    });
  }
  async function spDownload(path) { var d = await tmo(sb.storage.from(SPB).download(path), 60000); if (d.error || !d.data) return { error: d.error || { message: "Datei nicht gefunden." } }; return { blob: d.data }; }
  async function fotoPut(kind, ref, note, thumb, dataUrl, w, h) { /* wie sb.rpc("foto_save"): {data: id} | {error} */
    var u = await spUpload(dataUrlToBlob(dataUrl), "jpg", "image/jpeg");
    if (u.error) return { error: u.error };
    if (u.legacy) return sb.rpc("foto_save", { p_kind: kind, p_ref: ref, p_note: note || "", p_thumb: thumb, p_data: dataUrl, p_w: w, p_h: h });
    var r; try { r = await sb.rpc("foto_save2", { p_kind: kind, p_ref: ref, p_note: note || "", p_thumb: thumb, p_path: u.path, p_w: w, p_h: h }); } catch (e) { r = { error: e }; }
    if (r.error) spRemove(u.path);
    return r;
  }
  async function fotoHole(id) { /* wie sb.rpc("foto_get"): {data:[{note, created, data (Bild-Adresse), w, h}]}; wird für ohne Netz im Handy abgelegt */
    var args = { p_id: id };
    if (!navigator.onLine) { var c0 = await rcGet("foto_get", args); if (c0) return { data: c0.data, error: null }; }
    var r; try { r = await sb.rpc("foto_get2", args); } catch (e) { r = { error: e }; }
    if (r.error && spMissing(r.error)) { try { r = await sb.rpc("foto_get", args); } catch (e2) { r = { error: e2 }; } }
    else if (!r.error && r.data && r.data[0] && r.data[0].storage_path) {
      var d = await spDownload(r.data[0].storage_path);
      if (d.error) r = { error: d.error };
      else { var row = Object.assign({}, r.data[0]); row.data = await blobToDataUrl(new Blob([d.blob], { type: "image/jpeg" })); delete row.storage_path; r = { data: [row], error: null }; }
    }
    if (r.error && isNetErr(r.error)) { var c1 = await rcGet("foto_get", args); if (c1) return { data: c1.data, error: null }; }
    if (!r.error && r.data && r.data[0]) rcSet("foto_get", args, r.data);
    return r;
  }
  async function fotoDel(id) { var r = await sb.rpc("foto_delete", { p_id: id }); if (!r.error) spRemove(r.data); return r; }
  async function dateiPut(f, site, ordner) {
    var mime = f.type || "application/octet-stream", u = await spUpload(f, (/\.([A-Za-z0-9]{1,5})$/.exec(f.name || "") || [])[1] || "bin", mime);
    if (u.error) return { error: u.error };
    if (u.legacy) { if (f.size > 4000000) return { error: { message: "Datei zu gross (max. 4 MB)" } }; return sb.rpc("datei_save", { p_site: site, p_ordner: ordner, p_name: f.name, p_mime: mime, p_data: await fileB64(f) }); }
    var r; try { r = await sb.rpc("datei_save2", { p_site: site, p_ordner: ordner, p_name: f.name, p_mime: mime, p_path: u.path, p_size: f.size }); } catch (e) { r = { error: e }; }
    if (r.error) spRemove(u.path);
    return r;
  }
  async function dateiGet(id) { /* wie sb.rpc("datei_get"): {data:[{name, mime, data (Base64)}]} */
    var args = { p_id: id };
    if (!navigator.onLine) { var c0 = await rcGet("datei_get", args); if (c0) return { data: c0.data, error: null }; }
    var r; try { r = await sb.rpc("datei_get2", args); } catch (e) { r = { error: e }; }
    if (r.error && spMissing(r.error)) { try { r = await sb.rpc("datei_get", args); } catch (e2) { r = { error: e2 }; } }
    else if (!r.error && r.data && r.data[0] && r.data[0].storage_path) {
      var d = await spDownload(r.data[0].storage_path);
      if (d.error) r = { error: d.error };
      else { var row = Object.assign({}, r.data[0]); row.data = await fileB64(d.blob); delete row.storage_path; r = { data: [row], error: null }; }
    }
    if (r.error && isNetErr(r.error)) { var c1 = await rcGet("datei_get", args); if (c1) return { data: c1.data, error: null }; }
    if (!r.error && r.data && r.data[0]) rcSet("datei_get", args, r.data);
    return r;
  }
  async function dateiDel(id) { var r = await sb.rpc("datei_delete", { p_id: id }); if (!r.error) spRemove(r.data); return r; }
  function fotoScale(file, maxPx, q) {
    return new Promise(function (ok, no) {
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        var w = im.naturalWidth || 1, h = im.naturalHeight || 1, s = Math.min(1, maxPx / Math.max(w, h)), cw = Math.max(1, Math.round(w * s)), ch = Math.max(1, Math.round(h * s));
        var c = document.createElement("canvas"); c.width = cw; c.height = ch; var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, cw, ch); x.drawImage(im, 0, 0, cw, ch);
        URL.revokeObjectURL(u); ok({ url: c.toDataURL("image/jpeg", q), w: cw, h: ch });
      };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error("Das Bild konnte nicht gelesen werden.")); };
      im.src = u;
    });
  }
  function fotoMsg(e) {
    var m = String((e && e.message) || e || "Fehler");
    if (/foto_/i.test(m) && /schema cache|does not exist|could not find/i.test(m)) return "Fotos sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
    return m.slice(0, 160);
  }
  /* Alle Fotos eines Eintrags löschen (Ausmass/Offerte gelöscht oder verworfen) */
  async function fotoPurge(kind, ref) {
    if (!ref) return; delete FOTOC[kind + "|" + ref];
    if (!sb || !user || !navigator.onLine || isDemo()) return;
    try { var r = await sb.rpc("foto_list", { p_kind: kind, p_ref: ref }); if (r.error || !r.data) return; for (var i = 0; i < r.data.length; i++) { try { await fotoDel(r.data[i].id); } catch (e) { logFehler("11_dateien_speicher fotoPurge", e); } } } catch (e) { logFehler("11_dateien_speicher fotoPurge", e); }
  }
  function fotoReset(kind) { Object.keys(FOTOC).forEach(function (k) { if (k.indexOf(kind + "|") === 0) delete FOTOC[k]; }); }
  function fotoGet(kind, ref, opt) { var k = kind + "|" + ref; return FOTOC[k] || (FOTOC[k] = fotoCtl(kind, ref, opt)); }
  function fotoCtl(kind, ref0, opt) {
    opt = opt || {};
    var c = { kind: kind, ref: ref0, items: [], loaded: false, cache: {} };
    if (!document.getElementById("fotocss")) {
      var cs = document.createElement("style"); cs.id = "fotocss";
      cs.textContent = ".fotobox{margin:14px 0}.fgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:8px 0}" +
        ".fc1{border:1px solid var(--line);border-radius:14px;padding:8px;background:var(--surface);display:flex;flex-direction:column;gap:6px}" +
        ".fc1 img{width:100%;height:120px;object-fit:cover;border-radius:10px;cursor:pointer;display:block}" +
        ".fc1 input[type=text]{width:100%;height:38px;border-radius:10px;padding:0 10px;font-size:.9rem}" +
        ".fc1 .fx{background:none;border:0;color:var(--muted);font-size:.8rem;text-decoration:underline;cursor:pointer;padding:2px}" +
        "#fotobig{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px}" +
        "#fotobig img{max-width:100%;max-height:78vh;border-radius:8px}#fotobig .status{color:#fff}";
      document.head.appendChild(cs);
    }
    var box = el("div", { "class": "fotobox" }), head = el("div", { "class": "lbl", text: opt.head || "Fotos" }), grid = el("div", { "class": "fgrid" }), msg = el("div", { "class": "status", role: "status" });
    var inp = el("input", { type: "file", accept: "image/*", multiple: "multiple" }); inp.style.display = "none";
    var add = el("button", { type: "button", "class": "btn", text: opt.btn || "📷 Foto hinzufügen" });
    box.appendChild(head); box.appendChild(grid); box.appendChild(el("div", { "class": "actions" }, [add])); box.appendChild(inp); box.appendChild(msg);
    c.node = box;
    function say(t, bad) { msg.textContent = t || ""; msg.className = "status" + (bad ? " bad" : ""); }
    function ready() {
      if (isDemo()) { say(DEMO_MSG, 1); return false; }
      if (!sb || !user) { say("Bitte zuerst anmelden.", 1); return false; }
      if (!navigator.onLine && !window.indexedDB) { say("Keine Verbindung. Fotos brauchen Internet.", 1); return false; }
      return true;
    }
    function big(f) {
      var o = el("div", { id: "fotobig", role: "dialog", "aria-modal": "true", "aria-label": "Foto" }), st = el("div", { "class": "status", text: "Einen Moment …" }), cl = el("button", { type: "button", "class": "btn primary", text: "Schliessen" });
      o.appendChild(st); o.appendChild(cl); document.body.appendChild(o);
      cl.addEventListener("click", function () { o.remove(); }); o.addEventListener("click", function (ev) { if (ev.target === o) o.remove(); });
      if (f.q) { var kq = c.cache[f.id]; if (kq) { o.replaceChild(el("img", { src: kq.data, alt: "Foto" }), st); return; } }
      fotoHole(f.id).then(function (r) {
        if (r.error || !r.data || !r.data[0]) { st.textContent = r.error ? fotoMsg(r.error) : "Foto nicht gefunden."; return; }
        var im = el("img", { src: r.data[0].data, alt: f.note || "Foto" }); o.replaceChild(im, st);
      }).catch(function (e) { st.textContent = fotoMsg(e); });
    }
    function draw() {
      grid.textContent = ""; head.textContent = (opt.head || "Fotos") + (c.items.length ? " (" + c.items.length + ")" : ""); if (opt.onChange) { try { opt.onChange(c); } catch (e) { logFehler("11_dateien_speicher draw", e); } }
      c.items.forEach(function (f) {
        var im = el("img", { src: f.thumb, alt: f.note || "Foto" });
        var ni = el("input", { type: "text", placeholder: "Notiz zum Foto", maxlength: "300", "aria-label": "Notiz zum Foto" }); ni.value = f.note || "";
        ni.addEventListener("change", async function () { f.note = ni.value; if (f.q) { try { var qa = (await oqAll()).filter(function (z) { return z.id === "f:" + f.id; })[0]; if (qa) { qa.note = f.note; await oqPut(qa); } } catch (e) { logFehler("11_dateien_speicher ni change", e); } return; } try { var r = await sb.rpc("foto_note", { p_id: f.id, p_note: f.note }); if (r.error) say(fotoMsg(r.error), 1); } catch (e) { say(fotoMsg(e), 1); } });
        var dl = el("button", { type: "button", "class": "fx", text: "Foto entfernen" });
        dl.addEventListener("click", async function () {
          if (!confirm("Foto entfernen?")) return;
          if (f.q) { try { await oqDel("f:" + f.id); } catch (e) { logFehler("11_dateien_speicher dl click", e); } c.items = c.items.filter(function (x) { return x !== f; }); draw(); return; }
          try { var r = await fotoDel(f.id); if (r.error) { say(fotoMsg(r.error), 1); return; } } catch (e) { say(fotoMsg(e), 1); return; }
          c.items = c.items.filter(function (x) { return x !== f; }); draw();
        });
        im.addEventListener("click", function () { big(f); });
        grid.appendChild(el("div", { "class": "fc1" }, [im, ni, dl]));
      });
    }
    c.load = async function () {
      if (c.loaded || !sb || !user || isDemo()) return;
      var qi = [];
      if (window.indexedDB) { try { (await oqAll()).forEach(function (z) { if (z.t === "foto" && z.uid === oqUid() && z.kind === c.kind && z.ref === c.ref && !c.items.some(function (x) { return x.id === z.fid; })) { qi.push({ id: z.fid, q: 1, note: z.note || "", thumb: z.thumb }); c.cache[z.fid] = { data: z.data, w: z.w, h: z.h, created: new Date(z.ts).toISOString() }; } }); } catch (e) { logFehler("11_dateien_speicher load", e); } }
      if (!navigator.onLine) { if (qi.length) { c.items = c.items.concat(qi); draw(); } return; }
      c.loaded = true;
      try { var r = await sb.rpc("foto_list", { p_kind: c.kind, p_ref: c.ref }); if (r.error) { say(fotoMsg(r.error), 1); c.loaded = false; return; } c.items = (r.data || []).map(function (x) { return { id: x.id, note: x.note || "", thumb: x.thumb }; }).concat(qi); draw(); }
      catch (e) { c.loaded = false; }
    };
    add.addEventListener("click", function () { if (ready()) inp.click(); });
    inp.addEventListener("change", async function () {
      var fl = Array.prototype.slice.call(inp.files || []); inp.value = ""; if (!fl.length || !ready()) return;
      for (var i = 0; i < fl.length; i++) {
        say("Foto " + (i + 1) + " von " + fl.length + " wird gespeichert …");
        try {
          var full = await fotoScale(fl[i], 1600, 0.72), th = await fotoScale(fl[i], 280, 0.6);
          var r = null;
          if (navigator.onLine || !window.indexedDB) { try { r = await fotoPut(c.kind, c.ref, "", th.url, full.url, full.w, full.h); } catch (e2) { r = { error: e2 }; } }
          if ((!r || (r.error && isNetErr(r.error))) && window.indexedDB) {
            var fid = "q" + fotoRid(); await oqPut({ id: "f:" + fid, fid: fid, t: "foto", uid: oqUid(), ts: Date.now(), kind: c.kind, ref: c.ref, note: "", thumb: th.url, data: full.url, w: full.w, h: full.h });
            c.items.push({ id: fid, q: 1, note: "", thumb: th.url }); c.cache[fid] = { data: full.url, w: full.w, h: full.h, created: new Date().toISOString() }; draw(); continue;
          }
          if (r.error) throw r.error;
          c.items.push({ id: r.data, note: "", thumb: th.url }); c.cache[r.data] = { data: full.url, w: full.w, h: full.h, created: new Date().toISOString() }; draw();
        } catch (e) { say(fotoMsg(e), 1); return; }
      }
      say("");
    });
    c.all = async function () { /* alle Fotos für ein PDF; out.fehlt = Anzahl nicht ladbarer Fotos (-1: Liste nicht lesbar) */
      var out = []; out.fehlt = 0;
      if (!c.loaded && navigator.onLine && sb && user && !isDemo()) {
        await c.load();
        if (!c.loaded) { out.fehlt = -1; return out; }
      }
      for (var i = 0; i < c.items.length; i++) {
        var it = c.items[i], k = c.cache[it.id];
        if (!k) {
          try {
            var r = await fotoHole(it.id);
            if (r.error) throw r.error;
            if (r.data && r.data[0]) { var d = r.data[0]; k = c.cache[it.id] = { data: d.data, w: d.w, h: d.h, created: d.created }; }
          } catch (e) { logFehler("Foto laden (" + c.kind + ")", e); }
        }
        if (k) out.push({ note: it.note || "", created: k.created, data: k.data, w: k.w, h: k.h });
        else out.fehlt++;
      }
      return out;
    };
    c.cached = function () { var out = []; c.items.forEach(function (it) { var k = c.cache[it.id]; if (k) out.push({ note: it.note || "", created: k.created, data: k.data, w: k.w, h: k.h }); }); return out; };
    c.move = async function (newRef) { var old = c.ref; c.ref = newRef; if (c.items.length && old !== newRef) { try { await sb.rpc("foto_move", { p_kind: c.kind, p_old: old, p_new: newRef }); } catch (e) { logFehler("11_dateien_speicher move", e); } try { if (window.indexedDB) (await oqAll()).forEach(function (z) { if (z.t === "foto" && z.ref === old && z.kind === c.kind) { z.ref = newRef; oqPut(z); } }); } catch (e) { logFehler("11_dateien_speicher move", e); } } };
    c.removeAll = async function () { for (var i = 0; i < c.items.length; i++) { try { if (c.items[i].q) await oqDel("f:" + c.items[i].id); else await fotoDel(c.items[i].id); } catch (e) { logFehler("11_dateien_speicher removeAll", e); } } c.items = []; draw(); };
    draw();
    return c;
  }
  /* Fotoseiten ans Ende eines PDF hängen (2 × 2 pro Seite) */
  /* Hinweistext, wenn beim PDF Fotos fehlen (leer, wenn alles da ist) */
  function fotoHinweis(f) {
    if (!f || !f.fehlt) return "";
    if (f.fehlt < 0) return "Die Fotos konnten nicht geladen werden. Das PDF ist ohne Fotos.";
    return f.fehlt + (f.fehlt === 1 ? " Foto konnte" : " Fotos konnten") + " nicht geladen werden und " + (f.fehlt === 1 ? "fehlt" : "fehlen") + " im PDF.";
  }
  function fotoPdf(doc, fotos, titel, footer) {
    if (!doc || !fotos || !fotos.length) return;
    var X = 15, cw = 87, gap = 6;
    fotos.forEach(function (f, i) {
      var pos = i % 4;
      if (pos === 0) { doc.addPage("a4", "portrait"); doc.setFont("helvetica", "bold"); doc.setFontSize(12); doc.setTextColor(0); doc.text("Fotos – " + (titel || ""), X, 16); doc.setFont("helvetica", "normal"); }
      var bx = X + (pos % 2) * (cw + gap), by = 24 + (pos >> 1) * 128, ar = (f.w && f.h) ? f.w / f.h : 4 / 3, w = cw, h = w / ar;
      if (h > 100) { h = 100; w = h * ar; }
      try { doc.addImage(f.data, "JPEG", bx, by, w, h); doc.setDrawColor(200); doc.setLineWidth(0.2); doc.rect(bx, by, w, h); } catch (e) { logFehler("11_dateien_speicher fotoPdf", e); }
      doc.setFontSize(8.5); doc.setTextColor(60);
      var cap = [f.note, f.created ? dmy(new Date(f.created)) : ""].filter(Boolean).join(" · ");
      doc.text(doc.splitTextToSize(cap, cw).slice(0, 3), bx, by + h + 4.5); doc.setTextColor(0);
    });
    if (footer) { doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(0); doc.text(footer, X, 286); doc.setFont("helvetica", "normal"); }
  }
  /* ---------- Spesen (Beleg oder Pauschal, pro Firma einstellbar) ---------- */
  var SPK = "wr2:fsp", SP_ARTEN = ["Mittagessen", "Parkplatz", "Material", "Sonstiges"], SPOPEN = {};
  function spCfg() { var o = null; try { o = JSON.parse(lsGet(SPK) || "null"); } catch (e) { /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */ } o = o && typeof o === "object" ? o : {}; return { m: o.m || "keine", t: o.t == null ? 23 : o.t, mo: o.mo == null ? 275 : o.mo, ein: (o.ein && typeof o.ein === "object") ? o.ein : {} }; }
  function spMode() { return (user && memberGet()) ? spCfg().m : "keine"; }
  function spArten() { return spMode() === "pauschal" ? SP_ARTEN.slice(1) : SP_ARTEN; }
  function spNum(v) { var x = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(x) && x > 0 ? x : 0; }
  function spChf(x) { return (Math.round(x * 100) / 100).toFixed(2); }
  function spDay(sp, di) { var a = sp && sp[di]; return Array.isArray(a) ? a : []; }
  function spSumOf(sp, di) { var s = 0; spDay(sp, di).forEach(function (x) { s += spNum(x.b); }); return s; }
  function spWeekOf(sp) { var s = 0; for (var i = 0; i < DAYS.length; i++) s += spSumOf(sp, i); return s; }
  function spEmail() { return user && user.email ? String(user.email).toLowerCase() : "x"; }
  function spRef(di, it) { return spEmail() + "|" + state.week + "|" + di + "|" + it.i; }
  function spOpt(di, it, onc) { return { head: "Beleg", btn: "📷 Beleg fotografieren", onChange: onc }; }
  /* Pauschale pro Monat; im Eintrittsmonat anteilig nach Arbeitstagen (Mo–Fr), vor dem Eintritt 0 */
  function spPausch(email, y, m) {
    var c = spCfg(), ein = String(c.ein[String(email || "").toLowerCase()] || ""), ym = y + "-" + pad(m + 1);
    if (ein && ein.slice(0, 7) > ym) return 0; if (!ein || ein.slice(0, 7) < ym) return c.mo;
    var d0 = parseInt(ein.slice(8, 10), 10) || 1, dim = new Date(y, m + 1, 0).getDate(), tot = 0, from = 0;
    for (var d = 1; d <= dim; d++) { var wd = new Date(y, m, d).getDay(); if (wd !== 0 && wd !== 6) { tot++; if (d >= d0) from++; } }
    return tot ? Math.round(c.mo * from / tot * 20) / 20 : c.mo;
  }
  function spCss() {
    if (document.getElementById("spcss")) return; var cs = document.createElement("style"); cs.id = "spcss";
    cs.textContent = ".spbox{margin-top:10px;border:1.5px dashed #cdae6a;border-radius:12px;padding:2px 12px;background:var(--surface);width:fit-content;max-width:100%}.spbox.open{border-style:solid;width:auto;padding:8px 14px}" +
      ".spbox .sph{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;background:none;border:0;padding:6px 0;font-weight:600;font-size:.9rem;color:var(--ink);cursor:pointer;text-align:left}.spbox .sph span+span{color:var(--muted);white-space:nowrap}" +
      ".spi{border:1px solid var(--line);border-radius:14px;padding:10px;margin:10px 0;display:flex;flex-direction:column;gap:8px;background:var(--bg,transparent)}" +
      ".spi select,.spi input[type=text]{width:100%;height:44px;border-radius:12px;padding:0 12px;font-size:1rem}.spi .x{align-self:flex-end;background:none;border:0;color:var(--muted);text-decoration:underline;font-size:.85rem;cursor:pointer}" +
      ".spbox .spn{font-size:.82rem;color:var(--muted);margin:6px 0}";
    document.head.appendChild(cs);
  }
  function spBuild() {
    var mode = spMode(), secs = document.querySelectorAll(".day"); spCss();
    state.days.forEach(function (rows, di) {
      var host = secs[di] && secs[di].querySelector("[data-sp]"); if (!host) return; host.textContent = "";
      if (mode === "keine" || absDay(rows)) { host.hidden = true; return; } host.hidden = false;
      var cfg = spCfg(), open = !!SPOPEN[di];
      host.className = "spbox" + (open ? " open" : "");
      var sumEl = el("span", { text: "" }), lbl = mode === "pauschal" ? "Zusätzliche Spesen (Parkplatz usw.)" : "Spesen";
      function upd() { var s = spSumOf(state.sp, di); sumEl.textContent = (s ? "CHF " + spChf(s) + " " : "") + (open ? "▴" : "▾"); }
      var hd = el("button", { type: "button", "class": "sph", "aria-expanded": open ? "true" : "false" }, [el("span", { text: lbl }), sumEl]); upd();
      hd.addEventListener("click", function () { SPOPEN[di] = !open; spBuild(); });
      host.appendChild(hd); if (!open) return;
      if (mode === "pauschal") host.appendChild(el("div", { "class": "spn", text: "Die Monatspauschale (CHF " + spChf(cfg.mo) + ") ist fix und wird im Monat verrechnet. Hier nur Zusätzliches mit Beleg eintragen." }));
      else host.appendChild(el("div", { "class": "spn", text: "Mit Beleg: Kassenzettel fotografieren und den Betrag vom Zettel eintragen. Mittagessen laut Firma CHF " + spChf(cfg.t) + " pro Tag." }));
      var list = spDay(state.sp, di);
      list.forEach(function (it, k) {
        var sel = el("select", { "aria-label": "Art der Spesen" }); spArten().forEach(function (a) { var o = el("option", { value: a, text: a }); if (a === it.a) o.selected = true; sel.appendChild(o); });
        if (spArten().indexOf(it.a) < 0) { var o2 = el("option", { value: it.a, text: it.a }); o2.selected = true; sel.appendChild(o2); }
        var bi = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "Betrag CHF", "aria-label": "Betrag in Franken" }); bi.value = it.b || "";
        var ni = el("input", { type: "text", autocomplete: "off", placeholder: "Notiz (z. B. Restaurant, Ort)", maxlength: "120", "aria-label": "Notiz" }); ni.value = it.n || "";
        var fc = fotoGet("spesen", spRef(di, it), spOpt(di, it)); fc.load();
        var rm = el("button", { type: "button", "class": "x", text: "Spesen entfernen" });
        sel.addEventListener("change", function () { it.a = sel.value; persist(); upd(); });
        bi.addEventListener("input", function () { it.b = bi.value; persist(); upd(); }); ni.addEventListener("input", function () { it.n = ni.value; persist(); });
        rm.addEventListener("click", function () { if (!confirm("Diese Spesen mit Belegfoto löschen?")) return; fotoPurge("spesen", spRef(di, it)); list.splice(k, 1); persist(); spBuild(); });
        host.appendChild(el("div", { "class": "spi" }, [sel, bi, ni, fc.node, rm]));
      });
      var add = el("button", { type: "button", "class": "btn", text: "+ Spesen hinzufügen" });
      add.addEventListener("click", function () {
        if (!state.sp) state.sp = {}; if (!Array.isArray(state.sp[di])) state.sp[di] = [];
        if (state.sp[di].length >= 10) { toast("Maximal 10 Einträge pro Tag."); return; }
        var a = spArten()[0]; state.sp[di].push({ i: fotoRid(), a: a, b: "", n: "" }); persist(); spBuild();
      });
      host.appendChild(add);
    });
    spPrefetch();
  }
  /* Belegbilder der aktuellen Woche im Hintergrund laden, damit das PDF sofort (ohne Wartezeit) erstellt werden kann */
  async function spPrefetch() {
    if (spMode() === "keine" || !sb || !user || !navigator.onLine) return;
    for (var di = 0; di < DAYS.length; di++) { var l = spDay(state.sp, di); for (var k = 0; k < l.length; k++) { try { var c = fotoGet("spesen", spRef(di, l[k])); await c.load(); await c.all(); } catch (e) { logFehler("Spesen: Belege vorladen", e); } } }
  }
  function spReady() {
    if (spMode() === "keine") return true;
    for (var di = 0; di < DAYS.length; di++) { var l = spDay(state.sp, di); for (var k = 0; k < l.length; k++) { var c = FOTOC["spesen|" + spRef(di, l[k])]; if (!c) { if (navigator.onLine) return false; continue; } if (navigator.onLine && (!c.loaded || c.items.some(function (x) { return !c.cache[x.id]; }))) return false; } }
    return true;
  }
  window.__spPausch = spPausch;
  /* Belegblatt ans Ende des Wochen-PDF */
  function spBelegePdf(doc, st) {
    if (spMode() === "keine" || !st || !st.sp) return;
    var mon = fromKey(st.week), out = [], tot = 0;
    for (var di = 0; di < DAYS.length; di++) {
      spDay(st.sp, di).forEach(function (it) {
        tot += spNum(it.b); var c = FOTOC["spesen|" + spRef(di, it)]; if (!c) return;
        c.cached().forEach(function (f) { out.push({ data: f.data, w: f.w, h: f.h, created: null, note: dayLbl(mon, di).replace(/^\s+/, "") + " · " + it.a + " · CHF " + spChf(spNum(it.b)) + (it.n ? " · " + it.n : "") }); });
      });
    }
    if (out.length) fotoPdf(doc, out, "Belege Spesen · " + (st.name || "") + " · " + dmy(mon) + " – " + dmy(addDays(mon, 4)), "Total Spesen der Woche: CHF " + spChf(tot));
  }
  /* Eigenes PDF nur mit den Belegen der Woche (für den Versand ans Büro); null, wenn keine Belegfotos da sind */
  function spBelegeDoc(st) {
    var J = window.jspdf && window.jspdf.jsPDF; if (!J) return null;
    var doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
    spBelegePdf(doc, st);
    var n = doc.internal && doc.internal.getNumberOfPages ? doc.internal.getNumberOfPages() : 1;
    if (n < 2) return null;
    doc.deletePage(1); return doc;
  }
  /* Einstellung für die Firma (nur Administrator) */
  function closeSpesen() { var o = $("spesen"); if (o) o.remove(); }
  function openSpesen() {
    closeSpesen(); closeMenu(); var cfg = spCfg(), mem = [];
    var ms = el("select", { "aria-label": "Spesen-Art" }, [el("option", { value: "keine", text: "Keine Spesen erfassen" }), el("option", { value: "beleg", text: "Mit Beleg (Kassenzettel-Foto)" }), el("option", { value: "pauschal", text: "Pauschal pro Monat" })]); ms.value = cfg.m;
    var ti = el("input", { type: "text", inputmode: "decimal", "aria-label": "Mittagessen pro Tag" }), mi = el("input", { type: "text", inputmode: "decimal", "aria-label": "Pauschale pro Monat" });
    ti.value = spChf(cfg.t); mi.value = spChf(cfg.mo);
    var tl = el("div", { "class": "lbl", text: "Mittagessen pro Tag (CHF)" }), ml = el("div", { "class": "lbl", text: "Pauschale pro Monat (CHF)" }), el2 = el("div", { "class": "lbl", text: "Eintrittsdatum (nur im Eintrittsmonat wird die Pauschale anteilig gerechnet)" }), box = el("div", {});
    var msg = el("div", { "class": "status", role: "status" }), sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }), cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
    var eins = {};
    function vis() { var m = ms.value; tl.hidden = ti.hidden = m !== "beleg"; ml.hidden = mi.hidden = el2.hidden = box.hidden = m !== "pauschal"; }
    function drawMem() { box.textContent = ""; mem.forEach(function (e) { var d = el("input", { type: "date", "aria-label": "Eintritt " + e }); d.value = cfg.ein[e] || ""; eins[e] = d; box.appendChild(el("div", {}, [el("div", { "class": "mut", text: e }), d])); }); }
    ms.addEventListener("change", vis); vis();
    sb.rpc("members_list").then(function (r) { if (r.error || !Array.isArray(r.data)) return; mem = r.data.map(function (x) { return String(x.email).toLowerCase(); }); drawMem(); }).catch(function (e) { logFehler("11_dateien_speicher ms change", e); });
    sv.addEventListener("click", async function () {
      if (isDemo()) { msg.textContent = DEMO_MSG; msg.className = "status bad"; return; }
      var n = { m: ms.value, t: (function (v, d) { var q = spNum(v); return String(v).trim() === "" || !isFinite(q) ? d : q; })(ti.value, 23), mo: (function (v, d) { var q = spNum(v); return String(v).trim() === "" || !isFinite(q) ? d : q; })(mi.value, 275), ein: {} };
      Object.keys(eins).forEach(function (e) { if (eins[e].value) n.ein[e] = eins[e].value; });
      msg.textContent = "Einen Moment …"; msg.className = "status";
      try { var r = await sb.rpc("firma_spesen_set", { p_cfg: JSON.stringify(n) }); if (r.error) { msg.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message)) ? "In Supabase fehlt noch das Zusatz-SQL «Spesen»." : String(r.error.message).slice(0, 160); msg.className = "status bad"; return; } lsSet(SPK, JSON.stringify(n)); spBuild(); closeSpesen(); toast("Spesen-Einstellung gespeichert ✓"); }
      catch (e) { msg.textContent = String((e && e.message) || e).slice(0, 160); msg.className = "status bad"; }
    });
    cl.addEventListener("click", closeSpesen);
    var sheet = el("div", { "class": "sheet bil" }, [el("h2", { text: "Spesen" }), el("p", { text: "Gilt für alle Mitarbeiter der Firma. Bei «Mit Beleg» fotografiert der Mitarbeiter den Kassenzettel. Bei «Pauschal» ist der Monatsbetrag fix, erfasst werden nur Zusätzliches wie Parkplatz." }), el("div", { "class": "lbl", text: "Art" }), ms, tl, ti, ml, mi, el2, box, msg, el("div", { "class": "actions" }, [sv, cl])]);
    var ov = el("div", { "class": "overlay sites", id: "spesen", role: "dialog", "aria-modal": "true", "aria-label": "Spesen" }, [sheet]);
    ov.addEventListener("click", function (ev) { if (ev.target === ov) closeSpesen(); });
    document.body.appendChild(ov);
  }
  
  
  
  function closeFV() { var o = $("fv"); if (o) o.remove(); }
  function openFV() {
    closeFV(); closeMenu();
    var KEY = "wr2:fv", UG = FV_UG, GB = [1, 2.5, 5, 10, 12.5, 15, 20];
    var GK = [5, 10, 22], st = { fl: "", ug: 0, an: 2, er: "7", rs: "10", gb: [5, 10, 15], vf: 0, gm: "95", gk: [10, 22] };
    try { var sv = JSON.parse(lsGet(KEY) || "null"); if (sv && typeof sv === "object") { st.fl = String(sv.fl || ""); st.ug = sv.ug >= 0 && sv.ug < UG.length ? sv.ug : 0; st.an = sv.an >= 1 && sv.an <= 4 ? sv.an : 2; st.er = String(sv.er || "7"); st.rs = String(sv.rs == null ? "10" : sv.rs); st.vf = sv.vf === 1 ? 1 : 0; st.gm = String(sv.gm || "95"); if (Array.isArray(sv.gk) && sv.gk.length) st.gk = sv.gk.filter(function (g) { return GK.indexOf(g) >= 0; }); if (!st.gk.length) st.gk = [10, 22]; if (Array.isArray(sv.gb) && sv.gb.length) st.gb = sv.gb.filter(function (g) { return GB.indexOf(g) >= 0; }); } } catch (e) { /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */ }
    function pn(v) { var x = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(x) && x > 0 ? x : 0; }
    function nf(x, d) { return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d)).toFixed(d).replace(".", ",").replace(/,0+$/, "").replace(/(,\d)0$/, "$1"); }
    if (!document.getElementById("fvcss")) { var cs = document.createElement("style"); cs.id = "fvcss";
      cs.textContent = "#fv .fc{background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:16px;margin:12px 0}#fv .fl{font-size:.8rem;font-weight:700;color:var(--muted);margin:12px 0 5px}#fv .fl:first-child{margin-top:0}" +
        "#fv input[type=text],#fv select{width:100%;height:46px;border-radius:14px;padding:0 14px;font-size:1.05rem}#fv .row{display:flex;gap:8px;flex-wrap:wrap}" +
        "#fv .chip{flex:1 1 0;min-width:52px;border:1.5px solid var(--line);border-radius:999px;padding:10px 8px;font-weight:700;font-size:.92rem;background:var(--surface);color:var(--muted);cursor:pointer;text-align:center}#fv .chip.on{background:#2c2166;border-color:#2c2166;color:#fff}" +
        "#fv .res{border:1.5px solid #cdae6a;box-shadow:0 6px 16px rgba(0,0,0,.18)}#fv .big{font-size:2.2rem;font-weight:800;line-height:1.1}#fv .kv{display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid var(--line);font-size:.95rem}#fv .kv:first-of-type{border-top:0}#fv .hint{font-size:.78rem;color:var(--muted);margin-top:4px}"; document.head.appendChild(cs); }
    var out = el("div", { "class": "fc res" });
    function save() { try { lsSet(KEY, JSON.stringify(st)); } catch (e) { /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */ } }
    function best(need, arr) { /* kleinste Menge, die reicht; bei Gleichstand weniger Gebinde */
      var g = (arr || st.gb).slice().sort(function (a, b) { return b - a; }); if (!g.length || !need) return null;
      var big = g[0], cap = Math.ceil(need / big) + 1, res = null;
      (function rec(i, left, cur, tot, cnt) {
        if (i === g.length) { if (tot >= need - 1e-9) { if (!res || tot < res.tot - 1e-9 || (Math.abs(tot - res.tot) < 1e-9 && cnt < res.cnt)) res = { tot: tot, cnt: cnt, c: cur.slice() }; } return; }
        var mx = i === 0 ? cap : Math.ceil(need / g[i]);
        for (var n = 0; n <= mx; n++) { if (tot + n * g[i] > need + big) break; cur.push(n); rec(i + 1, left, cur, tot + n * g[i], cnt + n); cur.pop(); }
      })(0, need, [], 0, 0);
      return res ? res.c.map(function (n, i) { return [n, g[i]]; }).filter(function (x) { return x[0] > 0; }) : null;
    }
    function draw() {
      var fl = pn(st.fl), er = pn(st.er), gm = pn(st.gm), sp = st.vf === 1, rs = Math.max(0, parseFloat(String(st.rs).replace(",", ".")) || 0), f = UG[st.ug][1], u = sp ? "kg" : "Liter", ul = sp ? "kg" : "l";
      out.innerHTML = "";
      if (!fl || (sp ? !gm : !er)) { out.appendChild(el("div", { "class": "hint", text: sp ? "Fläche und Verbrauch (g/m²) eintragen, dann erscheint das Ergebnis." : "Fläche und Ergiebigkeit eintragen, dann erscheint das Ergebnis." })); return; }
      var pro = sp ? fl * f * gm / 1000 : fl * f / er, tot = pro * st.an, mit = tot * (1 + rs / 100), bst = best(mit, sp ? st.gk : st.gb);
      out.appendChild(el("div", { "class": "fl", text: "Benötigte Farbe (inkl. Reserve)" })); out.appendChild(el("div", { "class": "big", text: nf(mit, 1) + " " + u }));
      [["Fläche", nf(fl, 1) + " m²"], ["Untergrund-Faktor", "× " + nf(f, 1)], ["Pro Anstrich", nf(pro, 1) + " " + u], ["Gesamt (" + st.an + " Anstrich" + (st.an > 1 ? "e" : "") + ")", nf(tot, 1) + " " + u], ["Reserve " + nf(rs, 0) + " %", "+ " + nf(mit - tot, 1) + " " + u]].forEach(function (r) { out.appendChild(el("div", { "class": "kv" }, [el("span", { text: r[0] }), el("b", { text: r[1] })])); });
      out.appendChild(el("div", { "class": "fl", text: "Gebinde-Empfehlung" }));
      if (!bst) out.appendChild(el("div", { "class": "hint", text: "Bitte mindestens eine Gebindegrösse wählen." }));
      else { var sum = 0; bst.forEach(function (x) { sum += x[0] * x[1]; out.appendChild(el("div", { "class": "kv" }, [el("span", { text: x[0] + " × " + nf(x[1], 1) + " " + ul }), el("b", { text: nf(x[0] * x[1], 1) + " " + ul })])); }); out.appendChild(el("div", { "class": "hint", text: "Zusammen " + nf(sum, 1) + " " + u + (sum - mit >= 0.05 ? " (" + nf(sum - mit, 1) + " " + ul + " mehr als berechnet)" : "") + "." })); }
      out.appendChild(el("div", { "class": "hint", text: sp ? "Richtwerte, Wasser nicht eingerechnet. Massgebend sind die Angaben des Herstellers auf dem Gebinde." : "Richtwerte. Massgebend sind die Angaben des Herstellers auf dem Gebinde." }));
    }
    function inp(key, mode, ph, label) { var i = el("input", { type: "text", inputmode: mode, autocomplete: "off", placeholder: ph, "aria-label": label }); i.value = st[key]; i.addEventListener("input", function () { st[key] = i.value; save(); draw(); }); return i; }
    var sel = el("select", { "aria-label": "Untergrund" }); UG.forEach(function (u, i) { sel.appendChild(el("option", { value: String(i), text: u[0] })); }); sel.value = String(st.ug); sel.addEventListener("change", function () { st.ug = +sel.value; save(); draw(); });
    var anR = el("div", { "class": "row" }), gbR = el("div", { "class": "row" });
    var vfR = el("div", { "class": "row" }), dyn = el("div", {}), gbL = el("div", { "class": "fl", text: "Verfügbare Gebindegrössen" });
    function chips() {
      anR.innerHTML = ""; [1, 2, 3].forEach(function (n) { var b = el("button", { type: "button", "class": "chip" + (st.an === n ? " on" : ""), text: n + "×" }); b.addEventListener("click", function () { st.an = n; save(); chips(); draw(); }); anR.appendChild(b); });
      vfR.innerHTML = ""; [["Streichen / Rollen", 0], ["Spritzen", 1]].forEach(function (v) { var b = el("button", { type: "button", "class": "chip" + (st.vf === v[1] ? " on" : ""), "aria-pressed": String(st.vf === v[1]), text: v[0] }); b.addEventListener("click", function () { st.vf = v[1]; save(); chips(); draw(); }); vfR.appendChild(b); });
      dyn.innerHTML = "";
      if (st.vf === 1) { dyn.appendChild(el("div", { "class": "fl", text: "Verbrauch je Anstrich, unverdünnt (g/m²)" })); dyn.appendChild(inp("gm", "decimal", "z. B. 95", "Verbrauch in Gramm pro m²")); dyn.appendChild(el("div", { "class": "hint", text: "Spritzen, Dispersion. Das Wasser kommt zusätzlich dazu und ist nicht eingerechnet." })); }
      else { dyn.appendChild(el("div", { "class": "fl", text: "Ergiebigkeit pro Liter (m²/l), steht auf dem Gebinde" })); dyn.appendChild(inp("er", "decimal", "z. B. 7", "Ergiebigkeit in m² pro Liter")); }
      gbL.textContent = st.vf === 1 ? "Verfügbare Gebindegrössen (kg)" : "Verfügbare Gebindegrössen";
      var gl = st.vf === 1 ? GK : GB, gs = st.vf === 1 ? st.gk : st.gb;
      gbR.innerHTML = ""; gl.forEach(function (g) { var on = gs.indexOf(g) >= 0, b = el("button", { type: "button", "class": "chip" + (on ? " on" : ""), "aria-pressed": String(on), text: nf(g, 1) + (st.vf === 1 ? " kg" : " l") }); b.addEventListener("click", function () { var k = gs.indexOf(g); if (k >= 0) gs.splice(k, 1); else gs.push(g); save(); chips(); draw(); }); gbR.appendChild(b); });
    }
    var form = el("div", { "class": "fc" }, [el("div", { "class": "fl", text: "Verfahren" }), vfR, el("div", { "class": "fl", text: "Zu streichende Fläche (m²)" }), inp("fl", "decimal", "z. B. 85", "Fläche in m²"), el("div", { "class": "fl", text: "Untergrund" }), sel, el("div", { "class": "fl", text: "Anzahl Anstriche" }), anR,
      dyn, el("div", { "class": "fl", text: "Reserve für Ausbesserungen (%)" }), inp("rs", "decimal", "10", "Reserve in Prozent"), gbL, gbR]);
    chips(); draw();
    var cl = el("button", { type: "button", "class": "btn", text: "Schliessen" }); cl.addEventListener("click", closeFV);
    var sheet = el("div", { "class": "sheet bil" }, [el("h2", { text: "Farbverbrauch-Rechner" }), form, out, el("div", { "class": "actions" }, [cl])]);
    var ov = el("div", { "class": "overlay sites", id: "fv", role: "dialog", "aria-modal": "true", "aria-label": "Farbverbrauch-Rechner" }, [sheet]);
    ov.addEventListener("click", function (ev) { if (ev.target === ov) closeFV(); });
    document.body.appendChild(ov);
  }
  function closeM2() { var o = $("m2"); if (o) o.remove(); }
  function openM2() {
    closeM2(); closeMenu(); fotoReset("ausmass");
    var KEY = "wr2:m2", LK = "wr2:m2list", saved = null;
    function pn(v) { var x = parseFloat(String(v == null ? "" : v).replace(",", ".")); return isFinite(x) && x > 0 ? x : 0; }
    function f2(x) { return (Math.round(x * 100) / 100).toFixed(2).replace(".", ","); }
    function css() {
      if (document.getElementById("m2css")) return; var st = document.createElement("style"); st.id = "m2css";
      st.textContent = "#m2 .fc{background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:16px;margin:12px 0}" +
        "#m2 .fh{display:flex;justify-content:space-between;align-items:baseline;gap:8px}#m2 .fh b{font-size:1.3rem;overflow-wrap:anywhere}" +
        "#m2 .lk{background:none;border:0;color:var(--muted);font-size:.9rem;padding:4px 0;cursor:pointer}" +
        "#m2 .fl{font-size:.8rem;font-weight:700;color:var(--muted);margin:12px 0 5px}#m2 .fl.c{text-align:center}" +
        "#m2 .fc input[type=text]{height:46px;border-radius:14px;padding:0 14px;font-size:1.05rem}" +
        "#m2 .f3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}#m2 .f3 .fl{margin-top:12px}" +
        "#m2 .chips{display:grid;grid-template-columns:repeat(2,minmax(0,150px));gap:10px;justify-content:center}" +
        "#m2 .chip{border:1.5px solid var(--line);border-radius:999px;padding:10px 8px;font-weight:700;font-size:.92rem;background:var(--surface);color:var(--muted);cursor:pointer;text-align:center}" +
        "#m2 .chip.on{background:#2c2166;border-color:#2c2166;color:#fff}" +
        "#m2 .chip.all{grid-column:1/-1;justify-self:center;width:200px;border-color:var(--accent);color:var(--accent-text);background:transparent}#m2 .chip.all.on{background:var(--accent);color:#2a1f05;border-color:var(--accent)}" +
        "#m2 .addw{display:block;margin:10px auto 0;background:none;border:0;color:var(--muted);font-size:.85rem;text-decoration:underline;cursor:pointer}" +
        "#m2 .wb{border-top:1px solid var(--line);padding:8px 0}#m2 .wb:first-of-type{border-top:0}" +
        "#m2 .wr{display:flex;flex-direction:column;gap:2px}#m2 .sts{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:4px}#m2 .stp{display:flex;align-items:center;gap:6px;font-size:.85rem;font-weight:600}#m2 .stp b{min-width:1.4em;text-align:center}#m2 .stp span{min-width:3.9em}#m2 .sts .stp .pl{padding:0;width:38px;height:36px;font-size:1.2rem}" +
        "#m2 .wl{min-width:0;text-align:left;background:none;border:0;padding:6px 0;cursor:pointer;display:flex;flex-direction:column;gap:1px;color:inherit}" +
        "#m2 .wl b{font-size:1rem}#m2 .wl .wa{font-size:.82rem;color:var(--muted)}#m2 .wl .tg{font-size:.72rem;font-weight:700;color:var(--accent-text)}" +
        "#m2 .wl::after{content:'Masse ändern';font-size:.72rem;color:var(--muted);text-decoration:underline}" +
        "#m2 .st{display:flex;align-items:center;gap:3px;font-size:.78rem;color:var(--muted)}" +
        "#m2 .st button{width:28px;height:28px;min-height:0;border-radius:50%;border:1px solid var(--line);background:var(--surface);font-weight:700;font-size:1rem;padding:0;color:var(--ink);cursor:pointer}#m2 .st em{font-style:normal;min-width:14px;text-align:center;font-weight:700;color:var(--ink)}" +
        "#m2 .ep{background:var(--surface-2);border-radius:14px;padding:10px 12px;margin:2px 0 6px}#m2 .ep .er{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#m2 .ep input[type=text]{height:40px;width:88px;text-align:center;padding:0 6px}" +
        "#m2 .ep .btn{min-height:0;height:2.2em;font-size:.85rem}" +
        "#m2 .sts .pl{min-height:0;height:34px;padding:0 20px;font-size:.86rem;font-weight:600;letter-spacing:.01em;border-radius:999px;border:2px solid #d4af5a !important;background:linear-gradient(180deg,#fff,#f3efe2);box-shadow:0 1px 0 #fff inset,0 -2px 3px rgba(212,175,90,.25) inset,0 4px 8px rgba(26,18,68,.22),0 1px 2px rgba(26,18,68,.2) !important;color:inherit;transition:transform .1s,box-shadow .1s}#m2 .sts .pl:active{transform:translateY(2px);box-shadow:0 1px 0 #fff inset,0 1px 2px rgba(26,18,68,.25) !important}" +
        "#m2 .ep .er{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}#m2 .ep .er label{font-size:.78rem;color:var(--muted,#6b7280)}#m2 .ep .er input[type=text]{width:100%}#m2 .ep .er .rs{grid-column:1/-1;justify-self:start;background:none;border:0 !important;box-shadow:none !important;height:auto;padding:4px 0;font-size:.82rem;text-decoration:underline;color:var(--muted,#6b7280)}" +
        "#m2 .std{font-size:.8rem;color:var(--muted);margin-top:6px}" +
        "#m2 .chk{display:flex;align-items:center;gap:10px;margin:14px 0 4px;font-size:1rem}#m2 .chk input{width:24px;height:24px;accent-color:var(--accent)}" +
        "#m2 .res{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;background:var(--surface-2);border-radius:16px;padding:12px 14px;margin-top:12px}#m2 .res small{display:block;color:var(--muted);font-size:.78rem}#m2 .res b{font-size:1.05rem;font-variant-numeric:tabular-nums}#m2 .res .m{color:var(--bad)}" +
        "#m2 .add{display:block;width:100%;border:1.5px dashed var(--line);border-radius:16px;background:transparent;padding:13px;font-weight:700;color:var(--ink);cursor:pointer;margin:6px 0 12px}" +
        "#m2 .tot{background:linear-gradient(135deg,#2c2166,#1d1450);border-radius:22px;padding:18px 18px 16px;color:#fff;box-shadow:inset 0 -4px 0 #d4af5a;margin:6px 0 14px}#m2 .tot h3{margin:0 0 4px;font-size:1.3rem}" +
        "#m2 .tl{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid #ffffff2e}#m2 .tl span:last-child{font-weight:700;white-space:nowrap}" +
        "#m2 .tk{margin-top:12px;color:#cfc9ee;font-size:.85rem}#m2 .tv{font-size:1.6rem;font-weight:800;font-variant-numeric:tabular-nums}#m2 .tg2{font-size:2.3rem;font-weight:800;color:#f1d98f;font-variant-numeric:tabular-nums}";
      document.head.appendChild(st);
    }
    var ed = {};
    function mkWall() { return { on: true, l: "", h: "", t: 0, f: 0 }; }
    function mkRoom(i, h) { var w = []; for (var k = 0; k < 4; k++) w.push(mkWall()); return { n: "Zimmer " + i, dl: "", db: "", h: h, deck: true, walls: w }; }
    function auto(r, j) { return (j === 0 || j === 2) ? pn(r.dl) : ((j === 1 || j === 3) ? pn(r.db) : 0); }
    function norm(o) {
      o.tuer = o.tuer || { b: "1,00", h: "2,10" }; o.fenster = o.fenster || { b: "1,20", h: "1,20" }; o.hoehe = o.hoehe || "2,50"; if (o.grenze === undefined) o.grenze = "3,00";
      o.rooms.forEach(function (r) {
        if (r.h !== undefined && r.walls) return;
        var old = r.walls || [], n = Math.max(4, old.length), w = [];
        r.h = (old[0] && old[0].h) || o.hoehe; r.deck = pn(r.dl) * pn(r.db) > 0;
        for (var j = 0; j < n; j++) {
          var ow = old[j];
          if (ow) w.push({ on: true, l: (pn(ow.l) && Math.abs(pn(ow.l) - auto(r, j)) > 0.004) ? ow.l : "", h: (pn(ow.h) && Math.abs(pn(ow.h) - pn(r.h)) > 0.004) ? ow.h : "", t: ow.t || 0, f: ow.f || 0 });
          else w.push({ on: false, l: "", h: "", t: 0, f: 0 });
        }
        r.walls = w;
      });
      o.rooms.forEach(function (r) { (r.walls || []).forEach(function (w) { /* alte Zähler (Fenster / Türen) in einzelne Öffnungen mit Standardmassen umwandeln */
        if (Array.isArray(w.o)) return; w.o = [];
        for (var q = 0; q < (w.f || 0); q++) w.o.push({ k: "f", b: o.fenster.b, h: o.fenster.h, lt: "" });
        for (var q2 = 0; q2 < (w.t || 0); q2++) w.o.push({ k: "t", b: o.tuer.b, h: o.tuer.h, lt: "" });
        w.f = 0; w.t = 0; }); });
      return o;
    }
    var S = null;
    try { var o = JSON.parse(lsGet(KEY) || "null"); if (o && o.rooms && o.rooms.length) S = norm(o); } catch (e) { /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */ }
    if (!S) S = { rooms: [mkRoom(1, "2,50")], tuer: { b: "1,00", h: "2,10" }, fenster: { b: "1,20", h: "1,20" }, hoehe: "2,50", grenze: "3,00" };
    if (!S.lt) S.lt = "0,20"; if (S.fw === undefined) S.fw = 0; if (S.fd === undefined) S.fd = 0; if (!S.fan) S.fan = 2; if (S.fer === undefined) S.fer = "7";
    function save() { lsSet(KEY, JSON.stringify(S)); }
    
    
    function ueG() { return pn(S.grenze); } /* Übermessung: Öffnungen kleiner als diese Fläche werden nicht abgezogen (0 = alle abziehen) */
    function oA(x) { return pn(x.b) * pn(x.h); }
    function oBig(x) { var a = oA(x); return a > 0 && (ueG() <= 0 || a >= ueG()); } /* ab der Grenze: abziehen, Leibung dazu */
    function oLb(x) { return ueG() > 0 ? (x.k === "t" ? pn(x.b) + 2 * pn(x.h) : 2 * (pn(x.b) + pn(x.h))) * pn(x.lt) : 0; }
    function wc(r, j) {
      var w = r.walls[j], l = pn(w.l) || auto(r, j), hh = pn(w.h) || pn(r.h), m2 = l * hh, raw = 0, ded = 0, lb = 0, ue = false;
      (w.o || []).forEach(function (x) { var a = oA(x); raw += a; if (oBig(x)) { ded += a; lb += oLb(x); } else if (a > 0) ue = true; });
      var ab = m2 ? Math.min(m2, ded) : 0, lbn = m2 ? lb : 0;
      return { on: w.on !== false, l: l, h: hh, m2: m2, ab: ab, lb: lbn, net: m2 - ab + lbn, ch: !!(pn(w.l) || pn(w.h)), ue: !!(m2 && ue) };
    }
    function rc(r) {
      var wm = 0, wa = 0, wn = 0, wl = 0; r.walls.forEach(function (w, j) { var c = wc(r, j); if (c.on) { wm += c.m2; wa += c.ab; wn += c.net; wl += c.lb; } });
      var dk = r.deck ? pn(r.dl) * pn(r.db) : 0; return { wm: wm, wa: wa, wl: wl, wn: wn, dk: dk, tot: wn + dk };
    }
    var wrap = el("div", {}), refs = null;
    var cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
    var sheet = el("div", { "class": "sheet bil" }, [el("h2", { text: "Ausmass" }), wrap, el("div", { "class": "actions" }, [cl])]);
    var ov = el("div", { "class": "overlay sites", id: "m2", role: "dialog", "aria-modal": "true", "aria-label": "Flächen-Rechner" }, [sheet]);
    css();
    function sp(t, st) { var x = el("span", { text: t || "" }); if (st) x.style.cssText = st; return x; }
    function line(children) { return el("div", { style: "display:flex;align-items:center;gap:6px;margin:5px 0;flex-wrap:wrap" }, children); }
    function numIn(obj, key, ph, w) {
      var ip = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: ph || "0,00", "aria-label": ph || "Mass" });
      ip.style.cssText = "min-height:0;height:2.4em;width:" + (w || "4.6em") + ";text-align:center;flex:none"; ip.value = obj[key] || "";
      ip.addEventListener("input", function () { obj[key] = ip.value; save(); calc(); }); return ip;
    }
    function fld(label, aria, obj, key) {
      var ip = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "0,00", "aria-label": aria }); ip.value = obj[key] || "";
      ip.addEventListener("input", function () { obj[key] = ip.value; save(); calc(); });
      return el("div", {}, [el("div", { "class": "fl", text: label }), ip]);
    }
    
    
    function calc() {
      var gD = 0, gW = 0;
      refs.rooms.forEach(function (R, i) {
        var r = S.rooms[i], t = rc(r);
        Object.keys(R.w).forEach(function (j) {
          var c = wc(r, +j), W = R.w[j];
          W.ar.textContent = f2(c.m2) + " m²" + (c.ab ? " · Abzug −" + f2(c.ab) + " m²" : "") + (c.lb ? " · Leibung +" + f2(c.lb) + " m²" : "") + (c.ue ? " · Öffnungen übermessen" : ""); W.tag.textContent = c.ch ? "geändert" : "";
          W.il.placeholder = auto(r, +j) ? f2(auto(r, +j)) : "Länge"; W.ih.placeholder = pn(r.h) ? f2(pn(r.h)) : "Höhe";
        });
        r.walls.forEach(function (w, j) { if (R.chip[j]) R.chip[j].textContent = "Wand " + (j + 1) + " · " + (wc(r, j).l ? f2(wc(r, j).l) : "–"); });
        R.dk.textContent = "Decke streichen (" + f2(pn(r.dl) * pn(r.db)) + " m²)";
        R.a.textContent = f2(t.wm) + " m²"; R.b.textContent = "−" + f2(t.wa) + " m²" + (t.wl ? " +" + f2(t.wl) : ""); R.c.textContent = f2(t.wn) + " m²";
        refs.tn[i].textContent = r.n || "Zimmer"; refs.tv[i].textContent = f2(t.tot) + " m²"; gD += t.dk; gW += t.wn;
      });
      refs.gD.textContent = f2(gD) + " m²"; refs.gW.textContent = f2(gW) + " m²"; refs.gT.textContent = f2(gD + gW) + " m²";
      var er = pn(S.fer), an = S.fan || 2;
      if (refs.fW) { if (!er) { refs.fW.textContent = refs.fD.textContent = refs.fT.textContent = "–"; } else {
        var lw = gW * FV_UG[S.fw || 0][1] / er * an * 1.1, ld = gD * FV_UG[S.fd || 0][1] / er * an * 1.1, fl1 = function (x) { return (Math.round(x * 10) / 10).toFixed(1).replace(".", ","); };
        refs.fW.textContent = fl1(lw) + " l"; refs.fD.textContent = fl1(ld) + " l"; refs.fT.textContent = fl1(lw + ld) + " Liter"; } }
    }
    function draw() {
      wrap.textContent = ""; refs = { rooms: [], tn: [], tv: [] };
      var tt = el("input", { type: "text", autocomplete: "off", placeholder: "Bezeichnung / Baustelle (für PDF und Speichern)", "aria-label": "Bezeichnung" }); tt.value = S.titel || "";
      tt.addEventListener("input", function () { S.titel = tt.value; save(); }); wrap.appendChild(tt);
      var set = el("details", {}); set.appendChild(el("summary", { text: "Abzüge einstellen (Standardwerte)" }));
      set.appendChild(line([sp("Tür", "min-width:4.2em"), numIn(S.tuer, "b", "Breite"), sp("×"), numIn(S.tuer, "h", "Höhe"), sp("m")]));
      set.appendChild(line([sp("Fenster", "min-width:4.2em"), numIn(S.fenster, "b", "Breite"), sp("×"), numIn(S.fenster, "h", "Höhe"), sp("m")]));
      set.appendChild(line([sp("Leibungstiefe", "min-width:4.2em"), numIn(S, "lt", "0,20"), sp("m (Standard für Fenster und Türen)")]));
      set.appendChild(line([sp("Öffnungen unter", "min-width:4.2em"), numIn(S, "grenze", "3,00"), sp("m² nicht abziehen (übermessen). 0 = immer abziehen.")]));
      set.appendChild(line([sp("Wandhöhe", "min-width:4.2em"), numIn(S, "hoehe", "Höhe"), sp("m (für neue Zimmer)")]));
      wrap.appendChild(set);
      function ugSel(key, label) { var sl = el("select", { "aria-label": label, style: "width:100%;height:46px;border-radius:14px;padding:0 14px;font-size:1rem" }); FV_UG.forEach(function (u, i) { sl.appendChild(el("option", { value: String(i), text: u[0] })); }); sl.value = String(S[key] || 0); sl.addEventListener("change", function () { S[key] = +sl.value; save(); calc(); }); return el("div", {}, [el("div", { "class": "fl", text: label }), sl]); }
      var fb = el("div", { "class": "fc", style: "border:1.5px solid #cdae6a" }); fb.appendChild(el("div", { "class": "fh" }, [el("b", { text: "Farbe (ca.)", style: "font-size:1.1rem" })]));
      fb.appendChild(ugSel("fw", "Untergrund Wände")); fb.appendChild(ugSel("fd", "Untergrund Decke"));
      var anR = el("div", { "class": "chips", style: "grid-template-columns:repeat(3,minmax(0,1fr));max-width:none" }); [1, 2, 3].forEach(function (n) { var b = el("button", { type: "button", "class": "chip" + ((S.fan || 2) === n ? " on" : ""), text: n + "×" }); b.addEventListener("click", function () { S.fan = n; save(); Array.prototype.forEach.call(anR.children, function (c, k) { c.classList.toggle("on", k + 1 === n); }); calc(); }); anR.appendChild(b); });
      fb.appendChild(el("div", { "class": "fl", text: "Anzahl Anstriche" })); fb.appendChild(anR);
      var ei = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: "z. B. 7", "aria-label": "Ergiebigkeit in m² pro Liter" }); ei.value = S.fer || ""; ei.addEventListener("input", function () { S.fer = ei.value; save(); calc(); });
      fb.appendChild(el("div", { "class": "fl", text: "Ergiebigkeit (m²/l), steht auf dem Gebinde" })); fb.appendChild(ei);
      wrap.appendChild(fb);
      S.rooms.forEach(function (r, i) {
        var R = { w: {}, chip: {} }, card = el("div", { "class": "fc" });
        var hn = el("b", { text: r.n || "Zimmer" }), rm = el("button", { type: "button", "class": "lk", text: "Entfernen" });
        rm.addEventListener("click", function () { if (!confirm("«" + (r.n || "Zimmer") + "» entfernen?")) return; S.rooms.splice(i, 1); if (!S.rooms.length) S.rooms.push(mkRoom(1, S.hoehe || "2,50")); save(); draw(); calc(); });
        card.appendChild(el("div", { "class": "fh" }, [hn, rm]));
        card.appendChild(el("div", { "class": "fl", text: "Raumbezeichnung" }));
        var nm = el("input", { type: "text", autocomplete: "off", "aria-label": "Name des Zimmers" }); nm.value = r.n; nm.addEventListener("input", function () { r.n = nm.value; hn.textContent = r.n || "Zimmer"; save(); calc(); }); card.appendChild(nm);
        card.appendChild(el("div", { "class": "f3" }, [fld("Länge (m)", "Länge", r, "dl"), fld("Breite (m)", "Breite", r, "db"), fld("Höhe (m)", "Höhe", r, "h")]));
        card.appendChild(el("div", { "class": "fl c", text: "Welche Wände werden gestrichen?" }));
        var chips = el("div", { "class": "chips" }), allOn = r.walls.every(function (w) { return w.on !== false; });
        r.walls.forEach(function (w, j) {
          var on = w.on !== false, b = el("button", { type: "button", "class": "chip" + (on ? " on" : ""), "aria-pressed": on ? "true" : "false" }); R.chip[j] = b;
          b.addEventListener("click", function () { w.on = !on; save(); draw(); calc(); }); chips.appendChild(b);
        });
        var al = el("button", { type: "button", "class": "chip all" + (allOn ? " on" : ""), "aria-pressed": allOn ? "true" : "false", text: "Alle Wände" });
        al.addEventListener("click", function () { r.walls.forEach(function (w) { w.on = true; }); save(); draw(); calc(); }); chips.appendChild(al);
        card.appendChild(chips);
        var aw = el("button", { type: "button", "class": "addw", text: "+ weitere Wand (z. B. Nische)" });
        aw.addEventListener("click", function () { r.walls.push(mkWall()); ed[i + "-" + (r.walls.length - 1)] = true; save(); draw(); calc(); }); card.appendChild(aw);
        var any = r.walls.some(function (w) { return w.on !== false; });
        card.appendChild(el("div", { "class": "fl", text: any ? "Masse und Abzüge pro Wand" : "Keine Wand gewählt" }));
        r.walls.forEach(function (w, j) {
          if (w.on === false) return;
          var key = i + "-" + j, W = {}, box = el("div", { "class": "wb" });
          W.ar = el("span", { "class": "wa" }); W.tag = el("span", { "class": "tg" });
          var left = el("button", { type: "button", "class": "wl", "aria-label": "Wand " + (j + 1) + " Masse ändern" }, [el("b", { text: "Wand " + (j + 1) }), W.ar, W.tag]);
          function stp(k, nm) {
            var n = (w.o || []).filter(function (x) { return x.k === k; }).length;
            var mi = el("button", { type: "button", "class": "btn pl", text: "−", "aria-label": nm + " weniger" }), pl = el("button", { type: "button", "class": "btn pl", text: "+", "aria-label": nm + " mehr" });
            mi.addEventListener("click", function () { var o2 = w.o || []; for (var q = o2.length - 1; q >= 0; q--) if (o2[q].k === k) { o2.splice(q, 1); break; } save(); draw(); calc(); });
            pl.addEventListener("click", function () { var d = k === "t" ? S.tuer : S.fenster, x = { k: k, b: d.b, h: d.h, lt: "" }; if (oBig(x)) { if (!(pn(S.lt) > 0)) S.lt = "0,20"; x.lt = S.lt; } (w.o = w.o || []).push(x); save(); draw(); calc(); });
            return el("div", { "class": "stp" }, [el("span", { text: nm }), mi, el("b", { text: String(n) }), pl]);
          }
          var row = el("div", { "class": "wr" }, [left, el("div", { "class": "sts" }, [stp("f", "Fenster"), stp("t", "Türen")])]);
          var ol = el("div", { "class": "ol" }), grp = {};
          (w.o || []).forEach(function (x) { var g = x.k + "|" + x.b + "|" + x.h + "|" + x.lt; (grp[g] = grp[g] || { x: x, n: 0 }).n++; });
          Object.keys(grp).forEach(function (g) {
            var x = grp[g].x, n = grp[g].n, a = oA(x), big = oBig(x);
            ol.appendChild(el("div", { style: "font-size:.85rem;margin:3px 0", text: n + " × " + (x.k === "t" ? "Tür " : "Fenster ") + f2(pn(x.b)) + " × " + f2(pn(x.h)) + " m = " + f2(a * n) + " m² · " + (big ? "abgezogen, Leibung +" + f2(oLb(x) * n) + " m²" : "übermessen") }));
          });
          var ep = el("div", { "class": "ep" }); ep.hidden = !ed[key];
          W.il = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", "aria-label": "Wandlänge" }); W.il.value = w.l || "";
          W.ih = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", "aria-label": "Wandhöhe" }); W.ih.value = w.h || "";
          W.il.addEventListener("input", function () { w.l = W.il.value; save(); calc(); }); W.ih.addEventListener("input", function () { w.h = W.ih.value; save(); calc(); });
          var rs = el("button", { type: "button", "class": "btn rs", text: "Automatisch aus Zimmermassen" }); rs.addEventListener("click", function () { w.l = ""; w.h = ""; save(); draw(); calc(); });
          var er = el("div", { "class": "er" }, [el("label", { text: "Wandlänge (m)" }), el("label", { text: "Wandhöhe (m)" }), W.il, W.ih, rs]);
          if (j >= 4) { var dw = el("button", { type: "button", "class": "btn", text: "Wand entfernen" }); dw.addEventListener("click", function () { r.walls.splice(j, 1); ed = {}; save(); draw(); calc(); }); er.appendChild(dw); }
          ep.appendChild(er);
          left.addEventListener("click", function () { ed[key] = !ed[key]; ep.hidden = !ed[key]; if (!ep.hidden) W.il.focus(); });
          box.appendChild(row); if ((w.o || []).length) box.appendChild(ol); box.appendChild(ep); card.appendChild(box); R.w[j] = W;
        });
        card.appendChild(el("div", { "class": "std", text: "Standard: Fenster " + f2(pn(S.fenster.b)) + " × " + f2(pn(S.fenster.h)) + " m · Tür " + f2(pn(S.tuer.b)) + " × " + f2(pn(S.tuer.h)) + " m (änderbar oben)" }));
        var cb = el("input", { type: "checkbox", id: "m2d" + i }); cb.checked = !!r.deck; R.dk = el("span", {});
        cb.addEventListener("change", function () { r.deck = cb.checked; save(); calc(); });
        var lab = el("label", { "for": "m2d" + i, "class": "chk" }, [cb, R.dk]); card.appendChild(lab);
        function cell(l, c) { var v = el("b", { "class": c || "" }); return { box: el("div", {}, [el("small", { text: l }), v]), v: v }; }
        var a = cell("Wandfläche"), b2 = cell("Abzüge", "m"), c2 = cell("Netto Wand"); R.a = a.v; R.b = b2.v; R.c = c2.v;
        card.appendChild(el("div", { "class": "res" }, [a.box, b2.box, c2.box]));
        wrap.appendChild(card); refs.rooms.push(R);
      });
      var ar = el("button", { type: "button", "class": "add", text: "+ Zimmer hinzufügen" });
      ar.addEventListener("click", function () { S.rooms.push(mkRoom(S.rooms.length + 1, S.hoehe || "2,50")); save(); draw(); calc(); });
      wrap.appendChild(ar);
      var tot = el("div", { "class": "tot" }, [el("h3", { text: "Gesamtaufmass" })]);
      S.rooms.forEach(function (r, i) { var n = el("span", {}), v = el("span", {}); refs.tn.push(n); refs.tv.push(v); tot.appendChild(el("div", { "class": "tl" }, [n, v])); });
      function big(label, cls) { var v = el("div", { "class": cls }); tot.appendChild(el("div", { "class": "tk", text: label })); tot.appendChild(v); return v; }
      refs.gW = big("Wandfläche netto (gesamt)", "tv"); refs.gD = big("Deckenfläche (gesamt)", "tv"); refs.gT = big("Gesamtfläche", "tg2");
      refs.fW = big("Farbe Wände ca. (inkl. 10 % Reserve)", "tv"); refs.fD = big("Farbe Decke ca. (inkl. 10 % Reserve)", "tv"); refs.fT = big("Farbe total ca.", "tg2");
      wrap.appendChild(tot);
      if (!S.fid) { S.fid = fotoRid(); save(); } var fcM = fotoGet("ausmass", S.fid); wrap.appendChild(fcM.node); fcM.load();
      var pdfB = el("button", { type: "button", "class": "btn primary", text: "PDF erstellen (A4)" }), saveB = el("button", { type: "button", "class": "btn", text: "Speichern" }), newB = el("button", { type: "button", "class": "btn", text: "Neues Ausmass" });
      pdfB.addEventListener("click", async function () {
        var doc = null; try { doc = buildM2Pdf(); } catch (e) { logFehler("11_dateien_speicher pdfB click", e); }
        if (!doc) { toast("Das PDF konnte nicht erstellt werden."); return; }
        var fw = "";
        try { var fa = await fotoGet("ausmass", S.fid).all(); fw = fotoHinweis(fa); fotoPdf(doc, fa, "Ausmass " + (S.titel || "")); }
        catch (e) { logFehler("Ausmass: Fotos ins PDF", e); fw = "Die Fotos konnten nicht ins PDF übernommen werden."; }
        if (fw) toast(fw);
        await sharePdf(doc, "Ausmass_" + ((S.titel || "").replace(/[^\w\-äöüÄÖÜ]+/g, "_").slice(0, 30) || key(new Date())) + ".pdf", "Ausmass");
      });
      saveB.addEventListener("click", function () {
        if (isDemo()) { toast(DEMO_MSG); return; }
        var l = listGet(), t = (S.titel || "").trim() || ("Ausmass " + dmy(new Date())), ex = l.filter(function (x) { return x.t === t; })[0];
        var rec = { t: t, d: new Date().toISOString(), data: JSON.parse(JSON.stringify(S)) }; if (ex) l[l.indexOf(ex)] = rec; else l.unshift(rec);
        lsSet(LK, JSON.stringify(l.slice(0, 50))); drawSaved();
        remote("ausmass_save", { p_titel: t, p_data: rec.data }).then(function (m) { toast(m === "" ? "Gespeichert: " + t + " (auf allen Geräten)" : "Gespeichert: " + t + " (nur auf diesem Gerät)"); });
      });
      newB.addEventListener("click", function () { if (!confirm("Neues, leeres Ausmass beginnen? Das aktuelle bleibt nur erhalten, wenn du es vorher gespeichert hast (sonst werden auch die Fotos gelöscht).")) return; var am0 = S.fid; S = { rooms: [mkRoom(1, S.hoehe || "2,50")], tuer: S.tuer, fenster: S.fenster, hoehe: S.hoehe, titel: "" }; ed = {}; save(); if (am0 && !listGet().some(function (y) { return y.data && y.data.fid === am0; })) fotoPurge("ausmass", am0); draw(); calc(); window.scrollTo(0, 0); sheet.scrollTop = 0; });
      wrap.appendChild(el("div", { "class": "actions" }, [pdfB, saveB, newB]));
      saved = el("div", {}); wrap.appendChild(saved); drawSaved();
    }
    async function remote(fn, args) { try { var r = await sb.rpc(fn, args); return r.error ? String(r.error.message || "Fehler") : ""; } catch (e) { return String(e && e.message || e); } }
    async function pull() {
      try {
        var r = await sb.rpc("ausmass_list"); if (r.error || !Array.isArray(r.data)) return;
        var rem = r.data, have = {}; rem.forEach(function (x) { have[x.titel] = 1; });
        var MIG = "wr2:m2mig";
        if (!lsGet(MIG)) { var loc = listGet(); for (var i = 0; i < loc.length; i++) { if (!have[loc[i].t]) { var m = await remote("ausmass_save", { p_titel: loc[i].t, p_data: loc[i].data }); if (m === "") { rem.push({ titel: loc[i].t, data: loc[i].data, updated: loc[i].d }); have[loc[i].t] = 1; } } } lsSet(MIG, "1"); }
        lsSet(LK, JSON.stringify(rem.map(function (x) { return { t: x.titel, d: x.updated, data: x.data }; }).slice(0, 200)));
        if (saved && saved.isConnected) drawSaved();
      } catch (e) { logFehler("11_dateien_speicher pull", e); }
    }
    function listGet() { try { var a = JSON.parse(lsGet(LK) || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
    function drawSaved() {
      saved.textContent = ""; var l = listGet(); if (!l.length) return;
      saved.appendChild(el("div", { "class": "lbl", text: "Gespeicherte Ausmasse" }));
      var ls = el("div", { "class": "slist", role: "list" });
      l.forEach(function (x, i) {
        var d = el("button", { type: "button", "class": "btn", text: "Löschen" }); d.style.cssText = "min-height:0;height:2.2em";
        var tx = el("span", { text: x.t + " · " + dmy(new Date(x.d)) }); tx.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere";
        var row = el("div", { "class": "srow tap", role: "listitem" }, [tx, d]);
        rowTap(row, function () { S = norm(JSON.parse(JSON.stringify(x.data))); ed = {}; save(); draw(); calc(); window.scrollTo(0, 0); sheet.scrollTop = 0; });
        d.addEventListener("click", function (e) { e.stopPropagation(); if (!confirm("«" + x.t + "» löschen?")) return; var fid = x.data && x.data.fid, q = listGet(); q.splice(i, 1); lsSet(LK, JSON.stringify(q)); drawSaved(); remote("ausmass_delete", { p_titel: x.t }); if (fid) { fotoPurge("ausmass", fid); if (S.fid === fid) { S.fid = fotoRid(); save(); draw(); calc(); } } });
        ls.appendChild(row);
      });
      saved.appendChild(ls);
    }
    function buildM2Pdf() {
      var J = window.jspdf && window.jspdf.jsPDF; if (!J) return null;
      var doc = new J({ orientation: "portrait", unit: "mm", format: "a4" }), mb = memberGet(), y = 16, X = 15, R = 195;
      function chk(h) { if (y + h > 282) { doc.addPage(); y = 16; } }
      function T(t, x, yy, o) { doc.text(String(t), x, yy, o); }
      doc.setFont("helvetica", "bold"); doc.setFontSize(16); T("Ausmass", X, y); doc.setFontSize(9); doc.setFont("helvetica", "normal"); T(((mb && mb.firma) || "") + "   " + dmy(new Date()), R, y, { align: "right" }); y += 7;
      doc.setFontSize(11); doc.setFont("helvetica", "bold"); T(S.titel || "", X, y); y += 3; doc.setLineWidth(0.4); doc.line(X, y, R, y); y += 6;
      var gD = 0, gW = 0;
      S.rooms.forEach(function (r) {
        var t = rc(r); chk(30);
        doc.setFont("helvetica", "bold"); doc.setFontSize(11); T(r.n || "Zimmer", X, y); doc.setFont("helvetica", "normal"); doc.setFontSize(8.5); T("Höhe " + f2(pn(r.h)) + " m", R, y, { align: "right" }); y += 6; doc.setFontSize(9.5);
        if (r.deck) { T("Decke  " + f2(pn(r.dl)) + " × " + f2(pn(r.db)), X + 3, y); T(f2(t.dk) + " m²", R, y, { align: "right" }); y += 5.5; }
        r.walls.forEach(function (w, j) {
          var c = wc(r, j); if (!c.on) return; chk(12);
          T("Wand " + (j + 1) + "  " + f2(c.l) + " × " + f2(c.h), X + 3, y); T(f2(c.m2) + " m²", R, y, { align: "right" }); y += 5;
          if ((w.o || []).length) {
            doc.setFontSize(8.5);
            w.o.forEach(function (x) { chk(10); var a = oA(x); if (oBig(x)) { T((x.k === "t" ? "Tür " : "Fenster ") + f2(pn(x.b)) + " × " + f2(pn(x.h)) + " = " + f2(a) + " m²  →  Abzug −" + f2(a) + " m²" + (pn(x.lt) > 0 ? ", Leibung " + f2(pn(x.lt)) + " m tief +" + f2(oLb(x)) + " m²" : ""), X + 8, y); } else { T((x.k === "t" ? "Tür " : "Fenster ") + f2(pn(x.b)) + " × " + f2(pn(x.h)) + " = " + f2(a) + " m²  →  übermessen", X + 8, y); } y += 4.5; });
            if (c.ab || c.lb) { T("Netto Wand " + f2(c.net) + " m²", X + 8, y); y += 4.5; }
            doc.setFontSize(9.5); y += 0.5;
          }
        });
        chk(14); doc.setLineWidth(0.2); doc.line(X, y - 1.5, R, y - 1.5); y += 2;
        T((r.deck ? "Decke " + f2(t.dk) + " m²  ·  " : "") + "Wände nach Abzug " + f2(t.wn) + " m²", X + 3, y); doc.setFont("helvetica", "bold"); T((r.n || "Zimmer") + ": " + f2(t.tot) + " m²", R, y, { align: "right" }); doc.setFont("helvetica", "normal"); y += 9; gD += t.dk; gW += t.wn;
      });
      chk(22); doc.setLineWidth(0.5); doc.line(X, y, R, y); y += 6; doc.setFontSize(10); T("Alle Decken", X, y); T(f2(gD) + " m²", R, y, { align: "right" }); y += 5.5; T("Alle Wände (nach Abzug)", X, y); T(f2(gW) + " m²", R, y, { align: "right" }); y += 7;
      doc.setFont("helvetica", "bold"); doc.setFontSize(12); T("Gesamt", X, y); T(f2(gD + gW) + " m²", R, y, { align: "right" });
      doc.setFont("helvetica", "normal"); doc.setFontSize(8); T("Abzug Tür " + f2(pn(S.tuer.b)) + " × " + f2(pn(S.tuer.h)) + " m, Fenster " + f2(pn(S.fenster.b)) + " × " + f2(pn(S.fenster.h)) + " m" + (ueG() > 0 ? ". Öffnungen unter " + f2(ueG()) + " m² werden nicht abgezogen (übermessen). Ab " + f2(ueG()) + " m²: Abzug, Leibung wird addiert." : ""), X, 290);
      return doc;
    }
    cl.addEventListener("click", closeM2); ov.addEventListener("click", function (e) { if (e.target === ov) closeM2(); });
    document.body.appendChild(ov); draw(); calc(); pull();
  }

