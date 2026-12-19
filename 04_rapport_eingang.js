"use strict";
/* Wochenrapport / Bader Design: Teil 04_rapport_eingang (Ladereihenfolge siehe index.html) */
/* ---------- Rapport ans Büro senden (Mitarbeiter) und Rapport-Eingang mit Export (Büro/Admin) ---------- */
function officeOk() {
  return !!(sb && user && memberGet() && !BADGE && !isDemo());
}
function officeTs(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "" : dm(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
}
async function officeRefresh() {
  const b = $("pdfOffice"),
    s = $("officeSt");
  if (!b || !s) return;
  const ok = officeOk();
  b.hidden = !ok;
  s.hidden = !ok;
  if (!ok) {
    s.textContent = "";
    return;
  }
  if (!navigator.onLine) return;
  let wk = state.week,
    r;
  try {
    r = await sb.rpc("rapport_meine", { p_week: wk });
  } catch (e) {
    return;
  }
  if (wk !== state.week) return;
  if (r.error) {
    if (spMissing(r.error)) {
      b.hidden = true;
      s.hidden = true;
    }
    return;
  }
  const o = (r.data || [])[0];
  s.className = "status";
  if (!o) {
    s.textContent = "";
    return;
  }
  if (o.status === "zurueck") {
    s.className = "status warn";
    s.textContent =
      "Vom Büro zurückgegeben" +
      (o.hinweis ? ": " + String(o.hinweis).replace(/[.!?]*$/, "") : "") +
      ". Bitte korrigieren und neu senden.";
  } else {
    s.className = "status ok";
    s.textContent =
      "Ans Büro gesendet am " + officeTs(o.gesendet) + (o.version > 1 ? " (Version " + o.version + ")" : "") + ".";
  }
}
function officeSend() {
  const btn = $("pdfOffice");
  if (!officeOk() || btn.disabled) return;
  if (!navigator.onLine) {
    setStatus("Zum Senden brauchst du Internet.", "warn");
    return;
  }
  let w = [];
  try {
    w = weekWarnings();
  } catch (e) {
    w = [];
  }
  if (w.length && !$("warnov")) {
    showWarn(w, officeGo);
    return;
  }
  officeGo();
}
async function officeGo() {
  const btn = $("pdfOffice");
  btn.disabled = true;
  try {
    setStatus("Rapport wird gesendet …", "");
    const wk = state.week;
    try {
      await persist(true);
    } catch (e) {
      logFehler("04_rapport_eingang officeGo", e);
    }
    if (!spReady()) {
      setStatus("Die Belegfotos werden noch geladen. Bitte kurz warten und nochmals tippen.", "warn");
      spPrefetch();
      return;
    }
    let doc = null,
      bdoc = null,
      sep = false;
    try {
      bdoc = spBelegeDoc(state); /* eigenes PDF nur mit den Belegen, null ohne Belegfotos */
      if (bdoc) {
        let pr = null;
        try {
          pr = await sb.rpc("rapport_belege_liste", { p_von: wk, p_bis: wk });
        } catch (e) {
          pr = { error: e };
        }
        sep = !(pr && pr.error && spMissing(pr.error));
      } /* Zusatz-SQL vorhanden? sonst alles in einem PDF wie bisher */
      window.__belegSep = !!(bdoc && sep);
      try {
        doc = buildPdf();
      } finally {
        window.__belegSep = false;
      }
      if (doc && bdoc && !sep) spBelegePdf(doc, state);
    } catch (e) {
      doc = null;
    }
    if (!doc) {
      setStatus("Das PDF konnte nicht erstellt werden. Die Woche ist gespeichert. Bitte nochmals versuchen.", "bad");
      return;
    }
    const std = hm(totals(state.days, wk).tot),
      nm = (state.name || "").trim();
    const u = await spUpload(doc.output("blob"), "pdf", "application/pdf");
    if (!u || u.legacy || u.error || !u.path) {
      setStatus(
        "Senden nicht möglich: " +
          (u && u.legacy ? "Der Speicher ist noch nicht eingerichtet." : sharedMsg(u && u.error)) +
          " Die Woche ist gespeichert.",
        "bad"
      );
      return;
    }
    let u2 = null;
    if (bdoc && sep) {
      u2 = await spUpload(bdoc.output("blob"), "pdf", "application/pdf");
      if (!u2 || u2.legacy || u2.error || !u2.path) {
        await spRemove(u.path);
        setStatus(
          "Senden nicht möglich: Die Spesenbelege konnten nicht hochgeladen werden. Die Woche ist gespeichert.",
          "bad"
        );
        return;
      }
    }
    const r = await sb.rpc("rapport_senden", { p_week: wk, p_path: u.path, p_std: std, p_name: nm });
    if (r.error) {
      await spRemove(u.path);
      if (u2) await spRemove(u2.path);
      setStatus(
        spMissing(r.error)
          ? "Der Versand ans Büro ist noch nicht eingerichtet (SQL fehlt)."
          : "Senden fehlgeschlagen: " + sharedMsg(r.error),
        "bad"
      );
      return;
    }
    if (u2) {
      const b2 = await sb.rpc("rapport_beleg_setzen", { p_id: r.data, p_path: u2.path });
      if (b2.error) {
        await spRemove(u2.path);
        setStatus(
          "Der Rapport ist gesendet, aber die Spesenbelege konnten nicht dazu gelegt werden: " +
            sharedMsg(b2.error) +
            " Bitte nochmals senden.",
          "bad"
        );
        await officeRefresh();
        return;
      }
    }
    markSent(wk);
    setStatus(u2 ? "Rapport und Spesenbelege ans Büro gesendet." : "Rapport ans Büro gesendet.", "ok");
    await officeRefresh();
  } catch (e) {
    setStatus("Senden fehlgeschlagen. Die Woche ist gespeichert. Bitte nochmals versuchen.", "bad");
  } finally {
    btn.disabled = false;
  }
}
$("pdfOffice").addEventListener("click", officeSend);

function closeEingang() {
  const o = $("eingang");
  if (o) o.remove();
}
function csvText(a) {
  return (
    "﻿" +
    a
      .map(function (r) {
        return r
          .map(function (c) {
            return '"' + String(c == null ? "" : c).replace(/"/g, '""') + '"';
          })
          .join(";");
      })
      .join("\r\n") +
    "\r\n"
  );
}
function stdMin(s) {
  const p = String(s || "").split(".");
  if (p.length < 1 || isNaN(+p[0])) return null;
  return +p[0] * 60 + +(p[1] || 0);
}
function openEingang() {
  const ctx = {};
  closeEingang();
  ctx.MON = [
    "Januar",
    "Februar",
    "März",
    "April",
    "Mai",
    "Juni",
    "Juli",
    "August",
    "September",
    "Oktober",
    "November",
    "Dezember"
  ];
  ctx.mode = "w";
  ctx.cur = mondayOf(new Date());
  ctx.rows = [];
  ctx.tage = [];
  ctx.korrs = [];
  ctx.members = [];
  ctx.sel = {};
  ctx.bel = {};
  ctx.busy = false;
  ctx.defP = 60;
  ctx.stOk = false;
  ctx.retId = 0;
  ctx.retTxt = "";
  ctx.inc = { pdf: true, st: true, ko: false };
  ctx.msg = el("div", { "class": "status", role: "status" });
  ctx.body = el("div", {});
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Rapport-Eingang" }),
    el("p", {
      text:
        "Hier siehst du die Wochenrapporte, die Mitarbeiter ans Büro gesendet haben. Rapporte kannst du nur " +
        "ansehen und exportieren. Stimmt etwas nicht, gibst du sie mit einem Hinweis zurück. Der " +
        "Mitarbeiter korrigiert selbst und sendet neu."
    }),
    ctx.msg,
    ctx.body,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "eingang", role: "dialog", "aria-modal": "true", "aria-label": "Rapport-Eingang" },
    [sheet]
  );
  close.addEventListener("click", closeEingang);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeEingang();
  });
  document.body.appendChild(ov);

  /* ohne Gross/Klein, Akzente und Reihenfolge */

  eingangLoad(ctx);
}

