"use strict";
/* Wochenrapport / Bader Design: Teil 03_darstellung_pdf (Ladereihenfolge siehe index.html) */
/* ---------- Darstellung ---------- */
function esc(v) {
  return String(v == null ? "" : v)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}
function fieldInput(id, cls, label, attrs, val) {
  return (
    '<label class="f ' +
    cls +
    '" for="' +
    id +
    '"><span>' +
    label +
    '</span><input id="' +
    id +
    '" ' +
    attrs +
    ' value="' +
    String(val).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;") +
    '"></label>'
  );
}
function twHtml(p, e, k) {
  const has = !!(e["von" + k] || e["bis" + k]);
  return (
    '<div class="tw" data-tw="' +
    k +
    '"' +
    (has ? "" : " hidden") +
    ">" +
    fieldInput(
      p + "von" + k,
      "",
      k + ". Zeitfenster von",
      'type="text" inputmode="decimal" data-k="von' + k + '" autocomplete="off" placeholder="12.30"',
      e["von" + k]
    ) +
    fieldInput(
      p + "bis" + k,
      "",
      "bis",
      'type="text" inputmode="decimal" data-k="bis' + k + '" autocomplete="off" placeholder="14.50"',
      e["bis" + k]
    ) +
    '<button type="button" class="tw-del" data-tw-del="' +
    k +
    '" aria-label="' +
    k +
    '. Zeitfenster entfernen" title="Zeitfenster entfernen">\u2212</button></div>'
  );
}
function rowHtml(di, ri, e) {
  const p = "d" + di + "r" + ri + "-";
  return (
    '<div class="row" data-d="' +
    di +
    '" data-r="' +
    ri +
    '">' +
    fieldInput(
      p + "nr",
      "f-nr",
      "Baustellen-Nr.",
      'type="text" inputmode="numeric" data-k="nr" autocomplete="off" placeholder="Nr."',
      e.nr
    ) +
    '<div class="f f-obj"><span>Baustelle / Objekt' +
    ' <button type="button" class="o2add" data-o2="1" aria-label="Zweite Zeile hinzufügen"' +
    (e.obj2 ? " hidden" : "") +
    '>+</button><button type="button" class="o2add o2del" data-o2x="1" aria-label="Zweite Zeile entfernen"' +
    (e.obj2 ? "" : " hidden") +
    ">×</button></span>" +
    '<input type="text" id="' +
    p +
    'obj" data-k="obj" autocomplete="off" placeholder="Baustelle suchen" value="' +
    esc(e.obj) +
    '">' +
    '<input type="text" id="' +
    p +
    'obj2" data-k="obj2" autocomplete="off" aria-label="Baustelle, zweite Zeile" placeholder="2. Zeile"' +
    (e.obj2 ? "" : " hidden") +
    ' value="' +
    esc(e.obj2) +
    '"></div>' +
    '<div class="f f-time">' +
    fieldInput(
      p + "von",
      "",
      "Arbeitszeit von",
      'type="text" inputmode="decimal" data-k="von" autocomplete="off" placeholder="6.25"',
      e.von
    ) +
    fieldInput(
      p + "bis",
      "",
      "bis",
      'type="text" inputmode="decimal" data-k="bis" autocomplete="off" placeholder="16.14"',
      e.bis
    ) +
    '<div class="f f-hrs"><span>Stunden</span><div class="calc" data-c="gross"></div></div>' +
    twHtml(p, e, "2") +
    twHtml(p, e, "3") +
    '<button type="button" class="add tw-add" data-tw-add' +
    (e.von3 || e.bis3 ? " hidden" : "") +
    '>+ Zeitfenster</button><label class="nacht"><input type="checkbox" class="nsw" data-k="nacht" aria-label="Nachtschicht (über Mitternacht)"' +
    (e.nacht ? " checked" : "") +
    '><span class="nswt"></span>Nachtschicht (über Mitternacht)</label></div>' +
    fieldInput(
      p + "pause",
      "f-pause",
      "Pause in Min.",
      'type="text" inputmode="numeric" data-k="pause" autocomplete="off" placeholder="60"',
      e.pause
    ) +
    '<div class="f f-total"><span>Total ohne Pausen</span><div class="calc" data-c="work"></div></div>' +
    fieldInput(
      p + "hin",
      "f-hin",
      "Reise hin (Min.)",
      'type="text" inputmode="numeric" data-k="hin" autocomplete="off"',
      e.hin
    ) +
    fieldInput(
      p + "zur",
      "f-zur",
      "Reise zurück (Min.)",
      'type="text" inputmode="numeric" data-k="zur" autocomplete="off"',
      e.zur
    ) +
    '<div class="f f-reise"><span>Reise Tag gesamt (Min.)</span><div class="calc" data-c="reise"></div></div>' +
    fieldInput(
      p + "abs",
      "f-abs",
      "Absenz in Std.",
      'type="text" inputmode="decimal" data-k="abs" autocomplete="off" placeholder="8"',
      e.abs
    ) +
    '<div class="f f-del"><button type="button" class="del" data-del aria-label="Zeile entfernen">Zeile entfernen</button></div></div>'
  );
}
var COLHEAD =
  '<div class="cols" aria-hidden="true"><span>Baustellen-Nr.</span><span>Baustelle / Objekt</span><span>Arbeitszeit von – bis, Stunden</span><span>Pause in Min.</span><span>Total ohne Pausen</span><span>Reise hin in Min.</span><span>Reise zurück in Min.</span><span>Reisezeit Tag gesamt</span><span>Absenz in Std.</span><span></span></div>';

