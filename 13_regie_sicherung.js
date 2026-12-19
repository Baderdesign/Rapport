"use strict";
/* Wochenrapport / Bader Design: Teil 13_regie_sicherung (Ladereihenfolge siehe index.html) */
/* ---------- Regie-Rapport aus Stunden und Baustellenrapporten erstellen (nur Administratoren) ---------- */
var RG_FUNK = [
  "Polier / Meister",
  "Vorarbeiter",
  "Kundenmaler",
  "Maler",
  "Verputzer / Grundeur",
  "Hilfsarbeiter",
  "Lehrling"
];
function closeRegieGen() {
  const o = $("regiegen");
  if (o) o.remove();
}
function openRegieGen(nr) {
  const ctx = {};
  closeRegieGen();
  ctx.busy = false;
  ctx.res = null;
  let mon = mondayOf(new Date());
  ctx.wk = el("input", { type: "date", "aria-label": "Montag der Woche" });
  ctx.wk.value = key(mon);
  const prev = el("button", { type: "button", "class": "btn", text: "‹", "aria-label": "Vorherige Woche" }),
    next = el("button", { type: "button", "class": "btn", text: "›", "aria-label": "Nächste Woche" });
  ctx.msg = el("div", { "class": "status", role: "status" });
  ctx.pbox = el("div", {});
  ctx.lbox = el("div", {});
  ctx.tot = el("div", { "class": "status" });
  ctx.sentBox = el("div", { role: "status" });
  ctx.wkRg = [];
  const go = el("button", { type: "button", "class": "btn primary", text: "Regie-Rapport erstellen" }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  let info = siteByNr(nr);
  ctx.pers = [];
  ctx.lines = [];
  ctx.extra = [];
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Regie-Rapport aus Rapporten" }),
    el("p", { text: nr + (info && info.n ? " · " + info.n : "") }),
    el("div", { style: "display:flex;gap:6px;align-items:center" }, [prev, ctx.wk, next]),
    ctx.sentBox,
    ctx.msg,
    el("div", { "class": "lbl", text: "Mitarbeitende (Stunden aus den Wochenrapporten)" }),
    ctx.pbox,
    el("div", { "class": "lbl", text: "Ausgeführte Arbeiten (aus den Baustellenrapporten)" }),
    ctx.lbox,
    ctx.tot,
    el("div", { "class": "actions" }, [go, cl]),
    el("div", {
      "class": "status",
      text: "Der Regie-Rapport öffnet sich zum Prüfen und Ändern. Erst mit «Speichern» wird er abgelegt."
    })
  ]);
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "regiegen",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Regie aus Rapporten"
    },
    [sheet]
  );

  prev.addEventListener("click", function () {
    regieGenShift(ctx, nr, -1);
  });
  next.addEventListener("click", function () {
    regieGenShift(ctx, nr, 1);
  });
  ctx.wk.addEventListener("change", regieGenLoad.bind(null, ctx, nr));
  go.addEventListener("click", function () {
    const m0 = regieGenMondayVal(ctx);
    if (!m0 || !ctx.res) return;
    if (
      ctx.wkRg.length &&
      !confirm(
        "Für diese Woche gibt es schon " +
          ctx.wkRg
            .map(function (q) {
              return "Nr. " + q.nr + (q.sent ? " (verschickt " + q.sent + ")" : "");
            })
            .join(", ") +
          ". Trotzdem ein neues Regie-Rapport erstellen?"
      )
    )
      return;
    let rows = [],
      over = false;
    ctx.pers.forEach(function (p) {
      if (!p.cb.checked) return;
      rows.push({
        l: p.fs.value + ": " + p.name,
        h: p.min.map(function (m) {
          return m ? hm(m) : "";
        })
      });
    });
    ctx.extra.forEach(function (x) {
      if (x.cb.checked && x.nm.value.trim())
        rows.push({ l: x.fs.value + ": " + x.nm.value.trim(), h: ["", "", "", "", ""] });
    });
    if (rows.length > RG_ROWS.length) {
      over = true;
      rows = rows.slice(0, RG_ROWS.length);
    }
    const draft = {
      datum: "",
      auftraggeber: "",
      baustelle: nr + (info && info.n ? " " + info.n : ""),
      montag: key(m0),
      arbeiten: ctx.lines
        .filter(function (l) {
          return l.cb.checked;
        })
        .map(function (l) {
          return l.z;
        })
        .join("\n"),
      transporte: "",
      total: "",
      rows: rows,
      mat: [{ b: "Kleinmaterial", e: "", t: "" }]
    };
    closeRegieGen();
    openRegie({ nr: nr, draft: draft });
    if (over)
      toast("Mehr als " + RG_ROWS.length + " Personen: nur die ersten " + RG_ROWS.length + " wurden übernommen.");
  });
  cl.addEventListener("click", closeRegieGen);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeRegieGen();
  });
  document.body.appendChild(ov);
  regieGenLoad(ctx, nr);
}

function regieGenMondayVal(ctx) {
  const v = ctx.wk.value;
  if (!v) return null;
  return mondayOf(fromKey(v));
}

function regieGenBox(checked, on) {
  const c = el("input", { type: "checkbox", "aria-label": "Einschliessen" });
  c.checked = checked;
  c.style.cssText = "width:1.3em;height:1.3em;flex:none;min-height:0";
  c.addEventListener("change", on);
  return c;
}

function regieGenSums(ctx) {
  let t = 0;
  ctx.pers.forEach(function (p) {
    if (p.cb.checked)
      p.min.forEach(function (m) {
        t += m;
      });
  });
  ctx.tot.textContent =
    "Vorschau: Total " +
    hm(t) +
    " Std. (" +
    ctx.pers.filter(function (p) {
      return p.cb.checked;
    }).length +
    " Personen aus den Rapporten)";
}

function regieGenFuncSel(def) {
  const s2 = el(
    "select",
    { "aria-label": "Funktion" },
    RG_FUNK.map(function (f) {
      return el("option", { value: f, text: f });
    })
  );
  s2.value = def || "Maler";
  s2.style.cssText = "flex:none;max-width:9.5em";
  return s2;
}