function eingangSay(ctx, t, c) {
  ctx.msg.textContent = t || "";
  ctx.msg.className = "status" + (c ? " " + c : "");
}

function eingangRng(ctx) {
  if (ctx.mode === "w") {
    const e = addDays(ctx.cur, 6);
    return {
      a: key(ctx.cur),
      b: key(ctx.cur),
      tb: key(e),
      label: "KW " + isoWeek(ctx.cur).w + " (" + dmy(ctx.cur) + " – " + dmy(e) + ")",
      fn: "KW" + pad(isoWeek(ctx.cur).w) + "_" + isoWeek(ctx.cur).y
    };
  }
  const f = new Date(ctx.cur.getFullYear(), ctx.cur.getMonth(), 1),
    l = new Date(ctx.cur.getFullYear(), ctx.cur.getMonth() + 1, 0);
  return {
    a: key(f),
    b: key(l),
    tb: key(addDays(l, 6)),
    label: ctx.MON[f.getMonth()] + " " + f.getFullYear(),
    fn: ctx.MON[f.getMonth()] + "_" + f.getFullYear()
  };
}

function eingangNmKey(v) {
  return fold(v)
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}

function eingangStSum(ctx, r) {
  /* Stempel-Minuten der Woche dieser Person (nur wenn Name übereinstimmt und alle Tage abgeschlossen) */
  let nm = eingangNmKey(r.name),
    em = String(r.email || "").toLowerCase(),
    a = r.week,
    b = key(addDays(fromKey(r.week), 6)),
    sum = 0,
    n = 0;
  if (!nm && !em) return null;
  ctx.tage.forEach(function (x) {
    const ce = String(x.chip_email || "").toLowerCase();
    if (ce ? ce !== em : !nm || eingangNmKey(x.name) !== nm) return;
    const t = String(x.tag).slice(0, 10);
    if (t < a || t > b) return;
    const c = stCalc(x, ctx.defP);
    if (c.work == null) return;
    sum += c.work;
    n++;
  });
  return n ? sum : null;
}

