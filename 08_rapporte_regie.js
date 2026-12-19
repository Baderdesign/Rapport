"use strict";
/* Wochenrapport / Bader Design: Teil 08_rapporte_regie (Ladereihenfolge siehe index.html) */
/* ---------- Baustellenrapporte ---------- */
var RP = "wr2:reports",
  RO = "wr2:rout";
function rpGet() {
  const o = lsJson(RP);
  if (o && o.s) return o;
  return { s: {} };
}
function rpSet(o) {
  lsSet(RP, JSON.stringify(o));
}
var RSEP = "\u2063"; /* Regie-Markierung im gespeicherten Text: SEP R SEP Std SEP Regietext SEP SEP normaler Text */
function rpPack(on, std, rtext, text, who) {
  std = String(std || "")
    .replace(/[^\d.,]/g, "")
    .slice(0, 6);
  rtext = String(rtext || "")
    .split(RSEP)
    .join("")
    .trim();
  text = String(text || "")
    .split(RSEP)
    .join("")
    .trim();
  if (!on || !(rtext || std)) return text;
  who = (who || [])
    .map(function (e) {
      return String(e)
        .toLowerCase()
        .replace(/[,\u2063\s]/g, "");
    })
    .filter(Boolean)
    .join(",");
  return RSEP + "R" + RSEP + std + RSEP + rtext + RSEP + who + RSEP + text;
}
function rpParse(b) {
  b = String(b == null ? "" : b);
  if (b.indexOf(RSEP + "R" + RSEP) !== 0)
    return { r: false, std: "", rtext: "", who: [], whs: {}, whS: {}, text: b.trim() };
  const q = b.split(RSEP);
  const who = [],
    whs = {},
    whS = {};
  (q[4] ? q[4].split(",") : []).forEach(function (it) {
    const c = it.indexOf(":"),
      em = c < 0 ? it : it.slice(0, c),
      sv = c < 0 ? "" : it.slice(c + 1);
    if (!em) return;
    who.push(em);
    whS[em] = sv;
    const t = tmin(sv);
    if (t) whs[em] = t;
  });
  return {
    r: true,
    std: q[2] || "",
    rtext: (q[3] || "").trim(),
    who: who,
    whs: whs,
    whS: whS,
    text: q.slice(5).join(RSEP).trim()
  };
}
function roGet() {
  try {
    const a = JSON.parse(lsGet(RO) || "[]");
    return Array.isArray(a) ? a : [];
  } catch (e) {
    return [];
  }
}
function rpMsg(er) {
  const m = String((er && er.message) || er || "");
  if (/report_save|reports_mine|firma_reports/i.test(m) && /schema cache|does not exist|could not find/i.test(m))
    return (
      "Die Baustellenrapporte sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt). Technische Meldung: " +
      m.slice(0, 160)
    );
  return sharedMsg(er);
}
function siteHours(rows, nr, von, bis) {
  /* Stunden pro Tag und Person für eine Baustelle, gleiche Rechnung wie die Auswertung */
  const days = {},
    people = {};
  rows.forEach(function (r) {
    const mon = fromKey(r.week),
      d = r.data || {},
      dl = deserialize(d.days),
      em = String(r.email || "").toLowerCase();
    const nm = String(d.name || "").trim();
    if (nm) people[em] = nm;
    else if (!people[em]) people[em] = "";
    dl.forEach(function (list, di) {
      const dk = key(addDays(mon, di));
      if (dk < von || dk > bis) return;
      const ds = dayStats(list, dk);
      const ef = effs(list);
      list.forEach(function (e, ei) {
        const c = calcRow(e, ef[ei]);
        if (c.work <= 0 || String(e.nr == null ? "" : e.nr).trim() !== nr) return;
        const share = rowTara(ds, c);
        const o = days[dk] || (days[dk] = {});
        o[em] = (o[em] || 0) + c.work - share;
      });
    });
  });
  return { days: days, people: people };
}
async function rpFlush() {
  /* wartende Rapporte senden */
  const q = roGet();
  if (!q.length || !sb || !user || !navigator.onLine) return;
  const rest = [];
  for (let i = 0; i < q.length; i++) {
    try {
      const r = await sb.rpc("report_save", { p_nr: q[i].nr, p_day: q[i].day, p_body: q[i].body });
      if (r.error) rest.push(q[i]);
    } catch (e) {
      rest.push(q[i]);
    }
  }
  lsSet(RO, JSON.stringify(rest));
}
async function rpPull() {
  if (!sb || !user || !navigator.onLine) return;
  await rpFlush();
  try {
    const r = await sb.rpc("reports_mine", { p_von: key(addDays(new Date(), -120)), p_bis: "9999-99-99" });
    if (r.error || !r.data) return;
    const o = { s: {} },
      pend = {};
    roGet().forEach(function (x) {
      pend[x.nr + "|" + x.day] = x;
    });
    r.data.forEach(function (x) {
      o.s[x.site_nr + "|" + x.day] = x.body;
    });
    Object.keys(pend).forEach(function (k) {
      if (pend[k].body) o.s[k] = pend[k].body;
      else delete o.s[k];
    });
    rpSet(o);
  } catch (e) {
    logFehler("08_rapporte_regie rpPull", e);
  }
}
function toast(t) {
  let o = document.getElementById("toast");
  if (o) o.remove();
  o = el("div", { id: "toast", role: "status", text: t });
  document.body.appendChild(o);
  setTimeout(function () {
    if (o.parentNode) o.remove();
  }, 3200);
}
function closeReport() {
  const o = $("report");
  if (o) o.remove();
}
function rowTap(r, fn) {
  r.setAttribute("role", "button");
  r.tabIndex = 0;
  r.addEventListener("click", fn);
  r.addEventListener("keydown", function (e) {
    if (e.target === r && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      fn();
    }
  });
}
function tapRow(t, fn) {
  const r = el("div", { "class": "srow tap", role: "button", tabindex: "0" }, [t]);
  r.addEventListener("click", fn);
  r.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      fn();
    }
  });
  return r;
}
function openReport(pre) {
  const ctx = {};
  closeReport();
  closeMenu();
  closeSites();
  closeMembers();
  closeBilanz();
  hideSug();
  fotoReset("rapport");
  pre = pre || {};
  ctx.inp = el("input", {
    type: "text",
    placeholder: "Baustelle: Nummer oder Name tippen",
    autocomplete: "off",
    "aria-label": "Baustelle"
  });
  ctx.dl = el("div", { "class": "slist pick", role: "list" });
  ctx.dl.hidden = true;

  ctx.nm = el("div", { "class": "status" });
  ctx.dt = el("input", { type: "date", "aria-label": "Datum" });
  ctx.dt.value = pre.day || key(new Date());
  ctx.hrs = el("div", { "class": "editbox" });
  ctx.ta = el("textarea", {
    "class": "bulk",
    placeholder: "z. B. Bodenplatte betoniert, Schalung gestellt …",
    "aria-label": "Art der ausgeführten Arbeiten",
    maxlength: "5000"
  });
  ctx.rOn = false;
  ctx.rBtn = el("button", { type: "button", "class": "btn", "aria-pressed": "false", text: "Regie" });
  ctx.rTa = el("textarea", {
    "class": "bulk",
    placeholder: "Regie: was wurde in Regie gearbeitet …",
    "aria-label": "Regie-Arbeiten",
    maxlength: "2500"
  });
  ctx.rStd = el("input", {
    type: "text",
    inputmode: "decimal",
    placeholder: "Regie-Stunden (z. B. 1.30)",
    autocomplete: "off",
    "aria-label": "Regie-Stunden",
    style: "max-width:12em"
  });
  ctx.rWho = el("div", { "class": "slist", role: "group", "aria-label": "Wer hat in Regie gearbeitet" });
  ctx.rWhoL = el("div", {
    "class": "lbl",
    text: "Wer hat in Regie gearbeitet und wie viele Stunden? (Std.Min, leer = ganzer Tag)"
  });
  ctx.rPers = null;
  ctx.rSel = {};
  ctx.rPre = false;
  ctx.rWho.style.maxHeight = "190px";
  ctx.rWho.style.overflow = "auto";
  ctx.rWho.hidden = true;
  ctx.rWhoL.hidden = true;
  ctx.rBox = el("div", { "class": "editbox", style: "border:2px solid var(--accent,#272062)" }, [
    el("div", { "class": "lbl", text: "Regie (wird im Rapport mit R markiert)" }),
    ctx.rTa,
    ctx.rStd,
    ctx.rWhoL,
    ctx.rWho
  ]);
  ctx.rBox.hidden = true;
  ctx.meMail = String((user && user.email) || "").toLowerCase();

  ctx.lblN = el("div", { "class": "lbl", text: "Baustellenrapport (ohne Regie)" });
  ctx.lblN.hidden = true;

  ctx.rBtn.addEventListener("click", function () {
    reportSetR(ctx, !ctx.rOn);
    if (ctx.rOn) ctx.rTa.focus();
  });
  const save = el("button", { type: "button", "class": "btn primary", text: "Rapport speichern" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const msg = el("div", { "class": "status", role: "status" });
  ctx.mine = el("div", { "class": "slist", role: "list" });
  ctx.dbox = el("div", {});
  ctx.fbox = el("div", {});
  const say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };

  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Baustellenrapport" }),
    el("p", {
      text:
        "Wähle die Baustelle und den Tag. Deine Stunden kommen automatisch aus deinem Wochenrapport. Du " +
        "schreibst nur, was gearbeitet wurde. Es reicht, wenn einer von euch schreibt."
    }),
    ctx.inp,
    ctx.dl,
    ctx.nm,
    ctx.dt,
    el("div", { "class": "actions" }, [ctx.rBtn]),
    ctx.hrs,
    ctx.rBox,
    ctx.lblN,
    ctx.ta,
    ctx.fbox,
    el("div", { "class": "actions" }, [save]),
    msg,
    ctx.dbox,
    el("div", { "class": "lbl", text: "Meine letzten Rapporte" }),
    ctx.mine,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "report", role: "dialog", "aria-modal": "true", "aria-label": "Baustellenrapport" },
    [sheet]
  );
  ctx.inp.addEventListener("input", function () {
    reportSuggest(ctx);
    if (siteByNr(reportCurNr(ctx))) reportRefresh(ctx);
    else {
      ctx.nm.textContent = "";
      ctx.hrs.textContent = "";
    }
  });
  ctx.inp.addEventListener("focus", function () {
    ctx.dl._f = 0;
    reportSuggest(ctx);
  });
  ctx.dt.addEventListener("change", reportRefresh.bind(null, ctx));
  save.addEventListener("click", function () {
    return reportSpeichern(ctx, say);
  });
  close.addEventListener("click", closeReport);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeReport();
  });
  document.body.appendChild(ov);
  if (pre.nr) ctx.inp.value = pre.nr;
  reportRefresh(ctx);
  reportDrawMine(ctx);
  rpPull().then(function () {
    if ($("report")) {
      reportDrawMine(ctx);
      if (!ctx.ta.value && !ctx.rTa.value) reportRefresh(ctx);
    }
  });
}

/* Rapport speichern */
async function reportSpeichern(ctx, say) {
  let nr = reportCurNr(ctx),
    day = ctx.dt.value,
    who = [],
    badH = "";
  if (ctx.rOn && ctx.rPers && ctx.rPers.length)
    Object.keys(ctx.rSel).forEach(function (e) {
      const sv = String(ctx.rSel[e].s || "")
        .trim()
        .replace(",", ".");
      if (sv && !tmin(sv)) badH = e;
      who.push(sv ? e + ":" + sv : e);
    });
  if (badH) {
    say("Bitte die Regie-Stunden als Std.Min eingeben, z. B. 3.30 für 3 Std. 30 Min.", "bad");
    return;
  }
  const body = rpPack(ctx.rOn, ctx.rStd.hidden ? "" : ctx.rStd.value, ctx.rTa.value, ctx.ta.value, who);
  if (isDemo()) {
    say(DEMO_MSG, "bad");
    return;
  }
  if (!nr) {
    say("Bitte die Baustelle wählen.", "bad");
    return;
  }
  if (!day) {
    say("Bitte das Datum wählen.", "bad");
    return;
  }
  const o = rpGet();
  if (body) o.s[nr + "|" + day] = body;
  else delete o.s[nr + "|" + day];
  rpSet(o);
  reportDrawMine(ctx);
  const q = roGet().filter(function (x) {
    return !(x.nr === nr && x.day === day);
  });
  q.push({ nr: nr, day: day, body: body });
  lsSet(RO, JSON.stringify(q));
  if (!sb || !user || !navigator.onLine) {
    closeReport();
    toast("Rapport auf dem Handy gespeichert. Wird gesendet, sobald du online bist.");
    return;
  }
  try {
    const r = await sb.rpc("report_save", { p_nr: nr, p_day: day, p_body: body });
    if (r.error) {
      say(rpMsg(r.error) + " Der Rapport bleibt auf dem Handy gespeichert.", "bad");
      return;
    }
    lsSet(
      RO,
      JSON.stringify(
        roGet().filter(function (x) {
          return !(x.nr === nr && x.day === day);
        })
      )
    );
    closeReport();
    toast(
      body ? (rpParse(body).r ? "Rapport mit Regie gespeichert ✓" : "Rapport gespeichert ✓") : "Rapport gelöscht ✓"
    );
  } catch (e) {
    say(rpMsg(e) + " Der Rapport bleibt auf dem Handy gespeichert.", "bad");
  }
}

function reportSuggest(ctx) {
  const q = ctx.inp.value.trim(),
    items = sitesFind(q, 40);
  ctx.dl.textContent = "";
  ctx.dl.scrollTop = 0;
  if (q && siteByNr(reportCurNr(ctx)) && items.length === 1 && items[0].nr === reportCurNr(ctx)) {
    ctx.dl.hidden = true;
    fitBox(ctx.inp, ctx.dl);
    return;
  }
  ctx.dl.hidden = !items.length;
  fitBox(ctx.inp, ctx.dl);
  items.forEach(function (x) {
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: x.nr }));
    t.appendChild(document.createTextNode(x.n || ""));
    ctx.dl.appendChild(
      tapRow(t, function () {
        ctx.inp.value = x.nr;
        ctx.dl.hidden = true;
        fitBox(ctx.inp, ctx.dl);
        reportRefresh(ctx);
      })
    );
  });
  arrows(ctx.dl);
}

function reportDrawWho(ctx) {
  ctx.rWho.textContent = "";
  const list = (ctx.rPers || []).slice();
  Object.keys(ctx.rSel).forEach(function (e) {
    if (
      !list.some(function (p) {
        return p.email === e;
      })
    )
      list.push({ email: e, name: "" });
  });
  ctx.rWho.hidden = ctx.rWhoL.hidden = !list.length;
  ctx.rStd.hidden = !!(ctx.rPers && ctx.rPers.length);
  list.sort(function (p, q) {
    return (
      (p.email === ctx.meMail ? -1 : 0) - (q.email === ctx.meMail ? -1 : 0) ||
      (p.name || p.email).localeCompare(q.name || q.email, "de")
    );
  });
  list.forEach(function (p) {
    const cb = el("input", { type: "checkbox" });
    cb.checked = !!ctx.rSel[p.email];
    const hi = el("input", {
      type: "text",
      inputmode: "decimal",
      placeholder: "Std. z. B. 3.30",
      autocomplete: "off",
      "aria-label": "Regie-Stunden von " + (p.name || p.email),
      style: "width:8.5em;margin-left:auto"
    });
    hi.value = ctx.rSel[p.email] ? ctx.rSel[p.email].s : "";
    hi.hidden = !cb.checked;
    hi.addEventListener("input", function () {
      if (ctx.rSel[p.email]) ctx.rSel[p.email].s = hi.value;
    });
    cb.addEventListener("change", function () {
      if (cb.checked) ctx.rSel[p.email] = { s: hi.value };
      else delete ctx.rSel[p.email];
      hi.hidden = !cb.checked;
      if (cb.checked) hi.focus();
    });
    ctx.rWho.appendChild(
      el("div", { "class": "srow", style: "display:flex;align-items:center;gap:10px" }, [
        el("label", { style: "display:flex;align-items:center;gap:10px;cursor:pointer;flex:1;min-width:0" }, [
          cb,
          el("span", { text: (p.name || p.email) + (p.email === ctx.meMail ? " (ich)" : "") })
        ]),
        hi
      ])
    );
  });
}