function regieGenDraw(ctx) {
  ctx.pbox.textContent = "";
  ctx.lbox.textContent = "";
  ctx.pers = [];
  ctx.lines = [];
  const m0 = regieGenMondayVal(ctx),
    days = [0, 1, 2, 3, 4].map(function (i) {
      return key(addDays(m0, i));
    });
  const heads = days.map(function (d) {
    const x = fromKey(d);
    return x.getDate() + "." + (x.getMonth() + 1);
  });
  ctx.res.cols.forEach(function (em) {
    const min = days.map(function (d) {
      const r = ctx.res.rows.filter(function (x) {
        return x.day === d;
      })[0];
      return r && r.hours[em] ? Math.round(r.hours[em]) : 0;
    });
    const cb = regieGenBox(true, regieGenSums.bind(null, ctx)),
      fs = regieGenFuncSel("Maler"),
      top = el("div", { style: "display:flex;align-items:center;gap:8px" }, [
        cb,
        el("b", { text: rpName(ctx.res, em), style: "flex:1;min-width:0;overflow-wrap:anywhere" }),
        fs
      ]);
    const hr = el(
      "div",
      { style: "display:grid;grid-template-columns:repeat(5,1fr);gap:4px;margin-top:4px" },
      min.map(function (m, i) {
        return el(
          "div",
          { style: "border:1px solid var(--line);border-radius:6px;text-align:center;padding:3px 0;font-size:.85em" },
          [
            el("small", { text: heads[i], style: "display:block;color:var(--muted);font-size:.75em" }),
            el("span", {
              text: m ? hm(m) : ctx.res.fehlt && ctx.res.fehlt[days[i] + "|" + em] ? "fehlt" : "–",
              style: !m && ctx.res.fehlt && ctx.res.fehlt[days[i] + "|" + em] ? "color:#9b1c1c;font-size:.8em" : ""
            })
          ]
        );
      })
    );
    ctx.pbox.appendChild(el("div", { "class": "editbox" }, [top, hr]));
    ctx.pers.push({ cb: cb, fs: fs, name: rpName(ctx.res, em), min: min });
  });
  if (!ctx.res.cols.length)
    ctx.pbox.appendChild(
      el("div", { "class": "status", text: "In dieser Woche gibt es keine Stunden für diese Baustelle." })
    );
  const add = el("button", { type: "button", "class": "btn", text: "+ Weitere Person von Hand" });
  add.addEventListener("click", function () {
    const nm = el("input", { type: "text", placeholder: "Name", "aria-label": "Name" });
    nm.style.cssText = "flex:1;min-width:0";
    const fs = regieGenFuncSel("Maler"),
      cb = regieGenBox(true, regieGenSums.bind(null, ctx));
    const row = el("div", { "class": "editbox" }, [
      el("div", { style: "display:flex;align-items:center;gap:8px" }, [cb, nm, fs]),
      el("div", { "class": "status", text: "Stunden trägst du im Regie-Rapport selbst ein." })
    ]);
    ctx.extra.push({ cb: cb, fs: fs, nm: nm });
    ctx.pbox.insertBefore(row, add);
  });
  ctx.pbox.appendChild(add);
  let n = 0;
  ctx.res.rows.forEach(function (d) {
    if (days.indexOf(d.day) < 0) return;
    d.texts
      .map(function (it) {
        return { z: rpItemText(ctx.res, d, it).trim(), reg: !!it.regie };
      })
      .filter(function (o) {
        return o.z;
      })
      .sort(function (a2, b2) {
        return (b2.reg ? 1 : 0) - (a2.reg ? 1 : 0);
      })
      .forEach(function (o) {
        const z = o.z,
          cb = regieGenBox(true, function () {}),
          x = fromKey(d.day),
          t = el("div", { style: "flex:1;min-width:0" }, [
            el("small", { text: x.getDate() + "." + (x.getMonth() + 1) + "  ", style: "color:var(--muted)" }),
            el("b", { text: o.reg ? "R " : "", style: "color:var(--accent-text)" }),
            el("span", { text: z, style: "overflow-wrap:anywhere" })
          ]);
        ctx.lbox.appendChild(el("div", { style: "display:flex;gap:8px;align-items:flex-start;margin:6px 0" }, [cb, t]));
        ctx.lines.push({ cb: cb, z: z });
        n++;
      });
  });
  if (!n)
    ctx.lbox.appendChild(
      el("div", {
        "class": "status",
        text:
          "Für diese Woche wurden keine Baustellenrapporte geschrieben. Du kannst die Arbeiten im " +
          "Regie-Rapport selbst eintragen."
      })
    );
  regieGenSums(ctx);
}

async function regieGenLoad(ctx, nr) {
  const m0 = regieGenMondayVal(ctx);
  if (!m0 || ctx.busy) return;
  if (!sb || !user) {
    ctx.msg.textContent = "Bitte zuerst anmelden.";
    return;
  }
  if (!navigator.onLine) {
    ctx.msg.textContent = "Keine Verbindung.";
    return;
  }
  ctx.busy = true;
  ctx.msg.textContent = "Einen Moment …";
  ctx.msg.className = "status";
  ctx.extra = [];
  const a = key(m0),
    b = key(addDays(m0, 4));
  try {
    const w = await sb.rpc("firma_wochen", { p_von: a, p_bis: b });
    if (w.error) {
      ctx.msg.textContent = sharedMsg(w.error);
      ctx.msg.className = "status bad";
      ctx.busy = false;
      return;
    }
    const r = await sb.rpc("firma_reports", { p_von: a, p_bis: b });
    const reps = r.error ? [] : r.data || [];
    ctx.res = rpBuild(nr, a, b, w.data || [], reps, await stPull(a, b));
    ctx.msg.textContent = "";
    regieGenDraw(ctx);
  } catch (e) {
    ctx.msg.textContent = sharedMsg(e);
    ctx.msg.className = "status bad";
  }
  /* gibt es für diese Woche schon ein Regie-Rapport? (Warnung gegen doppeltes Erstellen oder Verschicken) */
  ctx.wkRg = [];
  ctx.sentBox.textContent = "";
  ctx.sentBox.className = "";
  try {
    const rl = await sb.rpc("regie_list", { p_site: nr });
    if (!rl.error && Array.isArray(rl.data)) {
      rl.data.forEach(function (x) {
        const dd = rgNorm(x.data);
        if (dd.montag === key(m0)) ctx.wkRg.push({ nr: x.nr, sent: dd.sent || rgSentGet(nr, x.nr) });
      });
      if (ctx.wkRg.length) {
        const sn = ctx.wkRg.filter(function (q) {
          return q.sent;
        });
        ctx.sentBox.className = "status " + (sn.length ? "ok" : "warn");
        ctx.sentBox.style.cssText = "font-weight:600;margin:8px 0";
        ctx.sentBox.textContent = sn.length
          ? "✓ Verschickt am " +
            sn
              .map(function (q) {
                return q.sent;
              })
              .join(", ")
          : "Für diese Woche gibt es schon: " +
            ctx.wkRg
              .map(function (q) {
                return "Nr. " + q.nr;
              })
              .join(", ") +
            " (noch nicht als verschickt markiert).";
      }
    }
  } catch (e) {
    logFehler("13_regie_sicherung load", e);
  }
  ctx.busy = false;
}