async function eingangLoad(ctx) {
  if (!sb || !user || !navigator.onLine) {
    eingangSay(ctx, "Dafür brauchst du Internet.", "bad");
    return;
  }
  eingangSay(ctx, "Einen Moment …");
  let R = eingangRng(ctx),
    r;
  try {
    r = await sb.rpc("rapport_eingang_liste", { p_von: R.a, p_bis: R.b });
  } catch (e) {
    r = { error: e };
  }
  if (r.error) {
    eingangSay(
      ctx,
      spMissing(r.error)
        ? "Der Rapport-Versand ist in Supabase noch nicht eingerichtet (SQL fehlt)."
        : sharedMsg(r.error),
      "bad"
    );
    ctx.rows = [];
    eingangDraw(ctx);
    return;
  }
  ctx.rows = r.data || [];
  ctx.sel = {};
  ctx.rows.forEach(function (x) {
    if (x.status === "gesendet") ctx.sel[x.id] = true;
  });
  const hint = [];
  ctx.bel = {};
  try {
    /* Spesenbelege-PDFs (Zusatz-SQL); ohne SQL einfach keine */
    const bl = await sb.rpc("rapport_belege_liste", { p_von: R.a, p_bis: R.b });
    if (bl.error && !rpcFehlt(bl.error)) throw bl.error;
    if (Array.isArray(bl.data))
      bl.data.forEach(function (x) {
        if (x.path2) ctx.bel[x.id] = x.path2;
      });
  } catch (e) {
    logFehler("Rapport-Eingang: rapport_belege_liste", e);
    hint.push("Die Spesenbelege konnten nicht geladen werden. Bitte später nochmals öffnen.");
  }
  ctx.members = [];
  try {
    const ml = await sb.rpc("members_list");
    if (ml.error) throw ml.error;
    if (Array.isArray(ml.data)) ctx.members = ml.data;
  } catch (e) {
    logFehler("Rapport-Eingang: members_list", e);
    hint.push("Die Mitarbeiterliste konnte nicht geladen werden: Die Liste «Noch kein Rapport von» fehlt.");
  }
  ctx.tage = [];
  ctx.korrs = [];
  ctx.stOk = false;
  try {
    const t = await sb.rpc("st_admin_tage", { p_d1: R.a, p_d2: R.tb });
    if (!t.error) {
      ctx.tage = t.data || [];
      ctx.stOk = true;
      const c = await sb.rpc("st_cfg_get");
      if (!c.error && typeof c.data === "number") ctx.defP = c.data;
      const k = await sb.rpc("st_admin_korr", { p_d1: R.a, p_d2: R.tb });
      if (!k.error) ctx.korrs = k.data || [];
    }
  } catch (e) {
    logFehler("Rapport-Eingang: Stempeldaten", e);
  }
  eingangSay(ctx, hint.join(" "), hint.length ? "bad" : "");
  eingangDraw(ctx);
}

