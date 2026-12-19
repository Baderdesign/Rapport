"use strict";
/* Wochenrapport / Bader Design: Teil 02_baustellen_konto (Ladereihenfolge siehe index.html) */
/* ---------- Baustellen-Liste (lokal + Cloud, wird pro Nummer zusammengeführt) ---------- */
var SK = "wr2:sites",
  SITES_WEEK = "_sites";
function sitesGet() {
  try {
    const o = JSON.parse(lsGet(SK) || "null");
    if (o && o.s && typeof o.s === "object") return o;
  } catch (e) {
    /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
  }
  return { s: {}, u: "" };
}
function sitesPut(o) {
  lsSet(SK, JSON.stringify(o));
}
function sitesMerge(a, b) {
  const r = { s: {}, u: "" };
  [a, b].forEach(function (o) {
    if (!o || !o.s) return;
    Object.keys(o.s).forEach(function (k) {
      const x = o.s[k];
      if (!x || !x.nr) return;
      const c = r.s[k];
      if (!c || String(x.u || "") > String(c.u || "")) r.s[k] = x;
    });
  });
  Object.keys(r.s).forEach(function (k) {
    if (String(r.s[k].u || "") > r.u) r.u = String(r.s[k].u);
  });
  return r;
}
function sitesNewer(a, b) {
  /* a enthält etwas, das in b fehlt oder älter ist */
  return Object.keys((a && a.s) || {}).some(function (k) {
    const x = a.s[k],
      y = b && b.s && b.s[k];
    return !y || String(x.u || "") > String(y.u || "");
  });
}
var SH = "wr2:shared",
  MB = "wr2:member",
  LI = "wr2:li",
  sharedErr = "",
  noFirma = false;