function regieGenShift(ctx, nr, n) {
  const m0 = regieGenMondayVal(ctx) || mondayOf(new Date());
  ctx.wk.value = key(addDays(m0, n * 7));
  regieGenLoad(ctx, nr);
}
function openJahr() {
  const ctx = {};
  closeJahr();
  ctx.yr = new Date().getFullYear();
  ctx.R = null;
  ctx.saved = {};
  const msg = el("div", { "class": "status", role: "status" }),
    yl = el("b", { text: String(ctx.yr), style: "min-width:3.5em;text-align:center" });
  const prev = el("button", { type: "button", "class": "btn", text: "‹", "aria-label": "Vorjahr" }),
    next = el("button", { type: "button", "class": "btn", text: "›", "aria-label": "Nächstes Jahr" });
  const pdf = el("button", { type: "button", "class": "btn primary", text: "PDF erstellen" }),
    close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  ctx.wrap = el("div", {
    tabindex: "0",
    role: "region",
    "aria-label": "Jahrestabelle",
    style: "overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:10px"
  });
  ctx.manual = el("div", { "class": "editbox" });
  ctx.sumEl = el("div", { "class": "big", style: "font-size:1rem" });
  const sheet = el("div", { "class": "sheet bil", style: "max-width:min(1100px,96vw)" }, [
    el("h2", { text: "Jahresübersicht" }),
    el("p", {
      text:
        "Nur für dich. Alle Zeiten in Std.Min. Feiertage und weitere Absenzen trägst du in der " +
        "Monatsübersicht ein, die Vorjahreswerte unten."
    }),
    el("div", { "class": "actions", style: "align-items:center" }, [prev, yl, next]),
    msg,
    ctx.wrap,
    ctx.manual,
    el("div", { "class": "actions" }, [pdf, close])
  ]);
  let ov = el(
    "div",
    { "class": "overlay sites", id: "jahr", role: "dialog", "aria-modal": "true", "aria-label": "Jahresübersicht" },
    [sheet]
  );
  ctx.cells = [];

  prev.addEventListener("click", function () {
    ctx.yr--;
    yl.textContent = String(ctx.yr);
    jahrBuild(ctx);
  });
  next.addEventListener("click", function () {
    ctx.yr++;
    yl.textContent = String(ctx.yr);
    jahrBuild(ctx);
  });
  pdf.addEventListener("click", async function () {
    let mb = memberGet(),
      doc = null;
    try {
      doc = buildJahrPdf(ctx.R, state.name || lsGet("wr2:name") || "", (mb && mb.firma) || "");
    } catch (e) {
      logFehler("13_regie_sicherung Jahres-PDF", e);
    }
    if (!doc) {
      msg.textContent = "Das PDF konnte nicht erstellt werden.";
      msg.className = "status bad";
      return;
    }
    await sharePdf(doc, "Jahresuebersicht_" + ctx.yr + ".pdf", "Jahresübersicht");
  });
  close.addEventListener("click", closeJahr);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeJahr();
  });
  document.body.appendChild(ov);
  jahrBuild(ctx);
}

function jahrStore(ctx) {
  lsSet(JY + ctx.yr, JSON.stringify(ctx.saved));
}

function jahrRefresh(ctx) {
  ctx.R = jahrCalc(ctx.yr);
  const rows = jahrRows(ctx.R);
  rows.forEach(function (r, ri) {
    ctx.cells[ri].forEach(function (td, k) {
      td.textContent = k < 12 ? r.v[k] : r.j;
    });
  });
  ctx.sumEl.textContent =
    "Stundensaldo Übertrag " +
    (ctx.yr + 1) +
    ": " +
    hmS(ctx.R.saldo) +
    "   ·   Ferien Übertrag: " +
    hmS(ctx.R.fuebertrag);
}

function jahrBuild(ctx) {
  ctx.saved = jahrLoad(ctx.yr);
  ctx.R = jahrCalc(ctx.yr);
  const rows = jahrRows(ctx.R);
  ctx.wrap.textContent = "";
  ctx.cells = [];
  const tb = el("table", {
    style: "border-collapse:collapse;font-size:.78rem;font-variant-numeric:tabular-nums;width:100%"
  });
  const th = "padding:4px 6px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink)";
  tb.appendChild(
    el(
      "tr",
      {},
      [el("th", { style: "position:sticky;left:0;background:var(--surface);min-width:11em" })].concat(
        JMON.map(function (m) {
          return el("th", { text: m, style: th });
        }),
        [el("th", { text: "Jahr", style: th })]
      )
    )
  );
  rows.forEach(function (r) {
    const tds = [],
      tr = el("tr", {});
    tr.appendChild(
      el("td", {
        text: r.l,
        style:
          "position:sticky;left:0;background:var(--surface);padding:4px 6px;border:1px solid " +
          "var(--line);white-space:nowrap;font-weight:" +
          (r.b ? 700 : 400)
      })
    );
    for (let k = 0; k < 12; k++) {
      const td = el("td", { text: r.v[k], style: tdStyle(r.b) });
      tds.push(td);
      tr.appendChild(td);
    }
    const tj = el("td", { text: r.j, style: tdStyle(1) });
    tds.push(tj);
    tr.appendChild(tj);
    ctx.cells.push(tds);
    tb.appendChild(tr);
  });
  ctx.wrap.appendChild(tb);
  ctx.manual.textContent = "";
  function fld(label, key) {
    const ip = el("input", {
      type: "text",
      inputmode: "text",
      autocomplete: "off",
      placeholder: "0.00",
      "aria-label": label
    });
    ip.value = ctx.saved[key] || "";
    ip.addEventListener("input", function () {
      ctx.saved[key] = ip.value.trim();
      jahrStore(ctx);
      jahrRefresh(ctx);
    });
    return el("label", {}, [el("span", { "class": "lbl", text: label }), ip]);
  }
  ctx.manual.appendChild(el("div", { "class": "lbl", text: "Von Hand (Std.Min)" }));
  if (pensSrv()) ctx.manual.appendChild(pensInfo(ctx.yr, 0));
  else ctx.manual.appendChild(fld("Anstellung in % (z. B. 100 oder 80)", "pct"));
  ctx.manual.appendChild(fld("Saldo Vorjahr (auch minus möglich)", "sv"));
  ctx.manual.appendChild(fld("Ferienguthaben Vorjahr", "fv"));
  ctx.manual.appendChild(fld("Ferienguthaben nach GAV", "fg"));
  ctx.manual.appendChild(ctx.sumEl);
  jahrRefresh(ctx);
}
function openMonat() {
  const ctx = {};
  closeJahr();
  let now = new Date();
  ctx.yr = now.getFullYear();
  ctx.mo = now.getMonth();
  ctx.R = null;
  ctx.saved = {};
  ctx.zs = zsGet();
  const msg = el("div", { "class": "status", role: "status" });
  ctx.ml = el("b", { style: "min-width:9em;text-align:center" });
  const prev = el("button", { type: "button", "class": "btn", text: "‹", "aria-label": "Vormonat" }),
    next = el("button", { type: "button", "class": "btn", text: "›", "aria-label": "Nächster Monat" });
  const pdf = el("button", { type: "button", "class": "btn primary", text: "PDF erstellen" }),
    close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  ctx.wrap = el("div", {
    tabindex: "0",
    role: "region",
    "aria-label": "Monatstabelle",
    style: "overflow-x:auto;-webkit-overflow-scrolling:touch;border:1px solid var(--line);border-radius:10px"
  });
  ctx.manual = el("div", { "class": "editbox" });
  ctx.head = el("div", { "class": "big", style: "font-size:.95rem" });
  const sheet = el("div", { "class": "sheet bil", style: "max-width:min(1100px,96vw)" }, [
    el("h2", { text: "Arbeitszeitkontrolle" }),
    el("p", {
      text:
        "Nur für dich. Alle Zeiten in Std.Min. Weiss kommt aus dem Wochenrapport, die Felder mit Rahmen " +
        "trägst du von Hand ein (z. B. 8.00)."
    }),
    el("div", { "class": "actions", style: "align-items:center" }, [prev, ctx.ml, next]),
    msg,
    ctx.head,
    ctx.wrap,
    ctx.manual,
    el("div", { "class": "actions" }, [pdf, close])
  ]);
  let ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "monat",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Arbeitszeitkontrolle"
    },
    [sheet]
  );
  ctx.cells = [];
  ctx.lastMo = null;

  prev.addEventListener("click", function () {
    ctx.mo--;
    if (ctx.mo < 0) {
      ctx.mo = 11;
      ctx.yr--;
    }
    monatBuild(ctx);
  });
  next.addEventListener("click", function () {
    ctx.mo++;
    if (ctx.mo > 11) {
      ctx.mo = 0;
      ctx.yr++;
    }
    monatBuild(ctx);
  });
  pdf.addEventListener("click", async function () {
    ctx.R = jahrCalc(ctx.yr);
    let mb = memberGet(),
      doc = null;
    try {
      doc = buildMonatPdf(ctx.R, ctx.mo, state.name || lsGet("wr2:name") || "", (mb && mb.firma) || "");
    } catch (e) {
      logFehler("13_regie_sicherung Monats-PDF", e);
    }
    if (!doc) {
      msg.textContent = "Das PDF konnte nicht erstellt werden.";
      msg.className = "status bad";
      return;
    }
    await sharePdf(doc, "Arbeitszeitkontrolle_" + ctx.yr + "-" + pad(ctx.mo + 1) + ".pdf", "Arbeitszeitkontrolle");
  });
  close.addEventListener("click", closeJahr);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeJahr();
  });
  document.body.appendChild(ov);
  monatBuild(ctx);
}