function eingangNav(ctx, d) {
  if (ctx.mode === "w") ctx.cur = addDays(ctx.cur, 7 * d);
  else ctx.cur = new Date(ctx.cur.getFullYear(), ctx.cur.getMonth() + d, 1);
  eingangLoad(ctx);
}

function eingangChk(on, fn, label) {
  const c = el("input", { type: "checkbox", "aria-label": label });
  c.checked = !!on;
  c.addEventListener("change", function () {
    fn(c.checked);
  });
  return c;
}

function eingangDraw(ctx) {
  ctx.body.textContent = "";
  const R = eingangRng(ctx);
  const ms = el("select", { "aria-label": "Zeitraum" }, [
    el("option", { value: "w", text: "Woche" }),
    el("option", { value: "m", text: "Monat" })
  ]);
  ms.value = ctx.mode;
  ms.addEventListener("change", function () {
    ctx.mode = ms.value;
    ctx.cur = ctx.mode === "w" ? mondayOf(ctx.cur) : new Date(ctx.cur.getFullYear(), ctx.cur.getMonth(), 1);
    eingangLoad(ctx);
  });
  const pv = el("button", { type: "button", "class": "btn", text: "‹", "aria-label": "Zurück" }),
    nx = el("button", { type: "button", "class": "btn", text: "›", "aria-label": "Weiter" });
  pv.addEventListener("click", function () {
    eingangNav(ctx, -1);
  });
  nx.addEventListener("click", function () {
    eingangNav(ctx, 1);
  });
  ms.style.flex = "1";
  ctx.body.appendChild(el("div", { style: "display:flex;gap:8px;align-items:center" }, [pv, ms, nx]));
  ctx.body.appendChild(el("div", { "class": "lbl", text: R.label }));
  if (!ctx.rows.length)
    ctx.body.appendChild(
      el("div", { "class": "status", text: "Für diesen Zeitraum ist noch kein Rapport eingegangen." })
    );
  ctx.rows.forEach(function (r) {
    return eingangZeile(ctx, r);
  });
  eingangFehlende(ctx);
  ctx.body.appendChild(el("div", { "class": "lbl", style: "margin-top:12px", text: "Export" }));
  eingangExportLeiste(ctx);
}

