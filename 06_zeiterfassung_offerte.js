"use strict";
/* Wochenrapport / Bader Design: Teil 06_zeiterfassung_offerte (Ladereihenfolge siehe index.html) */
  /* ---------- Zeiterfassung für Temporäre (Administrator und Büro): Chips, Tage prüfen und korrigieren, PDF ---------- */
  function closeStempel() { var o = $("stempelAdm"); if (o) o.remove(); }
  function stMsg(er) { var m = String((er && er.message) || er || ""); return /schema cache|does not exist|could not find/i.test(m) ? "Die Zeiterfassung ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)." : sharedMsg(er); }
  function stHm(iso) { if (!iso) return ""; var z = zp(iso); return pad(z.h) + ":" + pad(z.m); }
  function stMin(iso) { return Math.floor(Date.parse(iso) / 60000); }
  function stZ(dk, hm) { /* Datum + Uhrzeit in Schweizer Zeit → ISO, unabhängig von der Zeitzone des Geräts */
    var p = dk.split("-"), t = hm.split(":"), g = Date.UTC(+p[0], +p[1] - 1, +p[2], +t[0], +t[1]), d = g;
    for (var i = 0; i < 2; i++) { var z = zp(new Date(d).toISOString()), as = Date.UTC(+z.k.slice(0, 4), +z.k.slice(5, 7) - 1, +z.k.slice(8, 10), z.h, z.m); d += g - as; }
    return new Date(d).toISOString();
  }
  function stIso(dk, hm, after) { /* "JJJJ-MM-TT" + "HH:MM" (Schweizer Zeit) → ISO; after: Zeit gehört zum Folgetag, falls sie vor «after» liegt */
    if (!hm) return null; var iso = stZ(dk, hm);
    if (after && Date.parse(iso) <= Date.parse(after)) iso = stZ(key(addDays(fromKey(dk), 1)), hm);
    return iso;
  }
  function stPausen(r) { var a = Array.isArray(r.pausen) ? r.pausen : []; if (!a.length && r.p_von) a = [{ von: r.p_von, bis: r.p_bis || null }]; return a; }
  function stPz(r) { return stPausen(r).map(function (x) { return stHm(x.von) + "–" + (x.bis ? stHm(x.bis) : "?"); }).join(", "); }
  function stCalc(r, defPause) { /* Pause und Arbeitszeit eines Tages; «art» sagt, woher die Pause kommt */
    var o = { pause: 0, art: "auto", work: null }, ps = stPausen(r), zu = ps.filter(function (x) { return x.von && x.bis; });
    if (r.pause_man != null) { o.pause = r.pause_man; o.art = "korr"; }
    else if (zu.length) { zu.forEach(function (x) { o.pause += Math.max(0, stMin(x.bis) - stMin(x.von)); }); o.art = "gestempelt"; }
    else o.pause = defPause;
    o.offen = ps.some(function (x) { return x.von && !x.bis; });
    if (r.ein && r.aus) o.work = Math.max(0, stMin(r.aus) - stMin(r.ein) - o.pause);
    return o;
  }
  function stStd(min) { return min == null ? "–" : hm(min); } /* Stunden.Minuten wie im Wochenrapport */
  function stHv(iso) { if (!iso) return ""; var z = zp(iso); return z.h + "." + pad(z.m); }
  function stKorr(r) { var k = String(r.korr || "").split(",").filter(Boolean); return k.length ? k.join(", ") : ""; }
  function stSegs(r) { /* Abschnitte eines Stempeltags: erste Baustelle ab Einstempeln, dann jeder Baustellenwechsel (r.segs) */
    if (!r || !r.ein) return [];
    var out = [{ nr: r.nr || "", obj: r.obj || "", von: r.ein }], x = Array.isArray(r.segs) ? r.segs : [];
    x.forEach(function (g) { if (g && g.von) out.push({ nr: g.nr || "", obj: g.obj || "", von: g.von, handy: !!g.handy }); });
    for (var i = 1; i < out.length; i++) { var j = i; while (j > 1 && Date.parse(out[j].von) < Date.parse(out[j - 1].von)) { var tmp = out[j]; out[j] = out[j - 1]; out[j - 1] = tmp; j--; } }
    for (var k = 0; k < out.length; k++) out[k].bis = k < out.length - 1 ? out[k + 1].von : (r.aus || null);
    return out;
  }
  function stSegRows(r, defPause) { /* Abschnitte mit Pause und Arbeitszeit. Die Pause gilt einmal pro Tag: gestempelte Pausen zählen dort, wo sie liegen, Standard/Hand-Pause beim längsten Abschnitt. */
    var sg = stSegs(r); if (!sg.length) return [];
    var c = stCalc(r, defPause), mins = function (a, b) { return Math.max(0, stMin(b) - stMin(a)); };
    sg.forEach(function (g) { g.pause = 0; g.gross = g.bis ? mins(g.von, g.bis) : 0; });
    function rest(m) { /* übrige Pausenminuten auf abgeschlossene Abschnitte verteilen: zuerst der längste, nie mehr als sein Platz */
      var ix = []; sg.forEach(function (g, i) { if (g.bis) ix.push(i); }); ix.sort(function (p, q) { return sg[q].gross - sg[p].gross; });
      ix.forEach(function (i) { if (m <= 0) return; var f = Math.max(0, sg[i].gross - sg[i].pause), t = Math.min(f, m); sg[i].pause += t; m -= t; });
      if (m > 0 && ix.length) sg[ix[0]].pause += m; /* mehr Pause als Zeit: Rest beim längsten, wie bisher */
    }
    if (sg.length === 1) sg[0].pause = c.pause;
    else if (c.art === "gestempelt") {
      stPausen(r).forEach(function (p) { if (!p.von || !p.bis) return; sg.forEach(function (g) { if (!g.bis) return; var a = Math.max(stMin(p.von), stMin(g.von)), b = Math.min(stMin(p.bis), stMin(g.bis)); if (b > a) g.pause += b - a; }); });
      var vt = 0; sg.forEach(function (g) { vt += g.pause; });
      if (vt < c.pause) rest(c.pause - vt); /* Pause liegt (nach einer Korrektur) teilweise ausserhalb der Abschnitte: Rest auf die abgeschlossenen Abschnitte verteilen, damit die Summe stimmt */
    } else if (c.pause) { /* nicht gestempelte Pause: bei der Baustelle, die am meisten Zeit zwischen 12 und 13 Uhr hat; sonst beim längsten Abschnitt */
      var n0 = stMin(stZ(zkey(r.ein), "12:00")), n1 = stMin(stZ(zkey(r.ein), "13:00")), best = -1, bo = 0;
      sg.forEach(function (g, i) { if (!g.bis) return; var ov = Math.min(n1, stMin(g.bis)) - Math.max(n0, stMin(g.von)); if (ov > bo) { bo = ov; best = i; } });
      if (best < 0) { best = 0; sg.forEach(function (g, i) { if (g.gross > sg[best].gross) best = i; }); }
      sg[best].pause = Math.min(c.pause, sg[best].gross);
      rest(c.pause - sg[best].pause); /* ist der Abschnitt kürzer als die Pause, geht der Rest nicht verloren */
    }
    sg.forEach(function (g) { g.work = g.bis ? Math.max(0, g.gross - g.pause) : null; });
    return sg;
  }
  function stEntries(r, defPause, siteName) { /* Zeilen für den Wochenrapport: eine pro Baustelle des Tages */
    return stSegRows(r, defPause).map(function (g) {
      var e = blank(), site = siteName && g.nr ? siteName(String(g.nr).trim()) : null;
      e.nr = g.nr || ""; e.obj = site || g.obj || ""; e.von = stFmtT(g.von); e.bis = g.bis ? stFmtT(g.bis) : ""; e.pause = g.bis ? String(g.pause) : ""; e.ta = 1;
      if (g.bis && zkey(g.bis) > zkey(g.von)) e.nacht = "1"; /* Feierabend nach Mitternacht */
      return e;
    });
  }
  function stWeekPdf(person, mon, defPause, prevDoc) { /* Wochenrapport im selben Layout wie bei den Mitarbeitern, gefüllt aus den Stempelzeiten */
    var days = emptyWeek();
    person.rows.forEach(function (r) {
      var i = Math.round((fromKey(r.tag) - mon) / 864e5); if (i < 0 || i > 6) return;
      stSegRows(r, defPause).forEach(function (g) {
        var e = blank(); e.nr = g.nr || ""; e.obj = g.obj || ""; e.von = stHv(g.von); e.bis = g.bis ? stHv(g.bis) : ""; e.pause = g.bis ? String(g.pause) : "";
        if (g.bis && zkey(g.bis) > zkey(g.von)) e.nacht = "1"; /* Feierabend nach Mitternacht */
        if (days[i].length === 1 && isEmptyEntry(days[i][0])) days[i] = [e]; else if (days[i].length < MAXROWS) days[i].push(e);
      });
    });
    return buildPdf({ week: key(mon), name: person.name, days: days, sig: { m: null, v: null } }, prevDoc);
  }
  function stRepPdf(person, mon, defPause) { /* Stempelrapport: eine Woche, eine Person, A4 hoch */
    var J = window.jspdf && window.jspdf.jsPDF; if (!J) return null;
    var doc = new J({ orientation: "portrait", unit: "mm", format: "a4" }), mx = 14, y = 18, W = 182;
    var cx = [mx, mx + 20, mx + 56, mx + 70, mx + 116, mx + 130, mx + 144], cw = [20, 36, 14, 46, 14, 14, 38];
    doc.setFont("helvetica", "bold"); doc.setFontSize(18); doc.text("Stempelrapport", mx, y);
    doc.setFontSize(9); doc.setFont("helvetica", "normal"); doc.text("Temporäre Mitarbeitende", mx, y + 5);
    var fm = memberGet(); doc.text(String((fm && fm.firma) || ""), mx + W, y, { align: "right" }); doc.text("Erstellt " + dmy(new Date()), mx + W, y + 5, { align: "right" });
    doc.setLineWidth(0.6); doc.line(mx, y + 8, mx + W, y + 8);
    var fri = addDays(mon, 6); y += 16;
    doc.setFontSize(8); doc.setTextColor(110); doc.text("NAME", mx, y); doc.text("WOCHE", mx + 70, y); doc.text("PAUSE-STANDARD", mx + 130, y); doc.setTextColor(0);
    doc.setFontSize(11); doc.text(person.name, mx, y + 5); doc.text("KW " + isoWeek(mon).w + " · " + dmy(mon) + " – " + dmy(fri), mx + 70, y + 5); doc.text(defPause + " Min.", mx + 130, y + 5);
    y += 13; var heads = ["Datum", "Baustelle", "Ein", "Pause", "Aus", "Std.", "Hinweis"], rh = 8;
    doc.setFillColor(31, 26, 82); doc.rect(mx, y, W, rh, "F"); rh = 11; doc.setTextColor(245, 217, 138); doc.setFontSize(8); doc.setFont("helvetica", "bold");
    heads.forEach(function (h, i) { doc.text(h.toUpperCase(), cx[i] + 1.5, y + 5.4); }); doc.setTextColor(0); y += 8;
    var tot = 0;
    for (var i = 0; i < 7; i++) {
      var dk = key(addDays(mon, i)), r = person.rows.filter(function (x) { return x.tag === dk; })[0]; if (!r) continue;
      var c = stCalc(r, defPause); if (c.work != null) tot += c.work;
      var hint = []; if (c.art === "auto") hint.push("Pause automatisch"); if (c.offen) hint.push("Pause nicht beendet: prüfen"); if (!r.aus) hint.push("Feierabend fehlt"); var kl = (person.korr || []).filter(function (k) { return k.tag === dk; });
      if (kl.length) { var lk = kl[kl.length - 1], dd = new Date(lk.wann), lb = []; kl.forEach(function (k) { stDiff(k).forEach(function (d) { if (lb.indexOf(d.lab) < 0) lb.push(d.lab); }); }); hint.push((lk.art === "nachtrag" ? "nachgetragen " : "korrigiert ") + pad(dd.getDate()) + "." + pad(dd.getMonth() + 1) + ". " + pad(dd.getHours()) + ":" + pad(dd.getMinutes()) + " (" + lb.join(", ") + ")"); }
      else if (r.korr) hint.push("korrigiert: " + stKorr(r));
      var pz = c.pause + " Min.";
      var sgr = stSegRows(r, defPause); if (sgr.length < 2) sgr = [null];
      sgr.forEach(function (g, gi) {
        var cells = [gi === 0 ? ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][i] + " " + pad(fromKey(dk).getDate()) + "." + pad(fromKey(dk).getMonth() + 1) + "." : "", g ? (g.obj || g.nr || "") : (r.obj || r.nr || ""), g ? stHm(g.von) : stHm(r.ein), g ? g.pause + " Min." : pz, g ? (g.bis ? stHm(g.bis) : "") : stHm(r.aus), g ? stStd(g.work) : stStd(c.work), ""];
        doc.setFont("helvetica", "normal"); doc.setFontSize(8.5);
        cells.forEach(function (s, k) { if (k === 6) return; var t = doc.splitTextToSize(String(s), cw[k] - 2)[0] || ""; if (k === 5) { doc.setFont("helvetica", "bold"); doc.text(t, cx[k] + cw[k] - 1.5, y + 4.4, { align: "right" }); doc.setFont("helvetica", "normal"); } else doc.text(t, cx[k] + 1.5, y + 4.4); });
        if (gi === 0) { doc.setFontSize(7); var hl = doc.splitTextToSize(hint.join("; "), cw[6] - 1); doc.text(hl.slice(0, 3), cx[6] + 1, y + 3.4); }
        if (c.art === "gestempelt" && gi === 0) { var pl = doc.splitTextToSize(stPz(r), cw[3] - 2); doc.text(pl.slice(0, 2), cx[3] + 1.5, y + 8); }
        doc.setLineWidth(0.1); doc.line(mx, y + rh, mx + W, y + rh); y += rh;
      });
    }
    doc.setFillColor(246, 241, 225); doc.rect(mx, y, W, rh + 1, "F"); doc.setLineWidth(0.4); doc.line(mx, y, mx + W, y);
    doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.text("Total Woche", mx + 1.5, y + 6); doc.text(stStd(tot), cx[5] + cw[5] - 1.5, y + 6, { align: "right" }); y += rh + 9;
    doc.setFont("helvetica", "normal"); doc.setFontSize(7.5); doc.setTextColor(100);
    doc.text(doc.splitTextToSize("Stunden.Minuten (z. B. 8.30 = 8 Std. 30 Min.). «Pause automatisch»: keine Pause gestempelt, die Standardpause wurde abgezogen. «korrigiert»: Zeit vom Büro von Hand geändert.", W), mx, y);
    doc.setTextColor(0); y += 26; doc.setLineWidth(0.2);
    doc.line(mx, y, mx + 80, y); doc.line(mx + 100, y, mx + W, y); doc.setFontSize(8); doc.setTextColor(100); doc.text("Datum / Unterschrift Büro", mx, y + 4); doc.text("Datum / Unterschrift Mitarbeiter", mx + 100, y + 4);
    return doc;
  }
  function stFmtP(arr) { return (arr || []).map(function (x) { return stHm(x.von) + "–" + (x.bis ? stHm(x.bis) : "?"); }).join(", ") || "keine"; }
  function stSnapTxt(o) { if (!o) return ""; return stHm(o.ein) + " – " + (o.aus ? stHm(o.aus) : "fehlt") + ", Pausen: " + stFmtP(o.pausen) + (o.pause_man != null ? ", Pause gesamt " + o.pause_man + " Min." : "") + (o.obj ? ", " + o.obj : "") + (o.segs && o.segs.length ? ", Wechsel: " + o.segs.map(function (g) { return (g.obj || g.nr) + " ab " + stHm(g.von); }).join(", ") : ""); }
  function stDiff(k) { /* Liste der Änderungen eines Korrektur-Stempels: {lab, txt} */
    var a = k.alt || {}, n = k.neu || {}, out = [], T = function (v) { return v ? stHm(v) : "fehlte"; };
    if (k.art === "loeschen") return [{ lab: "gelöscht", txt: "Tag gelöscht: " + stSnapTxt(k.alt) }];
    if (k.art === "nachtrag") return [{ lab: "nachgetragen", txt: "Tag nachgetragen: " + stSnapTxt(k.neu) }];
    if (T(a.ein) !== T(n.ein)) out.push({ lab: "Ein", txt: "Einstempeln: " + T(a.ein) + " → " + T(n.ein) });
    if (stFmtP(a.pausen) !== stFmtP(n.pausen)) out.push({ lab: "Pause", txt: "Pausen: " + stFmtP(a.pausen) + " → " + stFmtP(n.pausen) });
    if ((a.pause_man == null ? "" : a.pause_man) !== (n.pause_man == null ? "" : n.pause_man)) out.push({ lab: "Pause", txt: "Pause gesamt: " + (a.pause_man == null ? "gestempelt/Standard" : a.pause_man + " Min.") + " → " + (n.pause_man == null ? "gestempelt/Standard" : n.pause_man + " Min.") });
    if (T(a.aus) !== T(n.aus)) out.push({ lab: "Aus", txt: "Feierabend: " + T(a.aus) + " → " + T(n.aus) });
    if (JSON.stringify(a.segs || []) !== JSON.stringify(n.segs || [])) { var SF = function (z) { return (z || []).map(function (g) { return (g.obj || g.nr) + " ab " + stHm(g.von); }).join(", ") || "keine"; }; out.push({ lab: "Baustelle", txt: "Baustellenwechsel: " + SF(a.segs) + " → " + SF(n.segs) }); }
    if ((a.nr || "") !== (n.nr || "")) out.push({ lab: "Baustelle", txt: "Baustelle: " + (a.obj || a.nr || "keine") + " → " + (n.obj || n.nr || "keine") });
    return out;
  }
  function stWann(k) { var d = new Date(k.wann); return dmy(d) + " um " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function stKorrBox(list) { /* roter Kasten: wann, wer, was (alt → neu) */
    var box = el("div", { style: "background:#fff3f3;border:1.5px solid #e9b4b4;border-radius:10px;padding:9px 10px;margin:4px 0 8px;font-size:13px;line-height:1.5" });
    list.forEach(function (k) {
      var h = (k.art === "loeschen" ? "Gelöscht am " : k.art === "nachtrag" ? "Nachgetragen am " : "Korrigiert am ") + stWann(k) + " · " + (k.wer || "");
      box.appendChild(el("div", { style: "color:#9b1c1c;font-weight:700;margin-top:4px", text: h }));
      stDiff(k).forEach(function (d) { box.appendChild(el("div", { text: d.txt })); });
    });
    return box;
  }
  function openStempel() {
    closeStempel(); closeTemp(); closeMembers(); closeSites(); hideSug();
    var busy = false, wk = key(mondayOf(new Date())), cfg = 60, chips = [], tage = [], korrs = [], stationN = null, edit = null, members = [], pinSet = false;
    var msg = el("div", { "class": "status", role: "status" });
    var say = function (t, c) { msg.textContent = t || ""; msg.className = "status" + (c ? " " + c : ""); };
    var stBox = el("div", { "class": "editbox" }), cfgBox = el("div", { "class": "editbox" }), chipList = el("div", { "class": "slist", role: "list" }), wkBox = el("div", {});
    var close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
    var sheet = el("div", { "class": "sheet" }, [el("h2", { text: "Zeiterfassung" }),
      el("p", { text: "Temporäre stempeln mit ihrem Chip auf der Station (eigene Seite). Hier siehst du die Zeiten, korrigierst sie und gibst den Stempelrapport und den Wochenrapport als PDF aus." }),
      stBox, cfgBox, msg, el("div", { "class": "lbl", text: "Chips" }), chipList, el("div", { "class": "lbl", text: "Zeiten" }), wkBox, el("div", { "class": "actions" }, [close])]);
    var ov = el("div", { "class": "overlay sites", id: "stempelAdm", role: "dialog", "aria-modal": "true", "aria-label": "Zeiterfassung" }, [sheet]);
    async function call(fn, args) {
      if (!sb || !user) return { er: "Bitte zuerst anmelden." };
      if (!navigator.onLine) return { er: "Keine Verbindung. Dafür brauchst du Internet." };
      try { var r = await sb.rpc(fn, args || {}); return r.error ? { er: stMsg(r.error) } : { data: r.data }; } catch (e) { return { er: stMsg(e) }; }
    }
    function sitesList() { var s = sharedGet(); return s && s.rows ? s.rows : []; }
    async function load() {
      var a = await call("st_admin_chips"); if (a.er) { say(a.er, "bad"); return; } chips = a.data || [];
      var c = await call("st_cfg_get"); if (!c.er && typeof c.data === "number") cfg = c.data;
      var pn = await call("st_pin_status"); pinSet = !pn.er && pn.data === true;
      var ml = await call("members_list"); members = ml.er ? [] : (ml.data || []);
      var n = await call("st_station_status"); if (!n.er) stationN = n.data;
      var t = await call("st_admin_tage", { p_d1: wk, p_d2: key(addDays(fromKey(wk), 6)) }); if (t.er) { say(t.er, "bad"); return; } tage = t.data || [];
      var kk = await call("st_admin_korr", { p_d1: wk, p_d2: key(addDays(fromKey(wk), 6)) }); korrs = kk.er ? [] : (kk.data || []); korrs.forEach(function (k) { k.tag = String(k.tag).slice(0, 10); });
      say(""); drawAll();
    }
    async function run(fn, args, okText) {
      if (busy) return null; busy = true; say("Einen Moment …");
      try { var r = await call(fn, args); if (r.er) { say(r.er, "bad"); return null; } await load(); if (okText) say(okText, "ok"); return r; } finally { busy = false; }
    }
    function drawStation() {
      stBox.textContent = ""; stBox.appendChild(el("div", { "class": "lbl", text: "Station" }));
      var link = location.origin + location.pathname.replace(/[^\/]*$/, "") + "station.html";
      stBox.appendChild(el("div", { "class": "status", text: stationN ? "Eingerichtet (" + stationN + (stationN === 1 ? " Gerät" : " Geräte") + ")." : "Noch keine Station eingerichtet." }));
      stBox.appendChild(el("div", { "class": "status", text: "Adresse für das Station-Gerät: " + link }));
      var em = el("input", { type: "email", autocomplete: "off", placeholder: "E-Mail des Station-Kontos (aus Supabase)", "aria-label": "E-Mail des Station-Kontos" });
      var go = el("button", { type: "button", "class": "btn", text: "Station einrichten" });
      go.addEventListener("click", function () { var v = em.value.trim(); if (!v) { say("Bitte die E-Mail des Station-Kontos eingeben.", "bad"); return; } run("st_station_registrieren", { p_email: v }, "Station eingerichtet."); });
      stBox.appendChild(em); stBox.appendChild(el("div", { "class": "actions" }, [go]));
      stBox.appendChild(el("small", { text: "Einmalig: In Supabase unter Authentication ein Konto für das Gerät anlegen (E-Mail und Passwort), die E-Mail hier eintragen. Auf dem Gerät meldest du dich damit an." }));
      stBox.appendChild(el("div", { "class": "lbl", style: "margin-top:14px", text: "PIN für die Einstellungen der Station" }));
      stBox.appendChild(el("div", { "class": "status", text: pinSet ? "PIN ist gesetzt." : "Noch kein PIN gesetzt." }));
      var pi = el("input", { type: "password", inputmode: "numeric", maxlength: "4", autocomplete: "off", placeholder: "4 Ziffern", "aria-label": "PIN der Station" });
      var ps = el("button", { type: "button", "class": "btn", text: "PIN speichern" }), pd = el("button", { type: "button", "class": "btn", text: "PIN entfernen" });
      ps.addEventListener("click", function () { var v = pi.value.trim(); if (!/^[0-9]{4}$/.test(v)) { say("Der PIN muss aus 4 Ziffern bestehen.", "bad"); return; } run("st_pin_set", { p_pin: v }, "PIN gespeichert. Die Station übernimmt ihn beim nächsten Synchronisieren."); });
      pd.addEventListener("click", function () { run("st_pin_set", { p_pin: "" }, "PIN entfernt."); });
      stBox.appendChild(pi); stBox.appendChild(el("div", { "class": "actions" }, [ps, pd]));
      stBox.appendChild(el("small", { text: "Schützt «Chip-Nummer von Hand» und «Station abmelden». Das Stempeln mit dem Chip braucht keinen PIN." }));
    }
    function drawCfg() {
      cfgBox.textContent = ""; cfgBox.appendChild(el("div", { "class": "lbl", text: "Pause automatisch (Minuten)" }));
      var inp = el("input", { type: "number", inputmode: "numeric", min: "0", max: "240", value: String(cfg), "aria-label": "Pause in Minuten" });
      var sv = el("button", { type: "button", "class": "btn", text: "Speichern" });
      sv.addEventListener("click", function () { var v = parseInt(inp.value, 10); if (!(v >= 0 && v <= 240)) { say("Pause von 0 bis 240 Minuten.", "bad"); return; } run("st_cfg_set", { p_pause: v }, "Gespeichert."); });
      cfgBox.appendChild(inp); cfgBox.appendChild(el("div", { "class": "actions" }, [sv]));
      cfgBox.appendChild(el("small", { text: "Wird abgezogen, wenn eine Person die Pause nicht stempelt." }));
    }
    function drawChips() {
      chipList.textContent = "";
      if (!chips.length) { chipList.appendChild(el("div", { "class": "status", text: "Noch keine Chips. Neue Chips werden direkt auf der Station einer Person zugeordnet." })); return; }
      chips.forEach(function (c) {
        var t = el("div", { "class": "t" }); t.appendChild(el("b", { text: c.name })); t.appendChild(el("small", { text: "Chip …" + String(c.uid).slice(-6) + " · " + (c.gesperrt ? "gesperrt" : "aktiv") + (c.email ? " · Konto: " + c.email : " · kein Konto (Temporär)") }));
        var ks = el("select", { "aria-label": "Konto des Mitarbeiters" }, [el("option", { value: "", text: "Kein Konto (Temporär)" })].concat(members.map(function (m) { return el("option", { value: m.email, text: m.email + " (" + m.rolle + ")" }); })));
        if (c.email && !members.some(function (m) { return String(m.email).toLowerCase() === c.email; })) ks.appendChild(el("option", { value: c.email, text: c.email })); ks.value = c.email || "";
        ks.style.cssText = "margin-top:6px;max-width:100%";
        ks.addEventListener("change", function () { run("st_admin_chip_set", { p_id: c.id, p_name: c.name, p_gesperrt: c.gesperrt, p_email: ks.value }, ks.value ? c.name + " ist dem Konto " + ks.value + " zugeordnet." : "Zuordnung entfernt."); });
        t.appendChild(ks);
        var b1 = el("button", { type: "button", text: "Umbenennen" }), b2 = el("button", { type: "button", text: c.gesperrt ? "Entsperren" : "Sperren" }), b3 = el("button", { type: "button", "class": "x", text: "Entfernen" });
        b1.addEventListener("click", function () { var n = prompt("Neuer Name:", c.name); if (n && n.trim().length > 1) run("st_admin_chip_set", { p_id: c.id, p_name: n.trim(), p_gesperrt: c.gesperrt }, "Name gespeichert."); });
        b2.addEventListener("click", function () { run("st_admin_chip_set", { p_id: c.id, p_name: c.name, p_gesperrt: !c.gesperrt }, c.gesperrt ? c.name + " ist entsperrt." : c.name + " ist gesperrt."); });
        b3.addEventListener("click", function () { if (confirm(c.name + " mit allen gestempelten Zeiten entfernen? Das lässt sich nicht rückgängig machen. Zum Sperren reicht «Sperren».")) run("st_admin_chip_loeschen", { p_id: c.id }, c.name + " ist entfernt."); });
        var b4 = el("button", { type: "button", text: "Link / QR-Code" }); b4.addEventListener("click", function () { linkDlg(c, false); });
        chipList.appendChild(el("div", { "class": "srow stack", role: "listitem" }, [t, el("div", { "class": "acts" }, [b4, b1, b2, b3])]));
      });
    }
    async function linkDlg(c, neu) { /* Link und QR-Code für die Wochenansicht per Badge */
      var r; try { r = await sb.rpc("st_admin_link", { p_id: c.id, p_neu: !!neu }); } catch (e) { r = { error: e }; }
      if (r.error || !r.data) { say("Der Link konnte nicht erstellt werden. Ist das neue SQL (Stempeluhr_SQL_Badge.sql) ausgeführt?", "bad"); return; }
      var url = location.origin + location.pathname + "#w=" + r.data, M = null; try { M = qrMatrix(url); } catch (e) { M = null; }
      var n = M ? M.length : 0, sc = 8, q = 4, W = (n + 2 * q) * sc, H = W + 76;
      var cv = document.createElement("canvas"); cv.width = W; cv.height = H; var g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, W, H); g.fillStyle = "#000";
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (M[y][x]) g.fillRect((x + q) * sc, (y + q) * sc, sc, sc);
      g.textAlign = "center"; g.font = "bold 30px sans-serif"; g.fillText(c.name, W / 2, W + 26); g.font = "20px sans-serif"; g.fillText("Wochenrapport", W / 2, W + 56);
      var img = M ? el("img", { src: cv.toDataURL("image/png"), alt: "QR-Code für " + c.name }) : el("p", { text: "QR-Code nicht möglich (Link zu lang). Link: " + url, style: "word-break:break-all;user-select:all" });
      var st = el("div", { "class": "status", role: "status" });
      var bCopy = el("button", { type: "button", "class": "btn", text: "Link kopieren" }), bShare = el("button", { type: "button", "class": "btn primary", text: "QR-Code teilen / speichern" }), bNew = el("button", { type: "button", "class": "btn", text: "Neuen Link erzeugen" }), bClose = el("button", { type: "button", "class": "btn", text: "Schliessen" });
      var sheet = el("div", { "class": "sheet", style: "max-height:92vh;overflow:auto" }, [el("h2", { text: "Wochenansicht für " + c.name }),
        el("p", { "class": "mut", text: "Wer diesen QR-Code scannt oder den Link öffnet, sieht die Wochenstunden von " + c.name + " (nur ansehen) und kann das PDF erstellen. Den Link kann man auch auf den Chip schreiben." }),
        el("div", { "class": "qrbox" }, [img]), el("div", { "class": "status", text: url, style: "word-break:break-all;font-size:.75rem" }), el("div", { "class": "actions" }, [bShare, bCopy, bNew, bClose]), st]);
      var ov = el("div", { "class": "overlay sites", role: "dialog", "aria-modal": "true", "aria-label": "Link und QR-Code" }, [sheet]); document.body.appendChild(ov);
      bClose.addEventListener("click", function () { ov.remove(); });
      bCopy.addEventListener("click", async function () { try { await navigator.clipboard.writeText(url); st.textContent = "Link kopiert."; st.className = "status ok"; } catch (e) { st.textContent = "Kopieren nicht möglich. Link von Hand markieren."; st.className = "status bad"; } });
      bShare.addEventListener("click", function () {
        cv.toBlob(async function (b) {
          var fn = "QR_" + String(c.name).replace(/[^\wÄÖÜäöü\-]+/g, "_") + ".png";
          try { var f = new File([b], fn, { type: "image/png" }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title: "QR-Code " + c.name }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
          var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = fn; document.body.appendChild(a); a.click(); a.remove(); st.textContent = "Bild gespeichert."; st.className = "status ok";
        }, "image/png");
      });
      bNew.addEventListener("click", function () { if (confirm("Neuen Link für " + c.name + " erzeugen? Der alte QR-Code und der alte Link funktionieren dann nicht mehr.")) { ov.remove(); linkDlg(c, true); } });
    }
    function persons() {
      var P = {}; chips.forEach(function (c) { P[c.id] = { id: c.id, name: c.name, rows: [], korr: [] }; });
      tage.forEach(function (r) { if (!P[r.chip_id]) P[r.chip_id] = { id: r.chip_id, name: r.name, rows: [], korr: [] }; r.tag = String(r.tag).slice(0, 10); P[r.chip_id].rows.push(r); });
      korrs.forEach(function (k) { if (!P[k.chip_id]) P[k.chip_id] = { id: k.chip_id, name: k.chip_name || "(entfernt)", rows: [], korr: [] }; P[k.chip_id].korr.push(k); });
      return Object.keys(P).map(function (k) { return P[k]; }).filter(function (p) { return p.rows.length || p.korr.length; }).sort(function (a, b) { return a.name.localeCompare(b.name, "de"); });
    }
    async function pdfOut(kind, p, all) {
      var mon = fromKey(wk), doc = null;
      try {
        if (kind === "stempel") doc = stRepPdf(p, mon, cfg);
        else if (all) { var n = 0; persons().forEach(function (x) { if (!x.rows.length) return; var d = stWeekPdf(x, mon, cfg, doc); if (d) { doc = d; n++; } }); if (!n) doc = null; }
        else doc = stWeekPdf(p, mon, cfg);
      } catch (e) { doc = null; }
      if (!doc) { say("PDF-Bibliothek nicht geladen. Bitte Internet prüfen.", "bad"); return; }
      var nm = all ? "Temporaere" : String(p.name).replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/Ä/g, "Ae").replace(/Ö/g, "Oe").replace(/Ü/g, "Ue").replace(/ß/g, "ss").replace(/[^\w\-]+/g, "_");
      await sharePdf(doc, (kind === "stempel" ? "Stempelrapport_" : "Wochenrapport_") + nm + "_KW" + isoWeek(mon).w + ".pdf", kind === "stempel" ? "Stempelrapport" : "Wochenrapport");
    }
    function drawEdit(p, r, dk) { /* Tag bearbeiten oder nachtragen */
      var box = el("div", { "class": "editbox" }), f = {}, IS = "width:100%;min-width:0;max-width:100%;box-sizing:border-box", RS = "display:flex;gap:10px;align-items:flex-end", CS = "flex:1;min-width:0";
      function inp(lab, type, val) { return el("input", { type: type, value: val || "", "aria-label": lab, style: IS }); }
      function col(lab, i) { return el("div", { style: CS }, [el("div", { "class": "lbl", text: lab }), i]); }
      box.appendChild(el("div", { "class": "lbl", text: p.name + " · " + dmy(fromKey(dk)) }));
      f.ein = inp("Einstempeln", "time", r ? stHm(r.ein) : ""); f.aus = inp("Feierabend", "time", r ? stHm(r.aus) : "");
      box.appendChild(el("div", { style: RS }, [col("Einstempeln", f.ein), col("Feierabend", f.aus)]));
      var PZ = (r ? stPausen(r) : []).map(function (x) { return { von: stHm(x.von), bis: stHm(x.bis) }; }), pzBox = el("div", {});
      function drawPz() {
        pzBox.textContent = ""; pzBox.appendChild(el("div", { "class": "lbl", text: "Pausen" }));
        PZ.forEach(function (x, i) {
          var a = inp("Pause " + (i + 1) + " von", "time", x.von), b = inp("Pause " + (i + 1) + " bis", "time", x.bis), d = el("button", { type: "button", "class": "x", text: "Entfernen" });
          a.addEventListener("input", function () { x.von = a.value; }); b.addEventListener("input", function () { x.bis = b.value; }); d.addEventListener("click", function () { PZ.splice(i, 1); drawPz(); });
          pzBox.appendChild(el("div", { style: "border:1.5px solid #e3d3a4;border-radius:12px;padding:8px 10px;margin-bottom:8px" }, [
            el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:4px" }, [el("b", { text: "Pause " + (i + 1) }), d]),
            el("div", { style: RS }, [col("von", a), col("bis", b)])]));
        });
        var ad = el("button", { type: "button", text: "Pause hinzufügen" }); ad.addEventListener("click", function () { PZ.push({ von: "", bis: "" }); drawPz(); }); pzBox.appendChild(el("div", { "class": "actions" }, [ad]));
      }
      drawPz(); box.appendChild(pzBox);
      box.appendChild(el("div", { "class": "lbl", text: "Pause gesamt in Minuten (überschreibt die Pausen, leer = gestempelt oder Standard)" }));
      f.pm = inp("Pause gesamt in Minuten", "number", r && r.pause_man != null ? String(r.pause_man) : ""); f.pm.setAttribute("style", IS + ";border:1.5px solid #cfd2e0;border-radius:10px;padding:10px"); f.pm.setAttribute("inputmode", "numeric"); box.appendChild(f.pm);
      var sl = sitesList(), sel = null, nrI = null;
      if (sl.length) { sel = el("select", { "aria-label": "Baustelle", style: IS }); sel.appendChild(el("option", { value: "", text: "(keine)" })); sl.forEach(function (s) { var o = el("option", { value: String(s.nr), text: String(s.nr) + " · " + (s.name || "") }); sel.appendChild(o); });
        if (r && r.nr) { var has = sl.some(function (s) { return String(s.nr) === String(r.nr); }); if (!has) sel.appendChild(el("option", { value: String(r.nr), text: String(r.nr) + " · " + (r.obj || "") })); sel.value = String(r.nr); }
        box.appendChild(el("div", { "class": "lbl", text: "Baustelle" })); box.appendChild(sel); }
      else { nrI = inp("Baustelle (Nummer)", "text", r ? r.nr : ""); box.appendChild(el("div", { "class": "lbl", text: "Baustelle (Nummer)" })); box.appendChild(nrI); }
      var SG = (r && Array.isArray(r.segs) ? r.segs : []).map(function (g) { return { von: stHm(g.von), nr: String(g.nr || ""), obj: g.obj || "", handy: !!g.handy, vonIso: g.von }; }), sgBox = el("div", {}), sgDirty = false;
      function drawSg() {
        sgBox.textContent = ""; sgBox.appendChild(el("div", { "class": "lbl", text: "Baustellenwechsel (neue Baustelle ab Uhrzeit)" }));
        SG.forEach(function (x, i) {
          var tI = inp("Wechsel " + (i + 1) + " ab", "time", x.von), d = el("button", { type: "button", "class": "x", text: "Entfernen" }), sI;
          if (sl.length) { sI = el("select", { "aria-label": "Baustelle ab Wechsel " + (i + 1), style: IS }); sI.appendChild(el("option", { value: "", text: "(Baustelle wählen)" })); sl.forEach(function (s) { sI.appendChild(el("option", { value: String(s.nr), text: String(s.nr) + " · " + (s.name || "") })); });
            if (x.nr && !sl.some(function (s) { return String(s.nr) === x.nr; })) sI.appendChild(el("option", { value: x.nr, text: x.nr + " · " + (x.obj || "") })); sI.value = x.nr; sI.addEventListener("change", function () { x.nr = sI.value; sgDirty = true; }); }
          else { sI = inp("Baustelle (Nummer)", "text", x.nr); sI.addEventListener("input", function () { x.nr = sI.value.trim(); sgDirty = true; }); }
          tI.addEventListener("input", function () { x.von = tI.value; sgDirty = true; }); d.addEventListener("click", function () { SG.splice(i, 1); sgDirty = true; drawSg(); });
          sgBox.appendChild(el("div", { style: "border:1.5px solid #e3d3a4;border-radius:12px;padding:8px 10px;margin-bottom:8px" }, [
            el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:4px" }, [el("b", { text: "Wechsel " + (i + 1) }), d]),
            el("div", { style: RS }, [col("ab", tI), col("Baustelle", sI)])]));
        });
        var ad = el("button", { type: "button", text: "Baustellenwechsel hinzufügen" }); ad.addEventListener("click", function () { SG.push({ von: "", nr: "", obj: "" }); sgDirty = true; drawSg(); }); sgBox.appendChild(el("div", { "class": "actions" }, [ad]));
      }
      drawSg(); box.appendChild(sgBox);
      var sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }), cn = el("button", { type: "button", "class": "btn", text: "Abbrechen" }), acts = [sv];
      if (r) { var dl = el("button", { type: "button", "class": "x", text: "Tag löschen" }); dl.addEventListener("click", function () { if (confirm("Diesen Tag löschen? Er bleibt im Korrektur-Verlauf sichtbar.")) { edit = null; run("st_admin_tag_loeschen", { p_id: r.id }, "Tag gelöscht."); } }); acts.push(dl); }
      acts.push(cn);
      sv.addEventListener("click", function () {
        if (!f.ein.value && !f.aus.value) { say("Mindestens Einstempeln oder Feierabend eintragen.", "bad"); return; }
        var ein = stIso(dk, f.ein.value), aus = stIso(dk, f.aus.value, ein), pz = [];
        PZ.forEach(function (x) { if (x.von) pz.push({ von: stIso(dk, x.von), bis: x.bis ? stIso(dk, x.bis) : null }); });
        var nr = sel ? sel.value : nrI.value.trim(), ob = "";
        if (sel) { sl.forEach(function (s) { if (String(s.nr) === nr) ob = s.name || ""; }); if (!ob && r && String(r.nr) === nr) ob = r.obj || ""; } else if (r && String(r.nr) === nr) ob = r.obj || "";
        var pm = f.pm.value === "" ? null : Math.max(0, Math.min(240, parseInt(f.pm.value, 10) || 0));
        var sgs = null;
        if (sgDirty) {
          sgs = []; for (var q = 0; q < SG.length; q++) {
            var g = SG[q]; if (!g.von && !g.nr) continue;
            if (!g.von || !g.nr) { say("Bei jedem Baustellenwechsel Uhrzeit und Baustelle eintragen.", "bad"); return; }
            var gi = stIso(dk, g.von, ein), gob = ""; sl.forEach(function (s) { if (String(s.nr) === g.nr) gob = s.name || ""; }); if (!gob) gob = g.obj || "";
            if (ein && Date.parse(gi) <= Date.parse(ein)) { say("Ein Baustellenwechsel muss nach dem Einstempeln liegen.", "bad"); return; }
            if (aus && Date.parse(gi) >= Date.parse(aus)) { say("Ein Baustellenwechsel muss vor dem Feierabend liegen.", "bad"); return; }
            var sgo = { von: gi, nr: g.nr, obj: gob }; if (g.handy && g.vonIso && stHm(g.vonIso) === g.von) { sgo.von = g.vonIso; sgo.handy = true; } sgs.push(sgo);
          }
          sgs.sort(function (a, b) { return Date.parse(a.von) - Date.parse(b.von); });
        }
        edit = null; run("st_admin_tag_set", { p_chip_id: p.id, p_tag: dk, p_nr: nr, p_obj: ob, p_ein: ein, p_pausen: pz, p_aus: aus, p_pause_man: pm, p_segs: sgs }, "Gespeichert.");
      });
      cn.addEventListener("click", function () { edit = null; drawWeek(); });
      box.appendChild(el("div", { "class": "actions" }, acts)); return box;
    }
    function drawWeek() {
      wkBox.textContent = "";
      var mon = fromKey(wk), nav = el("div", { "class": "actions" }), pv = el("button", { type: "button", text: "◀" }), nx = el("button", { type: "button", text: "▶" });
      var cur = el("div", { "class": "status", text: "KW " + isoWeek(mon).w + " · " + dmy(mon) + " – " + dmy(addDays(mon, 6)) });
      pv.addEventListener("click", function () { wk = key(addDays(fromKey(wk), -7)); edit = null; load(); }); nx.addEventListener("click", function () { wk = key(addDays(fromKey(wk), 7)); edit = null; load(); });
      nav.appendChild(pv); nav.appendChild(cur); nav.appendChild(nx); wkBox.appendChild(nav);
      var P = persons();
      if (!P.length) wkBox.appendChild(el("div", { "class": "status", text: "In dieser Woche wurde noch nichts gestempelt." }));
      if (P.length > 1) { var all = el("button", { type: "button", "class": "btn", text: "Alle Wochenrapporte (1 PDF)" }); all.addEventListener("click", function () { pdfOut("woche", null, true); }); wkBox.appendChild(all); }
      P.forEach(function (p) {
        var card = el("div", { "class": "editbox stcard" }), hdT = el("span", { "class": "stct" }); card.appendChild(el("div", { "class": "sthd" }, [el("div", { "class": "stnm", text: p.name }), hdT]));
        var tot = 0;
        for (var i = 0; i < 7; i++) {
          var dk = key(addDays(mon, i)), r = p.rows.filter(function (x) { return x.tag === dk; })[0]; if (!r) continue;
          var c = stCalc(r, cfg); if (c.work != null) tot += c.work;
          var tx = [["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][i] + " " + pad(fromKey(dk).getDate()) + "." + pad(fromKey(dk).getMonth() + 1) + ".", stHm(r.ein) + " – " + (r.aus ? stHm(r.aus) : "fehlt")].join("  ");
          var det = "Pause " + c.pause + " Min." + (c.art === "gestempelt" ? " (" + stPz(r) + ")" : c.art === "auto" ? " (automatisch)" : " (von Hand)") + (c.offen ? " · Pause nicht beendet: bitte prüfen und die Pause von Hand eintragen (Ändern)" : "") + (stSegs(r).length > 1 ? " · " + stSegRows(r, cfg).map(function (g) { return (g.obj || g.nr) + " " + stHm(g.von) + "–" + (g.bis ? stHm(g.bis) : "…") + (g.work != null ? " (" + stStd(g.work) + ")" : "") + (g.handy ? " (per Handy)" : ""); }).join(" · ") : (r.obj ? " · " + r.obj : "")) + ((r.nacht || (r.aus && zkey(r.aus) > zkey(r.ein))) ? " · Nachtschicht" : "") + (r.korr ? " · korrigiert: " + stKorr(r) : "");
          if (/^Selbst/.test(r.korr || "")) det = "Selbst eingetragen, nicht gestempelt · Pause " + c.pause + " Min."; /* Badge-Link: Tag ohne Stempel selbst eingetragen */
          var t = el("div", { "class": "t" }); t.appendChild(el("b", { text: tx })); t.appendChild(el("small", { text: det, "class": (!r.aus || r.korr || c.offen) ? "bad" : "" }));
          var h = el("b", { text: stStd(c.work), style: "white-space:nowrap" }), eb = el("button", { type: "button", text: "Ändern" });
          (function (r, dk) { eb.addEventListener("click", function () { edit = { id: p.id, dk: dk }; drawWeek(); }); })(r, dk);
          card.appendChild(el("div", { "class": "srow", role: "listitem" }, [t, h, eb]));
          var kl = p.korr.filter(function (k) { return k.tag === dk && k.art !== "loeschen"; }); if (kl.length) card.appendChild(stKorrBox(kl));
          if (edit && edit.id === p.id && edit.dk === dk) card.appendChild(drawEdit(p, r, dk));
        }
        var gl = p.korr.filter(function (k) { return !p.rows.some(function (x) { return x.tag === k.tag; }); });
        if (gl.length) { card.appendChild(el("div", { "class": "lbl", text: "Gelöschte Tage" })); card.appendChild(stKorrBox(gl)); }
        hdT.textContent = "KW " + isoWeek(mon).w + " · " + stStd(tot) + " Std."; card.appendChild(el("div", { "class": "status", text: "Total Woche: " + stStd(tot) + " Std." }));
        if (edit && edit.id === p.id && edit.dk && !p.rows.some(function (x) { return x.tag === edit.dk; })) card.appendChild(drawEdit(p, null, edit.dk));
        var dI = el("input", { type: "date", value: wk, min: wk, max: key(addDays(mon, 6)), "aria-label": "Tag nachtragen" }), nb = el("button", { type: "button", text: "Tag nachtragen" });
        nb.addEventListener("click", function () { if (!dI.value) return; edit = { id: p.id, dk: dI.value }; drawWeek(); });
        var b1 = el("button", { type: "button", "class": "btn primary", text: "Wochenrapport " + p.name + " (PDF)" }), b2 = el("button", { type: "button", "class": "btn", text: "Stempelrapport " + p.name + " (PDF)" });
        b1.addEventListener("click", function () { pdfOut("woche", p); }); b2.addEventListener("click", function () { pdfOut("stempel", p); });
        card.appendChild(el("div", { "class": "actions" }, [dI, nb])); card.appendChild(el("div", { "class": "actions" }, [b1, b2]));
        wkBox.appendChild(card);
      });
      if (!P.length && chips.length) { /* Tag nachtragen ohne bisherigen Stempel */
        chips.forEach(function (c) { var dI = el("input", { type: "date", value: wk, min: wk, max: key(addDays(mon, 6)), "aria-label": "Tag nachtragen" }), nb = el("button", { type: "button", text: c.name + ": Tag nachtragen" }); nb.addEventListener("click", function () { if (!dI.value) return; edit = { id: c.id, dk: dI.value, name: c.name }; var p = { id: c.id, name: c.name, rows: [] }; wkBox.appendChild(drawEdit(p, null, dI.value)); }); wkBox.appendChild(el("div", { "class": "actions" }, [dI, nb])); });
      }
    }
    function drawAll() { drawStation(); drawCfg(); drawChips(); drawWeek(); }
    close.addEventListener("click", closeStempel);
    ov.addEventListener("click", function (ev) { if (ev.target === ov) closeStempel(); });
    document.body.appendChild(ov); drawAll(); load();
  }

  /* ---------- Offerte ohne Preise und Stundenvorgabe pro Baustelle ---------- */
  var PDFJS_URL = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js", PDFJS_WORKER = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  var OFF_LONG = 1800, OFF_MAXP = 12, OFF_MAXCHARS = 5400000;
  function closeOfferte() { var o = $("offerte"); if (o) o.remove(); }
  function closeOffEdit() { var o = $("offEdit"); if (o) o.remove(); }
  function offMsg(er) { var m = String((er && er.message) || er || ""); return /schema cache|does not exist|could not find/i.test(m) ? "Die Offerten sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)." : sharedMsg(er); }
  function offCanEdit() { var m = memberGet(); return !!(user && m && (m.rolle === "admin" || m.rolle === "buero")); }
  function offNum(v) { var n = parseFloat(String(v == null ? "" : v).replace(/[’' ]/g, "").replace(",", ".")); return isFinite(n) ? n : null; }
  function offStd(h) { return (Math.round(h * 10) / 10).toString().replace(".", ",") + " Std."; }
  async function offRpc(fn, args) {
    if (!sb || !user) return { er: "Bitte zuerst anmelden." };
    if (!navigator.onLine) return { er: "Keine Verbindung. Dafür brauchst du Internet." };
    if (fn === "offerte_get") return offGet(args || {});
    if (fn === "offerte_save") return offSave(args || {});
    if (fn === "offerte_delete") return offDel(args || {});
    return offRaw(fn, args);
  }
  async function offRaw(fn, args) { try { var r = await sb.rpc(fn, args || {}); return r.error ? { er: offMsg(r.error) } : { data: r.data }; } catch (e) { return { er: offMsg(e) }; } }
  /* Offerten: neue Seiten im Speicher (Pfade), ältere Offerten (Text in der Datenbank) werden weiter gelesen */
  async function offGet(a) {
    var r; try { r = await sb.rpc("offerte_get2", a); } catch (e) { return { er: offMsg(e) }; }
    if (r.error) return spMissing(r.error) ? offRaw("offerte_get", a) : { er: offMsg(r.error) };
    var row = r.data && r.data[0]; if (!row) return { data: [] };
    if (Array.isArray(row.o_pfade) && row.o_pfade.length) {
      var seiten = [], fail = false;
      for (var i = 0; i < row.o_pfade.length; i++) {
        var d = await spDownload(row.o_pfade[i]); if (d.error) { fail = true; break; }
        seiten.push(await blobToDataUrl(new Blob([d.blob], { type: "image/jpeg" })));
      }
      if (!fail) return { data: [{ o_name: row.o_name, o_seiten: seiten, o_updated: row.o_updated }] };
      if (!Array.isArray(row.o_seiten)) return { er: "Die Offerte konnte nicht geladen werden." };
    }
    return { data: [{ o_name: row.o_name, o_seiten: row.o_seiten, o_updated: row.o_updated }] };
  }
  async function offSave(a) {
    var seiten = a.p_seiten; if (!Array.isArray(seiten)) return offRaw("offerte_save", a);
    var paths = [];
    async function undo() { for (var i = 0; i < paths.length; i++) await spRemove(paths[i]); }
    for (var i = 0; i < seiten.length; i++) {
      var u = await spUpload(dataUrlToBlob(seiten[i]), "jpg", "image/jpeg");
      if (u.error) { await undo(); return { er: offMsg(u.error) }; }
      if (u.legacy) { await undo(); return offRaw("offerte_save", a); }
      paths.push(u.path);
    }
    var r; try { r = await sb.rpc("offerte_save2", { p_site: a.p_site, p_name: a.p_name, p_pfade: paths }); } catch (e) { r = { error: e }; }
    if (r.error) { await undo(); return spMissing(r.error) ? offRaw("offerte_save", a) : { er: offMsg(r.error) }; }
    if (Array.isArray(r.data)) for (var k = 0; k < r.data.length; k++) spRemove(r.data[k]);
    return { data: null };
  }
  async function offDel(a) {
    var r; try { r = await sb.rpc("offerte_delete2", a); } catch (e) { return { er: offMsg(e) }; }
    if (r.error) return spMissing(r.error) ? offRaw("offerte_delete", a) : { er: offMsg(r.error) };
    if (Array.isArray(r.data)) for (var k = 0; k < r.data.length; k++) spRemove(r.data[k]);
    return { data: null };
  }
  function offImgOk(x) { return typeof x === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(x); }

  function openOfferte(nr, name) {
    closeOfferte();
    var can = offCanEdit(), cur = null, istMin = null;
    var msg = el("div", { "class": "status", role: "status" });
    var say = function (t, c) { msg.textContent = t || ""; msg.className = "status" + (c ? " " + c : ""); };
    var view = el("div", {}), tools = el("div", { "class": "actions" }), soll = el("div", { "class": "editbox" }); soll.hidden = !can;
    var close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
    var sheet = el("div", { "class": "sheet" }, [el("h2", { text: "Offerte " + nr }), el("p", { text: name || "" }), msg, view, tools, soll, el("div", { "class": "actions" }, [close])]);
    var ov = el("div", { "class": "overlay sites", id: "offerte", role: "dialog", "aria-modal": "true", "aria-label": "Offerte" }, [sheet]);
    var fi = el("input", { type: "file", accept: "application/pdf,image/*", multiple: "", style: "display:none" }), fc = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });

    function draw() {
      view.textContent = ""; tools.textContent = "";
      if (!cur) {
        view.appendChild(el("div", { "class": "status", text: can ? "Noch keine Offerte hinterlegt. Lade ein Foto oder PDF und decke die Preise ab." : "Für diese Baustelle ist keine Offerte hinterlegt." }));
      } else {
        var d = cur.updated ? new Date(cur.updated) : null;
        view.appendChild(el("div", { "class": "status", text: "Ohne Preise" + (d ? " · Stand " + dmy(d) : "") + " · " + cur.seiten.length + (cur.seiten.length === 1 ? " Seite" : " Seiten") }));
        cur.seiten.forEach(function (src, i) {
          if (!offImgOk(src)) return;
          view.appendChild(el("img", { src: src, alt: "Offerte Seite " + (i + 1), style: "width:100%;display:block;margin:8px 0;border:1px solid var(--line);border-radius:6px;background:#fff" }));
        });
        var pb = el("button", { type: "button", "class": "btn primary", text: "Als PDF öffnen / teilen" });
        pb.addEventListener("click", async function () {
          try {
            var doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }), n = 0;
            for (var i = 0; i < cur.seiten.length; i++) {
              var src = cur.seiten[i]; if (!offImgOk(src)) continue;
              var im = await new Promise(function (ok, no) { var g = new Image(); g.onload = function () { ok(g); }; g.onerror = function () { no(new Error("Bild")); }; g.src = src; });
              if (n) doc.addPage(); n++;
              var r = Math.min(210 / im.naturalWidth, 297 / im.naturalHeight), w = im.naturalWidth * r, h = im.naturalHeight * r;
              doc.addImage(src, "JPEG", (210 - w) / 2, (297 - h) / 2, w, h);
            }
            await sharePdf(doc, "Offerte-" + nr + ".pdf", "Offerte");
          } catch (e) { say("Das PDF konnte nicht erstellt werden.", "bad"); }
        });
        tools.appendChild(pb);
      }
      if (can) {
        var up = el("button", { type: "button", "class": "btn", text: cur ? "Neue Offerte laden (ersetzt)" : "Offerte laden (PDF oder Foto)" });
        up.addEventListener("click", function () { fi.value = ""; fi.click(); });
        tools.appendChild(up);
        var cam = el("button", { type: "button", "class": "btn", text: "Foto aufnehmen" }); cam.addEventListener("click", function () { fc.value = ""; fc.click(); }); tools.appendChild(cam);
        if (cur) {
          var del = el("button", { type: "button", "class": "btn", text: "Offerte löschen" });
          del.addEventListener("click", async function () {
            if (!confirm("Die Offerte von Baustelle " + nr + " löschen?")) return;
            var r = await offRpc("offerte_delete", { p_site: nr }); if (r.er) { say(r.er, "bad"); return; }
            cur = null; say("Offerte gelöscht.", "ok"); draw();
          });
          tools.appendChild(del);
        }
      }
    }
    fi.addEventListener("change", function () { if (fi.files && fi.files.length) openOffEdit(nr, Array.prototype.slice.call(fi.files), function () { load(); }); });
    fc.addEventListener("change", function () { if (fc.files && fc.files.length) openOffEdit(nr, Array.prototype.slice.call(fc.files), function () { load(); }, true); });
    async function load() {
      say("Offerte wird geladen …");
      var r = await offRpc("offerte_get", { p_site: nr }); if (r.er) { say(r.er, "bad"); return; }
      say(""); var d = Array.isArray(r.data) ? r.data[0] : r.data;
      cur = d && Array.isArray(d.o_seiten) ? { name: d.o_name, seiten: d.o_seiten, updated: d.o_updated } : null; draw();
    }

    /* Stundenvorgabe (nur Administrator und Büro) */
    function fld(label, ph) { var i = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", placeholder: ph || "", "aria-label": label }); return { i: i, node: el("label", {}, [el("span", { "class": "lbl", text: label }), i]) }; }
    if (can) {
      var fS = fld("Offertsumme (CHF, ohne MWST)", "z. B. 18500"), fA = fld("Lohnanteil (%)", "z. B. 65"), fT = fld("Stundensatz (CHF pro Std.)", "z. B. 95"), fV = fld("Stundenvorgabe (ca. Std., selbst eintragen)", "z. B. 120");
      var sug = el("div", { "class": "status" }), useB = el("button", { type: "button", text: "Als Vorgabe übernehmen" }); useB.hidden = true;
      var istBox = el("div", { "class": "status" }), istB = el("button", { type: "button", text: "Bisher gearbeitet anzeigen" });
      var saveB = el("button", { type: "button", "class": "btn primary", text: "Stundenvorgabe speichern" });
      var sv = null;
      var calc = function () {
        var S = offNum(fS.i.value), A = offNum(fA.i.value), T = offNum(fT.i.value);
        if (S > 0 && A > 0 && T > 0) { sv = Math.round(S * A / 100 / T * 2) / 2; sug.textContent = "Vorschlag: " + offStd(sv) + "  (Offertsumme × Lohnanteil ÷ Stundensatz). Das ist nur eine grobe Richtgrösse."; useB.hidden = false; }
        else { sv = null; sug.textContent = "Trage Offertsumme, Lohnanteil und Stundensatz ein, dann rechnet die App einen Vorschlag."; useB.hidden = true; }
      };
      [fS.i, fA.i, fT.i].forEach(function (x) { x.addEventListener("input", calc); });
      useB.addEventListener("click", function () { if (sv != null) { fV.i.value = String(sv).replace(".", ","); showIst(); } });
      var showIst = function () {
        istBox.textContent = ""; if (istMin == null) return;
        var h = istMin / 60, V = offNum(fV.i.value);
        istBox.appendChild(el("div", { text: "Bisher gearbeitet: " + offStd(h) + (V > 0 ? " von " + offStd(V) + " (" + Math.round(h / V * 100) + " %)" : "") }));
        if (V > 0) { var p = h / V * 100, col = p > 100 ? "#b3261e" : p >= 90 ? "#b36b00" : "#1b7a3a"; istBox.appendChild(el("div", { style: "height:10px;border-radius:6px;background:var(--line);overflow:hidden;margin-top:6px" }, [el("div", { style: "height:100%;width:" + Math.min(100, p) + "%;background:" + col })])); }
      };
      fV.i.addEventListener("input", showIst);
      istB.addEventListener("click", async function () {
        say("Stunden werden geladen …");
        var r = await offRpc("firma_wochen", { p_von: "2020-01-01", p_bis: "9999-99-99" }); if (r.er) { say(r.er, "bad"); return; }
        var res = bilanz(r.data || [], "2020-01-01", key(addDays(new Date(), 1))), m = 0;
        (res.sites || []).forEach(function (x) { if (String(x.nr) === String(nr)) m = x.net; });
        istMin = m; say(""); showIst();
      });
      saveB.addEventListener("click", async function () {
        var S = offNum(fS.i.value), A = offNum(fA.i.value), T = offNum(fT.i.value), V = offNum(fV.i.value);
        if (fV.i.value.trim() && !(V >= 0)) { say("Bitte eine Zahl für die Stundenvorgabe eingeben.", "bad"); return; }
        var r = await offRpc("soll_save", { p_site: nr, p_summe: S, p_anteil: A, p_satz: T, p_std: V });
        if (r.er) { say(r.er, "bad"); return; }
        if (A > 0 && T > 0) lsSet("wr2:soll:def", JSON.stringify({ a: A, t: T }));
        say(V == null && S == null ? "Stundenvorgabe gelöscht." : "Stundenvorgabe gespeichert.", "ok"); showIst();
      });
      soll.appendChild(el("div", { "class": "lbl", text: "Stundenvorgabe (nur Administrator und Büro)" }));
      soll.appendChild(fV.node); soll.appendChild(el("div", { "class": "actions" }, [saveB, istB])); soll.appendChild(istBox);
      var calcBox = el("details", {}, [el("summary", { text: "Vorschlag aus der Offertsumme berechnen" }), el("div", { style: "display:flex;flex-direction:column;gap:10px;margin-top:8px" }, [fS.node, fA.node, fT.node, sug, el("div", { "class": "actions" }, [useB])])]);
      soll.appendChild(calcBox);
      calc();
      (async function () {
        var r = await offRpc("soll_get", { p_site: nr }); if (r.er) { say(r.er, "bad"); return; }
        var d = Array.isArray(r.data) ? r.data[0] : r.data, def = {}; try { def = JSON.parse(lsGet("wr2:soll:def") || "{}"); } catch (e) { /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */ }
        if (d) { if (d.o_summe != null) calcBox.open = true; fS.i.value = d.o_summe == null ? "" : String(d.o_summe); fA.i.value = d.o_anteil == null ? "" : String(d.o_anteil); fT.i.value = d.o_satz == null ? "" : String(d.o_satz); fV.i.value = d.o_std == null ? "" : String(d.o_std).replace(".", ","); }
        else { if (def.a) fA.i.value = String(def.a); if (def.t) fT.i.value = String(def.t); }
        calc(); showIst();
      })();
    }
    close.addEventListener("click", closeOfferte);
    ov.addEventListener("click", function (ev) { if (ev.target === ov) closeOfferte(); });
    sheet.appendChild(fi); sheet.appendChild(fc); document.body.appendChild(ov); draw(); load();
  }

  /* Preise abdecken: Seiten laden (Foto oder PDF), mit dem Finger schwarze Flächen ziehen, ohne Preise speichern */
  function openOffEdit(nr, files, onSaved, cam) {
    closeOffEdit();
    var pages = [], idx = 0, busy = false, drag = null;
    var msg = el("div", { "class": "status", role: "status" });
    var say = function (t, c) { msg.textContent = t || ""; msg.className = "status" + (c ? " " + c : ""); };
    var camMode = !!cam, nxt = el("div", { "class": "editbox" }); nxt.hidden = true;
    function nxtDraw() {
      nxt.textContent = ""; nxt.hidden = !camMode || !pages.length; if (nxt.hidden) return;
      var nb = el("button", { type: "button", "class": "btn primary", text: "Nächste Seite fotografieren" }), db = el("button", { type: "button", "class": "btn", text: "Fertig, Preise abdecken" });
      nb.addEventListener("click", function () { fc.value = ""; fc.click(); });
      db.addEventListener("click", function () { camMode = false; nxtDraw(); try { cv.scrollIntoView({ block: "start", behavior: "smooth" }); } catch (e) { /* nur Bedienkomfort: ohne weiter */ } });
      nxt.appendChild(el("div", { "class": "status", text: pages.length + (pages.length === 1 ? " Seite aufgenommen." : " Seiten aufgenommen.") }));
      nxt.appendChild(el("div", { "class": "actions" }, [nb, db]));
    }
    var cv = el("canvas", { style: "width:100%;display:block;touch-action:none;border:1px solid var(--line);border-radius:6px;background:#fff;cursor:crosshair" });
    var prev = el("button", { type: "button", "class": "btn", text: "‹" }), next = el("button", { type: "button", "class": "btn", text: "›" }), lbl = el("div", { "class": "status", style: "flex:1;text-align:center;align-self:center" });
    var undo = el("button", { type: "button", "class": "btn", text: "Rückgängig" }), clr = el("button", { type: "button", "class": "btn", text: "Seite leeren" });
    var skip = el("input", { type: "checkbox", style: "width:22px;height:22px;flex:0 0 auto" });
    var skipL = el("label", { style: "display:flex;gap:10px;align-items:center;flex-direction:row;font-size:14px" }, [skip, el("span", { text: "Diese Seite weglassen" })]);
    var more = el("button", { type: "button", "class": "btn", text: "Weitere Seiten hinzufügen" }), camE = el("button", { type: "button", "class": "btn", text: "Foto aufnehmen" }), fc = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });
    var fi = el("input", { type: "file", accept: "application/pdf,image/*", multiple: "", style: "display:none" });
    var ok = el("input", { type: "checkbox", style: "width:22px;height:22px;flex:0 0 auto" });
    var okL = el("label", { style: "display:flex;gap:10px;align-items:flex-start;flex-direction:row;font-size:14px;line-height:1.4;margin:12px 0" }, [ok, el("span", { text: "Ich habe auf allen Seiten alle Preise, Summen und die MWST abgedeckt." })]);
    var save = el("button", { type: "button", "class": "btn primary", text: "Ohne Preise speichern" }), cancel = el("button", { type: "button", "class": "btn", text: "Abbrechen" });
    save.disabled = true;
    var sheet = el("div", { "class": "sheet" }, [el("h2", { text: "Preise abdecken" }),
      el("p", { text: "Ziehe mit dem Finger Flächen über alle Preise, Einzelpreise, Summen und die MWST. Die Flächen werden schwarz und sind nach dem Speichern endgültig verdeckt. Seiten, die du nicht brauchst (z. B. die Preisübersicht), kannst du weglassen." }),
      msg, nxt, cv, el("div", { "class": "actions", style: "flex-wrap:nowrap" }, [prev, lbl, next]), el("div", { "class": "actions" }, [undo, clr]), skipL,
      el("div", { "class": "actions" }, [camE, more]), okL, el("div", { "class": "actions" }, [save, cancel])]);
    var ov = el("div", { "class": "overlay sites", id: "offEdit", role: "dialog", "aria-modal": "true", "aria-label": "Preise abdecken" }, [sheet]);

    function mkCanvas(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); var x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); return c; }
    async function imgToCanvas(file) {
      var bmp = null, w, h, srcEl, url = "";
      try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { bmp = null; }
      if (bmp) { w = bmp.width; h = bmp.height; srcEl = bmp; }
      else {
        url = URL.createObjectURL(file);
        srcEl = await new Promise(function (okf, no) { var g = new Image(); g.onload = function () { okf(g); }; g.onerror = function () { no(new Error("Das Bild konnte nicht gelesen werden.")); }; g.src = url; });
        w = srcEl.naturalWidth; h = srcEl.naturalHeight;
      }
      var sc = Math.min(1, OFF_LONG / Math.max(w, h)), c = mkCanvas(w * sc, h * sc);
      c.getContext("2d").drawImage(srcEl, 0, 0, c.width, c.height);
      if (bmp && bmp.close) bmp.close(); if (url) setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      return c;
    }
    async function addFiles(list) {
      for (var f = 0; f < list.length; f++) {
        var file = list[f];
        if (pages.length >= OFF_MAXP) { say("Es sind höchstens " + OFF_MAXP + " Seiten möglich. Weitere wurden nicht geladen.", "bad"); break; }
        if (/pdf/i.test(file.type) || /\.pdf$/i.test(file.name || "")) {
          await expLoad(PDFJS_URL, function () { return window.pdfjsLib; });
          window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
          var pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
          for (var p = 1; p <= pdf.numPages; p++) {
            if (pages.length >= OFF_MAXP) { say("Es sind höchstens " + OFF_MAXP + " Seiten möglich. Weitere wurden nicht geladen.", "bad"); break; }
            var pg = await pdf.getPage(p), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: OFF_LONG / Math.max(v1.width, v1.height) });
            var c = mkCanvas(vp.width, vp.height);
            await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
            pages.push({ src: c, rects: [], skip: false });
          }
        } else {
          pages.push({ src: await imgToCanvas(file), rects: [], skip: false });
        }
      }
    }
    function paint() {
      var pg = pages[idx];
      if (!pg) { cv.width = 600; cv.height = 300; var z = cv.getContext("2d"); z.fillStyle = "#fff"; z.fillRect(0, 0, 600, 300); lbl.textContent = "Keine Seiten"; return; }
      cv.width = pg.src.width; cv.height = pg.src.height;
      var x = cv.getContext("2d"); x.drawImage(pg.src, 0, 0);
      x.fillStyle = "#000"; pg.rects.forEach(function (r) { x.fillRect(r.x, r.y, r.w, r.h); });
      if (drag) { x.fillStyle = "rgba(0,0,0,.55)"; x.fillRect(Math.min(drag.x0, drag.x1), Math.min(drag.y0, drag.y1), Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0)); }
      if (pg.skip) { x.fillStyle = "rgba(255,255,255,.75)"; x.fillRect(0, 0, cv.width, cv.height); x.fillStyle = "#b3261e"; x.font = "bold " + Math.round(cv.width / 14) + "px sans-serif"; x.textAlign = "center"; x.fillText("Seite wird weggelassen", cv.width / 2, cv.height / 2); }
      lbl.textContent = "Seite " + (idx + 1) + " von " + pages.length + " · " + pg.rects.length + " abgedeckt";
      skip.checked = pg.skip; prev.disabled = idx <= 0; next.disabled = idx >= pages.length - 1;
    }
    function pt(ev) { var r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height }; }
    cv.addEventListener("pointerdown", function (ev) { if (!pages[idx] || pages[idx].skip) return; ev.preventDefault(); var q = pt(ev); drag = { x0: q.x, y0: q.y, x1: q.x, y1: q.y }; try { cv.setPointerCapture(ev.pointerId); } catch (e) { /* nur Bedienkomfort: ohne weiter */ } });
    cv.addEventListener("pointermove", function (ev) { if (!drag) return; var q = pt(ev); drag.x1 = q.x; drag.y1 = q.y; paint(); });
    function endDrag(ev) {
      if (!drag) return; var q = pt(ev); drag.x1 = q.x; drag.y1 = q.y;
      var x = Math.min(drag.x0, drag.x1), y = Math.min(drag.y0, drag.y1), w = Math.abs(drag.x1 - drag.x0), h = Math.abs(drag.y1 - drag.y0); drag = null;
      if (w > 6 && h > 6) pages[idx].rects.push({ x: x, y: y, w: w, h: h });
      paint();
    }
    cv.addEventListener("pointerup", endDrag); cv.addEventListener("pointercancel", function () { drag = null; paint(); });
    prev.addEventListener("click", function () { if (idx > 0) { idx--; paint(); } });
    next.addEventListener("click", function () { if (idx < pages.length - 1) { idx++; paint(); } });
    undo.addEventListener("click", function () { if (pages[idx]) { pages[idx].rects.pop(); paint(); } });
    clr.addEventListener("click", function () { if (pages[idx]) { pages[idx].rects = []; paint(); } });
    skip.addEventListener("change", function () { if (pages[idx]) { pages[idx].skip = skip.checked; paint(); } });
    ok.addEventListener("change", function () { save.disabled = !ok.checked || busy; });
    more.addEventListener("click", function () { fi.value = ""; fi.click(); });
    camE.addEventListener("click", function () { fc.value = ""; fc.click(); });
    fc.addEventListener("change", async function () {
      if (!fc.files || !fc.files.length) return; say("Foto wird geladen …");
      try { await addFiles(Array.prototype.slice.call(fc.files)); say(""); idx = pages.length - 1; paint(); camMode = true; nxtDraw(); } catch (e) { say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad"); }
    });
    fi.addEventListener("change", async function () {
      if (!fi.files || !fi.files.length) return; say("Seiten werden geladen …");
      try { await addFiles(Array.prototype.slice.call(fi.files)); say(""); if (pages.length && idx < 0) idx = 0; paint(); } catch (e) { say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad"); }
    });
    function build(sc, q) {
      var out = [];
      pages.forEach(function (pg) {
        if (pg.skip) return;
        var c = mkCanvas(pg.src.width * sc, pg.src.height * sc), x = c.getContext("2d");
        x.drawImage(pg.src, 0, 0, c.width, c.height); x.fillStyle = "#000";
        pg.rects.forEach(function (r) { x.fillRect(Math.floor(r.x * sc) - 1, Math.floor(r.y * sc) - 1, Math.ceil(r.w * sc) + 2, Math.ceil(r.h * sc) + 2); });
        out.push(c.toDataURL("image/jpeg", q));
      });
      return out;
    }
    save.addEventListener("click", async function () {
      if (busy) return;
      if (!pages.some(function (p) { return !p.skip; })) { say("Alle Seiten sind weggelassen. Es gibt nichts zu speichern.", "bad"); return; }
      if (!pages.some(function (p) { return !p.skip && p.rects.length; }) && !confirm("Du hast nichts abgedeckt. Sind in dieser Offerte wirklich keine Preise?")) return;
      busy = true; save.disabled = true; say("Offerte wird erstellt …");
      try {
        var out = null, tries = [[1, 0.74], [1, 0.62], [0.8, 0.6], [0.65, 0.55]];
        for (var t = 0; t < tries.length; t++) { out = build(tries[t][0], tries[t][1]); if (out.join("").length <= OFF_MAXCHARS) break; out = null; }
        if (!out) { say("Die Offerte ist zu gross. Bitte weniger Seiten verwenden.", "bad"); return; }
        say("Wird gespeichert …");
        var r = await offRpc("offerte_save", { p_site: nr, p_name: "Offerte", p_seiten: out });
        if (r.er) { say(r.er, "bad"); return; }
        closeOffEdit(); toast("Offerte ohne Preise gespeichert ✓"); if (onSaved) onSaved();
      } catch (e) { say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad"); }
      finally { busy = false; save.disabled = !ok.checked; }
    });
    cancel.addEventListener("click", function () { if (!pages.some(function (p) { return p.rects.length; }) || confirm("Abbrechen? Die abgedeckten Stellen gehen verloren.")) closeOffEdit(); });
    sheet.appendChild(fi); sheet.appendChild(fc);
    document.body.appendChild(ov); say("Seiten werden geladen …"); paint();
    addFiles(files).then(function () { say(pages.length ? "" : "Keine Seiten gefunden.", pages.length ? "" : "bad"); idx = 0; paint(); nxtDraw(); }).catch(function (e) { say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad"); });
  }

  $("membersBtn").addEventListener("click", openMembers);