function monatStore(ctx) {
  monSave(ctx.yr, ctx.mo, ctx.saved);
}

function monatRefresh(ctx) {
  ctx.R = jahrCalc(ctx.yr);
  const M = ctx.R.M[ctx.mo];
  ctx.lastMo = monRows(ctx.R, ctx.mo);
  ctx.head.textContent =
    "Saldo für das Jahr im " +
    MNAME[ctx.mo] +
    ": " +
    (M.show ? hmS(M.saldo) : "–") +
    "   ·   Saldo Monat +/-: " +
    (M.show ? hmS(M.diff) : "–") +
    "   ·   Total inkl. Zuschläge: " +
    hmS(M.tot) +
    " von " +
    hm(M.soll);
  ctx.lastMo.rows.forEach(function (r, ri) {
    if (r.man) return;
    ctx.cells[ri].forEach(function (td, k) {
      td.textContent = r.v[k];
    });
  });
}

function monatBuild(ctx) {
  ctx.ml.textContent = MNAME[ctx.mo] + " " + ctx.yr;
  ctx.saved = monLoad(ctx.yr, ctx.mo);
  ["ft", "ab", "z3"].forEach(function (k) {
    if (!ctx.saved[k]) ctx.saved[k] = {};
  });
  ctx.R = jahrCalc(ctx.yr);
  ctx.lastMo = monRows(ctx.R, ctx.mo);
  monatBuildTabelle(ctx);
  monatBuildManuell(ctx);
  monatRefresh(ctx);
}

/* Tabelle des Monats: Kalenderwochen, Tage, Stunden */
function monatBuildTabelle(ctx) {
  ctx.wrap.textContent = "";
  ctx.cells = [];
  const tb = el("table", { style: "border-collapse:collapse;font-size:.74rem;font-variant-numeric:tabular-nums" }),
    th = "padding:3px 4px;border:1px solid var(--line);background:var(--surface-2);color:var(--ink);min-width:3.6em";
  const kwr = el("tr", {}, [
    el("td", {
      text: "Kalenderwoche",
      style:
        "position:sticky;left:0;background:var(--surface);padding:3px 6px;border:1px solid " +
        "var(--line);white-space:nowrap"
    })
  ]);
  let i2 = 1;
  while (i2 <= ctx.lastMo.last) {
    const dt = new Date(ctx.yr, ctx.mo, i2),
      wd = (dt.getDay() + 6) % 7,
      span = Math.min(ctx.lastMo.last - i2 + 1, 7 - wd);
    kwr.appendChild(
      el("td", {
        text: String(isoWeek(dt).w),
        colspan: String(span),
        style: "text-align:center;border:1px solid var(--line)"
      })
    );
    i2 += span;
  }
  tb.appendChild(kwr);
  tb.appendChild(
    el(
      "tr",
      {},
      [el("th", { text: "Tag", style: th + ";position:sticky;left:0;min-width:13em;text-align:left" })].concat(
        ctx.lastMo.days.map(function (d) {
          const w = new Date(ctx.yr, ctx.mo, d).getDay();
          return el("th", { text: String(d), style: th + (w === 0 || w === 6 ? ";color:#c0392b" : "") });
        })
      )
    )
  );
  tb.appendChild(
    el(
      "tr",
      {},
      [
        el("td", {
          text: "Wochentag",
          style: "position:sticky;left:0;background:var(--surface);padding:3px 6px;border:1px solid var(--line)"
        })
      ].concat(
        ctx.lastMo.days.map(function (d) {
          const w = new Date(ctx.yr, ctx.mo, d).getDay();
          return el("td", {
            text: WDS[w],
            style:
              "text-align:center;border:1px solid var(--line);" +
              (w === 0 || w === 6 ? "background:var(--surface-2)" : "")
          });
        })
      )
    )
  );
  ctx.lastMo.rows.forEach(function (r) {
    const tds = [],
      tr = el("tr", {});
    tr.appendChild(
      el("td", {
        text: r.l,
        style:
          "position:sticky;left:0;background:var(--surface);padding:3px 6px;border:1px solid " +
          "var(--line);white-space:nowrap;font-weight:" +
          (r.b ? 700 : 400)
      })
    );
    ctx.lastMo.days.forEach(function (d, k) {
      const w = new Date(ctx.yr, ctx.mo, d).getDay(),
        we = w === 0 || w === 6,
        td = el("td", { style: tdStyle(r.b) + (we ? ";background:var(--surface-2)" : "") });
      if (r.man && (r.key === "z3" || !we)) {
        const ip = el("input", {
          type: "text",
          inputmode: "decimal",
          autocomplete: "off",
          "aria-label": r.l + " " + d + "." + (ctx.mo + 1) + ".",
          style: "width:3.3em;min-height:0;height:1.8em;font-size:.74rem;text-align:right;padding:1px 3px"
        });
        ip.value = (ctx.saved[r.key] || {})[d] || "";
        (function (key, dd, inp) {
          inp.addEventListener("input", function () {
            const v = inp.value.trim();
            if (v) ctx.saved[key][dd] = v;
            else delete ctx.saved[key][dd];
            monatStore(ctx);
            monatRefresh(ctx);
          });
        })(r.key, d, ip);
        td.appendChild(ip);
      } else if (!r.man) td.textContent = r.v[k];
      tds.push(td);
      tr.appendChild(td);
    });
    ctx.cells.push(tds);
    tb.appendChild(tr);
  });
  ctx.wrap.appendChild(tb);
}