async function reportLoadWho(ctx) {
  const nr0 = reportCurNr(ctx),
    day0 = ctx.dt.value;
  if (ctx.rPers || !nr0 || !day0 || !sb || !user || !navigator.onLine) {
    reportDrawWho(ctx);
    return;
  }
  let got = [];
  try {
    const r = await sb.rpc("firma_personen_tag", { p_nr: nr0, p_day: day0 });
    got = r.error
      ? []
      : (r.data || []).map(function (x) {
          return { email: String(x.email || "").toLowerCase(), name: String(x.name || "").trim() };
        });
  } catch (e) {
    got = [];
  }
  if (nr0 !== reportCurNr(ctx) || day0 !== ctx.dt.value) return;
  ctx.rPers = got;
  if (
    ctx.rPre &&
    got.some(function (p) {
      return p.email === ctx.meMail;
    })
  ) {
    ctx.rSel[ctx.meMail] = { s: "" };
    ctx.rPre = false;
  }
  reportDrawWho(ctx);
}

function reportSetR(ctx, on) {
  ctx.rOn = !!on;
  ctx.rBtn.setAttribute("aria-pressed", String(ctx.rOn));
  ctx.rBtn.textContent = (ctx.rOn ? "✓ " : "") + "Regie";
  ctx.rBtn.className = "btn" + (ctx.rOn ? " primary" : "");
  ctx.rBox.hidden = !ctx.rOn;
  ctx.lblN.hidden = !ctx.rOn;
  if (ctx.rOn) reportLoadWho(ctx);
}

function reportCurNr(ctx) {
  const v = ctx.inp.value.trim();
  const m = /^(\S+)/.exec(v);
  return m ? m[1] : "";
}

function reportRefresh(ctx) {
  const nr = reportCurNr(ctx),
    info = nr ? siteByNr(nr) : null;
  ctx.nm.textContent = nr
    ? info
      ? (info.n || "") + (info.n2 ? " · " + info.n2 : "")
      : "Diese Nummer steht nicht in der Baustellen-Liste."
    : "";
  ctx.hrs.textContent = "";
  if (nr && ctx.dt.value) {
    persist(true);
    const wk = key(mondayOf(fromKey(ctx.dt.value))),
      o = localWeek(wk);
    const h = siteHours(o ? [{ email: "ich", week: wk, data: o }] : [], nr, ctx.dt.value, ctx.dt.value),
      v = (h.days[ctx.dt.value] || {}).ich || 0;
    ctx.hrs.appendChild(el("div", {}, [el("span", { "class": "lbl", text: "Deine Stunden (aus dem Wochenrapport)" })]));
    ctx.hrs.appendChild(el("div", { "class": "big", text: v ? hm(v) : "–" }));
    if (!v)
      ctx.hrs.appendChild(
        el("div", {
          "class": "status",
          text: "Für diese Baustelle und diesen Tag stehen noch keine Zeiten im Wochenrapport."
        })
      );
  }
  const cur = rpParse(rpGet().s[nr + "|" + ctx.dt.value]);
  ctx.ta.value = cur.text || "";
  ctx.rTa.value = cur.rtext || "";
  ctx.rStd.value = cur.std || "";
  ctx.rSel = {};
  ctx.rPers = null;
  ctx.rPre = !cur.r;
  if (cur.r)
    cur.who.forEach(function (e) {
      if (e) ctx.rSel[e] = { s: (cur.whS && cur.whS[e]) || "" };
    });
  reportSetR(ctx, cur.r);
  reportDrawWho(ctx);
  dateienLoad(nr, "rapport", ctx.dbox);
  ctx.fbox.textContent = "";
  if (nr && ctx.dt.value && user) {
    const fcr = fotoGet("rapport", String(user.email || "").toLowerCase() + "|" + nr + "|" + ctx.dt.value, {
      head: "Fotos zum Rapport",
      btn: "📷 Foto hinzufügen"
    });
    ctx.fbox.appendChild(fcr.node);
    fcr.load();
  }
}

function reportDrawMine(ctx) {
  ctx.mine.textContent = "";
  const s = rpGet().s,
    ks = Object.keys(s)
      .sort(function (a, b) {
        return a.split("|")[1] < b.split("|")[1] ? 1 : -1;
      })
      .slice(0, 15);
  ctx.mine.hidden = !ks.length;
  ks.forEach(function (k) {
    const p = k.split("|"),
      info = siteByNr(p[0]);
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: p[0] }));
    t.appendChild(document.createTextNode((info && info.n) || ""));
    const pr = rpParse(s[k]);
    t.appendChild(
      el("small", { text: dmy(fromKey(p[1])) + " · " + (pr.r ? "R · " : "") + (pr.text || pr.rtext).slice(0, 70) })
    );
    ctx.mine.appendChild(
      tapRow(t, function () {
        ctx.inp.value = p[0];
        ctx.dt.value = p[1];
        reportRefresh(ctx);
        window.scrollTo(0, 0);
      })
    );
  });
}

async function stPull(a, b) {
  /* Stempelzeiten der Temporären für Baustellenrapport und Regie; bei Fehler einfach ohne Stempel */
  try {
    if (!sb || !user || !navigator.onLine) return null;
    const all = await Promise.all([
      sb.rpc("st_admin_tage", { p_d1: a, p_d2: b }),
      sb.rpc("st_cfg_get"),
      sb.rpc("st_admin_chips")
    ]);
    const t = all[0],
      c = all[1],
      ch = all[2],
      mit = {};
    if (t.error || !Array.isArray(t.data)) return null;
    if (ch.error || !Array.isArray(ch.data)) return null;
    ch.data.forEach(function (x) {
      if (x.email) mit[x.id] = 1;
    });
    t.data = t.data.filter(function (r) {
      return !mit[r.chip_id];
    }); /* Mitarbeiter mit Badge: Stunden kommen aus dem Wochenrapport, sonst doppelt */
    t.data.forEach(function (r) {
      r.tag = String(r.tag).slice(0, 10);
    });
    return { rows: t.data, cfg: !c.error && typeof c.data === "number" ? c.data : 60 };
  } catch (e) {
    return null;
  }
}
/* Admin: Rapport einer Baustelle mit allen Stunden und Texten */
function rpBuild(nr, a, b, wochen, reps, stamps) {
  const acc = {};
  const h = siteHours(wochen, nr, a, b),
    people = h.people,
    days = {},
    texts = {},
    fehlt = {};
  if (stamps && stamps.rows)
    stamps.rows.forEach(function (r) {
      /* Temporäre: Stunden ohne Pause aus der Zeiterfassung, Baustelle = beim Einstempeln gewählt */
      if (r.tag < a || r.tag > b) return;
      const k = "stempel:" + r.chip_id;
      stSegRows(r, stamps.cfg).forEach(function (g) {
        if (String(g.nr == null ? "" : g.nr).trim() !== nr) return;
        people[k] = r.name;
        const o = h.days[r.tag] || (h.days[r.tag] = {});
        o[k] = (o[k] || 0) + (g.work || 0);
        if (!r.aus) fehlt[r.tag + "|" + k] = 1;
      });
    });
  Object.keys(h.days).forEach(function (dk) {
    days[dk] = 1;
  });
  reps.forEach(function (r) {
    if (String(r.site_nr) !== nr || r.day < a || r.day > b) return;
    const em = String(r.email || "").toLowerCase();
    if (!(em in people)) people[em] = "";
    days[r.day] = 1;
    const pb = rpParse(r.body);
    if (pb.r)
      (texts[r.day] = texts[r.day] || []).push({
        em: em,
        body: pb.rtext,
        regie: true,
        std: pb.std,
        who: pb.who,
        whs: pb.whs
      });
    if (pb.text) (texts[r.day] = texts[r.day] || []).push({ em: em, body: pb.text });
  });
  const who = {};
  Object.keys(h.days).forEach(function (dk) {
    Object.keys(h.days[dk]).forEach(function (e) {
      who[e] = 1;
    });
  });
  const cols = Object.keys(who).sort(function (p, q) {
    return (people[p] || p).localeCompare(people[q] || q, "de");
  });
  let tot = {};
  acc.sum = 0;
  cols.forEach(function (e) {
    tot[e] = 0;
  });
  const list = rpBuildListe(acc, h, days, texts, cols, tot);
  return {
    rows: list,
    cols: cols,
    people: people,
    tot: tot,
    sum: acc.sum,
    fehlt: fehlt,
    hasR: list.some(function (d) {
      return d.regie;
    })
  };
}

/* Tage mit Stunden pro Person, Regie und Rapporten */
function rpBuildListe(acc, h, days, texts, cols, tot) {
  const list = Object.keys(days)
    .sort()
    .map(function (dk) {
      let hd = h.days[dk] || {},
        tt = 0;
      cols.forEach(function (e) {
        tt += hd[e] || 0;
        tot[e] += hd[e] || 0;
      });
      acc.sum += tt;
      const seen = {},
        tx = (texts[dk] || []).filter(function (x) {
          const kk =
            (x.regie
              ? "R|" +
                (x.who && x.who.length
                  ? x.who.slice().sort().join(",") + "|" + JSON.stringify(x.whs || {})
                  : String(x.em)) +
                "|"
              : "") + x.body;
          if ((!x.body && !x.std) || seen[kk]) return false;
          seen[kk] = 1;
          return true;
        });
      let rg = tx.filter(function (x) {
          return x.regie;
        }),
        nl = tx.filter(function (x) {
          return !x.regie;
        }),
        blocks = [],
        rset = {};
      const rem = {};
      cols.forEach(function (e) {
        rem[e] = hd[e] || 0;
      });
      function take(bl, e, v) {
        if (rem[e] > 0.5 && v > 0) {
          v = Math.min(v, rem[e]);
          bl.hours[e] = (bl.hours[e] || 0) + v;
          bl.sum += v;
          rem[e] -= v;
          rset[e] = 1;
        }
      }
      function mk(items, r, sel) {
        let hh = {},
          ss = 0;
        cols.forEach(function (e) {
          if (rem[e] > 0.5 && sel(e)) {
            const v = rem[e];
            hh[e] = v;
            ss += v;
            rem[e] -= v;
          }
        });
        return { r: r, items: items, hours: hh, sum: ss };
      }
      /* Regie-Einträge: 1. genannte Stunden je Person, 2. genannte Personen ohne Stunden (Rest), 3. Eintrag ohne
         Personen gehört dem Schreiber */
      const rb = rg.map(function (x) {
        return { r: true, items: [x], hours: {}, sum: 0 };
      });
      rg.forEach(function (x, i) {
        cols.forEach(function (e) {
          if (x.who && x.who.indexOf(e) >= 0 && x.whs && x.whs[e] > 0) take(rb[i], e, x.whs[e]);
        });
      });
      rg.forEach(function (x, i) {
        cols.forEach(function (e) {
          if (x.who && x.who.indexOf(e) >= 0 && !(x.whs && x.whs[e] > 0)) take(rb[i], e, rem[e]);
        });
      });
      rg.forEach(function (x, i) {
        if (x.who && x.who.length) return;
        if (cols.indexOf(x.em) >= 0) take(rb[i], x.em, rem[x.em]);
        else
          cols.forEach(function (e) {
            take(rb[i], e, rem[e]);
          });
      });
      blocks = rb;
      const rest = mk(nl, false, function () {
        return true;
      });
      if (nl.length || rest.sum > 0 || !rg.length) blocks.push(rest);
      return {
        day: dk,
        hours: hd,
        sum: tt,
        texts: tx,
        blocks: blocks,
        rset: rset,
        regie: tx.some(function (x) {
          return x.regie;
        })
      };
    });
  return list;
}
function rpName(res, em) {
  return res.people[em] || em;
}
function rpItemText(res, d, x) {
  const t = x.body + (x.regie && x.std ? (x.body ? " – " : "") + String(x.std).replace(",", ".") + " Std." : "");
  const ems = {};
  d.texts.forEach(function (y) {
    ems[y.em] = 1;
  });
  return Object.keys(ems).length > 1 ? t + " (" + rpName(res, x.em) + ")" : t;
}
function rpTextOf(res, d) {
  return d.texts
    .map(function (x) {
      return (x.regie ? "R: " : "") + rpItemText(res, d, x);
    })
    .join("\n");
}
function buildRapportPdf(nr, a, b, res) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  pos.doc = new J({ orientation: "landscape", unit: "mm", format: "a4" });
  pos.info = siteByNr(nr);
  let m = memberGet();
  pos.firma = (m && m.firma) || "";
  pos.mx = 10;
  pos.tw = 277;
  pos.top = 12;
  let bottom = 196;
  pos.y = 0;
  const nc = res.cols.length;
  pos.cwP = Math.max(10, Math.min(16, 110 / Math.max(1, nc)));
  const cwD = 20;
  pos.cwG = 14;
  pos.cwR = res.hasR ? 6 : 0;
  const cwT = pos.tw - cwD - pos.cwR - pos.cwG - pos.cwP * nc;
  pos.x0 = [pos.mx, pos.mx + cwD + pos.cwR, pos.mx + cwD + pos.cwR + cwT];
  pos.xR = pos.mx + cwD;
  pos.xs = [];
  for (let i = 0; i < nc; i++) pos.xs.push(pos.x0[2] + i * pos.cwP);
  pos.xg = pos.x0[2] + nc * pos.cwP;

  rapportPdfKopf(pos, nr, a, b, res, true);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9);
  res.rows.forEach(function (d) {
    d.blocks.forEach(function (bk, bi) {
      bk.text = bk.items
        .map(function (x) {
          return rpItemText(res, d, x);
        })
        .join("\n");
      const lines = pos.doc.splitTextToSize(bk.text || "", cwT - 4),
        h = Math.max(7, 2.6 + lines.length * 4 + 1.2);
      if (pos.y + h > bottom) {
        pos.doc.addPage();
        rapportPdfKopf(pos, nr, a, b, res, false);
        pos.doc.setFont("helvetica", "normal");
        pos.doc.setFontSize(9);
      }
      rapportPdfZelle(pos, h);
      pos.doc.setFont("helvetica", "normal");
      pos.doc.setFontSize(9);
      pos.doc.text(dm(fromKey(d.day)) + String(fromKey(d.day).getFullYear()).slice(2), pos.x0[0] + 2, pos.y + 4.8);
      if (bk.r && pos.cwR) {
        const snt = !!d.rSent;
        pos.doc.setFont("helvetica", "bold");
        pos.doc.text("R", pos.xR + (snt ? 1.9 : pos.cwR / 2), pos.y + 4.8, { align: "center" });
        pos.doc.setFont("helvetica", "normal");
        if (snt) {
          pos.doc.setLineWidth(0.4);
          pos.doc.line(pos.xR + 3.5, pos.y + 3.6, pos.xR + 4.2, pos.y + 4.5);
          pos.doc.line(pos.xR + 4.2, pos.y + 4.5, pos.xR + 5.5, pos.y + 2.4);
          pos.doc.setLineWidth(0.15);
        }
      }
      lines.forEach(function (t, k) {
        pos.doc.text(t, pos.x0[1] + 2, pos.y + 4.8 + k * 4);
      });
      res.cols.forEach(function (e, k) {
        if (res.fehlt && res.fehlt[d.day + "|" + e]) {
          if (bi === 0) {
            pos.doc.setFontSize(7);
            pos.doc.text("fehlt", pos.xs[k] + pos.cwP / 2, pos.y + 4.8, { align: "center" });
            pos.doc.setFontSize(9);
          }
        } else if (bk.hours[e])
          pos.doc.text(hm(bk.hours[e]), pos.xs[k] + pos.cwP / 2, pos.y + 4.8, { align: "center" });
      });
      pos.doc.text(bk.sum ? hm(bk.sum) : "", pos.xg + pos.cwG / 2, pos.y + 4.8, { align: "center" });
      pos.y += h;
    });
  });
  if (pos.y + 8 > bottom) {
    pos.doc.addPage();
    rapportPdfKopf(pos, nr, a, b, res, false);
  }
  pos.doc.setFillColor(240, 240, 240);
  pos.doc.rect(pos.mx, pos.y, pos.tw, 8, "F");
  rapportPdfZelle(pos, 8);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.text("Gesamt", pos.x0[0] + 2, pos.y + 5.2);
  res.cols.forEach(function (e, k) {
    pos.doc.text(hm(res.tot[e]), pos.xs[k] + pos.cwP / 2, pos.y + 5.2, { align: "center" });
  });
  pos.doc.text(hm(res.sum), pos.xg + pos.cwG / 2, pos.y + 5.2, { align: "center" });
  if (res.ueb && res.ueb.seit != null) {
    pos.y += 8;
    if (pos.y + 8 > bottom) {
      pos.doc.addPage();
      rapportPdfKopf(pos, nr, a, b, res, false);
    }
    pos.doc.setFillColor(240, 240, 240);
    pos.doc.rect(pos.mx, pos.y, pos.tw, 8, "F");
    pos.doc.setLineWidth(0.15);
    pos.doc.rect(pos.mx, pos.y, pos.tw, 8);
    pos.doc.setFont("helvetica", "bold");
    pos.doc.text("Total seit Beginn (inkl. " + res.ueb.label + ")", pos.x0[0] + 2, pos.y + 5.2);
    pos.doc.text(hm(res.ueb.seit), pos.xg + pos.cwG / 2, pos.y + 5.2, { align: "center" });
  }
  const n = pos.doc.getNumberOfPages ? pos.doc.getNumberOfPages() : 1;
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(8);
  for (let p = 1; p <= n; p++) {
    if (pos.doc.setPage) pos.doc.setPage(p);
    pos.doc.text("Stunden inkl. Abzug der Reisezeit (Wochenrapport)", pos.mx, 204);
    pos.doc.text("Seite " + p + " / " + n, pos.mx + pos.tw, 204, { align: "right" });
  }
  return pos.doc;
}