var OPENDAY = { wk: null, di: -1 };
function openDayIdx(mon) {
  if (OPENDAY.wk !== state.week) {
    let tk = key(new Date()),
      di = -1;
    for (let q = 0; q < 7; q++) if (key(addDays(mon, q)) === tk) di = q;
    OPENDAY = { wk: state.week, di: di };
  }
  return OPENDAY.di;
}
function setOpenDay(di) {
  OPENDAY = { wk: state.week, di: di };
  document.querySelectorAll(".day").forEach(function (sec, i) {
    sec.classList.toggle("coll", i !== di);
  });
  const sec = document.querySelectorAll(".day")[di];
  if (sec) {
    try {
      sec.scrollIntoView({ block: "start", behavior: "smooth" });
    } catch (e) {
      /* nur Bedienkomfort: ohne weiter */
    }
  }
}
function daySummary(rows, ds) {
  const ty = typOf(rows);
  if (ty) return { t: ABS_T[ty], h: ty === "frei" ? hm(ds.tot) : ds.abs ? fmtAbs(ds.abs) + " Std." : "", leer: false };
  const names = [],
    hrs = [],
    ef = effs(rows);
  rows.forEach(function (e, i) {
    const n = ((e.nr || "") + " " + (e.obj || "")).trim();
    if (n) {
      names.push(n);
      const c = calcRow(e, ef[i]);
      hrs.push(c.hasTime && !c.invalid ? hm(c.work) : "");
    }
  });
  const has = names.length || ds.gross;
  return {
    t: names.length ? names.join("\n") : "noch leer",
    hl: names.length > 1 ? hrs : null,
    h: ds.gross || ds.tot ? hm(ds.tot) : "–",
    leer: !has
  };
}
/* Samstag / Sonntag: nur sichtbar, wenn benutzt oder mit «+ Samstag» / «+ Sonntag» geöffnet */
var WE = {};
function dayUsed(rows) {
  return !!(
    rows &&
    rows.some(function (e) {
      return !isEmptyEntry(e) || e.typ;
    })
  );
}
function weShow(di) {
  return di < 5 || dayUsed(state.days[di]) || !!(WE[state.week] && WE[state.week][di]);
}
function wLastOff(days) {
  return dayUsed(days[6]) ? 6 : dayUsed(days[5]) ? 5 : 4;
}
var officeKey = "";
function renderAll() {
  const ok_ = state.week + "|" + (user ? user.id : "") + "|" + ((memberGet() || {}).firma || "");
  if (ok_ !== officeKey) {
    officeKey = ok_;
    setTimeout(function () {
      try {
        officeRefresh();
      } catch (e) {
        logFehler("03_darstellung_pdf renderAll", e);
      }
    }, 0);
  }
  const mon = fromKey(state.week),
    fri = addDays(mon, wLastOff(state.days)),
    iso = isoWeek(mon);
  $("kw").textContent = "KW " + iso.w + " / " + iso.y;
  $("dates").textContent = dm(mon) + " – " + dmy(fri);
  $("name").value = state.name;
  renderSig();
  let html = "",
    od = openDayIdx(mon);
  state.days.forEach(function (rows, di) {
    html +=
      '<section class="day' +
      (di === od ? "" : " coll") +
      '" data-day="' +
      di +
      '"' +
      (weShow(di) ? "" : " hidden") +
      '><button type="button" class="dsum" data-ds="' +
      di +
      '" aria-label="' +
      DAYS[di] +
      ' öffnen"></button><div class="dayhead"><h2>' +
      DAYS[di] +
      "<span>" +
      dm(addDays(mon, di)) +
      "</span></h2>" +
      typButtons(di, rows) +
      '<div class="daytotal" data-dt></div></div>' +
      (absDay(rows)
        ? '<div class="absbox"><b>' +
          esc(ABS_T[rows[0].typ]) +
          '</b><div class="f"><span>Absenz in Std.</span><input type="text" inputmode="decimal" autocomplete="off" data-ah="' +
          di +
          '" aria-label="Absenz in Stunden" value="' +
          esc(rows[0].abs) +
          '"></div><p>Keine Uhrzeit und keine Reisezeit nötig. Zum Zurücksetzen nochmals auf «' +
          esc(ABS_T[rows[0].typ]) +
          "» tippen.</p></div></section>"
        : COLHEAD +
          '<div class="rows">' +
          rows
            .map(function (e, ri) {
              return rowHtml(di, ri, e);
            })
            .join("") +
          "</div>" +
          '<div class="addrow"><button type="button" class="add" data-add="' +
          di +
          '"' +
          (rows.length >= MAXROWS ? " hidden" : "") +
          '>+ Weitere Baustelle</button><div data-sp="' +
          di +
          '" hidden></div></div>' +
          (di >= 5 && !dayUsed(rows)
            ? '<button type="button" class="add" data-weoff="' + di + '">Tag entfernen</button>'
            : "") +
          "</section>");
  });
  html +=
    '<div class="weadd"' +
    (weShow(5) && weShow(6) ? " hidden" : "") +
    ">" +
    [5, 6]
      .map(function (d) {
        return (
          '<button type="button" class="add" data-we="' +
          d +
          '"' +
          (weShow(d) ? " hidden" : "") +
          ">+ " +
          DAYS[d] +
          "</button>"
        );
      })
      .join("") +
    "</div>";
  $("days").innerHTML = html;
  recalc();
  fillPicker();
  try {
    spBuild();
  } catch (e) {
    logFehler("03_darstellung_pdf renderAll", e);
  }
  try {
    stBoxes();
    stMine();
  } catch (e) {
    logFehler("03_darstellung_pdf renderAll", e);
  }
  if (BADGE) {
    badgeLock();
    try {
      selbBoxes();
    } catch (e) {
      logFehler("03_darstellung_pdf renderAll", e);
    }
  }
}
/* Zeiterfassung: eigene Stempelzeiten anzeigen und mit einem Tipp in den Tag übernehmen (nur wenn dem Konto ein Badge zugeordnet ist) */
var stMy = {},
  stMyT = {};
var stMyTry = 0;
async function stMine() {
  try {
    const wk = state.week;
    if ((!sb || !user) && stMyTry < 12) {
      stMyTry++;
      setTimeout(stMine, 1000);
      return;
    } /* Login noch nicht fertig: nochmals versuchen */
    if (!sb || !user || !navigator.onLine || Date.now() - (stMyT[wk] || 0) < 20000) return;
    stMyT[wk] = Date.now();
    stMyTry = 0;
    const r = await sb.rpc("st_mein_woche", { p_d1: wk, p_d2: key(addDays(fromKey(wk), 6)) });
    if (r.error || !Array.isArray(r.data)) return;
    const m = {};
    r.data.forEach(function (x) {
      m[String(x.tag).slice(0, 10)] = x;
    });
    const alt = JSON.stringify(stMy[wk] || {});
    stMy[wk] = m;
    if (JSON.stringify(m) !== alt && wk === state.week) stBoxes();
  } catch (e) {
    logFehler("03_darstellung_pdf stMine", e);
  }
}