/* Ein eingegangener Rapport mit Ansehen, Belegen und Zurückgeben */
function eingangZeile(ctx, r) {
  let sm = eingangStSum(ctx, r),
    pm = stdMin(r.std),
    stTxt = "";
  if (sm != null && pm != null) {
    const df = Math.abs(sm - pm);
    stTxt = df <= 5 ? "Stempel stimmt (" + hm(sm) + ")" : "Stempel " + hm(sm) + ", Abweichung " + hm(df);
  } else if (ctx.stOk) stTxt = "keine Stempeldaten gefunden";
  const top = el("div", { style: "display:flex;gap:8px;align-items:center" });
  if (r.status === "gesendet")
    top.appendChild(
      eingangChk(
        ctx.sel[r.id],
        function (v) {
          ctx.sel[r.id] = v;
        },
        "Auswählen " + (r.name || r.email)
      )
    );
  top.appendChild(
    el("b", { text: (r.name || r.email || "?") + (ctx.mode === "m" ? " · KW " + isoWeek(fromKey(r.week)).w : "") })
  );
  const st = r.status === "zurueck" ? "zurückgegeben" : "gesendet " + officeTs(r.gesendet);
  const info = el("div", {
    "class": "status" + (stTxt && /Abweichung/.test(stTxt) ? " warn" : ""),
    text:
      (r.std || "–") +
      " Std.Min · " +
      st +
      (r.versionen > 1 ? " · Version " + r.version : "") +
      (stTxt ? " · " + stTxt : "")
  });
  const vw = el("button", { type: "button", "class": "btn", text: "PDF ansehen" }),
    rt = el("button", { type: "button", "class": "btn", text: "Zurückgeben" });
  vw.addEventListener("click", function () {
    return eingangAnsehen(ctx, r);
  });
  rt.addEventListener("click", function () {
    ctx.retId = r.id;
    ctx.retTxt = "";
    eingangDraw(ctx);
  });
  const acts = el("div", { "class": "actions" }, [vw]);
  eingangBelege(ctx, r, acts);
  if (r.status === "gesendet") acts.appendChild(rt);
  const box = el("div", { "class": "srow stack" }, [top, info, acts]);
  if (r.status === "zurueck" && r.hinweis)
    box.appendChild(el("div", { "class": "status", text: "Hinweis: " + r.hinweis }));
  eingangZurueckgeben(ctx, r, box);
  ctx.body.appendChild(box);
}

/* Rapport als PDF ansehen */
async function eingangAnsehen(ctx, r) {
  if (ctx.busy) return;
  ctx.busy = true;
  eingangSay(ctx, "PDF wird geladen …");
  try {
    const d = await spDownload(r.path);
    if (d.error) {
      eingangSay(ctx, "PDF nicht lesbar: " + sharedMsg(d.error), "bad");
      return;
    }
    let fn = eingangPdfName(r),
      f = null;
    try {
      f = new File([d.blob], fn, { type: "application/pdf" });
    } catch (e) {
      logFehler("04_rapport_eingang vw click", e);
    }
    eingangSay(ctx, "");
    showFallback(
      d.blob,
      {
        output: function () {
          return "";
        }
      },
      fn,
      f,
      "PDF"
    );
  } finally {
    ctx.busy = false;
  }
}

/* Belege (Spesen) des Rapports anzeigen */
function eingangBelege(ctx, r, acts) {
  if (ctx.bel[r.id]) {
    const vb = el("button", { type: "button", "class": "btn", text: "Spesenbelege ansehen (PDF)" });
    vb.addEventListener("click", async function () {
      if (ctx.busy) return;
      ctx.busy = true;
      eingangSay(ctx, "PDF wird geladen …");
      try {
        const d2 = await spDownload(ctx.bel[r.id]);
        if (d2.error) {
          eingangSay(ctx, "PDF nicht lesbar: " + sharedMsg(d2.error), "bad");
          return;
        }
        let fn2 = eingangPdfName(r).replace(/^Wochenrapport_/, "Spesenbelege_"),
          f2 = null;
        try {
          f2 = new File([d2.blob], fn2, { type: "application/pdf" });
        } catch (e) {
          logFehler("04_rapport_eingang vb click", e);
        }
        eingangSay(ctx, "");
        showFallback(
          d2.blob,
          {
            output: function () {
              return "";
            }
          },
          fn2,
          f2,
          "PDF"
        );
      } finally {
        ctx.busy = false;
      }
    });
    acts.appendChild(vb);
  }
}