/* Manuelle Angaben: Pensum, Gutschriften, Zuschläge */
function monatBuildManuell(ctx) {
  ctx.manual.textContent = "";

  if (pensSrv()) ctx.manual.appendChild(pensInfo(ctx.yr, ctx.mo));
  else {
    ctx.manual.appendChild(
      el("div", { "class": "lbl", text: "Anstellung (gilt ab diesem Monat, bis du sie wieder änderst)" })
    );
    ctx.manual.appendChild(
      monatBuildFld(
        "Anstellung in % ab " + MNAME[ctx.mo] + " (z. B. 100 oder 80)",
        function () {
          const o = jahrLoad(ctx.yr);
          return (o.pcts || {})[ctx.mo] || "";
        },
        function (v) {
          const o = jahrLoad(ctx.yr);
          o.pcts = o.pcts || {};
          if (String(v).trim()) o.pcts[ctx.mo] = v;
          else delete o.pcts[ctx.mo];
          lsSet(JY + ctx.yr, JSON.stringify(o));
          monatRefresh(ctx);
        },
        String(jahrCalc(ctx.yr).pcts[ctx.mo]).replace(".", ",")
      )
    );
  }
  ctx.manual.appendChild(el("div", { "class": "lbl", text: "Manuelle Korrekturen dieses Monats (Std.Min)" }));
  ctx.manual.appendChild(
    monatBuildFld(
      "Ausbezahlte Stunden Vorjahressaldo",
      function () {
        return ctx.saved.k1;
      },
      monatBuildMset(ctx, "k1")
    )
  );
  ctx.manual.appendChild(
    monatBuildFld(
      "Ausbezahlte Stunden laufendes Jahr (Überstunden)",
      function () {
        return ctx.saved.k2;
      },
      monatBuildMset(ctx, "k2")
    )
  );
  ctx.manual.appendChild(
    monatBuildFld(
      "Gutschrift / Abzug Ferien",
      function () {
        return ctx.saved.k3;
      },
      monatBuildMset(ctx, "k3")
    )
  );
  ctx.manual.appendChild(
    monatBuildFld(
      "Bemerkungen",
      function () {
        return ctx.saved.bem;
      },
      function (v) {
        ctx.saved.bem = v;
        monatStore(ctx);
      },
      "",
      true
    )
  );
  ctx.manual.appendChild(el("div", { "class": "lbl", text: "Zuschläge und Höchstarbeitszeit (gilt für alle Monate)" }));

  ctx.manual.appendChild(
    monatBuildFld(
      "Höchstarbeitszeit pro Woche (Std.Min)",
      function () {
        return ctx.zs.h;
      },
      monatBuildZset(ctx, "h")
    )
  );
  ctx.manual.appendChild(
    monatBuildFld(
      "Zuschlag 1 in % (Überschreitung Höchstarbeitszeit)",
      function () {
        return ctx.zs.r1;
      },
      monatBuildZset(ctx, "r1")
    )
  );
  ctx.manual.appendChild(
    monatBuildFld(
      "Zuschlag 2 in % (Nachtarbeit 20–06 Uhr)",
      function () {
        return ctx.zs.r2;
      },
      monatBuildZset(ctx, "r2")
    )
  );
  ctx.manual.appendChild(
    monatBuildFld(
      "Zuschlag 3 in % (Sonn- und Feiertagsarbeit, Stunden trägst du oben von Hand ein)",
      function () {
        return ctx.zs.r3;
      },
      monatBuildZset(ctx, "r3")
    )
  );
}

function monatBuildFld(label, get, set, ph, area) {
  const ip = el(
    area ? "textarea" : "input",
    area
      ? {
          rows: "2",
          maxlength: "500",
          "aria-label": label,
          style: "display:block;width:100%;box-sizing:border-box;font:inherit;padding:8px"
        }
      : { type: "text", inputmode: "text", autocomplete: "off", placeholder: ph || "0.00", "aria-label": label }
  );
  ip.value = get() || "";
  ip.addEventListener("input", function () {
    set(ip.value.trim());
  });
  return el("label", { style: "display:flex;flex-direction:column;gap:4px" }, [
    el("span", { "class": "lbl", text: label }),
    ip
  ]);
}

function monatBuildMset(ctx, k) {
  return function (v) {
    ctx.saved[k] = v;
    monatStore(ctx);
    monatRefresh(ctx);
  };
}

function monatBuildZset(ctx, k) {
  return function (v) {
    const o = zsGet();
    o[k] = v;
    lsSet(ZS, JSON.stringify(o));
    monatRefresh(ctx);
    monatRebuildLabels(ctx);
  };
}

function monatRebuildLabels(ctx) {
  ctx.zs = zsGet();
}
/* Betreiber der App: kommt aus der Datenbank (Funktion ist_betreiber, SQL «Betreiber_SQL_1»).
     Pro Konto auf dem Gerät gemerkt, damit die Menüs auch ohne Netz stimmen. Die Rechte prüft immer der Server. */