/* ---------- Badge-Ansicht: eigene Stempelzeiten per Link, nur ansehen, unterschreiben und PDF ---------- */
function badgeMsg(t, cls) {
  const b = $("badgeBar");
  if (!b) return;
  b.querySelector("[data-m]").textContent = t || "";
  b.className = "badgebar" + (cls ? " " + cls : "");
}
function badgeWarn(list) {
  let w = $("badgeWarn");
  if (!w) {
    const bb = $("badgeBar");
    if (!bb) return;
    w = document.createElement("div");
    w.id = "badgeWarn";
    w.className = "badgewarn";
    w.setAttribute("role", "alert");
    bb.parentNode.insertBefore(w, bb.nextSibling);
  }
  w.textContent = "";
  w.hidden = !list.length;
  if (!list.length) return;
  const h = document.createElement("b");
  h.textContent = "Bitte beim Büro melden:";
  w.appendChild(h);
  list.forEach(function (t) {
    const d = document.createElement("div");
    d.textContent = "• " + t;
    w.appendChild(d);
  });
}
function badgeLock() {
  document.querySelectorAll("#days input, #days select, #days textarea").forEach(function (x) {
    x.readOnly = true;
    if (x.tagName !== "INPUT") x.disabled = true;
    x.tabIndex = -1;
  });
}
async function badgeLoad(wk) {
  state.week = wk;
  dirty = false;
  state.days = emptyWeek();
  state.sp = {};
  state.sent = "";
  state.sig = sigNorm(null);
  state.name = badgeInfo ? badgeInfo.name : "";
  renderAll();
  if (!badgeReady || !sb) return;
  badgeMsg("Lädt …");
  let r, tm;
  try {
    r = await Promise.race([
      sb.rpc("st_woche_pub", { p_token: BADGE, p_d1: wk, p_d2: key(addDays(fromKey(wk), 6)) }),
      new Promise(function (res) {
        tm = setTimeout(function () {
          res({ error: { message: "timeout" } });
        }, 20000);
      })
    ]);
  } catch (e) {
    r = { error: e };
  }
  clearTimeout(tm);
  if (wk !== state.week) return;
  if (r.error) {
    badgeMsg("Keine Verbindung. Bitte später nochmals öffnen.", "bad");
    return;
  }
  if (!r.data) {
    badgeMsg("Dieser Link ist nicht mehr gültig. Bitte beim Büro melden.", "bad");
    return;
  }
  badgeInfo = r.data;
  state.name = r.data.name || "";
  SELB.wk = wk;
  SELB.rows = {};
  SELB.ab = r.data.selbst_ab ? String(r.data.selbst_ab).slice(0, 10) : null;
  SELB.heute = r.data.heute ? String(r.data.heute).slice(0, 10) : null;
  SELB.pdef = r.data.pause_def;
  (r.data.rows || []).forEach(function (x) {
    SELB.rows[String(x.tag).slice(0, 10)] = x;
  });
  document.body.classList.toggle("selbst", !!SELB.ab);
  if (SELB.ab && !SELB.sites) {
    try {
      const sr = await sb.rpc("st_selbst_sites", { p_token: BADGE });
      if (!sr.error && Array.isArray(sr.data)) SELB.sites = sr.data;
    } catch (e) {
      logFehler("03_darstellung_pdf badgeLoad", e);
    }
    if (wk !== state.week) return;
  }
  let n = 0,
    warn = [];
  (r.data.rows || []).forEach(function (x) {
    const di = Math.round((fromKey(String(x.tag).slice(0, 10)) - fromKey(wk)) / 864e5);
    if (di < 0 || di > 6 || !x.ein) return;
    const c = stCalc(x, r.data.pause_def),
      er = stEntries(x, r.data.pause_def);
    state.days[di] = er.slice(0, MAXROWS);
    if (!x.selbst) n++; /* n = gestempelte Tage */
    if (di >= 5) (WE[wk] || (WE[wk] = {}))[di] = 1;
    const tk = String(x.tag).slice(0, 10),
      td = fromKey(tk),
      tn =
        ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][td.getDay()] +
        " " +
        pad(td.getDate()) +
        "." +
        pad(td.getMonth() + 1) +
        ".";
    if (c.offen) warn.push(tn + ": Eine Pause wurde nicht beendet.");
    if (!x.aus && tk < zkey(new Date().toISOString())) warn.push(tn + ": Der Feierabend fehlt.");
  });
  renderAll();
  badgeWarn(warn);
  if (SELB.ab)
    badgeMsg(
      "Gestempelte Tage sind gesperrt. Tage ohne Stempel kannst du selbst eintragen (diese und letzte Woche). Stimmt ein gestempelter Tag nicht, bitte im Büro melden."
    );
  else
    badgeMsg(
      n
        ? "Nur Ansicht: Die Zeiten kommen von der Zeiterfassung. Stimmt etwas nicht, bitte im Büro melden."
        : "In dieser Woche wurde noch nicht gestempelt."
    );
}
/* Badge-Link: Tage ohne Stempel selbst eintragen (diese und letzte Woche); gestempelte Tage bleiben gesperrt */
var SELB = { wk: null, rows: {}, ab: null, heute: null, pdef: 60, sites: null, open: {} };
function selbBoxes() {
  document.querySelectorAll(".selbbox").forEach(function (b) {
    b.remove();
  });
  if (!SELB.ab || SELB.wk !== state.week) return;
  for (let di = 0; di < 7; di++)
    (function (di) {
      const dk = key(addDays(fromKey(state.week), di)),
        x = SELB.rows[dk],
        sec = document.querySelector('.day[data-day="' + di + '"]');
      if (!sec || sec.hidden) return;
      const head = sec.querySelector(".dayhead");
      if (!head) return;
      const box = document.createElement("div");
      box.className = "selbbox";
      function tag(t, c) {
        const sp = document.createElement("span");
        sp.className = "selbtag " + c;
        sp.textContent = t;
        box.appendChild(sp);
      }
      function line(t, cls) {
        const d = document.createElement("div");
        if (cls) d.className = cls;
        d.textContent = t;
        box.appendChild(d);
        return d;
      }
      function btn(t, prim, fn) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn selbbtn" + (prim ? " primary" : "");
        b.textContent = t;
        b.addEventListener("click", fn);
        return b;
      }
      if (x && !x.selbst) {
        box.classList.add("gest");
        tag("gestempelt · gesperrt", "g");
        head.insertAdjacentElement("afterend", box);
        return;
      }
      if (dk < SELB.ab || dk > SELB.heute) return;
      if (x && x.selbst && !SELB.open[dk]) {
        tag("selbst eingetragen", "s");
        line(
          (x.nr ? x.nr + " " : "") +
            (x.obj || "") +
            " · " +
            (x.von || "") +
            " – " +
            (x.bis || "") +
            " · Pause " +
            (x.pause_man || 0) +
            " Min."
        );
        const ac = document.createElement("div");
        ac.className = "selbact";
        ac.appendChild(
          btn("Ändern", false, function () {
            SELB.open[dk] = 1;
            renderAll();
          })
        );
        ac.appendChild(
          btn("Löschen", false, async function () {
            if (!confirm("Den selbst eingetragenen Tag löschen?")) return;
            let r;
            try {
              r = await sb.rpc("st_selbst_loeschen", { p_token: BADGE, p_tag: dk });
            } catch (e) {
              r = { error: e };
            }
            if (r.error) {
              alert(String((r.error && r.error.message) || "Löschen nicht möglich."));
              return;
            }
            delete SELB.open[dk];
            badgeLoad(state.week);
          })
        );
        box.appendChild(ac);
        head.insertAdjacentElement("afterend", box);
        return;
      }
      tag(x && x.selbst ? "selbst eingetragen · ändern" : "nicht gestempelt", x && x.selbst ? "s" : "o");
      function fld(lbl, el2) {
        const l = document.createElement("label");
        l.textContent = lbl;
        l.appendChild(el2);
        return l;
      }
      const sel = document.createElement("select");
      sel.setAttribute("aria-label", "Baustelle");
      const o0 = document.createElement("option");
      o0.value = "";
      o0.textContent = SELB.sites && SELB.sites.length ? "Baustelle wählen" : "Keine Baustellen gefunden";
      sel.appendChild(o0);
      (SELB.sites || []).forEach(function (st) {
        const o = document.createElement("option");
        o.value = String(st.nr);
        o.textContent = st.nr + " · " + st.name;
        sel.appendChild(o);
      });
      function tin(ph, v, lbl) {
        const i = document.createElement("input");
        i.type = "text";
        i.inputMode = "decimal";
        i.autocomplete = "off";
        i.placeholder = ph;
        i.value = v || "";
        i.setAttribute("aria-label", lbl);
        return i;
      }
      const iv = tin("7.00", x && x.selbst ? x.von : "", "von"),
        ib = tin("16.30", x && x.selbst ? x.bis : "", "bis"),
        ip = tin(
          String(SELB.pdef || 60),
          x && x.selbst ? String(x.pause_man || 0) : String(SELB.pdef || 60),
          "Pause in Minuten"
        );
      ip.inputMode = "numeric";
      if (x && x.selbst) sel.value = String(x.nr || "");
      box.appendChild(fld("Baustelle", sel));
      const gr = document.createElement("div");
      gr.className = "selbgrid";
      gr.appendChild(fld("von", iv));
      gr.appendChild(fld("bis", ib));
      gr.appendChild(fld("Pause (Min.)", ip));
      box.appendChild(gr);
      const msg = line("Stempelst du an diesem Tag doch noch, gilt der Stempel.", "selbmsg");
      const ac2 = document.createElement("div");
      ac2.className = "selbact";
      var sv = btn(x && x.selbst ? "Änderung speichern" : "Tag eintragen", true, async function () {
        const pz = String(ip.value).trim();
        if (!/^\d{1,3}$/.test(pz)) {
          msg.textContent = "Bitte die Pause in Minuten eintragen (z. B. 30).";
          msg.className = "selbmsg bad";
          return;
        }
        if (!sel.value) {
          msg.textContent = "Bitte eine Baustelle wählen.";
          msg.className = "selbmsg bad";
          return;
        }
        sv.disabled = true;
        msg.textContent = "Wird gespeichert …";
        msg.className = "selbmsg";
        let r;
        try {
          r = await sb.rpc("st_selbst_setzen", {
            p_token: BADGE,
            p_tag: dk,
            p_nr: sel.value,
            p_von: iv.value,
            p_bis: ib.value,
            p_pause: parseInt(pz, 10)
          });
        } catch (e) {
          r = { error: e };
        }
        sv.disabled = false;
        if (r.error) {
          msg.textContent = String(
            (r.error && r.error.message) || "Speichern nicht möglich. Bitte nochmals versuchen."
          );
          msg.className = "selbmsg bad";
          return;
        }
        delete SELB.open[dk];
        badgeLoad(state.week);
      });
      ac2.appendChild(sv);
      if (x && x.selbst)
        ac2.appendChild(
          btn("Abbrechen", false, function () {
            delete SELB.open[dk];
            renderAll();
          })
        );
      box.appendChild(ac2);
      head.insertAdjacentElement("afterend", box);
    })(di);
}
function badgeStart() {
  document.body.classList.add("badge");
  const bar = document.createElement("div");
  bar.id = "badgeBar";
  bar.className = "badgebar";
  bar.innerHTML = "<b>Wochenrapport</b><span data-m></span>";
  const sm = $("summary");
  sm.parentNode.insertBefore(bar, sm);
  $("name").readOnly = true;
  badgeReady = true;
  badgeLoad(state.week);
}
var ZF = null;
function zp(iso) {
  /* Stempelzeiten immer nach Schweizer Zeit, egal welche Zeitzone das Gerät hat */
  const d = new Date(iso);
  try {
    ZF =
      ZF ||
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Europe/Zurich",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      });
    const o = {};
    ZF.formatToParts(d).forEach(function (x) {
      o[x.type] = x.value;
    });
    return { k: o.year + "-" + o.month + "-" + o.day, h: +o.hour, m: +o.minute };
  } catch (e) {
    return { k: key(d), h: d.getHours(), m: d.getMinutes() };
  }
}
function zkey(iso) {
  return zp(iso).k;
}
function stFmtT(iso) {
  const z = zp(iso);
  return z.h + "." + pad(z.m);
}
function stBoxes() {
  const m = stMy[state.week];
  document.querySelectorAll(".stbox").forEach(function (b) {
    b.remove();
  });
  if (!m) return;
  state.days.forEach(function (rows, di) {
    const dk = key(addDays(fromKey(state.week), di)),
      x = m[dk],
      sec = document.querySelector('.day[data-day="' + di + '"]');
    if (!x || !sec || absDay(rows) || !x.ein) return;
    if (sec.hidden) {
      (WE[state.week] || (WE[state.week] = {}))[di] = 1;
      sec.hidden = false;
      const wa = document.querySelector(".weadd");
      if (wa) {
        wa.querySelectorAll("[data-we]").forEach(function (b2) {
          b2.hidden = weShow(+b2.dataset.we);
        });
        wa.hidden = weShow(5) && weShow(6);
      }
    }
    const c = stCalc(x, x.pause_def),
      ps = stPausen(x).filter(function (p) {
        return p.von;
      });
    const box = document.createElement("div");
    box.className = "stbox";
    const sgs = stSegs(x),
      t1 =
        sgs.length > 1
          ? sgs
              .map(function (g) {
                return (g.obj || g.nr) + " " + stFmtT(g.von) + "–" + (g.bis ? stFmtT(g.bis) : "…");
              })
              .join(" · ")
          : (x.nr ? x.nr + " " : "") + (x.obj || ""),
      t2 =
        "Ein " +
        stFmtT(x.ein) +
        (ps.length
          ? " · Pause " +
            ps
              .map(function (p) {
                return stFmtT(p.von) + (p.bis ? "–" + stFmtT(p.bis) : " (offen)");
              })
              .join(", ")
          : "") +
        (x.aus ? " · Feierabend " + stFmtT(x.aus) : " · Feierabend noch nicht gestempelt");
    const b1 = document.createElement("b");
    b1.textContent = "Zeiterfassung";
    box.appendChild(b1);
    [t1, t2, x.aus ? "= " + hm(c.work) + " Std.Min (Pause " + c.pause + " Min.)" : ""].forEach(function (t) {
      if (!t) return;
      const d = document.createElement("div");
      d.textContent = t;
      box.appendChild(d);
    });
    const bt = document.createElement("button");
    bt.type = "button";
    bt.className = "add";
    bt.textContent = "In den Tag übernehmen";
    bt.addEventListener("click", function () {
      stTake(di);
    });
    box.appendChild(bt);
    const head = sec.querySelector(".dayhead");
    if (head) head.insertAdjacentElement("afterend", box);
  });
}
function stTake(di) {
  const m = stMy[state.week],
    dk = key(addDays(fromKey(state.week), di)),
    x = m && m[dk];
  if (!x || !x.ein) return;
  let rows = state.days[di],
    i = -1;
  rows.forEach(function (e, k) {
    if (i < 0 && !(e.nr || e.obj || e.von || e.bis)) i = k;
  });
  const er = stEntries(x, x.pause_def, function (nr) {
    const s = siteByNr(nr);
    return s ? s.n : null;
  });
  if (i < 0) {
    if (
      !confirm(
        er.length > 1
          ? "Dieser Tag hat schon Einträge. Den Tag durch die Stempelzeiten ersetzen?"
          : "Dieser Tag hat schon Einträge. Den ersten Eintrag durch die Stempelzeiten ersetzen?"
      )
    )
      return;
    if (er.length > 1) {
      state.days[di] = er.slice(0, MAXROWS);
      renderAll();
      travelDay(di);
      persist();
      return;
    }
    i = 0;
  }
  rows[i] = er[0];
  for (let j = 1; j < er.length; j++) {
    const at = i + j;
    if (at < rows.length && !(rows[at].nr || rows[at].obj || rows[at].von || rows[at].bis)) rows[at] = er[j];
    else if (rows.length < MAXROWS) rows.push(er[j]);
  }
  renderAll();
  travelDay(di);
  persist();
}