function rapportPdfKopf(pos, nr, a, b, res, first) {
  pos.y = pos.top;
  if (first) {
    pos.doc.setFont("helvetica", "bold");
    pos.doc.setFontSize(15);
    pos.doc.text("Baustellenrapport" + (pos.firma ? " " + pos.firma : ""), pos.mx, pos.y + 5);
    pos.doc.setFont("helvetica", "normal");
    pos.doc.setFontSize(10);
    pos.doc.text("Baustelle: " + nr + (pos.info && pos.info.n ? "  " + pos.info.n : ""), pos.mx, pos.y + 11);
    pos.doc.text("Zeitraum: " + dmy(fromKey(a)) + " – " + dmy(fromKey(b)), pos.mx, pos.y + 16.5);
    pos.y += 21;
    if (pos.info && pos.info.f) {
      pos.doc.setFont("helvetica", "bold");
      pos.doc.setFontSize(9);
      pos.doc.text("Farbtöne und Hersteller", pos.mx, pos.y + 1);
      pos.doc.setFont("helvetica", "normal");
      const fl = pos.doc.splitTextToSize(String(pos.info.f), pos.tw);
      fl.slice(0, 12).forEach(function (t, k) {
        pos.doc.text(t, pos.mx, pos.y + 5.5 + k * 4);
      });
      pos.y += 7 + Math.min(fl.length, 12) * 4;
    }
    if (res.ueb) {
      pos.doc.setFont("helvetica", "bold");
      pos.doc.setFontSize(9);
      pos.doc.text(res.ueb.label + ": " + hm(res.ueb.min) + " Std.Min", pos.mx, pos.y + 1);
      pos.doc.setFont("helvetica", "normal");
      const ul = pos.doc.splitTextToSize(
        res.ueb.wer
          .map(function (x) {
            return x.n + " " + hm(x.m);
          })
          .join(" · "),
        pos.tw
      );
      ul.slice(0, 4).forEach(function (t, k) {
        pos.doc.text(t, pos.mx, pos.y + 5.5 + k * 4);
      });
      pos.y += 7 + Math.min(ul.length, 4) * 4;
    }
  }
  const nms = res.cols.map(function (e) {
    const t = String(rpName(res, e));
    return t.length > 26 ? t.slice(0, 25) + "." : t;
  });
  const hh = Math.min(
    48,
    Math.max(
      18,
      nms.reduce(function (m, t) {
        return Math.max(m, t.length);
      }, 0) *
        1.75 +
        5
    )
  );
  pos.doc.setFillColor(230, 230, 230);
  pos.doc.setLineWidth(0.15);
  pos.doc.rect(pos.mx, pos.y, pos.tw, hh, "F");
  pos.doc.rect(pos.mx, pos.y, pos.tw, hh);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(8.5);
  pos.doc.text("Datum", pos.x0[0] + 2, pos.y + hh - 2.6);
  pos.doc.text("Art der ausgeführten Arbeiten", pos.x0[1] + 2, pos.y + hh - 2.6);
  if (pos.cwR) {
    pos.doc.text("R", pos.xR + pos.cwR / 2, pos.y + hh - 2.6, { align: "center" });
    pos.doc.line(pos.xR, pos.y, pos.xR, pos.y + hh);
  }
  nms.forEach(function (t, k) {
    pos.doc.text(t, pos.xs[k] + pos.cwP / 2 + 1.5, pos.y + hh - 2, { angle: 90 });
    pos.doc.line(pos.xs[k], pos.y, pos.xs[k], pos.y + hh);
  });
  pos.doc.text("Gesamt", pos.xg + pos.cwG / 2 + 1.5, pos.y + hh - 2, { angle: 90 });
  pos.doc.line(pos.x0[1], pos.y, pos.x0[1], pos.y + hh);
  pos.doc.line(pos.x0[2], pos.y, pos.x0[2], pos.y + hh);
  pos.doc.line(pos.xg, pos.y, pos.xg, pos.y + hh);
  pos.y += hh;
}

function rapportPdfZelle(pos, h, vals) {
  pos.doc.setLineWidth(0.15);
  pos.doc.rect(pos.mx, pos.y, pos.tw, h);
  pos.doc.line(pos.x0[1], pos.y, pos.x0[1], pos.y + h);
  pos.doc.line(pos.x0[2], pos.y, pos.x0[2], pos.y + h);
  if (pos.cwR) pos.doc.line(pos.xR, pos.y, pos.xR, pos.y + h);
  pos.xs.forEach(function (x) {
    pos.doc.line(x, pos.y, x, pos.y + h);
  });
  pos.doc.line(pos.xg, pos.y, pos.xg, pos.y + h);
}
function closeRapport() {
  const o = $("rapport");
  if (o) o.remove();
}
async function openRapport(nr, a, b, wochen) {
  const ctx = {};
  closeRapport();
  const msg = el("div", { "class": "status", role: "status", text: "Einen Moment …" }),
    body = el("div", { "class": "slist", role: "list" });
  body.style.maxHeight = "58vh";
  body.hidden = true;
  const pdf = el("button", { type: "button", "class": "btn primary", text: "Rapport als PDF" }),
    close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const ubx = el("div", { "class": "editbox", hidden: "" });
  let info = siteByNr(nr);
  ctx.res = null;
  let rFotos = [];
  ctx.rFotosOk = false;
  ctx.rFehlt = 0;
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Rapport " + nr }),
    el("p", { text: ((info && info.n) || "") + " · " + dmy(fromKey(a)) + " – " + dmy(fromKey(b)) }),
    info && info.f
      ? el("div", { "class": "editbox" }, [
          el("div", { "class": "lbl", text: "Farbtöne und Hersteller" }),
          el("div", { style: "white-space:pre-wrap;line-height:1.5", text: info.f })
        ])
      : el("span"),
    ubx,
    msg,
    body,
    el("div", { "class": "actions" }, [pdf, close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "rapport", role: "dialog", "aria-modal": "true", "aria-label": "Rapport " + nr },
    [sheet]
  );
  close.addEventListener("click", closeRapport);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeRapport();
  });
  pdf.addEventListener("click", function () {
    return rapportPdf(nr, a, b, ctx, msg, info, rFotos);
  });
  document.body.appendChild(ov);
  try {
    const r = await sb.rpc("firma_reports", { p_von: a, p_bis: b });
    if (r.error) {
      msg.textContent = rpMsg(r.error);
      msg.className = "status bad";
      return;
    }
    ctx.res = rpBuild(nr, a, b, wochen, r.data || [], await stPull(a, b));
    msg.textContent = "";
    const UR = await uebRapport(nr, b);
    ctx.res.ueb = UR && UR.label ? UR : null;
    if (ctx.res.ueb) {
      ubx.hidden = false;
      ubx.appendChild(el("div", {}, [el("b", { text: ctx.res.ueb.label + ": " + hm(ctx.res.ueb.min) + " Std.Min" })]));
      ubx.appendChild(
        el("div", {
          "class": "status",
          text: ctx.res.ueb.wer
            .map(function (x) {
              return x.n + " " + hm(x.m);
            })
            .join(" · ")
        })
      );
      if (ctx.res.ueb.seit != null)
        ubx.appendChild(el("div", {}, [el("b", { text: "Total seit Beginn: " + hm(ctx.res.ueb.seit) + " Std.Min" })]));
    }
    if (UR && UR.fehler) {
      msg.textContent = UR.fehler;
      msg.className = "status bad";
    }
    try {
      /* verschickte Regie-Rapporte: Haken beim R (Woche des Regie-Rapports) */
      const rl = await sb.rpc("regie_list", { p_site: nr });
      if (!rl.error && Array.isArray(rl.data)) {
        const mons = [];
        rl.data.forEach(function (x) {
          const dd = rgNorm(x.data);
          if ((dd.sent || rgSentGet(nr, x.nr)) && dd.montag) mons.push(dd.montag);
        });
        ctx.res.rows.forEach(function (d) {
          d.rSent = mons.some(function (m) {
            return d.day >= m && d.day <= key(addDays(fromKey(m), 6));
          });
        });
      }
    } catch (e) {
      logFehler("08_rapporte_regie pdf click", e);
    }
    (function () {
      return rapportFotos(nr, a, b, ctx, rFotos);
    })();
    body.hidden = !ctx.res.rows.length;
    if (!ctx.res.rows.length) {
      msg.textContent = "Für diese Baustelle gibt es im Zeitraum keine Stunden und keine Rapporte.";
      return;
    }
    ctx.res.rows.forEach(function (d) {
      return rapportTag(ctx, body, d);
    });
    body.appendChild(
      el("div", { "class": "srow", role: "listitem" }, [
        el("div", { "class": "t" }, [el("b", { text: "Gesamt" })]),
        el("div", { "class": "h", text: hm(ctx.res.sum) })
      ])
    );
    if (ctx.res.ueb && ctx.res.ueb.seit != null)
      body.appendChild(
        el("div", { "class": "srow", role: "listitem" }, [
          el("div", { "class": "t" }, [el("b", { text: "Total seit Beginn" })]),
          el("div", { "class": "h", text: hm(ctx.res.ueb.seit) })
        ])
      );
  } catch (e) {
    msg.textContent = rpMsg(e);
    msg.className = "status bad";
  }
}

/* Baustellenrapport als PDF */
async function rapportPdf(nr, a, b, ctx, msg, info, rFotos) {
  if (!ctx.res) return;
  if (!ctx.rFotosOk && navigator.onLine) {
    msg.textContent = "Die Fotos werden noch geladen. Bitte kurz warten und nochmals tippen.";
    msg.className = "status warn";
    return;
  }
  let doc = null,
    fw = fotoHinweis({ fehlt: ctx.rFehlt });
  try {
    doc = buildRapportPdf(nr, a, b, ctx.res);
  } catch (e) {
    logFehler("Baustellenrapport: PDF", e);
  }
  if (doc && rFotos.length) {
    try {
      fotoPdf(
        doc,
        rFotos,
        "Rapport " + nr + " · " + ((info && info.n) || "") + " · " + dmy(fromKey(a)) + " – " + dmy(fromKey(b))
      );
    } catch (e) {
      logFehler("Baustellenrapport: Fotos ins PDF", e);
      fw = "Die Fotos konnten nicht ins PDF übernommen werden.";
    }
  }
  if (!doc) {
    msg.textContent = "Das PDF konnte nicht erstellt werden.";
    msg.className = "status bad";
    return;
  }
  if (fw) {
    msg.textContent = fw;
    msg.className = "status bad";
  }
  if (isDemo()) {
    demoPdf(doc, "Baustellenrapport");
    return;
  }
  let fn = "Baustellenrapport_" + nr + "_" + a + "_" + b + ".pdf",
    blob = doc.output("blob"),
    file = null;
  try {
    file = new File([blob], fn, { type: "application/pdf" });
  } catch (e) {
    logFehler("08_rapporte_regie pdf click", e);
  }
  if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try {
      await navigator.share({ files: [file], title: fn.replace(/\.pdf$/, "") });
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  showFallback(blob, doc, fn, file, "Baustellenrapport");
}

/* Fotos aus den Wochenrapporten im gewählten Zeitraum */
async function rapportFotos(nr, a, b, ctx, rFotos) {
  try {
    const fl = await sb.rpc("foto_list_site", { p_kind: "rapport", p_site: nr });
    if (!fl.error && Array.isArray(fl.data)) {
      for (let q = 0; q < fl.data.length; q++) {
        const x = fl.data[q],
          pr = String(x.ref).split("|");
        if (pr[2] < a || pr[2] > b) continue;
        try {
          const g = await fotoHole(x.id);
          if (g.error) throw g.error;
          if (g.data && g.data[0])
            rFotos.push({
              day: pr[2],
              data: g.data[0].data,
              w: g.data[0].w,
              h: g.data[0].h,
              created: null,
              note:
                dmy(fromKey(pr[2])) +
                " · " +
                (ctx.res.people && ctx.res.people[pr[0]] ? ctx.res.people[pr[0]] : pr[0]) +
                (x.note ? " · " + x.note : "")
            });
        } catch (e) {
          ctx.rFehlt++;
          logFehler("Baustellenrapport: Foto laden", e);
        }
      }
      rFotos.sort(function (p1, p2) {
        return p1.day < p2.day ? -1 : p1.day > p2.day ? 1 : 0;
      });
    } else if (fl.error) {
      ctx.rFehlt = -1;
      logFehler("Baustellenrapport: foto_list_site", fl.error);
    }
  } catch (e) {
    ctx.rFehlt = -1;
    logFehler("Baustellenrapport: Fotos", e);
  }
  ctx.rFotosOk = true;
}

/* Ein Tag mit Stunden pro Person */
function rapportTag(ctx, body, d) {
  const t = el("div", { "class": "t" });
  t.appendChild(el("b", { text: dmy(fromKey(d.day)) }));
  const tx = rpTextOf(ctx.res, d);
  t.appendChild(
    tx ? el("div", { style: "white-space:pre-wrap", text: tx }) : el("small", { text: "Kein Rapporttext geschrieben" })
  );
  const sub = el("div", { "class": "sub" });
  ctx.res.cols.forEach(function (e) {
    if (d.hours[e] && !(ctx.res.fehlt && ctx.res.fehlt[d.day + "|" + e]))
      sub.appendChild(
        el("div", {}, [
          el("span", { text: rpName(ctx.res, e) + (d.rset && d.rset[e] ? " (R)" : "") }),
          el("b", { text: hm(d.hours[e]) })
        ])
      );
    else if (ctx.res.fehlt && ctx.res.fehlt[d.day + "|" + e])
      sub.appendChild(
        el("div", {}, [
          el("span", { text: rpName(ctx.res, e) }),
          el("b", { style: "color:#9b1c1c", text: "Feierabend fehlt" })
        ])
      );
  });
  t.appendChild(sub);
  body.appendChild(el("div", { "class": "srow", role: "listitem" }, [t, el("div", { "class": "h", text: hm(d.sum) })]));
}

/* ---------- Farbtöne und Hersteller (Mitarbeiter lesen, Administratoren schreiben bei der Baustelle) ---------- */
function closeColors() {
  const o = $("colors");
  if (o) o.remove();
}
/* Farbtöne & Hersteller aller Baustellen als PDF (nur Baustellen mit Eintrag, aufsteigend nach Nummer) */
function buildColorsPdf() {
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  const sites = sitesList().filter(function (x) {
    return String(x.f || "").trim();
  });
  sites.sort(function (p, q) {
    return String(p.nr).localeCompare(String(q.nr), "de", { numeric: true });
  });
  if (!sites.length) return { empty: true };
  const doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  let mx = 16,
    W = 178,
    top = 24,
    bottom = 280,
    LH = 5,
    y = top;
  function head() {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("Farbtöne & Hersteller", mx, 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.text("Stand " + dmy(new Date()) + "  ·  " + sites.length + " Baustellen", mx + W, 16, { align: "right" });
    doc.setLineWidth(0.3);
    doc.line(mx, 19, mx + W, 19);
  }
  head();
  sites.forEach(function (s) {
    const lines = [];
    String(s.f)
      .replace(/\r/g, "")
      .split("\n")
      .forEach(function (ln) {
        ln = ln.replace(/\s+$/, "");
        if (!ln) {
          lines.push("");
          return;
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(10);
        doc.splitTextToSize(ln, W - 4).forEach(function (p) {
          lines.push(p);
        });
      });
    while (lines.length && !lines[lines.length - 1]) lines.pop();
    let h0 = 7 + (s.n2 ? 4.5 : 0),
      i = 0;
    if (y + h0 + 3 * LH > bottom) {
      doc.addPage();
      head();
      y = top;
    }
    function title(cont) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11.5);
      doc.text(String(s.nr) + "   " + (s.n || "") + (cont ? "  (Fortsetzung)" : ""), mx, y + 4.5);
      y += 7;
      if (s.n2 && !cont) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9);
        doc.text(String(s.n2), mx, y + 3);
        y += 4.5;
      }
    }
    title(false);
    while (i < lines.length) {
      if (y + LH > bottom) {
        doc.addPage();
        head();
        y = top;
        title(true);
      }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      if (lines[i]) doc.text(lines[i], mx + 3, y + 3.6);
      y += LH;
      i++;
    }
    y += 2;
    doc.setLineWidth(0.15);
    doc.line(mx, y, mx + W, y);
    y += 5;
  });
  const n = doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    doc.setPage(p);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text("Bader Design  ·  Farbtöne & Hersteller", mx, 289);
    doc.text("Seite " + p + " / " + n, mx + W, 289, { align: "right" });
  }
  return doc;
}
function openColors(pre) {
  pre = pre && pre.nr ? pre : {};
  closeColors();
  closeMenu();
  closeSites();
  closeMembers();
  if (!pre.nr) closeBilanz();
  closeReport();
  hideSug();
  const q = el("input", {
    type: "text",
    placeholder: "Baustelle suchen (Nummer oder Name)",
    autocomplete: "off",
    "aria-label": "Baustelle suchen"
  });
  const list = el("div", { "class": "slist pick", role: "list" }),
    card = el("div", { "class": "editbox" }),
    close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  let sel = null;
  function show(x) {
    sel = x;
    card.textContent = "";
    card.hidden = !x;
    if (!x) return;
    const t = el("div", {}, [el("b", { text: x.nr + " " }), document.createTextNode(x.n || "")]);
    card.appendChild(t);
    if (x.n2) card.appendChild(el("div", { "class": "status", text: x.n2 }));
    card.appendChild(el("div", { "class": "lbl", text: "Farbtöne und Hersteller" }));
    card.appendChild(
      x.f
        ? el("div", { style: "white-space:pre-wrap;line-height:1.55", text: x.f })
        : el("div", {
            "class": "status",
            text: "Noch nichts hinterlegt. Das trägt der Administrator bei der Baustelle ein."
          })
    );
    if (sharedOn() && user) {
      card.appendChild(el("div", { "class": "lbl", text: "Offerte (ohne Preise)" }));
      const ob = el("button", { type: "button", "class": "btn", text: "Offerte ansehen" });
      ob.addEventListener("click", function () {
        openOfferte(x.nr, x.n || "");
      });
      card.appendChild(el("div", { "class": "actions" }, [ob]));
    }
  }
  function draw() {
    const items = sitesFind(q.value, 40);
    list.textContent = "";
    list.scrollTop = 0;
    const one = q.value.trim() && items.length === 1;
    list.hidden = !items.length || !!(sel && one && items[0].nr === sel.nr);
    fitBox(q, list);
    items.forEach(function (x) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: x.nr }));
      t.appendChild(document.createTextNode(x.n || ""));
      list.appendChild(
        tapRow(t, function () {
          q.value = x.nr + " " + (x.n || "");
          show(x);
          list.hidden = true;
          fitBox(q, list);
        })
      );
    });
    arrows(list);
    if (one && !sel) show(items[0]);
    else if (!q.value.trim()) show(null);
  }
  q.addEventListener("input", function () {
    sel = null;
    draw();
  });
  q.addEventListener("focus", function () {
    list._f = 0;
    if (!sel) draw();
  });
  close.addEventListener("click", closeColors);
  const pr = el("button", { type: "button", "class": "btn", text: "Alle ausdrucken (PDF)" }),
    prMsg = el("div", { "class": "status", role: "status" });
  pr.addEventListener("click", async function () {
    pr.disabled = true;
    prMsg.textContent = "Liste wird erstellt …";
    prMsg.className = "status";
    try {
      if (user && navigator.onLine) {
        try {
          await pullSites();
        } catch (e) {
          logFehler("08_rapporte_regie pr click", e);
        }
      }
      const d = buildColorsPdf();
      if (!d) {
        prMsg.textContent = "Die PDF-Bibliothek ist nicht geladen. Bitte Internet prüfen und nochmals versuchen.";
        prMsg.className = "status bad";
      } else if (d.empty) {
        prMsg.textContent = "Es ist noch bei keiner Baustelle etwas hinterlegt.";
        prMsg.className = "status warn";
      } else {
        prMsg.textContent = "";
        const t = new Date();
        await sharePdf(
          d,
          "Farbtoene_Hersteller_" + t.getFullYear() + "-" + pad(t.getMonth() + 1) + "-" + pad(t.getDate()) + ".pdf",
          "Farbtöne & Hersteller"
        );
      }
    } catch (e) {
      prMsg.textContent = "Das PDF konnte nicht erstellt werden.";
      prMsg.className = "status bad";
    }
    pr.disabled = false;
  });
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Baustellen-Info" }),
    el("p", { text: "Suche die Baustelle. Darunter stehen die Farbtöne, die Hersteller und die Offerte ohne Preise." }),
    q,
    list,
    card,
    el("div", { "class": "actions" }, [pr, close]),
    prMsg
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "colors", role: "dialog", "aria-modal": "true", "aria-label": "Baustellen-Info" },
    [sheet]
  );
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeColors();
  });
  document.body.appendChild(ov);
  card.hidden = true;
  const pre0 = pre.nr ? siteByNr(pre.nr) : null;
  if (pre0) {
    q.value = pre0.nr + " " + (pre0.n || "");
    show(pre0);
    list.hidden = true;
  } else q.focus();
  if (user)
    pullSites().then(function () {
      if ($("colors") && !sel) draw();
      else if ($("colors") && sel && pre.nr) {
        const n0 = siteByNr(pre.nr);
        if (n0) show(n0);
      }
    });
}