var BETR_STAND = {};
function betrKey() {
  return "wr2:betr:" + ((user && user.id) || "");
}
function isOwner() {
  if (!user) return false;
  const k = betrKey();
  if (BETR_STAND[k] === undefined) BETR_STAND[k] = lsGet(k) === "1";
  return BETR_STAND[k];
}
async function betreiberLaden() {
  if (!sb || !user || !navigator.onLine) return;
  try {
    const r = await sb.rpc("ist_betreiber");
    if (r.error) {
      if (!rpcFehlt(r.error)) throw r.error;
      return;
    }
    const k = betrKey();
    BETR_STAND[k] = r.data === true;
    lsSet(k, BETR_STAND[k] ? "1" : "0");
  } catch (e) {
    logFehler("betreiberLaden", e);
  }
}
function openOwner() {
  const ex = $("owner");
  if (ex) ex.remove();
  const msg = el("div", { "class": "status", role: "status" }),
    list = el("div", { "class": "slist", role: "list" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Inhaber: Firma wechseln" }),
    el("p", {
      text:
        "Du bleibst überall Administrator. Tippe auf eine Firma, um deren Baustellen, Mitarbeiter und " +
        "Auswertung zu sehen."
    }),
    msg,
    list,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "owner", role: "dialog", "aria-modal": "true", "aria-label": "Firma wechseln" },
    [sheet]
  );
  function shut() {
    ov.remove();
  }
  close.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.body.appendChild(ov);
  async function load() {
    msg.textContent = "Einen Moment …";
    try {
      const r = await sb.rpc("inhaber_firmen");
      if (r.error) {
        msg.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message))
          ? "Die Inhaber-Funktion ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
          : sharedMsg(r.error);
        msg.className = "status bad";
        return;
      }
      msg.textContent = "";
      list.textContent = "";
      (r.data || []).forEach(function (f) {
        const t = el("div", { "class": "t" });
        t.appendChild(el("b", { text: f.name }));
        if (f.aktiv) t.appendChild(el("small", { text: "Du siehst gerade diese Firma" }));
        list.appendChild(
          tapRow(t, async function () {
            if (f.aktiv) {
              shut();
              return;
            }
            const e = await sb.rpc("inhaber_firma_setzen", { p_firma: f.name });
            if (e.error) {
              msg.textContent = sharedMsg(e.error);
              msg.className = "status bad";
              return;
            }
            await pullSites();
            shut();
            toast("Du siehst jetzt: " + f.name);
          })
        );
      });
    } catch (e) {
      msg.textContent = sharedMsg(e);
      msg.className = "status bad";
    }
  }
  load();
}
function themeSwitch() {
  const SUN =
      '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 ' +
      '1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/>',
    MOON = '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>',
    NM = { light: "Hell", auto: "Auto", dark: "Dunkel" };
  const bt = el("button", { type: "button", "class": "thbtn" });
  function cur() {
    const t = lsGet("wr_theme");
    return t === "light" || t === "dark" ? t : "auto";
  }
  function draw() {
    const t = cur();
    bt.innerHTML =
      '<svg viewBox="0 0 24 24" aria-hidden="true"' +
      (t === "auto" ? ' style="transform:translate(-2px,-2px)"' : "") +
      ">" +
      (t === "dark" ? MOON : SUN) +
      "</svg>" +
      (t === "auto" ? "<em>A</em>" : "");
    bt.setAttribute("aria-label", "Darstellung: " + NM[t] + ". Tippen zum Wechseln");
    bt.setAttribute("data-t", t);
  }
  function setT(t) {
    lsSet("wr_theme", t);
    if (t === "auto") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", t);
    draw();
  }
  bt.addEventListener("click", function () {
    setT({ light: "auto", auto: "dark", dark: "light" }[cur()]);
  });
  draw();
  return bt;
}
function openMenu() {
  const ctx = {};
  if ($("menu")) {
    closeMenu();
    return;
  }
  ctx.items = [
    [
      "Baustellen-Liste",
      function () {
        openSites("search");
      }
    ],
    [
      "Baustellenrapport",
      function () {
        openReport();
      }
    ],
    [
      "Regie-Rapport",
      function () {
        openRegie();
      }
    ],
    [
      "Abnahmeprotokoll",
      function () {
        openAbnahme();
      }
    ],
    ["Aufgaben", openMaengel],
    [
      "Baustellen-Info",
      function () {
        openColors();
      }
    ],
    [
      "Stundenübersicht",
      function () {
        openGleit();
      }
    ],
    [
      "Feiertage",
      function () {
        openFeiertage();
      }
    ],
    ["Farbverbrauch-Rechner", openFV]
  ];
  menuAdmin(ctx);
  menuBuero(ctx);
  if (isOwner()) {
    ctx.items.push(["Monats- / Jahresübersicht", openUebersicht]);
    ctx.items.push(["Inhaber: Abos", openAbos]);
    ctx.items.push(["Inhaber: Firma wechseln", openOwner]);
    ctx.items.push(["Inhaber: Zugriffe", openZugriffe]);
  }
  (function () {
    return menuStunden(ctx);
  })();
  (function () {
    return menuVerwaltung(ctx);
  })();
  if (memberGet() && memberGet().rolle === "temporaer")
    ctx.items = ctx.items.filter(function (it) {
      return it[0] !== "Farbverbrauch-Rechner";
    }); /* Temporäre brauchen den Farbverbrauch-Rechner nicht */
  ctx.items.push(["Nutzung & Datenschutz", openLegal]);
  menuGruppen(ctx);
  const box = el("div", { "class": "drawer" }, [
    el("div", { style: "display:flex;align-items:center;justify-content:space-between;gap:12px" }, [
      el("h2", { text: "Menü", style: "margin:0" }),
      themeSwitch()
    ])
  ]);
  ctx.items.forEach(function (it) {
    return menuEintrag(box, it);
  });
  box.appendChild(
    el("div", {
      style: "text-align:center;color:var(--muted);font-size:.8rem;padding:10px 0 4px",
      text: "Version " + APP_VER
    })
  );
  setTimeout(function () {
    aufCount();
  }, 150);
  const ov = el(
    "div",
    { "class": "overlay menu", id: "menu", role: "dialog", "aria-modal": "true", "aria-label": "Menü" },
    [box]
  );
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeMenu();
  });
  document.body.appendChild(ov);
  $("menuBtn").setAttribute("aria-expanded", "true");
}

/* Zusätzliche Einträge für Admin */
function menuAdmin(ctx) {
  if (isAdmin()) {
    ctx.items.push(["Spesen", openSpesen]);
    ctx.items.push([
      "Kalkulator",
      null,
      [
        ["Maler-Kalkulator", openKK],
        ["Novacolor", openNC],
        ["Naturofloor", openNF]
      ]
    ]);
    ctx.items.push(["Ausmass", openM2]);
    ctx.items.push(["Dateien ablegen", openDateien]);
    ctx.items.push(["Auswertung pro Baustelle", openBilanz]);
    ctx.items.push(["Rapport-Eingang", openEingang]);
    ctx.items.push([
      "Pensum",
      function () {
        openPensum();
      }
    ]);
    ctx.items.push(["Wochen-Status", openWstat], ["Speicherplatz", openSpeicher]);
    ctx.items.push(["Kunden", openKunden]);
    ctx.items.push(["Neue Registrierungen & Mitarbeiter", openMembers]);
    ctx.items.push(["Temporäre Personen", openTemp]);
    ctx.items.push(["Zeiterfassung", openStempel]);
    ctx.items.push(["Jahresabschluss", openAbschluss]);
    if (!isOwner()) ctx.items.push(["Betreiber-Zugriffe", openZugriffe]);
  }
}