function recalc() {
  const t = totals(state.days, state.week),
    tfs = [];
  state.days.forEach(function (rows, di) {
    const dk0 = key(addDays(fromKey(state.week), di));
    if (dayStats(rows, dk0).work > 0) tfs.push(taraFor(dk0));
  });
  const TT = tfs.length
    ? Math.max.apply(null, tfs) === Math.min.apply(null, tfs)
      ? String(tfs[0])
      : Math.max.apply(null, tfs) + "/" + Math.min.apply(null, tfs)
    : String(taraFor(state.week));
  $("summary").innerHTML =
    '<div class="total" title="Reisezeit max. ' +
    TT +
    ' Min./Tag abgezogen"><span class="lbl">Diese Woche' +
    (t.frei ? " inkl. Frei / Üstd" : "") +
    "<small>Reisezeit max. " +
    TT +
    " Min./Tag abgezogen</small></span><b>" +
    hm(t.tot) +
    "<small>Std.Min</small></b></div>" +
    '<div><span class="lbl">Absenzen</span><b>' +
    (fmtAbs(t.abs) || "0") +
    "<small>Std.</small></b></div>";
  const secs = document.querySelectorAll(".day");
  state.days.forEach(function (rows, di) {
    const ds = dayStats(rows, key(addDays(fromKey(state.week), di)));
    try {
      const sm = daySummary(rows, ds),
        db = secs[di].querySelector(".dsum");
      db.className = "dsum" + (sm.leer ? " leer" : "");
      db.innerHTML =
        '<span class="dd">' +
        DAYS[di].slice(0, 2) +
        '</span><span class="dm"></span><span class="dh">' +
        esc(sm.h) +
        '</span><span class="dv">⌄</span>';
      const dmEl = db.querySelector(".dm");
      sm.t.split("\n").forEach(function (ln, li) {
        const l = document.createElement("div"),
          a = document.createElement("span");
        a.textContent = ln;
        l.appendChild(a);
        if (sm.hl) {
          const hh = document.createElement("span");
          hh.className = "lh";
          hh.textContent = sm.hl[li] || "";
          l.appendChild(hh);
        }
        dmEl.appendChild(l);
      });
    } catch (e) {
      logFehler("03_darstellung_pdf recalc", e);
    }
    if (absDay(rows)) {
      secs[di].querySelector("[data-dt]").innerHTML = ds.abs ? "Absenz <b>" + fmtAbs(ds.abs) + " Std.</b>" : "";
      return;
    }
    const ef = effs(rows);
    rows.forEach(function (e, ri) {
      const c = calcRow(e, ef[ri]),
        row = secs[di].querySelector('.row[data-r="' + ri + '"]');
      const w = row.querySelector('[data-c="work"]');
      w.textContent = c.invalid ? "Zeit prüfen" : c.hasTime ? hm(c.work) : "–";
      w.className = "calc" + (c.invalid ? " warn" : "");
      w.title = c.hasTime ? "von–bis " + hm(c.gross) + " minus Pause" : "";
      const rc = row.querySelector('[data-c="reise"]'),
        lastRow = ri === rows.length - 1;
      rc.textContent = lastRow ? (ds.reise ? Math.round(ds.reise) : "–") : "";
      rc.parentNode.classList.toggle("off", !lastRow);
      row.querySelector('[data-c="gross"]').textContent = c.hasTime ? hm(c.gross) : "–";
      row
        .querySelector('[data-k="von"]')
        .setAttribute(
          "aria-invalid",
          e.von && e.bis && c.von === null ? "true" : "false"
        ); /* ohne «bis» (Tag läuft noch) ist «von» nicht falsch */
      row
        .querySelector('[data-k="bis"]')
        .setAttribute(
          "aria-invalid",
          (e.bis && c.bis === null) || (c.von !== null && c.bis !== null && c.bis <= c.von) ? "true" : "false"
        );
      row.querySelector("[data-del]").hidden = rows.length < 2;
    });
    secs[di].querySelector("[data-dt]").innerHTML =
      ds.gross || ds.abs
        ? (ds.gross
            ? "von–bis <b>" +
              hm(ds.gross) +
              "</b> − Pause <b>" +
              hm(ds.pause) +
              "</b>" +
              (ds.tara ? " − Reise <b>" + Math.round(ds.tara) + " Min.</b>" : "") +
              " = <b>" +
              hm(ds.net) +
              " Std.Min</b>"
            : "") + (ds.abs ? (ds.gross ? " · " : "") + "Absenz <b>" + fmtAbs(ds.abs) + " Std.</b>" : "")
        : "";
  });
}