function sharedGet() {
  try {
    const o = JSON.parse(lsGet(SH) || "null");
    if (o && Array.isArray(o.rows)) return o;
  } catch (e) {
    /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
  }
  return null;
}
function memberGet() {
  try {
    const o = JSON.parse(lsGet(MB) || "null");
    if (o && o.firma) return o;
  } catch (e) {
    /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
  }
  return null;
}
function sharedOn() {
  return !!user && !!memberGet() && !!sharedGet();
} /* angemeldet, einer Firma zugeordnet, Firmenliste geladen */
function canEditSites() {
  const m = memberGet();
  if (user && noFirma) return false;
  return user && m ? (m.rolle === "admin" || m.rolle === "buero") && sharedOn() : true;
} /* ohne Firma gilt nur die eigene Liste auf diesem Gerät */
function isAdmin() {
  const m = memberGet();
  return !!(user && m && m.rolle === "admin");
}
function isBuero() {
  const m = memberGet();
  return !!(user && m && m.rolle === "buero");
}
function isStaff() {
  return isAdmin() || isBuero();
} /* Administrator oder Büro */
function roleLbl(r) {
  return r === "admin" ? "Administrator" : r === "buero" ? "Büro" : r === "temporaer" ? "Temporär" : "Mitarbeiter";
}
function roleText(m) {
  return m ? "Firma " + m.firma + " · " + roleLbl(m.rolle) : "";
}
function byNr(a) {
  return a.sort(function (p, q) {
    return String(q.nr).localeCompare(String(p.nr), "de", { numeric: true });
  });
}
function localSites() {
  const o = sitesGet();
  return Object.keys(o.s)
    .map(function (k) {
      return o.s[k];
    })
    .filter(function (x) {
      return !x.d;
    });
}
function sitesList() {
  if (sharedOn())
    return byNr(
      sharedGet().rows.map(function (r) {
        return {
          nr: String(r.nr),
          n: r.name || "",
          n2: r.name2 || "",
          h: r.hin || "",
          z: r.zur || "",
          f: r.farben || ""
        };
      })
    );
  return byNr(localSites());
}
function siteByNr(nr) {
  const l = sitesList();
  for (let i = 0; i < l.length; i++) {
    if (l[i].nr === nr) return l[i];
  }
  return null;
}
function sharedMsg(er) {
  const m = String((er && er.message) || er || "");
  if (/testabo/i.test(m)) return DEMO_MSG;
  if (/keine berechtigung/i.test(m)) return "Dafür brauchst du Administrator-Rechte.";
  if (/ungültige rolle|members_rolle_check/i.test(m))
    return "Die Rolle «Temporär» ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
  if (/firma_wochen/i.test(m) && /schema cache|does not exist|could not find/i.test(m))
    return "Die Auswertung ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
  if (
    /firma_code|member_passwort|member_email_wechseln|firma_anlegen|code_gueltig|firma_frei/i.test(m) &&
    /schema cache|does not exist|could not find/i.test(m)
  )
    return "Die Firmen-Verwaltung ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
  if (
    /members_list|member_set|member_remove|pending_delete/i.test(m) &&
    /schema cache|does not exist|could not find/i.test(m)
  )
    return "Die Mitarbeiter-Verwaltung ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
  if (/my_member|sites_write|schema cache|does not exist|could not find/i.test(m))
    return "Die Firmenliste ist in Supabase noch nicht eingerichtet (SQL fehlt).";
  if (/fetch|network|load failed/i.test(m)) return "Keine Verbindung. Zum Ändern der Liste brauchst du Internet.";
  return m || "Das hat nicht geklappt.";
}
var abo = null; /* {firma, status: gratis|probe|aktiv|abgelaufen, bis, tage} */
function isDemo() {
  return !!(abo && abo.status === "demo");
}
var DEMO_MSG = "Im Testabo nicht möglich: Das lässt sich nur in einer echten Firma speichern.";
function demoPdf(doc, label) {
  /* Testabo: Vorschau mit Wasserzeichen, ohne Öffnen/Teilen/Speichern */
  try {
    const n = doc.getNumberOfPages(),
      W = doc.internal.pageSize.getWidth(),
      H = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= n; i++) {
      doc.setPage(i);
      doc.setTextColor(215, 215, 215);
      doc.setFontSize(80);
      doc.text("TESTABO", W / 2, H / 2, { align: "center", angle: 45 });
    }
    doc.setTextColor(0, 0, 0);
  } catch (e) {
    logFehler("02_baustellen_konto demoPdf", e);
  }
  let url = "";
  try {
    url = URL.createObjectURL(doc.output("blob"));
  } catch (e) {
    logFehler("02_baustellen_konto demoPdf", e);
  }
  closeSheet();
  const close = el("button", { type: "button", "class": "btn primary", text: "Schliessen" });
  close.addEventListener("click", closeSheet);
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: label + " – Vorschau" }),
    el("p", {
      text: "Im Testabo kann das PDF nur angesehen werden. Speichern, Drucken und Versenden sind nicht möglich."
    }),
    el("iframe", { src: url + "#toolbar=0&navpanes=0", title: "Vorschau" }),
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay", id: "sheet", role: "dialog", "aria-modal": "true", "aria-label": label + " Vorschau" },
    [sheet]
  );
  if (url) ov.dataset.url = url;
  document.body.appendChild(ov);
}
function aboText() {
  if (abo && abo.status === "demo") return "Testabo: Baustellenrapport, Regie und Dateien lassen sich nicht speichern.";
  if (!abo || abo.status === "gratis" || (abo.status === "aktiv" && !abo.bis)) return "";
  const b = abo.bis ? dmy(new Date(abo.bis + "T00:00:00")) : "";
  if (abo.status === "probe")
    return "Testphase bis " + b + " (noch " + Math.max(0, abo.tage) + " Tag" + (abo.tage === 1 ? "" : "e") + ")";
  if (abo.status === "aktiv") return "Abo bis " + b;
  return "Abo abgelaufen am " + b;
}
function aboCheck() {
  const old = $("abolock");
  if (abo && abo.status === "abgelaufen") {
    if (old) return;
    const out = el("button", { type: "button", "class": "btn primary", text: "Abmelden" });
    const sheet = el("div", { "class": "sheet" }, [
      el("h2", { text: "Abo abgelaufen" }),
      el("p", {
        text:
          "Das Abo der Firma «" +
          abo.firma +
          "» ist am " +
          dmy(new Date(abo.bis + "T00:00:00")) +
          " abgelaufen. Deine Daten bleiben erhalten. Bitte den Anbieter der App kontaktieren, um das Abo zu verlängern."
      }),
      el("div", { "class": "actions" }, [out])
    ]);
    const ov = el("div", { "class": "overlay sites", id: "abolock", role: "alertdialog", "aria-modal": "true" }, [
      sheet
    ]);
    ov.style.zIndex = "90";
    out.addEventListener("click", function () {
      const b = $("doLogout");
      ov.remove();
      if (b) b.click();
    });
    document.body.appendChild(ov);
    return;
  }
  if (old) old.remove();
  if (abo && abo.status === "demo" && !aboCheck.shown) {
    aboCheck.shown = 1;
    toast(aboText());
  }
  if (abo && abo.status === "probe" && !aboCheck.shown) {
    const m = memberGet();
    if (m && m.rolle === "admin") {
      aboCheck.shown = 1;
      toast(aboText());
    }
  }
}
async function pullSites() {
  /* Firma und Rolle des Kontos holen, dann die Baustellen der Firma */
  if (!sb || !user || !navigator.onLine) return;
  try {
    await betreiberLaden();
    try {
      const ab = await sb.rpc("abo_status");
      if (!ab.error) {
        abo = (Array.isArray(ab.data) ? ab.data[0] : ab.data) || null;
      }
    } catch (e) {
      logFehler("02_baustellen_konto pullSites", e);
    }
    aboCheck();
    let m = await sb.rpc("my_member"),
      faErr = "";
    if (m.error) {
      sharedErr = sharedMsg(m.error);
    } else {
      const row = Array.isArray(m.data) ? m.data[0] : m.data;
      if ((!row || !row.firma) && user && user.user_metadata && user.user_metadata.neue_firma && !pullSites.tried) {
        pullSites.tried = true;
        const fa = await sb.rpc("firma_anlegen");
        if (!fa.error) {
          pullSites.tried = false;
          return pullSites();
        }
        faErr = /schon/i.test(String(fa.error.message || ""))
          ? "Diese Firma gibt es schon. Bitte mit dem Firmen-Code registrieren."
          : sharedMsg(fa.error);
      }
      if (!row || !row.firma) {
        noFirma = true;
        sharedErr = faErr;
        try {
          localStorage.removeItem(MB);
          localStorage.removeItem(SH);
        } catch (e) {
          /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
        }
      } else {
        noFirma = false;
        lsSet(MB, JSON.stringify({ firma: row.firma, rolle: row.rolle }));
        try {
          const kq = await sb.rpc("firma_kanton");
          if (!kq.error && typeof kq.data === "string") lsSet("wr2:fkt", kq.data);
        } catch (e) {
          logFehler("02_baustellen_konto pullSites", e);
        }
        try {
          const sq = await sb.rpc("firma_spesen");
          if (!sq.error && typeof sq.data === "string") {
            lsSet("wr2:fsp", sq.data);
          }
        } catch (e) {
          logFehler("02_baustellen_konto pullSites", e);
        }
        let r = await sb.from("sites").select("nr,name,name2,hin,zur,farben");
        if (r.error) r = await sb.from("sites").select("nr,name,name2,hin,zur");
        if (r.error) {
          sharedErr = sharedMsg(r.error);
        } else {
          sharedErr = "";
          lsSet(SH, JSON.stringify({ rows: r.data || [], t: new Date().toISOString() }));
        }
      }
    }
  } catch (e) {
    sharedErr = sharedMsg(e);
  }
  renderSitesInfo();
  renderAuth();
  aboCheck();
  if (window.__sitesRedraw && $("sites")) window.__sitesRedraw();
  try {
    thRender();
  } catch (e) {
    logFehler("02_baustellen_konto pullSites", e);
  }
  try {
    spBuild();
  } catch (e) {
    logFehler("02_baustellen_konto pullSites", e);
  }
  try {
    officeRefresh();
  } catch (e) {
    logFehler("02_baustellen_konto pullSites", e);
  }
  try {
    pensLoad();
  } catch (e) {
    logFehler("02_baustellen_konto pullSites", e);
  }
}
async function sharedWrite(add, del) {
  if (!sb || !user) return "Bitte zuerst anmelden.";
  if (!navigator.onLine) return "Keine Verbindung. Zum Ändern der Liste brauchst du Internet.";
  try {
    const items = add.map(function (x) {
      const o = { nr: x.nr, n: x.n, n2: x.n2 || "", h: x.h || "", z: x.z || "" };
      if (typeof x.f === "string") o.f = x.f;
      return o;
    });
    const r = await sb.rpc("sites_write", { p_items: items, p_del: del });
    if (r.error) return sharedMsg(r.error);
    await pullSites();
    return "";
  } catch (e) {
    return sharedMsg(e);
  }
}
async function sitesSave(add, del) {
  /* gibt "" bei Erfolg zurück, sonst eine Fehlermeldung */
  add = add || [];
  del = del || [];
  if (sharedOn()) return sharedWrite(add, del);
  const o = sitesGet(),
    t = new Date().toISOString();
  add.forEach(function (x) {
    const old = o.s[x.nr];
    o.s[x.nr] = {
      nr: x.nr,
      n: x.n,
      n2: x.n2 || "",
      h: x.h || "",
      z: x.z || "",
      f: typeof x.f === "string" ? x.f : (old && old.f) || "",
      u: t
    };
  });
  del.forEach(function (nr) {
    if (o.s[nr]) o.s[nr] = { nr: nr, n: "", n2: "", u: t, d: 1 };
  });
  o.u = t;
  sitesPut(o);
  renderSitesInfo();
  return "";
}
/* Büro: keine Wochenansicht, nur grosse Tasten */
function applyRole() {
  const bu = isBuero();
  if (!document.getElementById("bucss")) {
    const cs = document.createElement("style");
    cs.id = "bucss";
    cs.textContent =
      "body.buero .weeknav,body.buero label.name,body.buero #summary,body.buero #days,body.buero .foot{display:none!important}" +
      "body.buero .sitesbar{display:flex;flex-direction:column;align-items:stretch;gap:14px;margin:10px 0}" +
      "body.buero .sitesbar .btn{min-height:78px;font-size:1.25rem;font-weight:700;border-radius:22px;width:100%;box-shadow:0 4px 8px rgba(26,18,68,.18)}" +
      "body.buero #sitesBtn{order:1}body.buero #sitesAdd{order:2}body.buero #colorsBtn{order:3}body.buero #bilanzBtn{order:4}body.buero #membersBtn{order:5}body.buero #sitesInfo{order:6;text-align:center}";
    document.head.appendChild(cs);
  }
  document.body.classList.toggle("buero", bu);
  try {
    const si = $("sitesInfo"),
      nl = document.querySelector("label.name"),
      sb = document.querySelector(".sitesbar");
    if (!bu && nl && si.previousElementSibling !== nl) {
      nl.parentNode.insertBefore(si, nl.nextSibling);
      si.classList.add("hdrinfo");
    } else if (bu && si.parentNode !== sb) {
      sb.appendChild(si);
      si.classList.remove("hdrinfo");
    }
  } catch (e) {
    logFehler("02_baustellen_konto applyRole", e);
  }
  $("membersBtn").textContent = bu ? "Mitarbeiter hinzufügen" : "Mitarbeiter";
  $("bilanzBtn").textContent = bu ? "Auswertung pro Baustelle" : "Auswertung";
  $("sitesAdd").textContent = bu ? "Baustelle hinzufügen" : "+ Baustelle";
}
function renderSitesInfo() {
  const n = sitesList().length,
    m = memberGet(),
    ed = canEditSites(),
    parts = [];
  $("sitesBtn").textContent = (isBuero() ? "Baustellen-Liste" : "Baustellen") + (n ? " (" + n + ")" : "");
  $("sitesAdd").hidden = !ed;
  $("membersBtn").hidden = !isStaff();
  $("bilanzBtn").hidden = !isStaff();
  $("colorsBtn").hidden = !isBuero();
  applyRole();
  if (user && m) parts.push(roleText(m));
  if (user && noFirma)
    parts.push(
      sharedErr
        ? sharedErr
        : user.user_metadata && user.user_metadata.beitritt_code
          ? "Du bist registriert. Der Chef muss dich noch aufnehmen, danach siehst du die Baustellen."
          : "Dein Konto ist noch keiner Firma zugeordnet. Bitte melde dich beim Administrator."
    );
  else if (!n)
    parts.push(
      ed ? "Noch keine Baustellen. Tippe auf «+ Baustelle hinzufügen»." : "Noch keine Baustellen in der Liste."
    );
  $("sitesInfo").textContent = parts.join(" · ");
}

