"use strict";
/* Wochenrapport / Bader Design: Teil 14_start (Ladereihenfolge siehe index.html) */
/* ---------- Start ---------- */
try {
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
} catch (e) {
  logFehler("14_start", e);
} /* Browser bittet, die Daten nicht automatisch zu löschen */
/* App auch ohne Netz starten (braucht sw.js im selben Ordner) und Hinweis, wenn eine neue Version bereit ist */
function showUpdate() {
  const b = $("updBar");
  if (b) b.hidden = false;
} /* Leiste über dem Konto, kein Fenster: wer nicht aktualisieren will, wird nicht gestört */
$("updGo").addEventListener("click", function () {
  location.reload();
});
try {
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    var hadCtl = !!navigator.serviceWorker.controller,
      swReg = null,
      lastUpd = 0;
    navigator.serviceWorker
      .register("sw.js")
      .then(function (r) {
        swReg = r;
      })
      .catch(function (e) {
        logFehler("14_start showUpdate", e);
      });
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      if (!hadCtl) {
        hadCtl = true;
        return;
      }
      showUpdate();
    });
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && swReg && Date.now() - lastUpd > 600000) {
        lastUpd = Date.now();
        try {
          swReg.update().catch(function (e) {
            logFehler("14_start document visibilitychange", e);
          });
        } catch (e) {
          logFehler("14_start document visibilitychange", e);
        }
      }
    });
  }
} catch (e) {
  logFehler("14_start document visibilitychange", e);
}
localKeys().forEach(function (wk) {
  const o = localWeek(wk);
  if (o) index[wk] = totals(deserialize(o.days), wk).tot;
});
loadWeek(state.week);
setTimeout(taraHinweis, 1500);
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) setTimeout(taraHinweis, 500);
});

var ok =
  /^https?:\/\//.test(SUPABASE_URL) &&
  SUPABASE_URL.indexOf("DEIN-") < 0 &&
  SUPABASE_ANON_KEY &&
  SUPABASE_ANON_KEY.indexOf("DEIN-") < 0;
if (!ok)
  cloudOff =
    "Die Cloud ist noch nicht eingerichtet. Trage oben in der Datei SUPABASE_URL und SUPABASE_ANON_KEY ein. " +
    "Bis dahin speichert die App nur auf diesem Gerät.";
else if (!window.supabase)
  cloudOff =
    "Die Cloud-Bibliothek konnte nicht geladen werden (keine Verbindung?). Die App speichert vorerst nur " +
    "auf diesem Gerät.";