/* ---------- Regie-Rapport (Taglohn-Rapport nach Vorlage, pro Baustelle fortlaufend nummeriert) ---------- */
var RG_ROWS = [
  "Polier / Meister",
  "Vorarbeiter: ",
  "Kundenmaler",
  "Maler: ",
  "Verputzer / Grundeur",
  "Hilfsarbeiter",
  "Maler: ",
  "Maler: ",
  "Lehrling    Lehrjahr",
  "",
  ""
];
var RG_MAT = 8,
  RG_DAYS = ["Mo", "Di", "Mi", "Do", "Fr"];
function rgBlank() {
  return {
    sent: "",
    rnr: "",
    datum: "",
    auftraggeber: "",
    baustelle: "",
    montag: "",
    arbeiten: "",
    transporte: "",
    total: "",
    rows: RG_ROWS.map(function (l) {
      return { l: l, h: ["", "", "", "", ""] };
    }),
    mat: [{ b: "Kleinmaterial", e: "", t: "" }]
  };
}
/* ---------- Unterschrift mit dem Finger (Vollbild, Handy quer halten) ---------- */
function sigPad(done) {
  const pad = { fit: fit };
  pad.strokes = [];
  pad.cur = null;
  pad.rot = false;
  pad.ref = null;
  pad.K = 1;
  pad.OX = 0;
  pad.OY = 0;
  let old = $("sigpad");
  if (old) old.remove();
  pad.cv = el("canvas", { style: "display:block;touch-action:none;background:#fff;width:100%;height:100%" });
  pad.ctx = pad.cv.getContext("2d");
  pad.hint = el("div", {
    style:
      "position:absolute;left:0;right:0;top:50%;transform:translateY(-50%);text-align:center;color:#9a9aa5;" +
      "font-size:1.1rem;pointer-events:none",
    text: "Hier mit dem Finger unterschreiben"
  });
  const title = el("div", {
    style: "font-weight:700;font-size:1rem;padding:8px 14px",
    text: "Unterschrift – für mehr Platz das Handy quer halten"
  });
  const area = el(
    "div",
    {
      style:
        "position:relative;flex:1;border:2px dashed #b9bcc8;margin:0 " +
        "12px;border-radius:12px;overflow:hidden;background:#fff"
    },
    [pad.cv, pad.hint]
  );
  const bClear = el("button", { type: "button", "class": "btn", text: "Löschen" }),
    bRot = el("button", { type: "button", "class": "btn", text: "↻ Quer drehen" }),
    bCancel = el("button", { type: "button", "class": "btn", text: "Abbrechen" }),
    bOk = el("button", { type: "button", "class": "btn primary", text: "Fertig" });
  const bar = el("div", { "class": "actions", style: "padding:10px 12px;margin:0" }, [bOk, bClear, bRot, bCancel]);
  pad.wrap = el(
    "div",
    {
      style:
        "position:fixed;inset:0;z-index:200;background:#fff;color:#14213d;display:flex;" +
        "flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)"
    },
    [title, area, bar]
  );
  pad.wrap.id = "sigpad";
  pad.wrap.setAttribute("role", "dialog");
  pad.wrap.setAttribute("aria-modal", "true");
  pad.wrap.setAttribute("aria-label", "Unterschrift");
  function fit() {
    const land = window.innerWidth > window.innerHeight;
    bRot.hidden = land && !pad.rot;
    if (pad.rot) {
      pad.wrap.style.cssText =
        "position:fixed;top:0;left:100vw;width:100vh;height:100vw;transform-origin:0 " +
        "0;transform:rotate(90deg);z-index:200;background:#fff;color:#14213d;display:flex;flex-direction:column";
    } else
      pad.wrap.style.cssText =
        "position:fixed;inset:0;z-index:200;background:#fff;color:#14213d;display:flex;" +
        "flex-direction:column;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)";
    const r = area.getBoundingClientRect(),
      w = pad.rot ? r.height : r.width,
      h = pad.rot ? r.width : r.height,
      dpr = window.devicePixelRatio || 1;
    pad.cv._w = Math.max(50, w);
    pad.cv._h = Math.max(50, h);
    pad.cv.width = Math.round(pad.cv._w * dpr);
    pad.cv.height = Math.round(pad.cv._h * dpr);
    if (pad.ref) {
      pad.K = Math.min(pad.cv._w / pad.ref.w, pad.cv._h / pad.ref.h);
      pad.OX = (pad.cv._w - pad.ref.w * pad.K) / 2;
      pad.OY = (pad.cv._h - pad.ref.h * pad.K) / 2;
    } else {
      pad.K = 1;
      pad.OX = 0;
      pad.OY = 0;
    }
    sigPadRedraw(pad);
  }

  pad.cv.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    try {
      pad.cv.setPointerCapture(e.pointerId);
    } catch (x) {
      /* Zeiger schon losgelassen: die Unterschrift geht auch ohne Erfassung */
    }
    pad.cur = [sigPadPt(pad, e)];
    pad.strokes.push(pad.cur);
    sigPadRedraw(pad);
  });
  pad.cv.addEventListener("pointermove", function (e) {
    if (!pad.cur) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    (evs.length ? evs : [e]).forEach(function (q) {
      pad.cur.push(sigPadPt(pad, q));
    });
    sigPadRedraw(pad);
  });

  pad.cv.addEventListener("pointerup", sigPadUp.bind(null, pad));
  pad.cv.addEventListener("pointercancel", sigPadUp.bind(null, pad));
  bClear.addEventListener("click", function () {
    pad.strokes = [];
    pad.ref = null;
    pad.fit();
  });
  bRot.addEventListener("click", function () {
    pad.rot = !pad.rot;
    pad.fit();
  });

  bCancel.addEventListener("click", sigPadShut.bind(null, pad));
  bOk.addEventListener("click", function () {
    return sigPadUebernehmen(done, pad);
  });
  window.addEventListener("resize", pad.fit);
  window.addEventListener("orientationchange", function () {
    setTimeout(pad.fit, 250);
  });
  document.body.appendChild(pad.wrap);
  pad.fit();
  setTimeout(pad.fit, 300);
}

/* Unterschrift übernehmen: zuschneiden, drehen, zurückgeben */
function sigPadUebernehmen(done, pad) {
  if (!pad.strokes.length) {
    pad.hint.textContent = "Bitte zuerst unterschreiben.";
    pad.hint.hidden = false;
    pad.hint.style.color = "#b00020";
    return;
  }
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  pad.strokes.forEach(function (st) {
    st.forEach(function (q) {
      x0 = Math.min(x0, q[0]);
      y0 = Math.min(y0, q[1]);
      x1 = Math.max(x1, q[0]);
      y1 = Math.max(y1, q[1]);
    });
  });
  const pw = x1 - x0,
    ph = y1 - y0,
    m = 8,
    sc = Math.min(1, 560 / Math.max(10, pw + 2 * m)),
    W = Math.max(20, Math.round((pw + 2 * m) * sc)),
    H = Math.max(20, Math.round((ph + 2 * m) * sc));
  let out = null;
  for (let k = 0; k < 4; k++) {
    var f = Math.pow(0.8, k),
      ow = Math.max(20, Math.round(W * f)),
      oh = Math.max(20, Math.round(H * f)),
      c2 = document.createElement("canvas");
    c2.width = ow;
    c2.height = oh;
    var g = c2.getContext("2d");
    g.lineCap = "round";
    g.lineJoin = "round";
    g.strokeStyle = "#14213d";
    g.lineWidth = Math.max(2, 7 * sc * f);
    pad.strokes.forEach(function (st) {
      g.beginPath();
      st.forEach(function (q, i) {
        const x = (q[0] - x0 + m) * sc * f,
          y = (q[1] - y0 + m) * sc * f;
        if (i) g.lineTo(x, y);
        else {
          g.moveTo(x, y);
          g.lineTo(x + 0.01, y + 0.01);
        }
      });
      g.stroke();
    });
    const url = c2.toDataURL("image/png");
    if (url.length < 30000) {
      out = { img: url, w: ow, h: oh };
      break;
    }
  }
  if (!out) {
    pad.hint.textContent = "Die Unterschrift ist zu gross. Bitte einfacher und kleiner unterschreiben.";
    pad.hint.hidden = false;
    pad.hint.style.color = "#b00020";
    return;
  }
  sigPadShut(pad);
  done(out);
}

function sigPadRedraw(pad) {
  const dpr = pad.cv.width / pad.cv._w;
  pad.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  pad.ctx.clearRect(0, 0, pad.cv._w, pad.cv._h);
  pad.ctx.lineCap = "round";
  pad.ctx.lineJoin = "round";
  pad.ctx.strokeStyle = "#14213d";
  pad.ctx.lineWidth = Math.max(2, 4.5 * pad.K);
  pad.strokes.forEach(function (st) {
    pad.ctx.beginPath();
    st.forEach(function (q, i) {
      const x = pad.OX + q[0] * pad.K,
        y = pad.OY + q[1] * pad.K;
      if (i) pad.ctx.lineTo(x, y);
      else {
        pad.ctx.moveTo(x, y);
        pad.ctx.lineTo(x + 0.01, y + 0.01);
      }
    });
    pad.ctx.stroke();
  });
  pad.hint.hidden = !!pad.strokes.length;
}

function sigPadPt(pad, e) {
  let r = pad.cv.getBoundingClientRect(),
    x,
    y;
  if (pad.rot) {
    x = e.clientY - r.top;
    y = r.right - e.clientX;
  } else {
    x = e.clientX - r.left;
    y = e.clientY - r.top;
  }
  x = Math.min(pad.cv._w, Math.max(0, x));
  y = Math.min(pad.cv._h, Math.max(0, y));
  if (!pad.ref) {
    pad.ref = { w: pad.cv._w, h: pad.cv._h };
    pad.K = 1;
    pad.OX = 0;
    pad.OY = 0;
  }
  return [(x - pad.OX) / pad.K, (y - pad.OY) / pad.K];
}

function sigPadUp(pad) {
  pad.cur = null;
}