function setSync() {
  let el = $("sync"),
    n = qGet().length,
    t,
    c = "";
  if (cloudOff) {
    t = "Nur auf diesem Gerät";
  } else if (!user) {
    t = "Nicht angemeldet · nur lokal";
  } else if (!navigator.onLine) {
    t = n ? "Offline · " + n + " Änderung" + (n > 1 ? "en" : "") + " warten" : "Offline · lokal gesichert";
    c = "warn";
  } else if (syncErr) {
    t = "Sync-Fehler" + (n ? " · " + n + " warten" : "");
    c = "bad";
    el.title = syncErr;
  } else if (syncBusy || n) {
    t = "Synchronisiert …";
    c = "warn";
  } else {
    t = "Cloud synchronisiert";
    c = "ok";
  }
  if (!syncErr) el.title = "";
  el.textContent = t;
  el.className = "sync" + (c ? " " + c : "");
}

function flush() {
  flushing = flushing
    .then(async function () {
      if (!sb || !user || !navigator.onLine) {
        setSync();
        return;
      }
      const q = qGet();
      if (!q.length) {
        setSync();
        return;
      }
      syncBusy = true;
      setSync();
      for (let i = 0; i < q.length; i++) {
        const wk = q[i],
          b = localWeek(wk);
        if (!b) {
          qDrop(wk);
          continue;
        }
        const r = await sb
          .from("weeks")
          .upsert({ user_id: user.id, week: wk, data: b, updated_at: b.updated }, { onConflict: "user_id,week" });
        if (r.error) {
          syncErr = r.error.message || "Fehler";
          break;
        }
        syncErr = "";
        const again = localWeek(wk);
        if (again && again.updated === b.updated)
          qDrop(wk); /* sonst wurde inzwischen weiter bearbeitet: bleibt in der Warteschlange */
      }
      syncBusy = false;
      setSync();
    })
    .catch(function (e) {
      syncBusy = false;
      syncErr = String((e && e.message) || e);
      setSync();
    });
  return flushing;
}