renderAuth();
renderBackupInfo();
if (BADGE) {
  if (!cloudOff) {
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
  }
  try {
    localStorage.setItem("wr2:ptok", BADGE); /* für das Stempeln mit dem eigenen Handy */
  } catch (e) {
    /* Gerätespeicher gesperrt: der persönliche Link muss jedes Mal geöffnet werden */
  }
  badgeStart();
  if (cloudOff) badgeMsg("Keine Verbindung. Bitte später nochmals öffnen.", "bad");
} else if (!cloudOff) {
  sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: true, autoRefreshToken: true }
  });
  try {
    rcWrap(sb);
  } catch (e) {
    logFehler("14_start document visibilitychange", e);
  }
  sb.auth.onAuthStateChange(function (ev, session) {
    setTimeout(function () {
      onSession(session && session.user);
    }, 0);
  });
}
/* Dienstags beim ersten Öffnen: Erinnerung, wenn der Rapport der letzten Woche noch nicht als PDF verschickt wurde */
function dienstagCheck() {
  const now = new Date();
  if (now.getDay() !== 2) return;
  const today = key(now),
    lm = key(addDays(mondayOf(now), -7));
  if (
    lsGet("wr2:dienst") === today ||
    lsGet("wr2:sent:" + lm) ||
    $("dienst") ||
    document.body.classList.contains("gated") ||
    !user
  )
    return;
  const o = localWeek(lm);
  if (!o || !hasData(deserialize(o.days))) return;
  lsSet("wr2:dienst", today);
  const kw = isoWeek(fromKey(lm)).w;
  const go = el("button", { type: "button", "class": "btn primary", text: "Letzte Woche öffnen" }),
    done = el("button", { type: "button", "class": "btn", text: "Schon abgeschickt" }),
    later = el("button", { type: "button", "class": "btn", text: "Später" });
  const sheet = el("div", { "class": "sheet bil logo" }, [
    (function () {
      const ic = el("div", { "class": "lg" });
      ic.innerHTML = dienstIcon(kw);
      return ic;
    })(),
    el("h2", { text: "Guten Morgen!", style: "text-align:center" }),
    el("p", {
      text: "Hast du deinen Rapport von letzter Woche (KW " + kw + ") schon abgeschickt?",
      style: "text-align:center;font-size:1.05rem"
    }),
    el("div", { "class": "actions", style: "justify-content:center" }, [
      btnI(go, "cal"),
      btnI(done, "ok"),
      btnI(later, "clk")
    ])
  ]);
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "dienst",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Erinnerung Wochenrapport"
    },
    [sheet]
  );
  function shut() {
    ov.remove();
  }
  go.addEventListener("click", function () {
    shut();
    loadWeek(lm);
    window.scrollTo(0, 0);
  });
  done.addEventListener("click", function () {
    markSent(lm);
    shut();
  });
  later.addEventListener("click", shut);
  document.body.appendChild(ov);
  go.focus();
}
/* Einen Tag vor einem gesetzlichen Feiertag (Kanton der Firma), beim ersten Öffnen: Hinweis, nur an Werktagen */
var HERO_L = "startbild.jpg",
  HERO_R = "startbild_feiertag.jpg"; /* Start- und Feiertagsbild als eigene Dateien */