function sigPadShut(pad) {
  window.removeEventListener("resize", pad.fit);
  window.removeEventListener("orientationchange", pad.fit);
  pad.wrap.remove();
}
function sigNorm(o) {
  const r = { m: null, v: null };
  o = o || {};
  ["m", "v"].forEach(function (k) {
    const g = o[k];
    if (
      g &&
      typeof g === "object" &&
      typeof g.img === "string" &&
      /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(g.img) &&
      g.img.length < 40000
    )
      r[k] = {
        img: g.img,
        name: String(g.name || "").slice(0, 80),
        ts: String(g.ts || "").slice(0, 40),
        w: +g.w || 0,
        h: +g.h || 0
      };
  });
  return r;
}
function renderSig() {
  const box = $("sigBox");
  if (!box) return;
  box.textContent = "";
  const sg = (state.sig = sigNorm(state.sig));
  [
    ["m", "Mitarbeiter"],
    ["v", "Vorgesetzter"]
  ].forEach(function (p) {
    const k = p[0],
      g = sg[k],
      t = el("div", { "class": "sigt" + (g ? " done" : "") });
    t.appendChild(el("small", { text: p[1] }));
    if (g) {
      t.appendChild(el("img", { src: g.img, alt: "Unterschrift" }));
      t.appendChild(el("small", { text: (g.name ? g.name + " · " : "") + g.ts }));
      const x = el("button", {
        type: "button",
        "class": "btn",
        text: "Löschen",
        style: "height:30px;padding:0 10px;font-size:.8rem"
      });
      x.addEventListener("click", function (e) {
        e.stopPropagation();
        state.sig[k] = null;
        persist();
        renderSig();
      });
      t.appendChild(x);
    } else {
      t.appendChild(el("span", { text: "Tippen" }));
      t.addEventListener("click", function () {
        sigPad(function (out) {
          const d = new Date();
          state.sig[k] = {
            img: out.img,
            w: out.w,
            h: out.h,
            name: k === "m" ? (state.name || "").trim() : "",
            ts: dmy(d) + ", " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + " Uhr"
          };
          persist();
          renderSig();
        });
      });
    }
    box.appendChild(t);
  });
}
function rgNorm(d) {
  const b = rgBlank();
  d = d || {};
  ["sent", "rnr", "datum", "auftraggeber", "baustelle", "montag", "arbeiten", "transporte", "total"].forEach(
    function (k) {
      if (typeof d[k] === "string") b[k] = d[k];
    }
  );
  if (Array.isArray(d.rows))
    b.rows = RG_ROWS.map(function (l, i) {
      const r = d.rows[i] || {};
      const h = Array.isArray(r.h) ? r.h : [];
      return {
        l: typeof r.l === "string" ? r.l : l,
        h: [0, 1, 2, 3, 4].map(function (k) {
          return String(h[k] == null ? "" : h[k]);
        })
      };
    });
  ["sig", "sigU"].forEach(function (k) {
    const g = d[k];
    if (
      g &&
      typeof g === "object" &&
      typeof g.img === "string" &&
      /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(g.img) &&
      g.img.length < 40000
    )
      b[k] = {
        img: g.img,
        name: String(g.name || "").slice(0, 80),
        ts: String(g.ts || "").slice(0, 40),
        w: +g.w || 0,
        h: +g.h || 0
      };
  });
  if (Array.isArray(d.mat))
    b.mat = d.mat.slice(0, RG_MAT).map(function (m) {
      m = m || {};
      return { b: String(m.b || ""), e: String(m.e || ""), t: String(m.t || "") };
    });
  return b;
}
function rgSentKey(site, nr) {
  return "wr2:rsent:" + site + "|" + nr;
}
function rgSentGet(site, nr) {
  return nr ? lsGet(rgSentKey(site, nr)) || "" : "";
}
function rgSentSet(site, nr, on) {
  if (!nr) return;
  if (on) lsSet(rgSentKey(site, nr), dm(new Date()) + pad(new Date().getFullYear() % 100));
  else lsDel(rgSentKey(site, nr));
}
function rgSum(h) {
  let s = 0;
  h.forEach(function (x) {
    s += num(x);
  });
  return s;
}
function rgFmt(v) {
  return v ? (Math.round(v * 100) / 100).toFixed(2) : "";
}
function rgDayHead(montag) {
  /* "5.10" ... aus dem Montag */
  const m = montag ? fromKey(montag) : null;
  return [0, 1, 2, 3, 4].map(function (i) {
    if (!m || isNaN(m)) return "";
    const d = addDays(m, i);
    return d.getDate() + "." + (d.getMonth() + 1);
  });
}
function buildRegiePdf(nr, d) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  pos.doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  const mx = 15,
    f = 0.256,
    cw = [178, 48, 60, 60, 60, 60, 60, 58, 58, 60].map(function (v) {
      return v * f;
    });
  let tw = cw.reduce(function (a, b) {
    return a + b;
  }, 0);
  pos.rh = 4.9;
  pos.y = 14;
  pos.top = 14;
  pos.bottom = 284;
  pos.cx = [mx];
  cw.forEach(function (w, i) {
    pos.cx.push(pos.cx[i] + w);
  });

  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(17);
  pos.doc.text("Taglohn-Rapport", 105, pos.y + 12, { align: "center" });
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9);
  pos.doc.text("Nr." + (String(d.rnr || "").trim() || nr), 196, pos.y + 7, { align: "right" });
  pos.doc.setFontSize(9);
  pos.y += 20;
  pos.doc.text("Datum:", 78, pos.y);
  pos.doc.text(String(d.datum || ""), 100, pos.y);
  pos.doc.text("Auftraggeber:", 78, pos.y + 4.2);
  pos.doc.text(String(d.auftraggeber || ""), 100, pos.y + 4.2);
  pos.doc.text("Baustelle:", 78, pos.y + 8.4);
  pos.doc.text(String(d.baustelle || ""), 100, pos.y + 8.4);
  pos.y += 20;
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(9);
  pos.doc.text("Ausgeführte Arbeiten:", mx, pos.y);
  pos.doc.setLineWidth(0.6);
  pos.doc.line(mx, pos.y + 2, mx + tw, pos.y + 2);
  pos.y += 6.5;
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9);
  const fs = 9,
    lh = 4.1,
    lines = [];
  pos.doc.setFontSize(fs);
  String(d.arbeiten || "")
    .split(/\n/)
    .forEach(function (p) {
      pos.doc.splitTextToSize(p || " ", tw).forEach(function (l) {
        lines.push(l);
      });
    });
  lines.forEach(function (l) {
    if (pos.y + 4 > pos.bottom) {
      pos.doc.addPage();
      pos.y = pos.top + 4;
    }
    pos.doc.text(l, mx, pos.y);
    pos.y += lh;
  });
  pos.y = Math.max(pos.y + 3, 104);
  regiePdfChk(pos, pos.rh * 25);
  const dh = rgDayHead(d.montag);
  regiePdfCell(pos, 0, 0, "");
  regiePdfCell(pos, 1, 1, "");
  regiePdfTabellen(d, pos, dh);
  regiePdfChk(pos, d.sig || d.sigU ? 40 : 28);
  pos.y += 9;
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9);
  pos.doc.text("Für die Unternehmung:", mx, pos.y);
  pos.doc.text("Der Auftraggeber:", 105, pos.y);
  [
    [d.sigU, mx],
    [d.sig, 105]
  ].forEach(function (z) {
    const g = z[0];
    if (g && g.img) {
      try {
        let sw = 40,
          sh = g.w ? (sw * g.h) / g.w : 12;
        if (sh > 15) {
          sh = 15;
          sw = g.w ? (sh * g.w) / g.h : 40;
        }
        pos.doc.addImage(g.img, "PNG", z[1], pos.y + 1.5, sw, sh);
        pos.doc.setFontSize(7.5);
        pos.doc.text(String(g.name || "") + (g.ts ? " · " + g.ts : ""), z[1], pos.y + 19.5);
        pos.doc.setFontSize(9);
      } catch (e) {
        logFehler("08_rapporte_regie cell", e);
      }
    }
  });
  pos.y += 10;
  pos.doc.setFillColor(222, 224, 232);
  pos.doc.rect(pos.cx[7] - 1, pos.y, pos.cx[10] - pos.cx[7] + 1, 5.2, "F");
  pos.doc.setFont("helvetica", "bold");
  pos.doc.text("Total", pos.cx[7] + 0.5, pos.y + 3.8);
  if (d.total) {
    pos.doc.setFont("helvetica", "normal");
    pos.doc.text(String(d.total), pos.cx[10] - 1.2, pos.y + 3.8, { align: "right" });
  }
  return pos.doc;
}

/* Stunden pro Tag und Material */
function regiePdfTabellen(d, pos, dh) {
  RG_DAYS.forEach(function (n, i) {
    regiePdfCell(pos, 2 + i, 2 + i, n);
  });
  regiePdfCell(pos, 7, 7, "");
  regiePdfCell(pos, 8, 8, "");
  regiePdfCell(pos, 9, 9, "");
  pos.y += pos.rh;
  regiePdfCell(pos, 0, 0, "", { fill: 1 });
  regiePdfCell(pos, 1, 1, "Datum", { fill: 1, bold: 1 });
  dh.forEach(function (n, i) {
    regiePdfCell(pos, 2 + i, 2 + i, n, { fill: 1, bold: 1 });
  });
  regiePdfCell(pos, 7, 7, "Total", { fill: 1, bold: 1 });
  regiePdfCell(pos, 8, 8, "Ansatz", { fill: 1, bold: 1 });
  regiePdfCell(pos, 9, 9, "Betrag", { fill: 1, bold: 1 });
  pos.y += pos.rh;
  d.rows.forEach(function (r) {
    regiePdfCell(pos, 0, 0, r.l);
    regiePdfCell(pos, 1, 1, "Std.");
    for (let i = 0; i < 5; i++) regiePdfCell(pos, 2 + i, 2 + i, num(r.h[i]) ? rgFmt(num(r.h[i])) : "", { right: 1 });
    const s = rgSum(r.h);
    regiePdfCell(pos, 7, 7, s ? rgFmt(s) : "", { right: 1 });
    regiePdfCell(pos, 8, 8, "");
    regiePdfCell(pos, 9, 9, "");
    pos.y += pos.rh;
  });
  regiePdfCell(pos, 0, 0, "Transporte");
  regiePdfCell(pos, 1, 6, String(d.transporte || ""));
  regiePdfCell(pos, 7, 7, "");
  regiePdfCell(pos, 8, 8, "");
  regiePdfCell(pos, 9, 9, "");
  pos.y += pos.rh;
  regiePdfCell(pos, 0, 0, "Material", { fill: 1, bold: 1 });
  regiePdfCell(pos, 1, 1, "Einheit", { fill: 1, bold: 1 });
  regiePdfCell(pos, 2, 6, "", { fill: 1 });
  regiePdfCell(pos, 7, 7, "Total", { fill: 1, bold: 1 });
  regiePdfCell(pos, 8, 8, "Preis", { fill: 1, bold: 1 });
  regiePdfCell(pos, 9, 9, "Betrag", { fill: 1, bold: 1 });
  pos.y += pos.rh;
  for (let k = 0; k < RG_MAT; k++) {
    const m = d.mat[k] || { b: "", e: "", t: "" };
    regiePdfCell(pos, 0, 0, m.b);
    regiePdfCell(pos, 1, 1, m.e);
    regiePdfCell(pos, 2, 6, "");
    regiePdfCell(pos, 7, 7, m.t ? (num(m.t) ? rgFmt(num(m.t)) : m.t) : "", { right: 1 });
    regiePdfCell(pos, 8, 8, "");
    regiePdfCell(pos, 9, 9, "");
    pos.y += pos.rh;
  }
}

function regiePdfChk(pos, h) {
  if (pos.y + h > pos.bottom) {
    pos.doc.addPage();
    pos.y = pos.top;
  }
}

function regiePdfCell(pos, i, j, txt, o) {
  /* Zelle von Spalte i bis j */
  o = o || {};
  const w = pos.cx[j + 1] - pos.cx[i];
  pos.doc.setLineWidth(0.3);
  if (o.fill) {
    pos.doc.setFillColor(222, 224, 232);
    pos.doc.rect(pos.cx[i], pos.y, w, pos.rh, "FD");
  } else pos.doc.rect(pos.cx[i], pos.y, w, pos.rh);
  if (txt) {
    pos.doc.setFont("helvetica", o.bold ? "bold" : "normal");
    pos.doc.setFontSize(8.5);
    const t = String(txt);
    if (o.right) pos.doc.text(t, pos.cx[j + 1] - 1.2, pos.y + 3.6, { align: "right" });
    else pos.doc.text(t, pos.cx[i] + 1.2, pos.y + 3.6);
  }
}
function closeRegie() {
  const o = $("regie");
  if (o) o.remove();
}
/* ---------- Abnahmeprotokoll (pro Baustelle fortlaufend nummeriert, Unterschrift: Kunde, Maler, Gipser) ---------- */
var AB_OHNE = "OHNE",
  AB_ART = ["Abnahme", "Weissputz", "Ausgeführte Arbeiten"];