async function pullAll() {
  if (!sb || !user || !navigator.onLine) {
    setSync();
    return;
  }
  try {
    syncBusy = true;
    setSync();
    const r = await sb.from("weeks").select("week,data");
    if (r.error) {
      syncErr = r.error.message || "Fehler";
      syncBusy = false;
      setSync();
      return;
    }
    let remote = {},
      cur = false;
    (r.data || []).forEach(function (row) {
      remote[row.week] = row.data || {};
    });
    delete remote[SITES_WEEK]; /* alter Eintrag aus einer früheren Version */
    try {
      /* Jahresabschluss: Wochen vor dem Stichtag der Firma gehören ins Archiv und werden hier entfernt */
      const fsr = await sb.rpc("firma_start_get");
      if (!fsr.error && typeof fsr.data === "string" && /^\d{4}-\d{2}-\d{2}$/.test(fsr.data)) {
        localKeys().forEach(function (wk) {
          if (/^\d{4}-\d{2}-\d{2}$/.test(wk) && key(addDays(fromKey(wk), 6)) < fsr.data) {
            try {
              localStorage.removeItem(WK + wk);
            } catch (e) {
              /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
            }
            qDrop(wk);
            delete index[wk];
            delete remote[wk];
          }
        });
      }
    } catch (e) {
      logFehler("02_baustellen_konto pullAll", e);
    }
    Object.keys(remote).forEach(function (wk) {
      const l = localWeek(wk),
        rd = remote[wk];
      if (!l || String(rd.updated || "") > String(l.updated || "")) {
        lsSet(WK + wk, JSON.stringify(rd));
        index[wk] = totals(deserialize(rd.days), wk).tot;
        if (wk === state.week) cur = true;
      }
    });
    localKeys().forEach(function (wk) {
      const l = localWeek(wk),
        rd = remote[wk];
      if (l && (!rd || String(l.updated || "") > String(rd.updated || ""))) qAdd(wk);
    });
    syncErr = "";
    syncBusy = false;
    fillPicker();
    if (cur && !dirty && !(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)))
      loadWeek(state.week);
  } catch (e) {
    syncBusy = false;
    syncErr = String((e && e.message) || e);
  }
  pullSites();
  jafCheck();
  await flush();
}

function flushPending() {
  /* wartende Eingabe sofort speichern (Wochenwechsel, App verlassen) */
  if (!pendingRun) return;
  clearTimeout(saveTimer);
  const r = pendingRun;
  pendingRun = null;
  try {
    r();
  } catch (e) {
    logFehler("02_baustellen_konto flushPending", e);
  }
}
function persist(now) {
  dirty = true;
  clearTimeout(saveTimer);
  const run = function () {
    pendingRun = null;
    window.__lsFail = false;
    const wk = state.week,
      body = {
        days: serialize(),
        sp: state.sp || {},
        sig: sigNorm(state.sig),
        name: state.name,
        sent: state.sent || "",
        updated: new Date().toISOString()
      };
    lsSet(WK + wk, JSON.stringify(body));
    lsSet("wr2:name", state.name);
    dirty = false;
    index[wk] = totals(state.days, wk).tot;
    fillPicker();
    if (window.__lsFail)
      setStatus(
        "Achtung: Auf diesem Gerät ist kein Speicherplatz mehr frei, die Woche konnte nicht gespeichert werden. Bitte das PDF sichern.",
        "bad"
      );
    else
      setStatus(
        "Gespeichert um " +
          nowHM() +
          (user ? (navigator.onLine ? "" : " · offline, wird später synchronisiert") : " · nur auf diesem Gerät"),
        "ok"
      );
    if (user) {
      qAdd(wk);
      return flush();
    }
    setSync();
    return Promise.resolve();
  };
  if (now) return run();
  setStatus("Speichert …");
  pendingRun = run;
  saveTimer = setTimeout(run, 500);
  return Promise.resolve();
}

function loadWeek(wk) {
  if (BADGE) {
    badgeLoad(wk);
    return;
  }
  flushPending();
  state.week = wk;
  dirty = false;
  const o = localWeek(wk);
  state.days = deserialize(o && o.days);
  state.sp = o && o.sp && typeof o.sp === "object" ? o.sp : {};
  state.sent = (o && o.sent) || "";
  state.sig = sigNorm(o && o.sig);
  state.name = (o && o.name) || lsGet("wr2:name") || "";
  renderAll();
}