function fillPicker() {
  const sel = $("picker"),
    keys = Object.keys(index).filter(function (k) {
      return index[k] !== undefined;
    });
  if (keys.indexOf(state.week) < 0) keys.push(state.week);
  keys.sort().reverse();
  sel.innerHTML = keys
    .map(function (k) {
      const m = fromKey(k),
        iso = isoWeek(m);
      const fr = addDays(m, 4),
        span = (m.getMonth() === fr.getMonth() ? pad(m.getDate()) + "." : dm(m)) + "–" + dmy(fr);
      return (
        '<option value="' +
        k +
        '">KW ' +
        iso.w +
        " · " +
        span +
        (index[k] ? " · " + hm(index[k]) + " Std." : "") +
        "</option>"
      );
    })
    .join("");
  sel.value = state.week;
}

$("days").addEventListener("click", function (ev) {
  const b = ev.target.closest && ev.target.closest("[data-we],[data-weoff]");
  if (!b) return;
  const d = +(b.dataset.we !== undefined ? b.dataset.we : b.dataset.weoff),
    w = WE[state.week] || (WE[state.week] = {});
  if (b.dataset.we !== undefined) {
    w[d] = 1;
    renderAll();
    setOpenDay(d);
  } else if (!dayUsed(state.days[d])) {
    w[d] = 0;
    renderAll();
  }
});
/* ---------- Eingaben ---------- */
$("days").addEventListener("input", function (ev) {
  const inp = ev.target;
  if (inp.dataset && inp.dataset.ah !== undefined) {
    state.days[+inp.dataset.ah][0].abs = inp.value;
    recalc();
    persist();
    return;
  }
  const row = inp.closest(".row");
  if (!row || !inp.dataset.k) return;
  state.days[+row.dataset.d][+row.dataset.r][inp.dataset.k] =
    inp.type === "checkbox" ? (inp.checked ? "1" : "") : inp.value;
  if (inp.dataset.k === "hin" || inp.dataset.k === "zur")
    state.days[+row.dataset.d][+row.dataset.r].ta =
      0; /* von Hand geändert: die Reise wird nicht mehr automatisch angepasst */
  recalc();
  persist();
});
$("days").addEventListener("click", function (ev) {
  const twd = ev.target.closest ? ev.target.closest("[data-tw-del]") : null;
  if (twd) {
    const rw2 = twd.closest(".row"),
      en = state.days[+rw2.dataset.d][+rw2.dataset.r],
      kk = twd.dataset.twDel;
    if (kk === "2") {
      en.von2 = en.von3 || "";
      en.bis2 = en.bis3 || "";
    }
    en.von3 = "";
    en.bis3 = "";
    renderAll();
    persist();
    return;
  }
  const twb = ev.target.closest ? ev.target.closest("[data-tw-add]") : null;
  if (twb) {
    const rw = twb.closest(".row"),
      hid = rw.querySelector(".tw[hidden]");
    if (hid) {
      hid.hidden = false;
      const fi = hid.querySelector("input");
      if (fi) fi.focus();
    }
    if (!rw.querySelector(".tw[hidden]")) twb.hidden = true;
    return;
  }
  const add = ev.target.closest("[data-add]"),
    del = ev.target.closest("[data-del]");
  if (add) {
    const di = +add.dataset.add;
    if (state.days[di].length < MAXROWS) {
      state.days[di].push(blank());
      renderAll();
      const r = document.querySelectorAll(".day")[di].querySelectorAll(".row");
      const f = r[r.length - 1].querySelector("input");
      if (f) f.focus();
      persist();
    }
  }
  if (del) {
    const row = del.closest(".row"),
      d = +row.dataset.d,
      r2 = +row.dataset.r;
    if (state.days[d].length > 1) {
      state.days[d].splice(r2, 1);
      travelDay(d);
      renderAll();
      persist();
    }
  }
});
$("days").addEventListener("click", function (ev) {
  const tb = ev.target.closest ? ev.target.closest("[data-t]") : null;
  if (!tb) return;
  let di = +tb.dataset.typ,
    v = tb.dataset.t,
    rows = state.days[di];
  if (typOf(rows) === v) {
    /* nochmals tippen = zurück zum normalen Tag */
    if (absDay(rows)) state.days[di] = [blank()];
    else {
      rows[0].typ = "";
      rows[0].abs = "";
      if (rows[0].obj === ABS_T[v]) rows[0].obj = "";
    }
    renderAll();
    persist();
    return;
  }
  if (v === "frei") {
    /* Tag bleibt normal, nur die Absenz-Stunden werden vorbelegt und sind frei änderbar */
    if (absDay(rows)) {
      state.days[di] = rows = [blank()];
    }
    rows[0].typ = "frei";
    if (!rows[0].abs) rows[0].abs = String(ABS_STD);
    renderAll();
    persist();
    return;
  }
  const has =
    rows.some(function (e) {
      return !isEmptyEntry(e);
    }) && !absDay(rows);
  if (has && !confirm("Die Einträge von " + DAYS[di] + " werden durch «" + ABS_T[v] + "» ersetzt. Weiter?")) return;
  const cur = absDay(rows) ? rows[0] : null;
  state.days[di] = [Object.assign(blank(), { typ: v, obj: ABS_T[v], abs: cur && cur.abs ? cur.abs : String(ABS_STD) })];
  renderAll();
  persist();
});
$("days").addEventListener("focusout", function (ev) {
  const inp = ev.target,
    row = inp.closest ? inp.closest(".row") : null;
  if (!row || !/^(von|bis)[23]?$/.test(inp.dataset.k || "")) return;
  const v = tmin(inp.value);
  if (v === null || !inp.value) return;
  const n = fmtT(v);
  if (n !== inp.value) {
    inp.value = n;
    state.days[+row.dataset.d][+row.dataset.r][inp.dataset.k] = n;
    recalc();
    persist();
  }
});
$("days").addEventListener("click", function (ev) {
  const b = ev.target.closest && ev.target.closest("[data-ds]");
  if (b) {
    setOpenDay(+b.getAttribute("data-ds"));
    return;
  }
  const hd = ev.target.closest && ev.target.closest(".dayhead h2");
  if (hd) {
    const sec = hd.closest(".day");
    if (sec) {
      OPENDAY = { wk: state.week, di: -1 };
      sec.classList.add("coll");
    }
  }
});
$("days").addEventListener("click", function (ev) {
  const x = ev.target.closest && ev.target.closest("[data-o2x]");
  if (x) {
    const fx = x.closest(".f-obj"),
      ix = fx && fx.querySelector('[data-k="obj2"]');
    if (ix) {
      ix.value = "";
      ix.dispatchEvent(new Event("input", { bubbles: true }));
      ix.hidden = true;
    }
    x.hidden = true;
    const pl = fx && fx.querySelector("[data-o2]");
    if (pl) pl.hidden = false;
    return;
  }
  const b = ev.target.closest && ev.target.closest("[data-o2]");
  if (!b) return;
  const f = b.closest(".f-obj"),
    i2 = f && f.querySelector('[data-k="obj2"]');
  if (i2) {
    i2.hidden = false;
    i2.focus();
  }
  b.hidden = true;
  const dx = f && f.querySelector("[data-o2x]");
  if (dx) dx.hidden = false;
});
$("name").addEventListener("input", function (e) {
  state.name = e.target.value;
  persist();
});
$("prev").addEventListener("click", function () {
  loadWeek(key(addDays(fromKey(state.week), -7)));
});
$("next").addEventListener("click", function () {
  loadWeek(key(addDays(fromKey(state.week), 7)));
});
$("today").addEventListener("click", function () {
  loadWeek(key(mondayOf(new Date())));
});
$("picker").addEventListener("change", function (e) {
  loadWeek(e.target.value);
});