var AB_ERG = [
  ["ohne", "Abnahme ohne Mängel"],
  ["mit", "Abnahme mit Mängeln (Liste unten)"],
  ["verweigert", "Abnahme verweigert"]
];
var AB_SIG = [
  ["k", "Kunde"],
  ["m", "Maler"],
  ["g", "Gipser"]
];
function abBlank() {
  const t = new Date();
  return {
    sent: "",
    datum: t.getDate() + "." + (t.getMonth() + 1) + "." + t.getFullYear(),
    auftraggeber: "",
    objekt: "",
    art: "",
    arbeiten: "",
    ausgef: "",
    anwesend: "",
    gew: { m: true, g: true, k: false },
    erg: "ohne",
    maengel: [],
    sig: {}
  };
}
function abNorm(d) {
  const b = abBlank();
  d = d || {};
  b.datum = "";
  ["sent", "datum", "auftraggeber", "objekt", "art", "arbeiten", "ausgef", "anwesend"].forEach(function (k) {
    if (typeof d[k] === "string") b[k] = d[k].slice(0, 3000);
  });
  if (b.ausgef) {
    b.arbeiten = (b.arbeiten ? b.arbeiten + "\n" : "") + b.ausgef;
    b.ausgef = "";
  }
  if (d.gew && typeof d.gew === "object") b.gew = { m: !!d.gew.m, g: !!d.gew.g, k: !!d.gew.k };
  b.erg = AB_ERG.some(function (x) {
    return x[0] === d.erg;
  })
    ? d.erg
    : "ohne";
  if (Array.isArray(d.maengel))
    b.maengel = d.maengel.slice(0, 30).map(function (m) {
      m = m || {};
      return {
        t: String(m.t || "").slice(0, 400),
        frist: abFrist(m.frist),
        ok: !!m.ok,
        okts: String(m.okts || "").slice(0, 20),
        okvon: String(m.okvon || "").slice(0, 80),
        pnok: !!m.pnok,
        pn: Array.isArray(m.pn)
          ? m.pn.slice(0, 10).map(function (e) {
              return String(e).toLowerCase().slice(0, 80);
            })
          : [],
        zu: Array.isArray(m.zu)
          ? m.zu.slice(0, 10).map(function (e) {
              return String(e).toLowerCase().slice(0, 80);
            })
          : []
      };
    });
  const sg = d.sig && typeof d.sig === "object" ? d.sig : {};
  AB_SIG.forEach(function (z) {
    const g = sg[z[0]];
    if (
      g &&
      typeof g === "object" &&
      typeof g.img === "string" &&
      /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(g.img) &&
      g.img.length < 40000
    )
      b.sig[z[0]] = {
        img: g.img,
        name: String(g.name || "").slice(0, 80),
        ts: String(g.ts || "").slice(0, 40),
        w: +g.w || 0,
        h: +g.h || 0
      };
  });
  return b;
}
function abFrist(v) {
  v = String(v || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(v);
  if (m) return m[3] + "-" + ("0" + m[2]).slice(-2) + "-" + ("0" + m[1]).slice(-2);
  return "";
}
function abFristTxt(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  return m ? m[3] + "." + m[2] + "." + m[1] : "";
}

function abMsg(er) {
  const m = String((er && er.message) || er || "");
  if (/abnahme_/i.test(m) && /schema cache|does not exist|could not find/i.test(m))
    return "Das Abnahmeprotokoll ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
  return sharedMsg(er);
}
function buildAbnahmePdf(nr, site, siteName, d) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  pos.doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  let mx = 15,
    W = 180;
  pos.y = 16;
  pos.bottom = 280;

  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(18);
  pos.doc.text("Abnahmeprotokoll", mx, pos.y + 6);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(10);
  pos.doc.text("Nr. " + (nr || ""), mx + W, pos.y + 6, { align: "right" });
  pos.y += 14;
  pos.doc.setLineWidth(0.5);
  pos.doc.line(mx, pos.y, mx + W, pos.y);
  pos.y += 6;
  const gw = [d.gew.m ? "Maler" : "", d.gew.g ? "Gipser" : "", d.gew.k ? "Kunde" : ""].filter(Boolean).join(", ");
  [
    site === AB_OHNE ? null : ["Baustelle:", site + (siteName ? "  " + siteName : "")],
    ["Objekt / Ort:", d.objekt],
    ["Datum:", d.datum],
    ["Auftraggeber:", d.auftraggeber],
    ["Anwesend:", d.anwesend],
    ["Ausführung:", gw]
  ]
    .filter(Boolean)
    .forEach(function (r) {
      const ls = abnahmePdfPara(pos, r[1], 10, W - 34);
      abnahmePdfChk(pos, ls.length * 4.6 + 1.5);
      pos.doc.setFont("helvetica", "bold");
      pos.doc.setFontSize(10);
      pos.doc.text(r[0], mx, pos.y);
      pos.doc.setFont("helvetica", "normal");
      ls.forEach(function (l, i) {
        pos.doc.text(l, mx + 34, pos.y + i * 4.6);
      });
      pos.y += Math.max(1, ls.length) * 4.6 + 1.5;
    });
  pos.y += 3;
  abnahmePdfChk(pos, 14);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(10);
  pos.doc.text("Abnahme" + (d.art ? ": " + d.art : ""), mx, pos.y);
  pos.doc.setLineWidth(0.3);
  pos.doc.line(mx, pos.y + 1.5, mx + W, pos.y + 1.5);
  pos.y += 6.5;
  pos.doc.setFont("helvetica", "normal");
  abnahmePdfPara(pos, d.arbeiten || "", 10, W).forEach(function (l) {
    abnahmePdfChk(pos, 5);
    pos.doc.text(l, mx, pos.y);
    pos.y += 4.6;
  });
  if (d.ausgef) {
    pos.y += 4;
    abnahmePdfChk(pos, 14);
    pos.doc.setFont("helvetica", "bold");
    pos.doc.setFontSize(10);
    pos.doc.text("Ausgeführte Arbeiten", mx, pos.y);
    pos.doc.setLineWidth(0.3);
    pos.doc.line(mx, pos.y + 1.5, mx + W, pos.y + 1.5);
    pos.y += 6.5;
    pos.doc.setFont("helvetica", "normal");
    abnahmePdfPara(pos, d.ausgef, 10, W).forEach(function (l) {
      abnahmePdfChk(pos, 5);
      pos.doc.text(l, mx, pos.y);
      pos.y += 4.6;
    });
  }
  pos.y += 4;
  abnahmePdfChk(pos, 30);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(10);
  pos.doc.text("Ergebnis", mx, pos.y);
  pos.doc.line(mx, pos.y + 1.5, mx + W, pos.y + 1.5);
  pos.y += 7;
  AB_ERG.forEach(function (x) {
    abnahmePdfChk(pos, 6);
    pos.doc.setLineWidth(0.3);
    pos.doc.rect(mx, pos.y - 3.4, 3.8, 3.8);
    if (d.erg === x[0]) {
      pos.doc.setLineWidth(0.5);
      pos.doc.line(mx + 0.4, pos.y - 3, mx + 3.4, pos.y + 0.1);
      pos.doc.line(mx + 3.4, pos.y - 3, mx + 0.4, pos.y + 0.1);
    }
    pos.doc.setFont("helvetica", d.erg === x[0] ? "bold" : "normal");
    pos.doc.setFontSize(10);
    pos.doc.text(x[1].replace(" (Liste unten)", ""), mx + 6.5, pos.y);
    pos.y += 5.6;
  });
  abnahmePdfMaengel(d, pos, mx, W);
  const sg = AB_SIG.filter(function (z) {
    return d.gew[z[0]] || d.sig[z[0]];
  });
  pos.y += 8;
  abnahmePdfChk(pos, 46);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9);
  pos.doc.text("Mit der Unterschrift wird die Abnahme in diesem Umfang bestätigt.", mx, pos.y);
  pos.y += 8;
  sg.forEach(function (z, i) {
    return abnahmePdfUnterschrift(d, pos, mx, z, i);
  });
  const n = pos.doc.getNumberOfPages();
  for (let p = 1; p <= n; p++) {
    pos.doc.setPage(p);
    pos.doc.setFont("helvetica", "normal");
    pos.doc.setFontSize(8);
    pos.doc.text("Seite " + p + " / " + n, mx + W, 289, { align: "right" });
  }
  return pos.doc;
}

/* Liste der Mängel mit Frist */
function abnahmePdfMaengel(d, pos, mx, W) {
  if (d.maengel.length) {
    pos.y += 3;
    abnahmePdfChk(pos, 16);
    pos.doc.setFont("helvetica", "bold");
    pos.doc.setFontSize(10);
    pos.doc.text("Mängel / Bemerkungen", mx, pos.y);
    pos.doc.setLineWidth(0.3);
    pos.doc.line(mx, pos.y + 1.5, mx + W, pos.y + 1.5);
    pos.y += 6.5;
    d.maengel.forEach(function (m, i) {
      const ls = abnahmePdfPara(pos, m.t, 9.5, W - 44);
      abnahmePdfChk(pos, ls.length * 4.4 + 2);
      pos.doc.setFont("helvetica", "normal");
      pos.doc.setFontSize(9.5);
      pos.doc.text(i + 1 + ".", mx, pos.y);
      ls.forEach(function (l, k) {
        pos.doc.text(l, mx + 7, pos.y + k * 4.4);
      });
      if (m.frist) pos.doc.text("Frist: " + abFristTxt(m.frist), mx + W, pos.y, { align: "right" });
      pos.y += ls.length * 4.4 + 2;
    });
  }
}

/* Eine Unterschrift mit Name und Datum */
function abnahmePdfUnterschrift(d, pos, mx, z, i) {
  const col = i % 2,
    x0 = mx + col * 92;
  if (col === 0 && i > 0) {
    pos.y += 36;
    abnahmePdfChk(pos, 36);
  }
  const g = d.sig[z[0]],
    lab = z[0] === "k" ? "Der Kunde:" : "Für die Unternehmung " + z[1] + ":";
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9);
  pos.doc.text(lab, x0, pos.y);
  if (g && g.img) {
    try {
      let sw = 40,
        sh = g.w ? (sw * g.h) / g.w : 12;
      if (sh > 15) {
        sh = 15;
        sw = g.w ? (sh * g.w) / g.h : 40;
      }
      pos.doc.addImage(g.img, "PNG", x0, pos.y + 1.5, sw, sh);
    } catch (e) {
      logFehler("08_rapporte_regie para", e);
    }
  }
  pos.doc.setLineWidth(0.3);
  pos.doc.line(x0, pos.y + 19, x0 + 80, pos.y + 19);
  pos.doc.setFontSize(7.5);
  pos.doc.text(g && g.name ? g.name + (g.ts ? " · " + g.ts : "") : "Ort, Datum, Unterschrift", x0, pos.y + 23);
}

function abnahmePdfChk(pos, h) {
  if (pos.y + h > pos.bottom) {
    pos.doc.addPage();
    pos.y = 16;
  }
}

function abnahmePdfPara(pos, txt, fs, w) {
  pos.doc.setFontSize(fs);
  const out = [];
  String(txt || "")
    .split(/\n/)
    .forEach(function (p) {
      pos.doc.splitTextToSize(p || " ", w).forEach(function (l) {
        out.push(l);
      });
    });
  return out;
}
/* ---------- Frist-Kalender: diese Woche, nächste Woche und weitere Wochen ---------- */
var AB_WT = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];
function abIso(d) {
  return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
}
function abFromIso(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v || "");
  return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
}
function abLang(v) {
  const d = abFromIso(v);
  return d ? ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"][d.getDay()] + " " + abFristTxt(v) : "";
}
function abCal(cur, done) {
  let heute = new Date();
  heute = new Date(heute.getFullYear(), heute.getMonth(), heute.getDate());
  let sel = abFromIso(cur) ? cur : "";
  const mon = new Date(heute);
  mon.setDate(mon.getDate() - ((mon.getDay() + 6) % 7));
  const grid = el("div", {}),
    info = el("div", { "class": "mut", style: "font-size:.85rem;margin-top:8px" }),
    hd = el("div", { style: "display:flex;gap:4px;margin:6px 0 0 66px;font-size:.75rem;color:#888" });
  AB_WT.forEach(function (w) {
    hd.appendChild(el("div", { style: "flex:1;text-align:center", text: w }));
  });
  function wochen(v) {
    const d = abFromIso(v);
    return d ? Math.round((d - heute) / 86400000) : null;
  }
  function draw() {
    grid.textContent = "";
    for (let w = 0; w < 6; w++) {
      const d0 = new Date(mon);
      d0.setDate(d0.getDate() + w * 7);
      const kt = new Date(d0);
      kt.setDate(kt.getDate() + 3);
      const y1 = new Date(kt.getFullYear(), 0, 4),
        kw = 1 + Math.round(((kt - y1) / 86400000 - 3 + ((y1.getDay() + 6) % 7)) / 7);
      var row = el("div", {
        style:
          "display:flex;align-items:center;gap:4px;margin:2px 0" +
          (w < 2 ? ";background:rgba(106,76,207,.08);border-radius:10px;padding:2px" : "")
      });
      row.appendChild(
        el("div", { style: "width:62px;font-size:.7rem;line-height:1.1;color:#666" }, [
          document.createTextNode("KW " + kw),
          el("br"),
          el("b", { style: "color:#2a1f6b", text: w === 0 ? "Diese Woche" : w === 1 ? "Nächste Woche" : "" })
        ])
      );
      for (let i = 0; i < 7; i++) {
        (function (d) {
          let iso = abIso(d),
            past = d < heute,
            st =
              "flex:1;min-width:0;text-align:center;padding:9px " +
              "0;border-radius:8px;font-size:.95rem;border:0;background:transparent;color:inherit;" +
              "font-family:inherit;" +
              (past ? "color:#bbb;" : d.getDay() === 0 || d.getDay() === 6 ? "color:#999;" : "");
          if (+d === +heute) st += "background:#2a1f6b;color:#f5d27a;font-weight:700;";
          if (iso === sel) st += "outline:2px solid #1e8e3e;background:#e3f4e8;color:#111;font-weight:700;";
          const b = el("button", {
            type: "button",
            style: st,
            text: String(d.getDate()),
            "aria-label": abLang(iso) + (+d === +heute ? " (heute)" : "")
          });
          b.disabled = past;
          if (+d === +heute) b.setAttribute("aria-current", "date");
          b.addEventListener("click", function () {
            sel = iso;
            draw();
          });
          row.appendChild(b);
        })(new Date(d0.getFullYear(), d0.getMonth(), d0.getDate() + i));
      }
      grid.appendChild(row);
    }
    const n = wochen(sel);
    info.textContent = sel
      ? "Gewählt: " + abLang(sel) + (n === 0 ? " (heute)" : n === 1 ? " (morgen)" : " (in " + n + " Tagen)")
      : "Keine Frist gewählt. Heute ist " + abLang(abIso(heute)) + ".";
  }
  function plus(t) {
    const d = new Date(heute);
    d.setDate(d.getDate() + t);
    sel = abIso(d);
    draw();
  }
  const b1 = el("button", { type: "button", "class": "btn", text: "+1 Woche" }),
    b2 = el("button", { type: "button", "class": "btn", text: "+2 Wochen" }),
    b0 = el("button", { type: "button", "class": "btn", text: "Ohne Frist" });
  b1.addEventListener("click", function () {
    plus(7);
  });
  b2.addEventListener("click", function () {
    plus(14);
  });
  b0.addEventListener("click", function () {
    sel = "";
    draw();
  });
  const ok = el("button", { type: "button", "class": "btn primary", text: "Übernehmen" }),
    no = el("button", { type: "button", "class": "btn", text: "Abbrechen" });
  const ov = el(
    "div",
    { "class": "overlay sites", id: "abcal", role: "dialog", "aria-modal": "true", "aria-label": "Frist wählen" },
    [
      el("div", { "class": "sheet" }, [
        el("h2", { text: "Frist wählen" }),
        hd,
        grid,
        el("div", { style: "display:flex;gap:6px;margin-top:10px;flex-wrap:wrap" }, [b1, b2, b0]),
        info,
        el("div", { "class": "actions" }, [ok, no])
      ])
    ]
  );
  function shut() {
    ov.remove();
  }
  ok.addEventListener("click", function () {
    shut();
    done(sel);
  });
  no.addEventListener("click", shut);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) shut();
  });
  document.body.appendChild(ov);
  draw();
}
/* ---------- Mängel-Seite: alle Mängel aus den Abnahmeprotokollen ---------- */
/* ---------- Aufgaben & Mängel ---------- */
var AB_PERS = null;
try {
  if (!document.getElementById("frocss")) {
    var fcs = document.createElement("style");
    fcs.id = "frocss";
    fcs.textContent = ".fro .fx,.fro .actions,.fro input[type=text]{display:none!important}.fro .fotobox{margin:6px 0}";
    document.head.appendChild(fcs);
  }
} catch (e) {
  logFehler("08_rapporte_regie ov click", e);
}
var AB_NAMES = {};
function pName(e) {
  e = String(e || "");
  if (AB_NAMES[e.toLowerCase()]) return AB_NAMES[e.toLowerCase()];
  const p = e
    .split("@")[0]
    .replace(/[._-]+/g, " ")
    .trim();
  return p ? p.charAt(0).toUpperCase() + p.slice(1) : e;
}
function pNames(a) {
  return (a || []).map(pName).join(", ");
}
async function abPersonen() {
  if (AB_PERS) return AB_PERS;
  try {
    if (sb && user) {
      const r = await sb.rpc("personen_liste");
      if (!r.error && Array.isArray(r.data)) {
        r.data.forEach(function (x) {
          const em = String(x.email || "").toLowerCase();
          if (em && x.name) AB_NAMES[em] = String(x.name);
        });
        AB_PERS = r.data
          .map(function (x) {
            return String(x.email || "").toLowerCase();
          })
          .filter(Boolean);
        return AB_PERS;
      }
    }
  } catch (e) {
    logFehler("08_rapporte_regie abPersonen", e);
  }
  return [];
}
async function abPick(cur, done) {
  const pers = (await abPersonen()).slice(),
    sel = (cur || []).slice();
  sel.forEach(function (e) {
    if (pers.indexOf(e) < 0) pers.push(e);
  });
  const list = el("div", { style: "display:flex;flex-direction:column;gap:6px;margin:8px 0" });
  if (!pers.length)
    list.appendChild(
      el("div", {
        "class": "mut",
        text: "Die Personenliste ist gerade nicht verfügbar (kein Netz und noch nie geladen)."
      })
    );
  pers.forEach(function (e) {
    const cb = el("input", { type: "checkbox" });
    cb.checked = sel.indexOf(e) >= 0;
    cb.addEventListener("change", function () {
      const i = sel.indexOf(e);
      if (cb.checked && i < 0) sel.push(e);
      if (!cb.checked && i >= 0) sel.splice(i, 1);
    });
    list.appendChild(
      el("label", { "class": "chk", style: "padding:8px;border:1px solid var(--line,#ddd);border-radius:10px" }, [
        cb,
        el("span", { text: pName(e) })
      ])
    );
  });
  const ok = el("button", { type: "button", "class": "btn primary", text: "Übernehmen" }),
    no = el("button", { type: "button", "class": "btn", text: "Abbrechen" });
  const ov = el(
    "div",
    { "class": "overlay sites", id: "abpick", role: "dialog", "aria-modal": "true", "aria-label": "Zuständig" },
    [
      el("div", { "class": "sheet" }, [
        el("h2", { text: "Zuständig" }),
        list,
        el("div", { "class": "actions" }, [ok, no])
      ])
    ]
  );
  function shut() {
    ov.remove();
  }
  ok.addEventListener("click", function () {
    shut();
    done(sel.slice(0, 10));
  });
  no.addEventListener("click", shut);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) shut();
  });
  document.body.appendChild(ov);
}
/* ---------- Mitteilungen (Push) ---------- */
function pushOk() {
  return !!(
    window.isSecureContext !== false &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}
function pushIosHint() {
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent),
    sa =
      window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  return ios && !sa;
}
function pushNotify(body) {
  try {
    if (!sb || !user || isDemo() || !navigator.onLine || !sb.functions) return;
    const pr = sb.functions.invoke("push", { body: body });
    if (pr && pr.catch)
      pr.catch(function (e) {
        logFehler("08_rapporte_regie pushNotify", e);
      });
  } catch (e) {
    logFehler("08_rapporte_regie pushNotify", e);
  }
}
function pushMae(site, nr, d) {
  try {
    if (
      d &&
      d.maengel &&
      d.maengel.some(function (m) {
        return (m.zu && m.zu.length) || m.ok;
      })
    )
      pushNotify({ typ: "mangel", site: String(site), nr: nr });
  } catch (e) {
    logFehler("08_rapporte_regie pushMae", e);
  }
}
function b64u8(b) {
  b = (b + "====".slice(b.length % 4 || 4)).replace(/-/g, "+").replace(/_/g, "/");
  const r = atob(b),
    o = new Uint8Array(r.length);
  for (let i = 0; i < r.length; i++) o[i] = r.charCodeAt(i);
  return o;
}
async function pushSub() {
  try {
    const reg = await navigator.serviceWorker.ready;
    return await reg.pushManager.getSubscription();
  } catch (e) {
    return null;
  }
}
async function pushEin() {
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error("Mitteilungen sind in den Einstellungen des Handys blockiert.");
  const k = await sb.functions.invoke("push", { body: { action: "key" } });
  if (k.error || !k.data || !k.data.key)
    throw new Error("Der Mitteilungs-Dienst in Supabase ist noch nicht eingerichtet.");
  let reg = await navigator.serviceWorker.ready,
    sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u8(k.data.key) });
  const r = await sb.rpc("push_abo_save", { p_sub: sub.toJSON() });
  if (r.error) throw r.error;
  return true;
}
async function pushAus() {
  const sub = await pushSub();
  if (sub) {
    const ep = sub.endpoint;
    try {
      await sb.rpc("push_abo_del", { p_endpoint: ep });
    } catch (e) {
      logFehler("08_rapporte_regie pushAus", e);
    }
    await sub.unsubscribe();
  }
}
function aufOeffnen(n) {
  if (user && sb) {
    openMaengel();
    return;
  }
  if (n > 0)
    setTimeout(function () {
      aufOeffnen(n - 1);
    }, 800);
}
try {
  if (navigator.serviceWorker)
    navigator.serviceWorker.addEventListener("message", function (ev) {
      if (ev.data && ev.data.aufgaben) aufOeffnen(10);
    });
  if (/[?&]aufgaben=1/.test(location.search))
    setTimeout(function () {
      aufOeffnen(15);
    }, 1200);
} catch (e) {
  logFehler("08_rapporte_regie serviceWorker message", e);
}
async function nameSync() {
  try {
    const n = String((state && state.name) || "").trim();
    if (!n || !sb || !user || isDemo() || !navigator.onLine) return;
    const k = "wr2:nameup:" + oqUid();
    if (localStorage.getItem(k) === n) return;
    const r = await sb.rpc("name_save", { p_name: n });
    if (!r.error) localStorage.setItem(k, n);
  } catch (e) {
    logFehler("08_rapporte_regie nameSync", e);
  }
}
var AUF_N = 0;
function aufBadge() {
  try {
    const bs = document.querySelectorAll("#menu .drawer > button");
    Array.prototype.forEach.call(bs, function (b) {
      if (!/^Aufgaben/.test(b.textContent)) return;
      const o = b.querySelector(".aufn");
      if (o) o.remove();
      if (AUF_N) {
        b.appendChild(
          el("span", {
            "class": "aufn",
            "aria-hidden": "true",
            text: String(AUF_N),
            style:
              "display:inline-block;min-width:22px;height:22px;line-height:22px;margin-left:8px;padding:0 " +
              "6px;border-radius:11px;background:#d32f2f;color:#fff;font-size:.8rem;font-weight:700;" +
              "text-align:center;vertical-align:middle"
          })
        );
        b.setAttribute("aria-label", "Aufgaben, " + AUF_N + " offen für dich");
      }
    });
  } catch (e) {
    logFehler("08_rapporte_regie aufBadge", e);
  }
}
async function aufCount() {
  try {
    if (!sb || !user || isDemo()) return;
    let me = myMail(),
      n = 0;
    if (!me) return;
    const ra = await Promise.all([
      sb.rpc("aufgabe_list").catch(function () {
        return {};
      }),
      sb.rpc("abnahme_alle").catch(function () {
        return {};
      })
    ]);
    (ra[0].data || []).forEach(function (a) {
      const d = a.data || {};
      if (!d.ok && Array.isArray(d.zu) && d.zu.indexOf(me) >= 0) n++;
    });
    (ra[1].data || []).forEach(function (r) {
      abNorm(r.data).maengel.forEach(function (m) {
        if (!m.ok && m.zu && m.zu.indexOf(me) >= 0) n++;
      });
    });
    AUF_N = n;
    aufBadge();
  } catch (e) {
    logFehler("08_rapporte_regie aufCount", e);
  }
}
function closeAufForm() {
  const o = $("aufform");
  if (o) o.remove();
}
function closeMaengel() {
  const o = $("maengel");
  if (o) o.remove();
  closeAufForm();
}
function myMail() {
  try {
    return String((user && user.email) || "").toLowerCase();
  } catch (e) {
    return "";
  }
}
function openMaengel() {
  const ctx = {};
  closeMaengel();
  closeMenu();
  closeSites();
  closeMembers();
  closeBilanz();
  closeRegie();
  closeAbnahme();
  closeReport();
  hideSug();
  ctx.staff = isStaff();
  ctx.rowsM = [];
  ctx.rowsA = [];
  ctx.filt = "offen";
  ctx.bsel = "";
  ctx.psel = "";
  ctx.sortUp = true;
  ctx.openKey = "";
  ctx.msg = el("div", { "class": "status", role: "status", text: "Einen Moment …" });
  ctx.list = el("div", { "class": "slist", role: "list" });
  ctx.chips = el("div", { style: "display:flex;gap:6px;margin:8px 0" });
  const sortBox = el("div", {});
  const neu = el("button", { type: "button", "class": "btn primary", style: "width:100%", text: "+ Neue Aufgabe" }),
    close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const title = ctx.staff ? "Aufgaben" : "Meine Aufgaben";
  const ov = el(
    "div",
    { "class": "overlay sites", id: "maengel", role: "dialog", "aria-modal": "true", "aria-label": title },
    [
      el("div", { "class": "sheet bil" }, [
        el("h2", { text: title }),
        el("div", {
          "class": "mut",
          style: "font-size:.85rem;margin-bottom:8px",
          text: ctx.staff
            ? "Freie Aufgaben und Mängel aus Abnahmeprotokollen. Erledigtes wird abgehakt."
            : "Deine Aufgaben und Mängel. Neue Aufgaben gehen direkt an Büro oder Admin."
        }),
        neu,
        ctx.chips,
        sortBox,
        ctx.msg,
        ctx.list,
        el("div", { "class": "actions" }, [close])
      ])
    ]
  );
  close.addEventListener("click", closeMaengel);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeMaengel();
  });
  document.body.appendChild(ov);

  maengelFilter(ctx, sortBox);

  neu.addEventListener("click", function () {
    maengelForm(ctx, null);
  });
  abPersonen().then(function () {
    try {
      maengelDraw(ctx);
    } catch (e) {
      logFehler("08_rapporte_regie neu click", e);
    }
  });
  ctx.pbox = el("div", { style: "margin:8px 0" });
  ov.firstChild.insertBefore(ctx.pbox, ctx.chips);

  maengelPdraw(ctx).catch(function (e) {
    logFehler("08_rapporte_regie Farbtöne-Vorschau zeichnen", e);
  });

  (function () {
    return maengelLaden(ctx);
  })();
}