/* ---------- Konto (Anmelden / Registrieren) ---------- */
var LEGAL_VER = "2026-10-31";
function legalOk() {
  return lsGet("wr2:legal") === LEGAL_VER;
}
/* Einmaliger Hinweis, wenn der Reisezeitabzug sinkt (ab 1.4.2027 20 Min., ab 1.4.2028 15 Min.). Pro Gerät einmal je Stufe. */
function taraHinweis() {
  const lv = taraFor(key(new Date()));
  if (lv >= 25 || $("taraHint") || $("legalGate")) return;
  if (lsGet("wr2:taraHinweis") === String(lv)) return;
  const vor = lv === 20 ? 25 : 20,
    jahr = lv === 20 ? 2027 : 2028;
  const go = el("button", { type: "button", "class": "btn primary", text: "Ok, verstanden" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Neu ab 1. April " + jahr }),
    el("p", {}, [
      document.createTextNode("Für die "),
      el("b", { text: "Reisezeit" }),
      document.createTextNode(" gilt ab heute ein Abzug von "),
      el("b", { text: lv + " Minuten" }),
      document.createTextNode(" pro Tag (bisher " + vor + " Minuten).")
    ]),
    el("p", {
      "class": "mut",
      text:
        "Grundlage: GAV Maler und Gipser, Art. 8.8. " +
        (lv === 20 ? "Der Abzug sinkt am 1. April 2028 auf 15 Minuten. " : "") +
        "Bereits eingetragene Tage bis 31. März " +
        jahr +
        " bleiben unverändert."
    }),
    el("div", { "class": "actions" }, [go])
  ]);
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "taraHint",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Neuer Reisezeitabzug"
    },
    [sheet]
  );
  go.addEventListener("click", function () {
    lsSet("wr2:taraHinweis", String(lv));
    ov.remove();
  });
  document.body.appendChild(ov);
}
function legalGate() {
  if (!user || legalOk() || $("legalGate") || window.__demoAs || isDemo()) return;
  const ok = el("input", {
    type: "checkbox",
    id: "lgOk",
    style: "width:22px;height:22px;flex:0 0 auto;margin:1px 0 0"
  });
  const lk = el("a", { href: "#", text: "Nutzungsbedingungen und Datenschutzerklärung" });
  lk.addEventListener("click", function (e) {
    e.preventDefault();
    openLegal();
  });
  const lb = el(
    "label",
    {
      style:
        "display:flex;gap:10px;align-items:flex-start;flex-direction:row;font-size:14px;line-height:1.4;margin:14px 0"
    },
    [
      ok,
      el("span", {}, [
        document.createTextNode("Ich habe die "),
        lk,
        document.createTextNode(" gelesen und bin einverstanden.")
      ])
    ]
  );
  const go = el("button", { type: "button", "class": "btn primary", text: "Weiter" });
  go.disabled = true;
  ok.addEventListener("change", function () {
    go.disabled = !ok.checked;
  });
  go.addEventListener("click", function () {
    if (!ok.checked) return;
    lsSet("wr2:legal", LEGAL_VER);
    ov.remove();
  });
  const sheet = el("div", { "class": "sheet", style: "max-height:88vh;overflow:auto" }, [
    el("h2", { text: "Information" }),
    el("p", {
      text: "Mitarbeiter: " + ((($("name") && $("name").value) || "").trim() || userLbl()),
      style: "font-weight:700;margin:0 0 8px"
    }),
    el("p", {
      text: "Die App ist ein privater Test von Bader Design. Es gibt keine Garantie und keine Haftung, Berechnungen sind unverbindlich. Der Entwickler kann alle Daten sehen. Die Daten liegen in einer Datenbank in Zürich und werden nachts gesichert."
    }),
    lb,
    el("div", { "class": "actions" }, [go])
  ]);
  var ov = el(
    "div",
    { "class": "overlay sites", id: "legalGate", role: "dialog", "aria-modal": "true", "aria-label": "Zustimmung" },
    [sheet]
  );
  ov.style.zIndex = "100000";
  document.body.appendChild(ov);
}
function authMsg(t, c) {
  const m = $("authMsg");
  m.textContent = t || "";
  m.className = "status" + (c ? " " + c : "");
}
function renderAuth() {
  try {
    thRender();
  } catch (e) {
    logFehler("02_baustellen_konto renderAuth", e);
  }
  const hint = $("authHint");
  if (user && !legalOk()) setTimeout(legalGate, 1700);
  $("tempWrap").hidden = !!user || !!cloudOff;
  $("pwBtn").hidden = isTempUser();
  $("authFields").hidden = !!user || !!cloudOff;
  $("authIn").hidden = !user;
  if (!user) $("pwBox").hidden = true;
  $("acctBtn").textContent = user ? userLbl() || "Konto" : "Anmelden";
  $("acctBtn").classList.toggle("in", !!user);
  $("acctBtn").setAttribute("aria-label", user ? "Konto: " + (userLbl() || "") : "Anmelden");
  const gate = gateOn();
  hint.textContent = cloudOff
    ? cloudOff
    : user
      ? "Angemeldet als " +
        userLbl() +
        ". Deine Wochen werden mit der Cloud abgeglichen." +
        (memberGet() ? " " + roleText(memberGet()) + "." : "")
      : gate
        ? "Willkommen. Bitte melde dich mit deiner E-Mail-Adresse an. Wer noch kein Konto hat, tippt auf «Registrieren» und bestätigt danach die E-Mail."
        : "Melde dich an, damit deine Wochen auf allen Geräten gleich sind. Ohne Anmeldung bleiben sie auf diesem Gerät.";
  document.querySelector(".wrap").classList.toggle("gated", gate);
  if (gate) $("auth").hidden = false;
  $("menuBtn").style.display = gate ? "none" : "";
  if (gate && $("menu")) closeMenu();
  setSync();
}
function gateOn() {
  return !BADGE && !cloudOff && !user && lsGet(LI) !== "1";
} /* beim ersten Start ist die Anmeldung Pflicht; danach bleibt die App auch ohne Netz benutzbar */
function wipeAll() {
  /* Kontowechsel auf demselben Gerät: alle Daten des Vorgängers entfernen (Einstellungen zu Rechtshinweis, Anmeldung und Darstellung bleiben) */
  try {
    let ks = [],
      i,
      k;
    for (i = 0; i < localStorage.length; i++) {
      k = localStorage.key(i);
      if (k && k.indexOf("wr2:") === 0 && ["wr2:legal", "wr2:owner", "wr2:li", "wr2:taraHinweis"].indexOf(k) < 0)
        ks.push(k);
    }
    ks.forEach(function (x) {
      localStorage.removeItem(x);
    });
  } catch (e) {
    /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
  }
}
function wipeLocal() {
  clearTimeout(saveTimer);
  pendingRun = null;
  wipeAll();
  localKeys().forEach(function (k) {
    try {
      localStorage.removeItem(WK + k);
    } catch (e) {
      /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
    }
  });
  try {
    localStorage.removeItem(SK);
    localStorage.removeItem(SH);
    localStorage.removeItem(MB);
  } catch (e) {
    /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
  }
  renderSitesInfo();
  qSet([]);
  index = {};
  loadWeek(state.week);
  fillPicker();
}
function onSession(u) {
  const nid = u ? u.id : null,
    oid = user ? user.id : null;
  user = u || null;
  if (user) lsSet(LI, "1");
  if (nid === oid) {
    renderAuth();
    return;
  }
  if (user) {
    const owner = lsGet("wr2:owner");
    if (owner && owner !== user.id) wipeLocal();
    lsSet("wr2:owner", user.id);
  }
  renderAuth();
  renderBackupInfo();
  if (user) {
    pullAll();
    rpPull();
  }
}
function authError(m) {
  m = String(m || "");
  if (/invalid login/i.test(m)) return "E-Mail oder Passwort stimmt nicht.";
  if (/already registered/i.test(m)) return "Diese E-Mail ist schon registriert. Bitte anmelden.";
  if (/email not confirmed/i.test(m)) return "Bitte zuerst die Bestätigungs-E-Mail öffnen.";
  if (/fetch|network/i.test(m)) return "Keine Verbindung. Bitte später nochmals versuchen.";
  return m || "Das hat nicht geklappt.";
}
async function doAuth(mode) {
  if (!sb) {
    authMsg(cloudOff || "Cloud nicht verfügbar.", "bad");
    return;
  }
  const em = $("email").value.trim(),
    pw = $("pw").value;
  if (mode === "up" && $("regBox").hidden) {
    regShow(true);
    return;
  }
  let meta = null;
  if (mode === "up") {
    const fv = $("regFeld").value.trim();
    if (!$("regOk").checked) {
      authMsg(
        "Bitte zuerst bestätigen, dass du die Nutzungsbedingungen und die Datenschutzerklärung gelesen hast (Häkchen setzen).",
        "bad"
      );
      return;
    }
    lsSet("wr2:legal", LEGAL_VER);
    if (regMode === "neu" && fv.length < 2) {
      authMsg("Bitte den Firmennamen eingeben.", "bad");
      return;
    }
    if (regMode === "code" && fv.replace(/[^A-Za-z0-9]/g, "").length !== 6) {
      authMsg("Bitte den Firmen-Code eingeben (6 Zeichen, z. B. K7M-2Q9).", "bad");
      return;
    }
  }
  if (!em || pw.length < 6) {
    authMsg("Bitte E-Mail und ein Passwort mit mindestens 6 Zeichen eingeben.", "bad");
    return;
  }
  authMsg("Einen Moment …");
  try {
    if (mode === "up") {
      const fv2 = $("regFeld").value.trim();
      if (regMode === "neu") {
        const q1 = await sb.rpc("firma_frei", { p_name: fv2 });
        if (q1.error) {
          authMsg(regSqlMsg(q1.error), "bad");
          return;
        }
        if (!q1.data) {
          authMsg(
            "Diese Firma gibt es schon. Bitte «Ich gehöre zu einer Firma» wählen und den Firmen-Code vom Chef eingeben.",
            "bad"
          );
          return;
        }
        meta = { neue_firma: fv2, kanton: $("regKt").value };
      } else {
        let cd = fv2.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
        cd = cd.slice(0, 3) + "-" + cd.slice(3);
        const q2 = await sb.rpc("code_gueltig", { p_code: cd });
        if (q2.error) {
          authMsg(regSqlMsg(q2.error), "bad");
          return;
        }
        if (!q2.data) {
          authMsg("Dieser Firmen-Code stimmt nicht. Bitte beim Chef nachfragen.", "bad");
          return;
        }
        meta = { beitritt_code: cd };
      }
    }
    const r =
      mode === "up"
        ? await sb.auth.signUp({
            email: em,
            password: pw,
            options: {
              data: meta,
              emailRedirectTo: /^https?:/.test(location.protocol)
                ? location.origin + location.pathname.replace(/[^/]*$/, "")
                : undefined
            }
          })
        : await sb.auth.signInWithPassword({ email: em, password: pw });
    if (r.error) {
      authMsg(authError(r.error.message), "bad");
      return;
    }
    if (mode === "up" && !(r.data && r.data.session)) {
      authMsg("Registriert. Bitte bestätige die E-Mail von Supabase und melde dich danach an.", "ok");
      return;
    }
    $("pw").value = "";
    authMsg("Angemeldet.", "ok");
    setTimeout(function () {
      $("auth").hidden = true;
      $("acctBtn").setAttribute("aria-expanded", "false");
      authMsg("");
    }, 700);
  } catch (e) {
    authMsg(authError(e && e.message), "bad");
  }
}
function isTempUser() {
  return !!(user && /@temp\.invalid$/i.test(String(user.email || "")));
}
function isTestHandy() {
  return !!(user && isTempUser() && user.user_metadata && user.user_metadata.testhandy === true);
}
function userLbl() {
  if (!user) return "";
  if (isTempUser()) {
    const um = user.user_metadata || {};
    return (isTestHandy() ? "Test-Handy" : um.name || "Temporär") + (um.code ? " (TEMP-" + um.code + ")" : "");
  }
  return user.email || "";
}
/* ---------- Test-Handy: Leiste zum Wechseln zwischen Mitarbeiter, Büro und Administrator ---------- */
function thRender() {
  const old = $("thBar");
  if (old) old.remove();
  document.body.style.paddingBottom = "";
  if (!isTestHandy()) return;
  if (!document.getElementById("thcss")) {
    const cs = document.createElement("style");
    cs.id = "thcss";
    cs.textContent =
      "#thBar{position:fixed;left:0;right:0;bottom:0;z-index:9;display:flex;gap:6px;align-items:center;justify-content:center;flex-wrap:wrap;padding:6px 8px calc(6px + env(safe-area-inset-bottom));background:#2a1f5c;color:#fff;font:600 12px system-ui,sans-serif;box-shadow:0 -2px 10px rgba(0,0,0,.25)}#thBar button{font:inherit;border:1px solid #d4b061;background:transparent;color:#f3dca0;border-radius:999px;padding:6px 12px;white-space:nowrap;min-height:34px}#thBar button.on{background:#d4b061;color:#2a1f5c}#thBar .clr{border-color:#9a93c4;color:#cfc9ee}#toast{bottom:calc(120px + env(safe-area-inset-bottom))!important}";
    document.head.appendChild(cs);
  }
  const m = memberGet(),
    cur = m && m.rolle,
    bar = el("div", { id: "thBar", role: "group", "aria-label": "Rolle wechseln" }, [el("span", { text: "TEST" })]);
  [
    ["mitarbeiter", "Mitarbeiter"],
    ["buero", "Büro"],
    ["admin", "Admin"]
  ].forEach(function (x) {
    const b = el("button", {
      type: "button",
      "class": cur === x[0] ? "on" : "",
      text: x[1],
      "aria-pressed": String(cur === x[0])
    });
    b.addEventListener("click", async function () {
      if (cur === x[0] || !sb) return;
      if (!navigator.onLine) {
        toast("Keine Verbindung.");
        return;
      }
      b.disabled = true;
      try {
        const r = await sb.rpc("test_rolle", { p_rolle: x[0] });
        if (r.error) {
          toast(
            /schema cache|does not exist|could not find/i.test(String(r.error.message))
              ? "In Supabase fehlt das SQL «testhandy»."
              : sharedMsg(r.error)
          );
          b.disabled = false;
          return;
        }
        await pullSites();
        thRender();
        toast("Jetzt als " + x[1] + " angemeldet");
      } catch (e) {
        toast(sharedMsg(e));
        b.disabled = false;
      }
    });
    bar.appendChild(b);
  });
  const cl = el("button", { type: "button", "class": "clr", text: "Testdaten löschen" });
  cl.addEventListener("click", async function () {
    if (
      !sb ||
      !confirm(
        "Alle Wochen, Baustellenrapporte und Regie löschen, die dieses Test-Handy erfasst hat? Daten anderer Personen bleiben unberührt."
      )
    )
      return;
    try {
      const r = await sb.rpc("test_leeren");
      if (r.error) {
        toast(sharedMsg(r.error));
        return;
      }
      for (let i = 0, ks = localKeys(); i < ks.length; i++) {
        try {
          localStorage.removeItem(WK + ks[i]);
        } catch (e) {
          /* Gerätespeicher nicht verfügbar (z. B. privater Modus): ohne Speichern weiter */
        }
        qDrop(ks[i]);
        delete index[ks[i]];
      }
      toast("Testdaten gelöscht ✓");
      setTimeout(function () {
        location.reload();
      }, 700);
    } catch (e) {
      toast(sharedMsg(e));
    }
  });
  bar.appendChild(cl);
  document.body.appendChild(bar);
  document.body.style.paddingBottom = "64px";
}
async function doTempLogin() {
  if (!sb) {
    authMsg(cloudOff || "Cloud nicht verfügbar.", "bad");
    return;
  }
  const c = $("tCode").value.replace(/\D/g, ""),
    p = $("tPin").value.replace(/\D/g, "");
  if (c.length !== 4 || p.length !== 4) {
    authMsg("Bitte die 4 Ziffern nach «TEMP-» und die PIN (4 Ziffern) eingeben.", "bad");
    return;
  }
  if (!navigator.onLine) {
    authMsg("Keine Verbindung. Zum Anmelden brauchst du Internet.", "bad");
    return;
  }
  authMsg("Einen Moment …");
  try {
    const r = await sb.rpc("temp_login", { p_code: c, p_pin: p });
    if (r.error) {
      authMsg(
        /schema cache|does not exist|could not find/i.test(String(r.error.message))
          ? "Der temporäre Zugang ist in Supabase noch nicht eingerichtet."
          : authError(r.error.message),
        "bad"
      );
      return;
    }
    const d = Array.isArray(r.data) ? r.data[0] : r.data;
    if (!d || !d.o_ok) {
      authMsg((d && d.o_msg) || "Code oder PIN stimmt nicht.", "bad");
      return;
    }
    const sr = await sb.auth.signInWithPassword({ email: d.o_email, password: d.o_pw });
    if (sr.error) {
      authMsg("Die Anmeldung hat nicht geklappt. Bitte beim Chef nachfragen.", "bad");
      return;
    }
    $("tPin").value = "";
    $("tCode").value = "";
    authMsg("Angemeldet.", "ok");
    const nmv = d.o_name || "";
    setTimeout(function () {
      const nf = $("name");
      if (nf && nmv && !nf.value.trim()) {
        nf.value = nmv;
        state.name = nmv;
        persist();
      }
    }, 1500);
    setTimeout(function () {
      $("auth").hidden = true;
      $("acctBtn").setAttribute("aria-expanded", "false");
      authMsg("");
    }, 700);
  } catch (e) {
    authMsg(authError(e && e.message), "bad");
  }
}
$("tempToggle").addEventListener("click", function () {
  const b = $("tempBox");
  b.hidden = !b.hidden;
  this.setAttribute("aria-expanded", String(!b.hidden));
  if (!b.hidden) $("tCode").focus();
});
$("tGo").addEventListener("click", doTempLogin);
$("tPin").addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    e.preventDefault();
    doTempLogin();
  }
});
$("tCode").addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    e.preventDefault();
    $("tPin").focus();
  }
});
$("acctBtn").addEventListener("click", function () {
  const a = $("auth");
  a.hidden = !a.hidden;
  this.setAttribute("aria-expanded", String(!a.hidden));
  if (!a.hidden) {
    const f = a.querySelector("input:not([hidden])");
    if (f && !user && !cloudOff) f.focus();
  }
});
$("authForm").addEventListener("submit", function (e) {
  e.preventDefault();
  doAuth("in");
});
var regMode = "neu";
function regSqlMsg(er) {
  const m = String((er && er.message) || er || "");
  return /schema cache|does not exist|could not find/i.test(m)
    ? "Die Firmen-Anmeldung ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt). Technische Meldung: " +
        m.slice(0, 120)
    : authError(m);
}
function regSet(m) {
  regMode = m;
  $("regNeu").classList.toggle("primary", m === "neu");
  $("regCode").classList.toggle("primary", m === "code");
  $("regLbl").textContent = m === "neu" ? "Firmenname" : "Firmen-Code";
  $("regKtBox").hidden = m !== "neu";
  $("regFeld").placeholder = m === "neu" ? "z. B. Maler Muster AG" : "z. B. K7M-2Q9";
  $("regFeld").value = "";
  $("regHint").textContent =
    m === "neu"
      ? "Du wirst Administrator dieser Firma und siehst danach den Firmen-Code für deine Mitarbeiter."
      : "Den Code bekommst du vom Chef. Er nimmt dich danach in der App auf.";
}
function regShow(on) {
  $("regBox").hidden = !on;
  $("legalNote").hidden = on;
  $("tempWrap").hidden = on || !!user;
  $("doLogin").hidden = on;
  $("regBack").hidden = !on;
  authMsg("");
  if (on) {
    regSet(regMode);
    $("regFeld").focus();
  }
}
$("regNeu").addEventListener("click", function () {
  regSet("neu");
});
$("regCode").addEventListener("click", function () {
  regSet("code");
});
$("regBack").addEventListener("click", function () {
  regShow(false);
});
$("regFeld").addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    e.preventDefault();
    doAuth("up");
  }
});
$("doSignup").addEventListener("click", function () {
  doAuth("up");
});
function pwShow(on) {
  $("pwBox").hidden = !on;
  if (on) {
    $("pwNeu").value = "";
    $("pwNeu").focus();
  }
  authMsg("");
}
$("pwBtn").addEventListener("click", function () {
  pwShow($("pwBox").hidden);
});
$("pwCancel").addEventListener("click", function () {
  pwShow(false);
});
$("pwSave").addEventListener("click", async function () {
  const v = $("pwNeu").value;
  if (v.length < 6) {
    authMsg("Das Passwort braucht mindestens 6 Zeichen.", "bad");
    return;
  }
  if (!sb || !user) {
    authMsg("Bitte zuerst anmelden.", "bad");
    return;
  }
  authMsg("Einen Moment …");
  try {
    const r = await sb.auth.updateUser({ password: v });
    if (r.error) {
      authMsg(
        /same|different/i.test(r.error.message)
          ? "Bitte ein anderes Passwort als das bisherige wählen."
          : authError(r.error.message),
        "bad"
      );
      return;
    }
    $("pwNeu").value = "";
    $("pwBox").hidden = true;
    authMsg("Passwort geändert ✓", "ok");
    toast("Passwort geändert ✓");
  } catch (e) {
    authMsg(authError(e && e.message), "bad");
  }
});
$("syncNow").addEventListener("click", function () {
  authMsg("Abgleich läuft …");
  pullAll().then(function () {
    authMsg(syncErr ? "Sync-Fehler: " + syncErr : "Abgeglichen um " + nowHM(), syncErr ? "bad" : "ok");
  });
});
$("doLogout").addEventListener("click", async function () {
  try {
    flushPending();
    if (navigator.onLine && sb && user)
      await Promise.race([
        flush(),
        new Promise(function (r) {
          setTimeout(r, 4000);
        })
      ]);
  } catch (e) {
    logFehler("02_baustellen_konto pwShow", e);
  }
  lsSet(LI, "0");
  try {
    await rcClear();
  } catch (e) {
    logFehler("02_baustellen_konto pwShow", e);
  }
  try {
    await sb.auth.signOut();
  } catch (e) {
    logFehler("02_baustellen_konto pwShow", e);
  }
  onSession(null);
  try {
    spBuild();
  } catch (e) {
    logFehler("02_baustellen_konto pwShow", e);
  }
  authMsg("Abgemeldet. Die Daten bleiben auf diesem Gerät.");
});