/* Rapport mit Begründung zurückgeben */
function eingangZurueckgeben(ctx, r, box) {
  if (ctx.retId === r.id) {
    const ti = el("input", {
      type: "text",
      maxlength: "300",
      placeholder: "Hinweis an den Mitarbeiter",
      "aria-label": "Hinweis an den Mitarbeiter"
    });
    ti.value = ctx.retTxt;
    ti.addEventListener("input", function () {
      ctx.retTxt = ti.value;
    });
    const ok = el("button", { type: "button", "class": "btn primary", text: "Zurückgeben" }),
      no = el("button", { type: "button", "class": "btn", text: "Abbrechen" });
    no.addEventListener("click", function () {
      ctx.retId = 0;
      eingangDraw(ctx);
    });
    ok.addEventListener("click", async function () {
      if (ctx.busy) return;
      if (!ti.value.trim()) {
        eingangSay(ctx, "Bitte einen kurzen Hinweis schreiben.", "bad");
        return;
      }
      ctx.busy = true;
      eingangSay(ctx, "Einen Moment …");
      try {
        const z = await sb.rpc("rapport_zurueck", { p_id: r.id, p_hinweis: ti.value.trim() });
        if (z.error) {
          eingangSay(ctx, sharedMsg(z.error), "bad");
          return;
        }
        ctx.retId = 0;
        ctx.busy = false;
        await eingangLoad(ctx);
        eingangSay(ctx, "Rapport zurückgegeben.", "ok");
      } finally {
        ctx.busy = false;
      }
    });
    box.appendChild(ti);
    box.appendChild(el("div", { "class": "actions" }, [ok, no]));
  }
}

/* Wer für diese Woche noch keinen Rapport gesendet hat */
function eingangFehlende(ctx) {
  if (ctx.mode === "w") {
    const have = {};
    ctx.rows.forEach(function (r) {
      have[String(r.email || "").toLowerCase()] = 1;
    });
    const miss = ctx.members
      .filter(function (m) {
        return m.rolle === "mitarbeiter" && !have[String(m.email || "").toLowerCase()];
      })
      .map(function (m) {
        return m.email;
      });
    if (ctx.members.length)
      ctx.body.appendChild(
        el("div", {
          "class": "status" + (miss.length ? " warn" : " ok"),
          text: miss.length ? "Noch kein Rapport von: " + miss.join(", ") : "Alle Mitarbeiter haben gesendet."
        })
      );
  }
}

/* Export: Inhalt wählen, E-Mail der Buchhaltung, ZIP oder Mail */
function eingangExportLeiste(ctx) {
  const n = Object.keys(ctx.sel).filter(function (k) {
    return ctx.sel[k];
  }).length;
  const lab = function (c, t) {
    const l = el("label", { style: "display:flex;gap:8px;align-items:center;padding:4px 0" });
    l.appendChild(c);
    l.appendChild(document.createTextNode(t));
    return l;
  };
  ctx.body.appendChild(
    lab(
      eingangChk(
        ctx.inc.pdf,
        function (v) {
          ctx.inc.pdf = v;
        },
        "Wochenrapporte als PDF"
      ),
      "Wochenrapporte (PDF, " + n + " ausgewählt)"
    )
  );
  ctx.body.appendChild(
    lab(
      eingangChk(
        ctx.inc.st,
        function (v) {
          ctx.inc.st = v;
        },
        "Stempeldaten als CSV"
      ),
      "Stempeldaten (CSV)" + (ctx.stOk ? "" : " – nicht verfügbar")
    )
  );
  ctx.body.appendChild(
    lab(
      eingangChk(
        ctx.inc.ko,
        function (v) {
          ctx.inc.ko = v;
        },
        "Korrektur-Protokoll als CSV"
      ),
      "Korrektur-Protokoll der Stempelzeiten (CSV)"
    )
  );
  const ad = el("input", {
    type: "email",
    id: "buchmail",
    autocomplete: "off",
    placeholder: "buchhaltung@firma.ch",
    "aria-label": "E-Mail der Buchhaltung"
  });
  ad.style.cssText =
    "width:100%;box-sizing:border-box;min-height:48px;padding:0 14px;border:2px solid " +
    "#2b2350;border-radius:10px;background:#fff;color:#1c1b2e;font-size:17px";
  ad.value = lsGet("wr2:buch") || "";
  ad.addEventListener("change", function () {
    lsSet("wr2:buch", ad.value.trim());
  });
  const zb = el("button", { type: "button", "class": "btn primary", text: "ZIP herunterladen" }),
    mb = el("button", { type: "button", "class": "btn", text: "An Buchhaltung mailen" });
  zb.addEventListener("click", function () {
    eingangDoExport(ctx, false, ad.value.trim());
  });
  mb.addEventListener("click", function () {
    eingangDoExport(ctx, true, ad.value.trim());
  });
  ctx.body.appendChild(el("div", { "class": "actions" }, [zb, mb]));
  const bl = el("label", { "for": "buchmail", text: "E-Mail der Buchhaltung" });
  bl.style.cssText = "display:block;font-weight:700;font-size:15px;color:#2b2350;margin-bottom:6px";
  const bh = el("div", { text: "Wird nur auf diesem Gerät gespeichert und beim Mailen verwendet." });
  bh.style.cssText = "font-size:14px;color:#4a4560;margin-top:6px";
  const bx = el("div", {}, [bl, ad, bh]);
  bx.style.cssText = "background:#fff7dc;border:2px solid #c9a227;border-radius:12px;padding:14px;margin:12px 0";
  ctx.body.appendChild(bx);
  ctx.body.appendChild(
    el("small", {
      text:
        "Der Export enthält nur Rapporte, die gesendet wurden, und ändert nichts. Bewahre die Dateien " +
        "ausserhalb der App auf (5 Jahre)."
    })
  );
}