/* Einträge für das Büro */
function menuBuero(ctx) {
  if (isBuero()) {
    ctx.items = [
      [
        "Baustellen-Liste",
        function () {
          openSites("search");
        }
      ],
      [
        "Baustelle hinzufügen",
        function () {
          openSites("add");
        }
      ],
      [
        "Regie-Rapport",
        function () {
          openRegie();
        }
      ],
      [
        "Abnahmeprotokoll",
        function () {
          openAbnahme();
        }
      ],
      ["Aufgaben", openMaengel],
      [
        "Baustellen-Info",
        function () {
          openColors();
        }
      ],
      ["Dateien ablegen", openDateien],
      ["Auswertung pro Baustelle", openBilanz],
      ["Rapport-Eingang", openEingang],
      [
        "Pensum",
        function () {
          openPensum();
        }
      ],
      ["Wochen-Status", openWstat],
      ["Speicherplatz", openSpeicher],
      ["Kunden", openKunden],
      ["Mitarbeiter hinzufügen", openMembers],
      ["Temporäre Personen", openTemp],
      ["Zeiterfassung", openStempel],
      ["Betreiber-Zugriffe", openZugriffe]
    ];
  }
}

/* Stundenübersicht und Monats-/Jahresübersicht als eine Gruppe */
function menuStunden(ctx) {
  /* Stundenübersicht und Monats-/Jahresübersicht zusammen in einem aufklappbaren Eintrag */
  let iS = -1,
    iU = -1;
  ctx.items.forEach(function (it, i) {
    if (it[0] === "Stundenübersicht") iS = i;
    if (it[0] === "Monats- / Jahresübersicht") iU = i;
  });
  if (iS >= 0 && iU >= 0) {
    const fS = ctx.items[iS][1],
      fU = ctx.items[iU][1];
    ctx.items[iS] = [
      "Stundenübersicht",
      null,
      [
        ["Stunden pro Mitarbeiter", fS],
        ["Monats- / Jahresübersicht", fU]
      ]
    ];
    ctx.items.splice(iU, 1);
  }
}

/* Mitarbeiter, Temporäre und Inhaber-Punkte als Gruppe «Verwaltung» */
function menuVerwaltung(ctx) {
  /* Mitarbeiter, Temporäre und Inhaber-Punkte zusammen in einem aufklappbaren Eintrag «Verwaltung» */
  const names = {
    "Neue Registrierungen & Mitarbeiter": "Registrierungen & Mitarbeiter",
    "Mitarbeiter hinzufügen": "Mitarbeiter hinzufügen",
    "Temporäre Personen": "Temporäre Personen",
    "Jahresabschluss": "Jahresabschluss",
    "Inhaber: Abos": "Inhaber: Abos",
    "Inhaber: Firma wechseln": "Inhaber: Firma wechseln",
    "Inhaber: Zugriffe": "Inhaber: Zugriffe",
    "Betreiber-Zugriffe": "Betreiber-Zugriffe"
  };
  let sub = [],
    at = -1,
    rest = [];
  ctx.items.forEach(function (it) {
    if (names[it[0]] && !it[2]) {
      if (at < 0) at = rest.length;
      sub.push([names[it[0]], it[1]]);
    } else rest.push(it);
  });
  if (sub.length > 1) {
    rest.splice(at, 0, ["Mitarbeiter", null, sub]);
    ctx.items = rest;
  }
}

/* Menü für Büro und Admin: Alltag oben, Rest in Gruppen */
function menuGruppen(ctx) {
  if (isAdmin() || isBuero()) {
    /* Aufgeräumtes Menü: Alltag oben, Rest in vier Gruppen */
    const G = {
        "Baustellen": ["Baustellen-Liste", "Baustelle hinzufügen", "Baustellen-Info", "Kunden", "Dateien ablegen"],
        "Auswertung": [
          "Stunden pro Mitarbeiter",
          "Stundenübersicht",
          "Monats- / Jahresübersicht",
          "Auswertung pro Baustelle",
          "Wochen-Status",
          "Rapport-Eingang",
          "Pensum",
          "Spesen"
        ],
        "Rechner": ["Maler-Kalkulator", "Novacolor", "Naturofloor", "Ausmass", "Farbverbrauch-Rechner"]
      },
      D = ["Baustellenrapport", "Regie-Rapport", "Abnahmeprotokoll", "Aufgaben"];
    const flat = [];
    ctx.items.forEach(function (it) {
      if (it[2])
        it[2].forEach(function (c) {
          flat.push(c);
        });
      else flat.push(it);
    });
    const top = [],
      grp = { "Baustellen": [], "Auswertung": [], "Rechner": [], "Verwaltung": [] };
    D.forEach(function (n) {
      flat.forEach(function (it) {
        if (it[0] === n) top.push(it);
      });
    });
    flat.forEach(function (it) {
      if (D.indexOf(it[0]) >= 0) return;
      let g = "Verwaltung";
      Object.keys(G).forEach(function (k) {
        if (G[k].indexOf(it[0]) >= 0) g = k;
      });
      grp[g].push(it);
    });
    ctx.items = top;
    ["Baustellen", "Auswertung", "Rechner", "Verwaltung"].forEach(function (k) {
      if (grp[k].length) ctx.items.push([k, null, grp[k]]);
    });
  }
}

/* Ein Menüeintrag (Knopf oder aufklappbare Gruppe) */
function menuEintrag(box, it) {
  if (it[2]) {
    /* Aufklappbar: Untermenü direkt darunter, es scrollt nach unten ins Bild */
    const b2 = el("button", { type: "button", "class": "btn", text: it[0] + "  ▾", "aria-expanded": "false" }),
      sub = el("div", {
        style:
          "display:flex;flex-direction:column;gap:8px;margin:2px 0 4px " +
          "14px;padding-left:10px;border-left:3px solid var(--gold, #c9a13a)"
      });
    sub.hidden = true;
    it[2].forEach(function (x) {
      const sb2 = el("button", { type: "button", "class": "btn", text: x[0] });
      sb2.addEventListener("click", function () {
        closeMenu();
        x[1]();
      });
      sub.appendChild(sb2);
    });
    b2.addEventListener("click", function () {
      const open = sub.hidden;
      sub.hidden = !open;
      b2.setAttribute("aria-expanded", String(open));
      b2.textContent = it[0] + (open ? "  ▴" : "  ▾");
      if (open)
        setTimeout(function () {
          zeigen(sub.lastChild, { block: "nearest", behavior: "smooth" });
        }, 30);
    });
    box.appendChild(b2);
    box.appendChild(sub);
    return;
  }
  const b = el("button", { type: "button", "class": "btn", text: it[0] });
  if (it[0] === "Aufgaben" && AUF_N) {
    b.setAttribute("aria-label", "Aufgaben, " + AUF_N + " offen für dich");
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
  }
  b.addEventListener("click", function () {
    closeMenu();
    it[1]();
  });
  box.appendChild(b);
}
$("menuBtn").addEventListener("click", openMenu);
$("legalLink").addEventListener("click", function (e) {
  e.preventDefault();
  openLegal();
});
$("regLegal").addEventListener("click", function (e) {
  e.preventDefault();
  e.stopPropagation();
  openLegal();
});