/* Filter nach Baustelle und Person, Sortierung */
function maengelFilter(ctx, sortBox) {
  const sortSel = el("select", { "aria-label": "Sortierung", style: "width:100%" }, [
    el("option", { value: "up", text: "Fälligkeit (früheste zuerst)" }),
    el("option", { value: "down", text: "Fälligkeit (späteste zuerst)" })
  ]);
  sortSel.addEventListener("change", function () {
    ctx.sortUp = sortSel.value === "up";
    maengelDraw(ctx);
  });
  ctx.bSel = el("select", { "aria-label": "Baustelle", style: "width:100%;margin-bottom:8px" });
  ctx.pSel = el("select", { "aria-label": "Person", style: "width:100%;margin-bottom:8px" });
  ctx.bSel.addEventListener("change", function () {
    ctx.bsel = ctx.bSel.value;
    maengelDraw(ctx);
  });
  ctx.pSel.addEventListener("change", function () {
    ctx.psel = ctx.pSel.value;
    maengelDraw(ctx);
  });
  sortBox.appendChild(el("div", { "class": "lbl", text: "Baustelle" }));
  sortBox.appendChild(ctx.bSel);
  if (ctx.staff) {
    sortBox.appendChild(el("div", { "class": "lbl", text: "Person" }));
    sortBox.appendChild(ctx.pSel);
  }
  sortBox.appendChild(el("div", { "class": "lbl", text: "Sortierung" }));
  sortBox.appendChild(sortSel);
}

/* Aufgaben, Abnahmen und Personen laden, dann anzeigen */
async function maengelLaden(ctx) {
  try {
    if (!sb || !user) {
      ctx.msg.textContent = "Bitte zuerst anmelden.";
      return;
    }
    const ra = await Promise.all([
        sb.rpc("abnahme_alle").catch(function (e) {
          return { error: e };
        }),
        sb.rpc("aufgabe_list").catch(function (e) {
          return { error: e };
        })
      ]),
      rm = ra[0],
      rl = ra[1],
      bad = rm.error || rl.error;
    if (bad) {
      const m0 = String(bad.message || "");
      if (/schema cache|does not exist|could not find/i.test(m0)) {
        ctx.msg.textContent = "Aufgaben sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
        ctx.msg.className = "status bad";
        return;
      }
      if (!navigator.onLine) {
        ctx.msg.textContent = "Keine Verbindung und noch nichts gespeichert.";
        ctx.msg.className = "status bad";
        return;
      }
      ctx.msg.textContent = sharedMsg(bad);
      ctx.msg.className = "status bad";
      return;
    }
    ctx.rowsM = rm.data || [];
    ctx.rowsA = rl.data || [];
    maengelDraw(ctx);
    try {
      const qq = (await oqAll()).filter(function (z) {
        return z.t === "rec" && z.rpc === "aufgabe_save" && z.uid === oqUid();
      });
      qq.forEach(function (z) {
        if (z.nr) {
          const ex = ctx.rowsA.filter(function (a) {
            return a.id === z.nr;
          })[0];
          if (ex) {
            ex.data = z.data;
            ex.site_nr = z.site;
          }
        } else
          ctx.rowsA.unshift({ id: null, qid: z.qid, site_nr: z.site, data: z.data, mine: true, ersteller: myMail() });
      });
      if (qq.length) maengelDraw(ctx);
    } catch (e) {
      logFehler("08_rapporte_regie ed click", e);
    }
  } catch (e) {
    ctx.msg.textContent = sharedMsg(e);
    ctx.msg.className = "status bad";
  }
}

function maengelSk(s) {
  s = String(s || "");
  return s === "" ? AB_OHNE : s;
}

function maengelItems(ctx) {
  const out = [],
    heute = abIso(new Date());
  ctx.rowsM.forEach(function (r) {
    const d = abNorm(r.data);
    d.maengel.forEach(function (m, i) {
      if (m.t || m.frist)
        out.push({
          typ: "m",
          r: r,
          d: d,
          m: m,
          i: i,
          site: maengelSk(r.site_nr),
          titel: m.t,
          text: "",
          frist: m.frist,
          ok: !!m.ok,
          okts: m.okts,
          okvon: m.okvon,
          zu: m.zu || [],
          key: "m|" + r.site_nr + "|" + r.nr + "|" + i,
          sub: "Protokoll Nr. " + r.nr
        });
    });
  });
  ctx.rowsA.forEach(function (a) {
    const d = a.data || {};
    out.push({
      typ: "a",
      a: a,
      site: maengelSk(a.site_nr),
      titel: String(d.titel || ""),
      text: String(d.text || ""),
      frist: abFrist(d.frist),
      ok: !!d.ok,
      okts: d.okts,
      okvon: d.okvon,
      zu: Array.isArray(d.zu) ? d.zu : [],
      key: "a|" + (a.id || a.qid),
      sub: ""
    });
  });
  out.forEach(function (x) {
    x.ue = !x.ok && x.frist && x.frist < heute;
  });
  return out;
}

function maengelSiteTxt(k) {
  if (k === AB_OHNE) return "ohne Baustelle";
  const si = siteByNr(k);
  return k + (si && si.n ? " " + si.n : "");
}

function maengelFill(ctx) {
  const seen = {},
    seenP = {},
    o = [el("option", { value: "", text: "Alle Baustellen" })],
    op = [el("option", { value: "", text: "Alle Personen" }), el("option", { value: "-", text: "Ohne Zuständige" })];
  maengelItems(ctx).forEach(function (x) {
    if (!seen[x.site]) {
      seen[x.site] = 1;
      o.push(el("option", { value: x.site, text: x.site === AB_OHNE ? "Ohne Baustelle" : maengelSiteTxt(x.site) }));
    }
    x.zu.forEach(function (e) {
      if (!seenP[e]) {
        seenP[e] = 1;
        op.push(el("option", { value: e, text: pName(e) }));
      }
    });
  });
  ctx.bSel.textContent = "";
  o.forEach(function (x) {
    ctx.bSel.appendChild(x);
  });
  ctx.bSel.value = ctx.bsel;
  ctx.pSel.textContent = "";
  op.forEach(function (x) {
    ctx.pSel.appendChild(x);
  });
  ctx.pSel.value = ctx.psel;
}

async function maengelToggle(ctx, x) {
  const nowOk = !x.ok,
    ts = abIso(new Date());
  if (x.typ === "m") {
    x.m.ok = nowOk;
    x.m.okts = nowOk ? ts : "";
    x.m.okvon = nowOk ? myMail() : "";
    try {
      if (!navigator.onLine) throw { message: "offline" };
      const r = await sb.rpc("abnahme_mangel_ok", {
        p_site: String(x.r.site_nr),
        p_nr: x.r.nr,
        p_data: { idx: x.i, ok: nowOk, ts: ts }
      });
      if (r.error) throw r.error;
      pushNotify({ typ: "mangel", site: String(x.r.site_nr), nr: x.r.nr });
    } catch (e) {
      if (isNetErr(e)) {
        try {
          await oqPutRec({
            qid: "mk" + x.r.site_nr + "_" + x.r.nr + "_" + x.i,
            rpc: "abnahme_mangel_ok",
            kind: "regie",
            abn: true,
            site: String(x.r.site_nr),
            nr: x.r.nr,
            data: { idx: x.i, ok: nowOk, ts: ts },
            from: "ABN|" + x.r.site_nr + "|" + x.r.nr
          });
        } catch (e2) {
          ctx.msg.textContent = "Konnte nicht gespeichert werden.";
          ctx.msg.className = "status bad";
        }
      } else {
        x.m.ok = !nowOk;
        ctx.msg.textContent = sharedMsg(e);
        ctx.msg.className = "status bad";
      }
    }
  } else {
    const d = x.a.data;
    d.ok = nowOk;
    d.okts = nowOk ? ts : "";
    d.okvon = nowOk ? myMail() : "";
    await maengelAufSave(ctx, x.a, String(x.a.site_nr || ""), d);
  }
}

async function maengelAufSave(ctx, a, site, d, tmp) {
  try {
    if (isDemo()) {
      toast(DEMO_MSG);
      return;
    }
    if (!navigator.onLine) throw { message: "offline" };
    const r = await sb.rpc("aufgabe_save", { p_site: site, p_nr: a && a.id ? a.id : null, p_data: d });
    if (r.error) throw r.error;
    if (a && !a.id) a.id = r.data;
    pushNotify({ typ: "aufgabe", id: a && a.id ? a.id : r.data });
    return true;
  } catch (e) {
    if (isNetErr(e)) {
      try {
        await oqPutRec({
          qid: a && a.id ? "a" + a.id : (a && a.qid) || "a" + Date.now().toString(36),
          rpc: "aufgabe_save",
          kind: "regie",
          site: site,
          nr: a && a.id ? a.id : null,
          data: d,
          tmp: tmp || ""
        });
        return true;
      } catch (e2) {
        ctx.msg.textContent = "Konnte nicht gespeichert werden.";
        ctx.msg.className = "status bad";
      }
    } else {
      ctx.msg.textContent = sharedMsg(e);
      ctx.msg.className = "status bad";
    }
  }
  return false;
}