/* ---------- PDF (Layout wie das Excel-Formular, A4 quer) ---------- */
function buildPdf(st, prev) {
  st = st || state;
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  const doc = prev || new J({ orientation: "landscape", unit: "mm", format: "a4" });
  if (prev) doc.addPage();
  const mx = 10,
    W = 262,
    KW = 14,
    rel = [58, 62, 170, 135, 57, 57, 57, 57, 57, 43];
  const sum = rel.reduce(function (a, b) {
      return a + b;
    }, 0),
    cw = rel.map(function (r) {
      return (r / sum) * W;
    });
  let cx = [],
    acc = mx;
  cw.forEach(function (w) {
    cx.push(acc);
    acc += w;
  });
  const mon = fromKey(st.week),
    fri = addDays(mon, wLastOff(st.days)),
    iso = isoWeek(mon);
  const pdIdx = [0, 1, 2, 3, 4].concat(dayUsed(st.days[5]) ? [5] : [], dayUsed(st.days[6]) ? [6] : []),
    lastDi = pdIdx[pdIdx.length - 1];
  const kx = mx + W,
    bottom = 200,
    tableTop = 33;

  /* Zeilenbedarf: pro Tag eine Beschriftungszeile, dazu je Baustelle 1 Zeile (2 mit zweiter Textzeile), mindestens 5 Zeilen wie im Formular */
  function erows(e) {
    return e.obj2 ? 2 : 1;
  }
  function startOf(rows) {
    return !absDay(rows) && typOf(rows) ? 1 : 0;
  } /* die erste Baustelle steht gleich auf der Zeile mit dem Wochentag; nur bei «Frei / Üstd» steht dort der Hinweis, dann beginnt sie eine Zeile tiefer */
  function need(rows, di) {
    let n = startOf(rows);
    rows.forEach(function (e) {
      n += erows(e);
    });
    return Math.max(di >= 5 ? 3 : 5, n);
  }
  let totalRows = 3;
  pdIdx.forEach(function (i) {
    totalRows += need(st.days[i], i);
  });
  let rh = Math.max(3.9, Math.min(4.9, (bottom - tableTop - 24) / totalRows));
  const fk = Math.max(0.8, Math.min(1, rh / 4.9));

  function cell(i, y, h) {
    doc.setLineWidth(0.15);
    doc.rect(cx[i], y, cw[i], h);
  }
  function txt(i, y, s, size, bold, align) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize((size || 7) * fk);
    let str = String(s);
    if (i === 3 && doc.getTextWidth) {
      let sz = (size || 7) * fk,
        g = 0;
      while (g++ < 16 && sz > 4.6 && doc.getTextWidth(str) > cw[i] - 1.6) {
        sz -= 0.1;
        doc.setFontSize(sz);
      }
    } /* lange Zeiteinträge: Schrift kleiner statt abgeschnitten */
    str = doc.splitTextToSize(str, cw[i] - 1.6)[0] || "";
    const by = y + rh * 0.7;
    if (align === "r") doc.text(str, cx[i] + cw[i] - 1, by, { align: "right" });
    else if (align === "c") doc.text(str, cx[i] + cw[i] / 2, by, { align: "center" });
    else doc.text(str, cx[i] + 1, by);
  }
  function ktxt(y, s, size, bold) {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size * fk);
    doc.text(String(s), kx + KW / 2, y + rh * 0.7, { align: "center" });
  }
  function kcell(y, h) {
    doc.setLineWidth(0.15);
    doc.rect(kx, y, KW, h);
  }
  function khead(y, s) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7 * fk);
    doc.text(String(s), kx + KW / 2, y + rh * 0.7, { align: "center" });
  }
  const head = [
    [
      "Datum",
      "Baustellen",
      "Baustelle/Objekt",
      "Arbeitszeit inkl. Pausen",
      "Pause und",
      "Total Std./Min",
      "Reisezeit",
      "Reisezeit",
      "Total",
      "Absenzen"
    ],
    ["", "Nummer", "", "und inkl. Reisezeit", "Mittag", "ohne Pausen", "Hin", "Zurück", "Reisezeit", "in Std."],
    ["", "", "", "von ............ bis", "in Min.", "", "in Min.", "in Min.", "Tag in Min.", ""]
  ];
  function drawHead(y0) {
    head.forEach(function (r, ri) {
      r.forEach(function (s, i) {
        cell(i, y0 + ri * rh, rh);
        if (s) txt(i, y0 + ri * rh, s, 7);
      });
    });
    ["Total", "pro Tag", "Std./Min"].forEach(function (s, ri) {
      kcell(y0 + ri * rh, rh);
      khead(y0 + ri * rh, s);
    });
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("Wochenrapport", mx, 14);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setLineWidth(0.2);
  doc.text("Name:", mx, 21);
  doc.line(cx[2], 22, cx[5], 22);
  doc.text(st.name || "", cx[2] + 1, 20.8);
  doc.text("Datum:", mx, 28.5);
  doc.text("vom:", cx[1], 28.5);
  doc.line(cx[2], 29.5, cx[5], 29.5);
  doc.text(dmy(mon), cx[2] + 1, 28.3);
  doc.text("bis", cx[3], 28.5);
  doc.text(dmy(fri), cx[3] + 7, 28.3);
  doc.setFontSize(7);
  doc.text("KW " + iso.w, cx[5] - 14, 28.3);

  drawHead(tableTop);
  let y = tableTop + 3 * rh;
  pdIdx.forEach(function (di) {
    const rows = st.days[di],
      n = need(rows, di),
      h = n * rh,
      limit = bottom - (di === lastDi ? 22 : 0);
    if (y + h > limit) {
      doc.addPage();
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.text("Wochenrapport " + (st.name || "") + "   " + dmy(mon) + " - " + dmy(fri) + "   (Fortsetzung)", mx, 11);
      y = 15;
      drawHead(y);
      y += 3 * rh;
    }
    for (let r = 0; r < n; r++) {
      for (let i = 0; i < 10; i++) cell(i, y + r * rh, rh);
      kcell(y + r * rh, rh);
    }
    txt(0, y, DAYS[di], 8);
    if (!absDay(rows) && typOf(rows)) txt(2, y, ABS_T[typOf(rows)], 7.5);
    let ds = dayStats(rows, key(addDays(mon, di))),
      ry = startOf(rows);
    txt(0, y + rh, dayLbl(mon, di), 8, false, "r");
    if (ds.gross || ds.work) ktxt(y + rh, hm(ds.net), 8, false);
    const ef = effs(rows);
    rows.forEach(function (e, k) {
      const c = calcRow(e, ef[k]),
        y1 = y + ry * rh,
        y2 = y1 + rh;
      if (e.nr) txt(1, y1, e.nr, 7.5, false, "c");
      if (e.obj) txt(2, y1, e.obj, 7.5);
      if (e.obj2) txt(2, y2, e.obj2, 7.5);
      if (c.hasTime) {
        txt(
          3,
          y1,
          c.wins.length > 1
            ? c.wins
                .map(function (x) {
                  return fmtT(x.a) + "-" + fmtT(x.b);
                })
                .join(" + ") +
                " = " +
                hm(c.gross)
            : fmtT(c.von) + " Uhr bis " + fmtT(c.bis) + " Uhr = " + hm(c.gross),
          c.wins.length > 1 ? 6.5 : 7.5,
          false,
          "c"
        );
        txt(5, y1, hm(c.work), 7.5, false, "c");
      }
      if (num(e.pause)) txt(4, y1, Math.round(num(e.pause)), 7.5, false, "c");
      if (c.hin) txt(6, y1, Math.round(c.hin), 7.5, false, "c");
      if (c.zur) txt(7, y1, Math.round(c.zur), 7.5, false, "c");
      if (c.abs) txt(9, y1, fmtAbs(c.abs), 7.5, false, "c");
      ry += erows(e);
    });
    if (ds.reise)
      txt(
        8,
        y + (n - 1) * rh,
        Math.round(ds.reise),
        7.5,
        true,
        "c"
      ); /* Reisezeit des ganzen Tages, am Ende des Tagesblocks */
    doc.setLineWidth(0.5);
    doc.line(cx[0], y, kx + KW, y);
    y += h;
  });
  const t = totals(st.days, mon),
    th = rh + 0.6;
  for (let k = 0; k < 10; k++) cell(k, y, th);
  kcell(y, th);
  doc.setLineWidth(0.5);
  doc.rect(mx, y, W + KW, th);
  rh = th;
  txt(0, y, "Total", 8.5, true);
  if (t.abs) txt(9, y, fmtAbs(t.abs), 8, true, "c");
  ktxt(y, hm(t.tot), 8.5, true);
  let vy = y + th + 12,
    spW = st.sp && spMode() !== "keine" ? spWeekOf(st.sp) : 0;
  if (spW > 0) {
    const pt = [];
    DAYS.forEach(function (dn, i) {
      const q = spSumOf(st.sp, i);
      if (q > 0) pt.push(dn.slice(0, 2) + " " + spChf(q));
    });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text(
      (spMode() === "pauschal" ? "Zusätzliche Spesen: " : "Spesen: ") +
        pt.join(" · ") +
        "  –  Total CHF " +
        spChf(spW) +
        (window.__belegSep ? "  (Belege im separaten PDF Spesenbelege)" : "  (Belege siehe letzte Seite)"),
      mx,
      y + th + 6
    );
    vy += 4;
  }
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text("Visum Mitarbeiter:", cx[3], vy);
  doc.line(cx[3] + 28, vy + 0.5, cx[6] - 4, vy + 0.5);
  doc.text("Visum Vorgesetzter", cx[6], vy);
  doc.line(cx[6] + 29, vy + 0.5, mx + W, vy + 0.5);
  const sgn = sigNorm(st.sig);
  [
    [sgn.m, cx[3] + 28, cx[6] - 4],
    [sgn.v, cx[6] + 29, mx + W]
  ].forEach(function (z) {
    const g = z[0];
    if (!g) return;
    try {
      let mw = z[2] - z[1] - 2,
        sh = 8,
        sw = g.w && g.h ? (sh * g.w) / g.h : 30;
      if (sw > mw) {
        sw = mw;
        sh = g.w ? (sw * g.h) / g.w : 8;
      }
      doc.addImage(g.img, "PNG", z[1] + 1, vy + 0.5 - sh, sw, sh);
    } catch (e) {
      logFehler("03_darstellung_pdf drawHead", e);
    }
  });
  return doc;
}