window.addEventListener("online", function () {
  rpFlush();
});

renderSitesInfo();

/* ---------- Sicherung als Datei ---------- */
function renderBackupInfo() {
  const t = lsGet("wr2:backup"),
    d = t ? new Date(t) : null;
  $("backupInfo").textContent = d
    ? "Letzte Datei-Sicherung: " + dmy(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + "."
    : "";
  const b = $("bkState");
  if (!b) return;
  const ok = !!(user || isDemo()) && !cloudOff;
  b.className = "bkstate" + (ok ? "" : " warnbox");
  b.textContent = "";
  b.appendChild(el("span", { "class": "bkchk", text: ok ? "✓" : "!" }));
  const tx = el("span");
  tx.appendChild(el("b", { text: ok ? "Automatisch gesichert" : "Nur auf diesem Gerät" }));
  tx.appendChild(el("small", { text: ok ? " · Cloud Zürich" : " · bitte anmelden" }));
  b.appendChild(tx);
}
function exportBackup() {
  persist(true);
  const o = {
    app: "wochenrapport",
    version: 2,
    exported: new Date().toISOString(),
    name: state.name,
    weeks: {},
    sites: sitesGet()
  };
  localKeys().forEach(function (wk) {
    o.weeks[wk] = localWeek(wk);
  });
  let text = JSON.stringify(o),
    blob = new Blob([text], { type: "application/json" }),
    fn = "Wochenrapport_Sicherung_" + key(new Date()) + ".json",
    file = null;
  try {
    file = new File([blob], fn, { type: "application/json" });
  } catch (e) {
    logFehler("13_regie_sicherung exportBackup", e);
  }
  const fake = {
    output: function () {
      return "data:application/json;charset=utf-8," + encodeURIComponent(text);
    }
  };
  const done = function (msg) {
    lsSet("wr2:backup", new Date().toISOString());
    renderBackupInfo();
    setStatus(msg, "ok");
  };
  if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    navigator.share({ files: [file], title: fn }).then(
      function () {
        done("Sicherung geteilt: " + fn);
      },
      function (e) {
        if (e && e.name === "AbortError") {
          setStatus("Sicherung abgebrochen.", "");
          return;
        }
        showFallback(blob, fake, fn, file, "Sicherung");
        done("Die Sicherung liegt bereit, bitte sichern.");
      }
    );
    return;
  }
  showFallback(blob, fake, fn, file, "Sicherung");
  done("Die Sicherung liegt bereit, bitte sichern.");
}
function hasData(days) {
  return days.some(function (rows) {
    return rows.some(function (e) {
      return e.nr || e.obj || e.von || e.bis || e.abs || e.typ;
    });
  });
}
function exportPdfAll() {
  persist(true);
  const J = window.jspdf && window.jspdf.jsPDF;
  let keys = localKeys().slice().sort(),
    doc = null,
    n = 0;
  try {
    keys.forEach(function (wk) {
      const o = localWeek(wk);
      if (!o) return;
      const days = deserialize(o.days);
      if (!hasData(days)) return;
      doc = buildPdf({ week: wk, name: o.name || state.name || "", days: days, sig: o.sig }, doc);
      n++;
    });
  } catch (e) {
    doc = null;
  }
  if (!J || !doc) {
    setStatus(
      n || !J
        ? "Das PDF konnte nicht erstellt werden. Seite neu laden und nochmals versuchen."
        : "Es gibt noch keine Wochen mit Einträgen.",
      n || !J ? "bad" : ""
    );
    return;
  }
  let blob = doc.output("blob"),
    fn = "Wochenrapport_Alle_Wochen_" + key(new Date()) + ".pdf",
    file = null;
  try {
    file = new File([blob], fn, { type: "application/pdf" });
  } catch (e) {
    logFehler("13_regie_sicherung exportPdfAll", e);
  }
  const done = function (msg) {
    lsSet("wr2:backup", new Date().toISOString());
    renderBackupInfo();
    setStatus(msg, "ok");
  };
  if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    navigator.share({ files: [file], title: fn.replace(/\.pdf$/, "") }).then(
      function () {
        done(n + " Wochen als PDF geteilt.");
      },
      function (e) {
        if (e && e.name === "AbortError") {
          setStatus("Sicherung abgebrochen.", "");
          return;
        }
        showFallback(blob, doc, fn, file, "Sicherung");
        done("Die Sicherung (" + n + " Wochen) liegt bereit, bitte sichern.");
      }
    );
    return;
  }
  showFallback(blob, doc, fn, file, "Sicherung");
  done("Die Sicherung (" + n + " Wochen) liegt bereit, bitte sichern.");
}
$("bkExport").addEventListener("click", exportBackup);
$("bkPdf").addEventListener("click", exportPdfAll);
$("bkImport").addEventListener("click", function () {
  $("bkFile").click();
});
$("bkFile").addEventListener("change", function () {
  const inp = this,
    f = inp.files && inp.files[0];
  if (!f) return;
  const r = new FileReader();
  r.onload = function () {
    try {
      const o = JSON.parse(r.result);
      if (!o || o.app !== "wochenrapport" || !o.weeks) throw new Error("x");
      let n = 0;
      Object.keys(o.weeks).forEach(function (wk) {
        const inc = o.weeks[wk];
        if (!inc || !/^\d{4}-\d{2}-\d{2}$/.test(wk)) return;
        const l = localWeek(wk);
        if (!l || String(inc.updated || "") > String(l.updated || "")) {
          lsSet(WK + wk, JSON.stringify(inc));
          index[wk] = totals(deserialize(inc.days), wk).tot;
          if (user) qAdd(wk);
          n++;
        }
      });
      if (o.name && !lsGet("wr2:name")) lsSet("wr2:name", o.name);
      if (o.sites && o.sites.s) {
        const l0 = sitesGet(),
          mg = sitesMerge(l0, o.sites);
        if (sitesNewer(mg, l0)) sitesPut(mg);
        renderSitesInfo();
      }
      fillPicker();
      loadWeek(state.week);
      if (user) flush();
      setStatus(n + " Woche(n) aus der Sicherung übernommen.", "ok");
    } catch (e) {
      setStatus("Diese Datei ist keine gültige Sicherung.", "bad");
    }
  };
  r.readAsText(f);
  inp.value = "";
});

try {
  $("logoImg").src = window.__ico || document.querySelector('link[rel="apple-touch-icon"]').href;
} catch (e) {
  logFehler("13_regie_sicherung onload", e);
}