function eingangPdfName(r) {
  const nm = String(r.name || r.email || "")
      .replace(/[^\wäöüÄÖÜéèàÉ\- ]+/g, "")
      .trim()
      .replace(/\s+/g, "_"),
    iso = isoWeek(fromKey(r.week));
  return "Wochenrapport_" + iso.y + "-KW" + pad(iso.w) + (nm ? "_" + nm : "") + "_v" + r.version + ".pdf";
}

async function eingangDoExport(ctx, mail, adr) {
  if (ctx.busy) return;
  const R = eingangRng(ctx),
    chosen = ctx.rows.filter(function (r) {
      return ctx.sel[r.id];
    });
  if (!ctx.inc.pdf && !ctx.inc.st && !ctx.inc.ko) {
    eingangSay(ctx, "Bitte mindestens einen Inhalt wählen.", "bad");
    return;
  }
  if (ctx.inc.pdf && !chosen.length && !ctx.inc.st && !ctx.inc.ko) {
    eingangSay(ctx, "Bitte mindestens einen Rapport auswählen.", "bad");
    return;
  }
  if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adr)) {
    eingangSay(ctx, "Bitte die E-Mail der Buchhaltung eintragen.", "bad");
    return;
  }
  ctx.busy = true;
  const fehler = [];
  try {
    await expLoad(AB_JSZIP, function () {
      return window.JSZip;
    });
    const z = new window.JSZip(),
      ue = [["Person", "Woche ab", "Std.Min", "Gesendet", "Version", "Status"]];
    ctx.rows.forEach(function (r) {
      ue.push([
        r.name || r.email,
        dmy(fromKey(r.week)),
        r.std,
        officeTs(r.gesendet),
        r.version,
        r.status === "zurueck" ? "zurückgegeben" : "gesendet"
      ]);
    });
    z.file("Uebersicht.csv", csvText(ue));
    await eingangExportInhalt(ctx, R, chosen, fehler, z);
    if (fehler.length)
      z.file("Hinweise.txt", "Beim Export ist Folgendes aufgefallen:\r\n- " + fehler.join("\r\n- ") + "\r\n");
    eingangSay(ctx, "ZIP-Datei wird gepackt …");
    const blob = await z.generateAsync({ type: "blob", compression: "DEFLATE", compressionOptions: { level: 3 } });
    let fn = "Export_" + R.fn + ".zip",
      file = null;
    try {
      file = new File([blob], fn, { type: "application/zip" });
    } catch (e) {
      logFehler("04_rapport_eingang doExport", e);
    }
    let done = false;
    if (file && navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      /* auch am PC (Edge/Chrome unter Windows): Teilen-Menü mit Mail */
      try {
        await navigator.share({ files: [file], title: fn });
        done = true;
      } catch (e) {
        if (e && e.name === "AbortError") {
          eingangSay(ctx, "Abgebrochen.");
          return;
        }
      }
    }
    if (!done) {
      abFallback(blob, fn, file);
      if (mail) {
        setTimeout(function () {
          location.href =
            "mailto:" +
            encodeURIComponent(adr) +
            "?subject=" +
            encodeURIComponent("Wochenrapporte " + R.label) +
            "&body=" +
            encodeURIComponent(
              "Guten Tag\r\n\r\nIm Anhang die Rapporte für " +
                R.label +
                ". Bitte die gespeicherte ZIP-Datei anhängen.\r\n"
            );
        }, 600);
      }
    }
    eingangSay(
      ctx,
      fehler.length ? "Fertig, aber: " + fehler.join("; ") : "Export fertig.",
      fehler.length ? "warn" : "ok"
    );
  } catch (e) {
    eingangSay(ctx, "Der Export ist fehlgeschlagen. Bitte nochmals versuchen.", "bad");
  } finally {
    ctx.busy = false;
  }
}