/* ---------- PDF ausliefern: Teilen-Menü (Handy), Download der Claude-Ansicht, sonst Vorschau ---------- */
function isMobile() {
  const ua = navigator.userAgent || "";
  return /iPhone|iPad|iPod|Android/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
}
function closeSheet() {
  const o = $("sheet");
  if (o) {
    if (o.dataset.url) {
      try {
        URL.revokeObjectURL(o.dataset.url);
      } catch (e) {
        /* nur Bedienkomfort: ohne weiter */
      }
    }
    if (o.dataset.url2) {
      try {
        URL.revokeObjectURL(o.dataset.url2);
      } catch (e) {
        /* nur Bedienkomfort: ohne weiter */
      }
    }
    o.remove();
  }
}
function el(tag, props, kids) {
  const n = document.createElement(tag);
  Object.keys(props || {}).forEach(function (k) {
    if (k === "text") n.textContent = props[k];
    else n.setAttribute(k, props[k]);
  });
  (kids || []).forEach(function (c) {
    n.appendChild(c);
  });
  return n;
}
function showFallback(blob, doc, fn, file, label, extra) {
  /* extra = zweites PDF {blob, fn, file} (Spesenbelege) */
  label = label || "PDF";
  closeSheet();
  let url = "";
  try {
    url = URL.createObjectURL(blob);
  } catch (e) {
    logFehler("03_darstellung_pdf showFallback", e);
  }
  let b64 = "";
  try {
    b64 = doc.output("datauristring");
  } catch (e) {
    logFehler("03_darstellung_pdf showFallback", e);
  }
  const actions = el("div", { "class": "actions" });
  if (url)
    actions.appendChild(
      el("a", { "class": "btn primary", href: url, target: "_blank", rel: "noopener", text: label + " öffnen" })
    );
  if (b64)
    actions.appendChild(
      el("a", { "class": "btn", href: b64, target: "_blank", rel: "noopener", text: label + " als Base64-Link öffnen" })
    );
  let url2 = "";
  if (extra) {
    try {
      url2 = URL.createObjectURL(extra.blob);
    } catch (e) {
      logFehler("03_darstellung_pdf showFallback", e);
    }
    if (url2)
      actions.appendChild(
        el("a", { "class": "btn primary", href: url2, target: "_blank", rel: "noopener", text: "Spesenbelege öffnen" })
      );
  }
  if (file && navigator.share) {
    const sh = el("button", { type: "button", "class": "btn", text: "Nochmals teilen" });
    sh.addEventListener("click", function () {
      const fl = extra && extra.file ? [file, extra.file] : [file];
      navigator.share({ files: fl, title: fn }).catch(function (e) {
        logFehler("03_darstellung_pdf sh click", e);
      });
    });
    actions.appendChild(sh);
  }
  const prev = el("button", { type: "button", "class": "btn", text: "Vorschau anzeigen" });
  const holder = el("div", {});
  prev.addEventListener("click", function () {
    if (!holder.firstChild) {
      holder.appendChild(el("iframe", { src: url || b64, title: "Vorschau " + fn }));
      prev.textContent = "Vorschau ausblenden";
    } else {
      holder.textContent = "";
      prev.textContent = "Vorschau anzeigen";
    }
  });
  actions.appendChild(prev);
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  close.addEventListener("click", closeSheet);
  actions.appendChild(close);
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: label + " ist fertig" }),
    el("p", {
      text:
        (extra
          ? "Zum Mailen tippe auf «Nochmals teilen»: Gmail oder Mail hängt dann beide PDFs an. Oder öffne jedes PDF einzeln. "
          : "") +
        "Tippe auf «" +
        label +
        " öffnen», dann unten auf das Teilen-Symbol. Dort wählst du Gmail oder Mail (das PDF hängt dann an der E-Mail) oder «In Dateien sichern». " +
        fn +
        (extra ? " und " + extra.fn : "")
    }),
    actions,
    holder
  ]);
  const ov = el(
    "div",
    { "class": "overlay", id: "sheet", role: "dialog", "aria-modal": "true", "aria-label": label + " sichern" },
    [sheet]
  );
  if (url) ov.dataset.url = url;
  if (url2) ov.dataset.url2 = url2;
  document.body.appendChild(ov);
  const first = ov.querySelector("a,button");
  if (first) first.focus();
}

function markSent(wk) {
  if (!wk) return;
  lsSet("wr2:sent:" + wk, "1");
  if (wk === state.week && !state.sent) {
    state.sent = dm(new Date()).slice(0, 6);
    try {
      persist(true);
    } catch (e) {
      logFehler("03_darstellung_pdf markSent", e);
    }
  }
}
function askSent(wk) {
  /* iPhone meldet bei manchen Apps (z. B. WhatsApp) «abgebrochen», obwohl gesendet wurde: kurz nachfragen */
  if (!wk) return;
  const old = $("sentov");
  if (old) old.remove();
  const close = function () {
    const o = $("sentov");
    if (o) o.remove();
  };
  const yes = el("button", { type: "button", "class": "btn primary", text: "Ja, gesendet" }),
    no = el("button", { type: "button", "class": "btn", text: "Nein" });
  yes.addEventListener("click", function () {
    close();
    markSent(wk);
    setStatus("Woche gespeichert und als versendet markiert.", "ok");
  });
  no.addEventListener("click", close);
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Hast du den Rapport gesendet?" }),
    el("p", {
      text: "Das Handy meldet manchmal «abgebrochen», auch wenn die Nachricht gesendet wurde, zum Beispiel bei WhatsApp."
    }),
    el("div", { "class": "actions", style: "margin-top:14px" }, [yes, no])
  ]);
  const ov = el(
    "div",
    { "class": "overlay", id: "sentov", role: "dialog", "aria-modal": "true", "aria-label": "Gesendet?" },
    [sheet]
  );
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) close();
  });
  document.body.appendChild(ov);
  yes.focus();
}
async function deliver(blob, doc, fn, saved, wkSent, extra) {
  let mobile = isMobile(),
    file = null;
  try {
    file = new File([blob], fn, { type: "application/pdf" });
  } catch (e) {
    logFehler("03_darstellung_pdf deliver", e);
  }
  const shFiles = file ? (extra && extra.file ? [file, extra.file] : [file]) : [];
  /* 1. Handy: Teilen-Menü (direkt nach dem Tippen, ohne vorheriges Warten) */
  const viaSheet = !!window.__pdfSheet;
  window.__pdfSheet = false;
  if (
    !viaSheet &&
    mobile &&
    file &&
    navigator.share &&
    (!navigator.canShare || navigator.canShare({ files: shFiles }))
  ) {
    try {
      await navigator.share({
        files: shFiles,
        title: fn.replace(/\.pdf$/, "")
      }); /* mit Titel: nur so bietet iOS die GMX-App an (GMX zeigt den Titel als zusätzliches Objekt, das sich in der Vorschau abwählen lässt) */ /* ohne Text: Mail-Apps machen daraus sonst einen zweiten Anhang */
      markSent(wkSent);
      await saved;
      setStatus(
        "Woche gespeichert. " + (extra ? "Zwei PDFs geteilt: " + fn + " und " + extra.fn : "PDF geteilt: " + fn),
        "ok"
      );
      return;
    } catch (e) {
      if (e && e.name === "AbortError") {
        await saved;
        setStatus(
          "Teilen abgebrochen. Die Woche ist gespeichert. Tippe nochmals auf den Knopf, um das PDF zu teilen.",
          ""
        );
        askSent(wkSent);
        return;
      }
    }
  }
  /* 2. Vorschau mit Links zum manuellen Sichern */
  showFallback(blob, doc, fn, file, "PDF", extra);
  markSent(wkSent);
  await saved;
  setStatus(
    "Woche gespeichert. " + (extra ? "Die beiden PDFs liegen" : "Das PDF liegt") + " in der Vorschau bereit.",
    "ok"
  );
}