function maengelForm(ctx, a) {
  const fm = {};
  closeAufForm();
  const d0 = a ? a.data : { titel: "", text: "", frist: "", zu: [], ok: false };
  fm.f = {
    site: a ? maengelSk(a.site_nr) : AB_OHNE,
    titel: d0.titel || "",
    text: d0.text || "",
    frist: abFrist(d0.frist),
    zu: (d0.zu || []).slice()
  };
  const sSel = maengelFormBaustelle(fm);
  const { t, tx } = maengelFormText(fm);
  fm.fb = el("button", { type: "button", "class": "btn", style: "width:100%;text-align:left" });
  fm.pb = el("button", { type: "button", "class": "btn", style: "width:100%;text-align:left" });

  maengelFormLab(fm, ctx);
  fm.fb.addEventListener("click", function () {
    abCal(fm.f.frist, function (v) {
      fm.f.frist = v;
      maengelFormLab(fm, ctx);
    });
  });
  fm.pb.addEventListener("click", function () {
    abPick(fm.f.zu, function (v) {
      fm.f.zu = v;
      maengelFormLab(fm, ctx);
    });
  });
  const tmpId = a && a.id ? "" : fotoRid();
  fm.fcV =
    a && a.id
      ? fotoGet("regie", "AUF|" + a.id + "|v", { head: "Fotos vom Büro" })
      : fotoCtl("regie", "AUF|v|n" + tmpId, { head: "Fotos zur Aufgabe" });
  if (a && a.id) fm.fcV.load();
  let em = el("div", { "class": "status bad", role: "alert" }),
    sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
    no = el("button", { type: "button", "class": "btn", text: "Abbrechen" }),
    del = null;
  const canDel = a && (a.mine || ctx.staff);
  if (canDel) {
    del = el("button", { type: "button", "class": "btn", text: "Löschen" });
  }
  const fov = el(
    "div",
    {
      "class": "overlay sites",
      id: "aufform",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": a ? "Aufgabe bearbeiten" : "Neue Aufgabe"
    },
    [
      el("div", { "class": "sheet" }, [
        el("h2", { text: a ? "Aufgabe bearbeiten" : "Neue Aufgabe" }),
        el("div", { "class": "lbl", text: "Baustelle" }),
        sSel,
        el("div", { "class": "lbl", text: "Aufgabe" }),
        t,
        el("div", { "class": "lbl", text: "Beschreibung" }),
        tx,
        el("div", { "class": "lbl", text: "Frist" }),
        fm.fb,
        el("div", { "class": "lbl", text: "Zuständig" }),
        fm.pb,
        fm.fcV.node,
        em,
        el("div", { "class": "actions" }, del ? [sv, no, del] : [sv, no])
      ])
    ]
  );

  no.addEventListener("click", maengelFormAbbr.bind(null, fm, a));
  fov.addEventListener("click", function (ev) {
    if (ev.target === fov) maengelFormAbbr(fm, a);
  });
  sv.addEventListener("click", function () {
    return maengelFormSpeichern(ctx, a, fm, d0, t, tmpId, em, sv);
  });
  if (del)
    del.addEventListener("click", function () {
      return maengelFormLoeschen(ctx, a, em);
    });
  document.body.appendChild(fov);
}

/* Auswahl der Baustelle */
function maengelFormBaustelle(fm) {
  const sSel = el("select", { "aria-label": "Baustelle", style: "width:100%" }, [
    el("option", { value: AB_OHNE, text: "Ohne Baustelle" })
  ]);
  try {
    (sitesList() || []).forEach(function (s) {
      const nr = String(s.nr || s[0] || "");
      if (nr) sSel.appendChild(el("option", { value: nr, text: maengelSiteTxt(nr) }));
    });
  } catch (e) {
    logFehler("08_rapporte_regie form", e);
  }
  if (
    fm.f.site !== AB_OHNE &&
    !Array.prototype.some.call(sSel.options, function (o) {
      return o.value === fm.f.site;
    })
  )
    sSel.appendChild(el("option", { value: fm.f.site, text: maengelSiteTxt(fm.f.site) }));
  sSel.value = fm.f.site;
  sSel.addEventListener("change", function () {
    fm.f.site = sSel.value;
  });
  return sSel;
}

/* Titel und Beschreibung */
function maengelFormText(fm) {
  const t = el("input", {
      type: "text",
      maxlength: "200",
      placeholder: "Was ist zu tun? z. B. Whg 3. OG streichen",
      "aria-label": "Aufgabe"
    }),
    tx = el("textarea", {
      rows: "4",
      maxlength: "3000",
      placeholder: "Wie und wo? (freiwillig)",
      "aria-label": "Beschreibung"
    });
  t.value = fm.f.titel;
  tx.value = fm.f.text;
  t.addEventListener("input", function () {
    fm.f.titel = t.value;
  });
  tx.addEventListener("input", function () {
    fm.f.text = tx.value;
  });
  return { t, tx };
}

/* Aufgabe speichern */
async function maengelFormSpeichern(ctx, a, fm, d0, t, tmpId, em, sv) {
  fm.f.titel = t.value.trim();
  if (!fm.f.titel) {
    em.textContent = "Bitte beschreibe kurz, was zu tun ist.";
    return;
  }
  const d = {
    titel: fm.f.titel,
    text: fm.f.text.trim(),
    frist: fm.f.frist,
    zu: fm.f.zu,
    ok: a ? !!d0.ok : false,
    okts: a ? d0.okts || "" : "",
    okvon: a ? d0.okvon || "" : "",
    von: a && d0.von ? d0.von : myMail(),
    pn: a && d0.pn ? d0.pn : [],
    pnok: a ? !!d0.pnok : false
  };
  const site = fm.f.site === AB_OHNE ? "" : fm.f.site,
    row = a || { id: null, qid: "a" + Date.now().toString(36), mine: true, ersteller: myMail() };
  sv.disabled = true;
  const good = await maengelAufSave(ctx, row, site, d, tmpId);
  sv.disabled = false;
  if (!good) return;
  if (!a && row.id && fm.fcV.items.length) {
    try {
      await fm.fcV.move("AUF|" + row.id + "|v");
    } catch (e) {
      logFehler("08_rapporte_regie sv click", e);
    }
  }
  row.site_nr = site;
  row.data = d;
  if (!a) ctx.rowsA.unshift(row);
  closeAufForm();
  ctx.openKey = "";
  maengelDraw(ctx);
}

/* Aufgabe löschen (nach Rückfrage) */
async function maengelFormLoeschen(ctx, a, em) {
  if (!confirm("Diese Aufgabe löschen?")) return;
  try {
    if (isDemo()) {
      toast(DEMO_MSG);
      return;
    }
    if (a.id) {
      const r = await sb.rpc("aufgabe_delete", { p_id: a.id });
      if (r.error) throw r.error;
    }
    ctx.rowsA = ctx.rowsA.filter(function (z) {
      return z !== a;
    });
    closeAufForm();
    maengelDraw(ctx);
  } catch (e) {
    em.textContent = isNetErr(e) ? "Zum Löschen braucht es Internet." : sharedMsg(e);
  }
}

function maengelFormLab(fm, ctx) {
  fm.fb.textContent = fm.f.frist ? "📅 " + abLang(fm.f.frist) : "📅 Frist wählen";
  fm.pb.textContent = fm.f.zu.length
    ? "👤 " + pNames(fm.f.zu)
    : ctx.staff
      ? "👤 Zuständig wählen"
      : "👤 An Büro / Admin";
}

async function maengelFormAbbr(fm, a) {
  if (!a && fm.fcV.items.length) {
    try {
      await fm.fcV.removeAll();
    } catch (e) {
      logFehler("08_rapporte_regie abbr", e);
    }
  }
  closeAufForm();
}

async function maengelPdraw(ctx) {
  ctx.pbox.textContent = "";
  if (isDemo()) return;
  if (!pushOk()) {
    if (pushIosHint())
      ctx.pbox.appendChild(
        el("div", {
          "class": "mut",
          style: "font-size:.85rem",
          text: "Für Mitteilungen die App zuerst zum Home-Bildschirm hinzufügen und von dort öffnen."
        })
      );
    return;
  }
  const on = !!(await pushSub()) && Notification.permission === "granted",
    b = el("button", {
      type: "button",
      "class": "btn",
      style: "width:100%",
      text: on ? "🔔 Mitteilungen sind an (ausschalten)" : "🔔 Mitteilungen einschalten"
    }),
    pm = el("div", { "class": "status", role: "status" });
  b.addEventListener("click", async function () {
    b.disabled = true;
    pm.textContent = "";
    try {
      if (on) await pushAus();
      else await pushEin();
    } catch (e) {
      pm.textContent = String((e && e.message) || e);
      pm.className = "status bad";
      b.disabled = false;
      return;
    }
    maengelPdraw(ctx);
  });
  ctx.pbox.appendChild(b);
  ctx.pbox.appendChild(pm);
}

function maengelDraw(ctx) {
  maengelFill(ctx);
  try {
    let me0 = myMail(),
      n0 = 0;
    maengelItems(ctx).forEach(function (x) {
      if (!x.ok && x.zu.indexOf(me0) >= 0) n0++;
    });
    AUF_N = n0;
  } catch (e) {
    logFehler("08_rapporte_regie draw", e);
  }
  const all = maengelItems(ctx).filter(function (x) {
    return (
      (!ctx.bsel || x.site === ctx.bsel) &&
      (!ctx.psel || (ctx.psel === "-" ? !x.zu.length : x.zu.indexOf(ctx.psel) >= 0))
    );
  });
  const offen = all.filter(function (x) {
      return !x.ok;
    }),
    erl = all.filter(function (x) {
      return x.ok;
    }),
    ue = offen.filter(function (x) {
      return x.ue;
    }).length;
  ctx.chips.textContent = "";
  maengelChips(ctx, all, offen, erl, ue);
  const vis = (
    ctx.filt === "offen"
      ? offen
      : ctx.filt === "ue"
        ? offen.filter(function (x) {
            return x.ue;
          })
        : ctx.filt === "behoben"
          ? erl
          : all
  ).slice();
  vis.sort(function (a, b) {
    const fa = a.frist || "9999-99",
      fb = b.frist || "9999-99";
    return (ctx.sortUp ? 1 : -1) * fa.localeCompare(fb);
  });
  ctx.list.textContent = "";
  ctx.list.hidden = !vis.length;
  ctx.msg.textContent = vis.length
    ? ue && ctx.filt !== "behoben"
      ? ue + " überfällig"
      : ""
    : ctx.filt === "ue"
      ? "Nichts überfällig."
      : ctx.filt === "offen"
        ? "Keine offenen Aufgaben."
        : ctx.filt === "behoben"
          ? "Noch nichts erledigt."
          : "Noch keine Aufgaben.";
  ctx.msg.className = "status" + (ue && ctx.filt !== "behoben" ? " bad" : "");
  vis.forEach(function (x) {
    return maengelZeile(ctx, x);
  });
}

/* Filter-Chips (offen, erledigt, alle) mit Anzahl */
function maengelChips(ctx, all, offen, erl, ue) {
  [
    ["offen", "Offen", offen.length],
    ["ue", "Überfällig", ue],
    ["behoben", "Erledigt", erl.length],
    ["alle", "Alle", all.length]
  ].forEach(function (c) {
    const b = el(
      "button",
      {
        type: "button",
        "class": "btn" + (ctx.filt === c[0] ? " primary" : ""),
        style:
          "flex:1;min-width:0;padding:8px " +
          "2px;font-size:.78rem;line-height:1.25;display:flex;flex-direction:column;align-items:center;" +
          "justify-content:center;gap:2px"
      },
      [
        el("span", { text: c[1], style: "white-space:nowrap" }),
        el("b", { text: String(c[2]), style: "font-size:1rem" })
      ]
    );
    b.setAttribute("aria-label", c[1] + " " + c[2]);
    b.setAttribute("aria-pressed", ctx.filt === c[0] ? "true" : "false");
    b.addEventListener("click", function () {
      ctx.filt = c[0];
      maengelDraw(ctx);
    });
    ctx.chips.appendChild(b);
  });
}

/* Eine Aufgabe oder ein Mangel in der Liste */
function maengelZeile(ctx, x) {
  const col = x.ok ? "#1e8e3e" : x.ue ? "#b3261e" : "#e0c200",
    bar = x.ue ? "#f3b8b8" : "transparent",
    open = ctx.openKey === x.key;
  const dot = el("div", {
    style: "width:26px;height:26px;border-radius:50%;background:" + col + (x.ok || x.ue ? "" : ";opacity:.55"),
    role: "img",
    "aria-label": x.ok ? "erledigt" : x.ue ? "überfällig" : "offen"
  });
  const sub = maengelSiteTxt(x.site) + (x.sub ? " · " + x.sub : "") + (x.zu.length ? " · " + pNames(x.zu) : "");
  const head = el(
    "button",
    {
      type: "button",
      style:
        "display:flex;align-items:center;gap:10px;width:100%;text-align:left;background:none;border:0;" +
        "padding:12px 10px 12px 12px;border-left:6px solid " +
        bar +
        ";text-decoration:none;font:inherit;color:inherit;cursor:pointer",
      "aria-expanded": String(open)
    },
    [
      el("div", { style: "flex:1;min-width:0" }, [
        el("div", {
          style: "font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",
          text: x.titel || "(ohne Text)"
        }),
        el("div", {
          "class": "mut",
          style: "font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap",
          text: sub
        }),
        el("span", {
          style: "font-size:.72rem;background:#e8e3f6;color:#2a1a5e;border-radius:10px;padding:1px 7px",
          text: x.typ === "m" ? "Mangel" : "Aufgabe"
        })
      ]),
      el("div", { style: "text-align:center;min-width:76px" }, [
        dot,
        el("div", {
          "class": "mut",
          style: "font-size:.8rem;margin-top:2px",
          text: x.frist ? abFristTxt(x.frist) : "ohne Frist"
        })
      ]),
      el("span", { "aria-hidden": "true", text: open ? "⌃" : "›", style: "font-size:1.3rem;opacity:.5" })
    ]
  );
  const card = el(
    "div",
    { "class": "srow", style: "padding:0;display:block;border-bottom:1px solid var(--line,#ddd)" },
    [head]
  );
  head.addEventListener("click", function () {
    ctx.openKey = open ? "" : x.key;
    maengelDraw(ctx);
  });
  if (open) {
    const info =
      (x.frist ? "Frist: " + abLang(x.frist) : "Keine Frist") +
      (x.zu.length ? " · Zuständig: " + pNames(x.zu) : "") +
      (x.ok && x.okts ? " · erledigt am " + abFristTxt(x.okts) + (x.okvon ? " von " + pName(x.okvon) : "") : "") +
      (x.typ === "a" && x.a.ersteller ? " · von " + pName(x.a.ersteller) : "");
    card.appendChild(
      el("div", { style: "padding:0 12px 4px" }, [
        el("div", { style: "white-space:pre-wrap;font-weight:600", text: x.titel || "" }),
        x.text
          ? el("div", { style: "white-space:pre-wrap;margin-top:4px", text: x.text })
          : document.createTextNode(""),
        el("div", { "class": "mut", style: "font-size:.85rem;margin:6px 0 10px", text: info })
      ])
    );
    if (x.typ === "a" && x.a.id) {
      const fv = fotoGet("regie", "AUF|" + x.a.id + "|v", { head: "Fotos vom Büro" }),
        fe = fotoGet("regie", "AUF|" + x.a.id + "|e", { head: "Fotos nach der Arbeit", btn: "📷 Foto hinzufügen" });
      fv.load();
      fe.load();
      card.appendChild(el("div", { "class": "fro", style: "padding:0 12px" }, [fv.node]));
      card.appendChild(el("div", { style: "padding:0 12px" }, [fe.node]));
    }
    const go = el("button", {
      type: "button",
      "class": "btn" + (x.ok ? "" : " primary"),
      style: "margin:0 12px 12px",
      text: x.ok ? "Wieder öffnen" : ctx.staff ? "✓ Erledigt" : "✓ Erledigt melden"
    });
    go.addEventListener("click", async function () {
      await maengelToggle(ctx, x);
      ctx.openKey = "";
      maengelDraw(ctx);
    });
    card.appendChild(go);
    if (x.typ === "a" && (x.a.mine || ctx.staff)) {
      const ed = el("button", { type: "button", "class": "btn", style: "margin:0 12px 12px", text: "Bearbeiten" });
      ed.addEventListener("click", function () {
        maengelForm(ctx, x.a);
      });
      card.appendChild(ed);
    }
  }
  ctx.list.appendChild(card);
}
function closeAbnahme() {
  const o = $("abnahme");
  if (o) o.remove();
}