/* Inhalt des Exports: PDF der Rapporte, Stempelzeiten, Korrekturen */
async function eingangExportInhalt(ctx, R, chosen, fehler, z) {
  if (ctx.inc.pdf)
    for (let i = 0; i < chosen.length; i++) {
      eingangSay(ctx, "PDF " + (i + 1) + " von " + chosen.length + " wird geladen …");
      const d = await spDownload(chosen[i].path);
      if (d.error) {
        fehler.push(eingangPdfName(chosen[i]) + " nicht lesbar");
        continue;
      }
      z.file("Rapporte/" + eingangPdfName(chosen[i]), d.blob);
      if (ctx.bel[chosen[i].id]) {
        const d3 = await spDownload(ctx.bel[chosen[i].id]);
        if (d3.error) fehler.push("Spesenbelege " + (chosen[i].name || chosen[i].email) + " nicht lesbar");
        else z.file("Spesenbelege/" + eingangPdfName(chosen[i]).replace(/^Wochenrapport_/, "Spesenbelege_"), d3.blob);
      }
    }
  if (ctx.inc.st) {
    if (!ctx.stOk) fehler.push("Stempeldaten nicht verfügbar");
    else {
      const sr = [
        [
          "Person",
          "Datum",
          "Baustelle Nr.",
          "Baustelle",
          "Ein",
          "Aus",
          "Pausen",
          "Pause Min.",
          "Arbeitszeit Std.Min",
          "Hinweis"
        ]
      ];
      ctx.tage.forEach(function (x) {
        const sgs = stSegRows(x, ctx.defP),
          c = stCalc(x, ctx.defP);
        sgs.forEach(function (g, gi) {
          sr.push([
            x.name,
            dmy(fromKey(String(x.tag).slice(0, 10))),
            g.nr,
            g.obj,
            stHm(g.von),
            g.bis ? stHm(g.bis) : "",
            gi === 0 ? stPz(x) : "",
            g.pause,
            g.work == null ? "" : hm(g.work),
            gi === 0 ? stKorr(x) : ""
          ]);
        });
        if (!sgs.length)
          sr.push([
            x.name,
            dmy(fromKey(String(x.tag).slice(0, 10))),
            x.nr,
            x.obj,
            "",
            stHm(x.aus),
            stPz(x),
            c.pause,
            "",
            stKorr(x)
          ]);
      });
      z.file("Stempeldaten_" + R.fn + ".csv", csvText(sr));
    }
  }
  if (ctx.inc.ko) {
    const kr = [["Person", "Datum", "Zeitpunkt", "Geändert von", "Art", "Vorher", "Nachher"]];
    ctx.korrs.forEach(function (k) {
      kr.push([
        k.chip_name || k.name,
        String(k.tag).slice(0, 10),
        k.wann,
        k.wer,
        k.art,
        JSON.stringify(k.alt || ""),
        JSON.stringify(k.neu || "")
      ]);
    });
    z.file("Korrektur-Protokoll_" + R.fn + ".csv", csvText(kr));
  }
}