$("pdf2").addEventListener("click", function () {
  window.__pdfSheet = true;
  $("pdf").click();
});
/* Warnungen vor dem PDF (blockieren nie): leerer Arbeitstag, Bis vor Von, Zeiten ohne Baustelle */
function weekWarnings() {
  let out = [],
    mon = fromKey(state.week),
    today = new Date();
  today = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  state.days.forEach(function (rows, i) {
    const dt = addDays(mon, i),
      lbl = DAYS[i] + " " + dm(dt);
    const filled = rows.some(function (e) {
      return !isEmptyEntry(e) || e.typ;
    });
    if (!filled) {
      if (i >= 5) return;
      let fe = false;
      try {
        fe = !!feiertag(dt);
      } catch (x) {
        logFehler("03_darstellung_pdf weekWarnings", x);
      }
      if (dt <= today && !fe) out.push({ l: lbl, t: "ist leer. Kein Eintrag, keine Absenz." });
      return;
    }
    let bad = false,
      nobau = false;
    rows.forEach(function (e) {
      if (e.typ) return;
      if (
        wins(e).some(function (w) {
          return w.bad;
        })
      )
        bad = true;
      if ((e.von || e.bis) && !String(e.nr == null ? "" : e.nr).trim()) nobau = true;
    });
    if (bad) out.push({ l: lbl, t: "Die Zeit «bis» liegt nicht nach «von»." });
    if (nobau) out.push({ l: lbl, t: "Zeiten ohne Baustellen-Nr." });
  });
  return out;
}
function showWarn(list, go) {
  const old = $("warnov");
  if (old) old.remove();
  const close = function () {
    const o = $("warnov");
    if (o) o.remove();
  };
  const items = list.map(function (w) {
    return el("div", { style: "display:flex;gap:10px;padding:10px 0;border-bottom:1px solid var(--line)" }, [
      el("span", { style: "color:#c62828;font-weight:900", text: "!" }),
      el("div", {}, [el("b", { text: w.l }), document.createTextNode(" " + w.t)])
    ]);
  });
  const fix = el("button", { type: "button", "class": "btn primary", text: "Korrigieren" }),
    goBtn = el("button", { type: "button", "class": "btn", text: "Trotzdem erstellen" });
  fix.addEventListener("click", function () {
    window.__pdfSheet = false;
    close();
  });
  goBtn.addEventListener("click", function () {
    close();
    go();
  });
  const sheet = el(
    "div",
    { "class": "sheet" },
    [
      el("h2", { text: "Bitte kurz prüfen" }),
      el("p", {
        text:
          list.length === 1
            ? "Vor dem PDF ist dir 1 Sache aufgefallen:"
            : "Vor dem PDF sind dir " + list.length + " Dinge aufgefallen:"
      })
    ].concat(items, [el("div", { "class": "actions", style: "margin-top:14px" }, [fix, goBtn])])
  );
  const ov = el(
    "div",
    { "class": "overlay", id: "warnov", role: "dialog", "aria-modal": "true", "aria-label": "Bitte prüfen" },
    [sheet]
  );
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) {
      window.__pdfSheet = false;
      close();
    }
  });
  document.body.appendChild(ov);
  fix.focus();
}
$("pdf").addEventListener("click", function () {
  let w = [];
  if (!BADGE)
    try {
      w = weekWarnings();
    } catch (e) {
      w = [];
    }
  if (w.length && !$("warnov")) {
    showWarn(w, pdfGo);
    return;
  }
  pdfGo();
});
function pdfGo() {
  const btn = $("pdf");
  btn.disabled = true;
  let saved;
  try {
    saved = persist(true).catch(function (e) {
      logFehler("03_darstellung_pdf pdfGo", e);
    });
  } catch (e) {
    saved = Promise.resolve();
  } /* nicht abwarten: Teilen muss direkt auf das Tippen folgen */
  if (!spReady()) {
    setStatus("Die Belegfotos werden noch geladen. Bitte kurz warten und nochmals tippen.", "warn");
    btn.disabled = false;
    spPrefetch();
    return;
  }
  let doc = null,
    bdoc = null,
    belegErr = false;
  try {
    bdoc = spBelegeDoc(state);
  } catch (e) {
    belegErr = true;
  } /* Spesenbelege als eigenes PDF; null ohne Belegfotos */
  window.__belegSep = !!bdoc;
  try {
    doc = buildPdf();
  } catch (e) {
    logFehler("03_darstellung_pdf pdfGo", e);
  } finally {
    window.__belegSep = false;
  }
  if (belegErr) {
    saved.then(function () {
      setStatus(
        "Die Belegfotos konnten nicht ins PDF eingefügt werden, das PDF wurde deshalb nicht erstellt. Bitte nochmals tippen. Die Woche ist gespeichert.",
        "bad"
      );
      btn.disabled = false;
    });
    return;
  }
  if (!doc) {
    saved.then(function () {
      setStatus(
        "Das PDF konnte nicht erstellt werden. Seite neu laden und nochmals versuchen. Die Woche ist gespeichert.",
        "bad"
      );
      btn.disabled = false;
    });
    return;
  }
  const iso = isoWeek(fromKey(state.week)),
    nm = (state.name || "")
      .trim()
      .replace(/[^\wäöüÄÖÜéèàÉ\- ]+/g, "")
      .replace(/\s+/g, "_");
  const nw = new Date(),
    fn =
      "Wochenrapport_" +
      iso.y +
      "-KW" +
      pad(iso.w) +
      (nm ? "_" + nm : "") +
      "_" +
      key(nw) +
      "_" +
      pad(nw.getHours()) +
      pad(nw.getMinutes()) +
      ".pdf"; /* eigener Name pro Erstellung: Mail-Apps hängen sonst eine ältere Datei mit gleichem Namen an */
  let blob0 = null;
  try {
    blob0 = doc.output("blob");
  } catch (e) {
    saved.then(function () {
      setStatus("Das PDF konnte nicht erstellt werden. Die Woche ist gespeichert.", "bad");
      btn.disabled = false;
    });
    return;
  }
  let extra = null;
  if (bdoc) {
    try {
      let fn2 = fn.replace(/^Wochenrapport_/, "Spesenbelege_"),
        bl2 = bdoc.output("blob"),
        f2 = null;
      try {
        f2 = new File([bl2], fn2, { type: "application/pdf" });
      } catch (e) {
        logFehler("03_darstellung_pdf pdfGo", e);
      }
      extra = { blob: bl2, fn: fn2, file: f2 };
    } catch (e) {
      saved.then(function () {
        setStatus("Die Spesenbelege konnten nicht als PDF erstellt werden. Die Woche ist gespeichert.", "bad");
        btn.disabled = false;
      });
      return;
    }
  }
  deliver(blob0, doc, fn, saved, state.week, extra)
    .catch(function (e) {
      setStatus("Das PDF konnte nicht abgelegt werden. Die Woche ist trotzdem gespeichert.", "bad");
    })
    .then(function () {
      btn.disabled = false;
    });
}