var MON2 = ["JAN", "FEB", "MÄR", "APR", "MAI", "JUN", "JUL", "AUG", "SEP", "OKT", "NOV", "DEZ"];
function dienstIcon(kw) {
  /* oberer Teil des Fensters: Logo «Bader Design» mit goldenem Schimmer */
  return (
    '<svg viewBox="0 0 644 456" role="img" aria-label="Rapport Abgabe KW ' +
    kw +
    '" xmlns="http://www.w3.org/2000/svg"><image href="' +
    HERO_L +
    '" width="644" height="456"/></svg>'
  );
}
function feierIcon(dt) {
  /* gleicher Teil mit Kalender: Monat und Tag des Feiertags werden neu daraufgesetzt */
  const mo = MON2[dt.getMonth()],
    d = String(dt.getDate()),
    f = "Montserrat,'Helvetica Neue',Arial,sans-serif";
  return (
    '<svg viewBox="0 0 644 456" role="img" aria-label="Feiertag ' +
    d +
    ". " +
    mo +
    '" xmlns="http://www.w3.org/2000/svg"><defs>' +
    '<linearGradient id="fiGo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fbdd98"/><stop ' +
    'offset="1" stop-color="#eec675"/></linearGradient>' +
    '<linearGradient id="fiNa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e0f13"/><stop ' +
    'offset="1" stop-color="#0e0f13"/></linearGradient>' +
    '<linearGradient id="fiTx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbe3a0"/><stop ' +
    'offset="1" stop-color="#d9ab4e"/></linearGradient></defs>' +
    '<image href="' +
    HERO_R +
    '" width="644" height="456"/>' +
    '<rect x="295" y="120" width="75" height="21" fill="url(#fiGo)"/><rect x="294" y="147" width="77" ' +
    'height="51" fill="url(#fiNa)"/>' +
    '<text x="332.5" y="137" text-anchor="middle" font-family="' +
    f +
    '" font-weight="800" font-size="18" textLength="36" lengthAdjust="spacingAndGlyphs" fill="#10153a">' +
    mo +
    "</text>" +
    '<text x="332.5" y="190" text-anchor="middle" font-family="' +
    f +
    '" font-weight="800" font-size="50" ' +
    (d.length > 1 ? 'textLength="52" lengthAdjust="spacingAndGlyphs" ' : "") +
    'fill="url(#fiTx)">' +
    d +
    "</text></svg>"
  );
}
function bIcon(n) {
  const p = {
    cal:
      '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M8 ' +
      '14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
    ok: '<circle cx="12" cy="12" r="9"/><path d="M7.5 12.5l3 3 6-6.5"/>',
    clk: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>'
  }[n];
  return (
    '<svg viewBox="0 0 24 24" fill="none" stroke="#e9c25e" stroke-width="1.7" stroke-linecap="round" ' +
    'stroke-linejoin="round" aria-hidden="true">' +
    p +
    "</svg>"
  );
}
function btnI(btn, ico) {
  const t = btn.textContent;
  btn.textContent = "";
  btn.insertAdjacentHTML("afterbegin", bIcon(ico));
  btn.appendChild(document.createTextNode(t));
  return btn;
}
function feierCheck() {
  const now = new Date(),
    tm = addDays(now, 1),
    wd = tm.getDay();
  if (wd === 0 || wd === 6) return;
  const name = feiertag(tm);
  if (!name) return;
  const tk = key(tm);
  if (
    lsGet("wr2:feierhin") === tk ||
    $("feierhin") ||
    $("dienst") ||
    document.body.classList.contains("gated") ||
    !user
  )
    return;
  lsSet("wr2:feierhin", tk);
  const tage = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"],
    ok = el("button", { type: "button", "class": "btn primary", text: "Verstanden" });
  const sheet = el("div", { "class": "sheet bil logo" }, [
    (function () {
      const ic = el("div", { "class": "lg" });
      ic.innerHTML = feierIcon(tm);
      return ic;
    })(),
    el("h2", { text: "Morgen ist Feiertag", style: "text-align:center" }),
    el("p", {
      text: tage[wd] + ", " + dmy(tm) + ": " + name + ". Kein Arbeitstag, der Tag ist bezahlt.",
      style: "text-align:center"
    }),
    el("div", { "class": "actions", style: "justify-content:center" }, [btnI(ok, "cal")])
  ]);
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "feierhin",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Hinweis Feiertag"
    },
    [sheet]
  );
  function shut() {
    ov.remove();
  }
  ok.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.body.appendChild(ov);
  ok.focus();
}
window.__feierCheck = feierCheck;
window.__feierIcon = feierIcon;
window.__dienstIcon = dienstIcon;
setTimeout(feierCheck, 3500);
window.__dienstagCheck = dienstagCheck;
setTimeout(dienstagCheck, 2500);
window.addEventListener("online", function () {
  setSync();
  pullAll();
});
window.addEventListener("offline", setSync);
var curMon = key(mondayOf(new Date()));
function checkNewWeek() {
  /* neue Kalenderwoche begonnen: wenn die bisherige aktuelle Woche offen ist, zur neuen wechseln */
  const k = key(mondayOf(new Date()));
  if (k === curMon) return;
  const wasCurrent = state.week === curMon;
  curMon = k;
  if (!wasCurrent) return;
  if (dirty) persist(true);
  loadWeek(k);
  setStatus("Neue Woche: " + dmy(fromKey(k)) + ".", "ok");
}
document.addEventListener("visibilitychange", function () {
  if (document.hidden) flushPending();
});
window.addEventListener("pagehide", flushPending);
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) {
    checkNewWeek();
    if (user) pullAll();
    setTimeout(dienstagCheck, 1500);
    setTimeout(feierCheck, 2500);
  }
});
window.addEventListener("pageshow", checkNewWeek);
window.addEventListener("focus", checkNewWeek);
setInterval(checkNewWeek, 60000);
setTimeout(function () {
  const s = document.getElementById("splash");
  if (!s) return;
  s.classList.add("off");
  setTimeout(function () {
    s.remove();
  }, 400);
}, 1050);
setInterval(function () {
  if (user && qGet().length) flush();
}, 30000);
window.__buildPdf = buildPdf;
window.__state = state;
window.__jahrCalc = jahrCalc;
window.__buildMonatPdf = function () {
  return buildMonatPdf.apply(null, arguments);
};
window.__buildJahrPdf = function () {
  return buildJahrPdf.apply(null, arguments);
};
window.__rpBuild = rpBuild;
window.__buildRapportPdf = buildRapportPdf;
