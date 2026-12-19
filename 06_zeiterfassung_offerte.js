"use strict";
/* Wochenrapport / Bader Design: Teil 06_zeiterfassung_offerte (Ladereihenfolge siehe index.html) */
/* ---------- Zeiterfassung für Temporäre (Admin und Büro): Chips, Tage prüfen und korrigieren, PDF ---------- */
function closeStempel() {
  const o = $("stempelAdm");
  if (o) o.remove();
}
function stMsg(er) {
  const m = String((er && er.message) || er || "");
  return /schema cache|does not exist|could not find/i.test(m)
    ? "Die Zeiterfassung ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
    : sharedMsg(er);
}
function stHm(iso) {
  if (!iso) return "";
  const z = zp(iso);
  return pad(z.h) + ":" + pad(z.m);
}
function stMin(iso) {
  return Math.floor(Date.parse(iso) / 60000);
}
function stZ(dk, hm) {
  /* Datum + Uhrzeit in Schweizer Zeit → ISO, unabhängig von der Zeitzone des Geräts */
  let p = dk.split("-"),
    t = hm.split(":"),
    g = Date.UTC(+p[0], +p[1] - 1, +p[2], +t[0], +t[1]),
    d = g;
  for (let i = 0; i < 2; i++) {
    const z = zp(new Date(d).toISOString()),
      as = Date.UTC(+z.k.slice(0, 4), +z.k.slice(5, 7) - 1, +z.k.slice(8, 10), z.h, z.m);
    d += g - as;
  }
  return new Date(d).toISOString();
}
function stIso(dk, hm, after) {
  /* "JJJJ-MM-TT" + "HH:MM" (Schweizer Zeit) → ISO; after: Zeit gehört zum Folgetag, falls sie vor «after» liegt */
  if (!hm) return null;
  let iso = stZ(dk, hm);
  if (after && Date.parse(iso) <= Date.parse(after)) iso = stZ(key(addDays(fromKey(dk), 1)), hm);
  return iso;
}
function stPausen(r) {
  let a = Array.isArray(r.pausen) ? r.pausen : [];
  if (!a.length && r.p_von) a = [{ von: r.p_von, bis: r.p_bis || null }];
  return a;
}
function stPz(r) {
  return stPausen(r)
    .map(function (x) {
      return stHm(x.von) + "–" + (x.bis ? stHm(x.bis) : "?");
    })
    .join(", ");
}
function stCalc(r, defPause) {
  /* Pause und Arbeitszeit eines Tages; «art» sagt, woher die Pause kommt */
  const o = { pause: 0, art: "auto", work: null },
    ps = stPausen(r),
    zu = ps.filter(function (x) {
      return x.von && x.bis;
    });
  if (r.pause_man != null) {
    o.pause = r.pause_man;
    o.art = "korr";
  } else if (zu.length) {
    zu.forEach(function (x) {
      o.pause += Math.max(0, stMin(x.bis) - stMin(x.von));
    });
    o.art = "gestempelt";
  } else o.pause = defPause;
  o.offen = ps.some(function (x) {
    return x.von && !x.bis;
  });
  if (r.ein && r.aus) o.work = Math.max(0, stMin(r.aus) - stMin(r.ein) - o.pause);
  return o;
}
function stStd(min) {
  return min == null ? "–" : hm(min);
} /* Stunden.Minuten wie im Wochenrapport */
function stHv(iso) {
  if (!iso) return "";
  const z = zp(iso);
  return z.h + "." + pad(z.m);
}
function stKorr(r) {
  const k = String(r.korr || "")
    .split(",")
    .filter(Boolean);
  return k.length ? k.join(", ") : "";
}
function stSegs(r) {
  /* Abschnitte eines Stempeltags: erste Baustelle ab Einstempeln, dann jeder Baustellenwechsel (r.segs) */
  if (!r || !r.ein) return [];
  const out = [{ nr: r.nr || "", obj: r.obj || "", von: r.ein }],
    x = Array.isArray(r.segs) ? r.segs : [];
  x.forEach(function (g) {
    if (g && g.von) out.push({ nr: g.nr || "", obj: g.obj || "", von: g.von, handy: !!g.handy });
  });
  for (let i = 1; i < out.length; i++) {
    let j = i;
    while (j > 1 && Date.parse(out[j].von) < Date.parse(out[j - 1].von)) {
      const tmp = out[j];
      out[j] = out[j - 1];
      out[j - 1] = tmp;
      j--;
    }
  }
  for (let k = 0; k < out.length; k++) out[k].bis = k < out.length - 1 ? out[k + 1].von : r.aus || null;
  return out;
}
function stSegRows(r, defPause) {
  /* Abschnitte mit Pause und Arbeitszeit. Die Pause gilt einmal pro Tag: gestempelte Pausen zählen dort, wo sie
     liegen, Standard/Hand-Pause beim längsten Abschnitt. */
  const sg = stSegs(r);
  if (!sg.length) return [];
  const c = stCalc(r, defPause),
    mins = function (a, b) {
      return Math.max(0, stMin(b) - stMin(a));
    };
  sg.forEach(function (g) {
    g.pause = 0;
    g.gross = g.bis ? mins(g.von, g.bis) : 0;
  });
  function rest(m) {
    /* übrige Pausenminuten auf abgeschlossene Abschnitte verteilen: zuerst der längste, nie mehr als sein Platz */
    const ix = [];
    sg.forEach(function (g, i) {
      if (g.bis) ix.push(i);
    });
    ix.sort(function (p, q) {
      return sg[q].gross - sg[p].gross;
    });
    ix.forEach(function (i) {
      if (m <= 0) return;
      const f = Math.max(0, sg[i].gross - sg[i].pause),
        t = Math.min(f, m);
      sg[i].pause += t;
      m -= t;
    });
    if (m > 0 && ix.length) sg[ix[0]].pause += m; /* mehr Pause als Zeit: Rest beim längsten, wie bisher */
  }
  if (sg.length === 1) sg[0].pause = c.pause;
  else if (c.art === "gestempelt") {
    stPausen(r).forEach(function (p) {
      if (!p.von || !p.bis) return;
      sg.forEach(function (g) {
        if (!g.bis) return;
        const a = Math.max(stMin(p.von), stMin(g.von)),
          b = Math.min(stMin(p.bis), stMin(g.bis));
        if (b > a) g.pause += b - a;
      });
    });
    let vt = 0;
    sg.forEach(function (g) {
      vt += g.pause;
    });
    /* Pause liegt (nach einer Korrektur) teilweise ausserhalb der Abschnitte:
       Rest auf die abgeschlossenen Abschnitte verteilen, damit die Summe stimmt */
    if (vt < c.pause) rest(c.pause - vt);
  } else if (c.pause) {
    /* nicht gestempelte Pause: bei der Baustelle, die am meisten Zeit zwischen 12 und 13 Uhr hat; sonst beim längsten
       Abschnitt */
    let n0 = stMin(stZ(zkey(r.ein), "12:00")),
      n1 = stMin(stZ(zkey(r.ein), "13:00")),
      best = -1,
      bo = 0;
    sg.forEach(function (g, i) {
      if (!g.bis) return;
      const ov = Math.min(n1, stMin(g.bis)) - Math.max(n0, stMin(g.von));
      if (ov > bo) {
        bo = ov;
        best = i;
      }
    });
    if (best < 0) {
      best = 0;
      sg.forEach(function (g, i) {
        if (g.gross > sg[best].gross) best = i;
      });
    }
    sg[best].pause = Math.min(c.pause, sg[best].gross);
    rest(c.pause - sg[best].pause); /* ist der Abschnitt kürzer als die Pause, geht der Rest nicht verloren */
  }
  sg.forEach(function (g) {
    g.work = g.bis ? Math.max(0, g.gross - g.pause) : null;
  });
  return sg;
}
function stEntries(r, defPause, siteName) {
  /* Zeilen für den Wochenrapport: eine pro Baustelle des Tages */
  return stSegRows(r, defPause).map(function (g) {
    const e = blank(),
      site = siteName && g.nr ? siteName(String(g.nr).trim()) : null;
    e.nr = g.nr || "";
    e.obj = site || g.obj || "";
    e.von = stFmtT(g.von);
    e.bis = g.bis ? stFmtT(g.bis) : "";
    e.pause = g.bis ? String(g.pause) : "";
    e.ta = 1;
    if (g.bis && zkey(g.bis) > zkey(g.von)) e.nacht = "1"; /* Feierabend nach Mitternacht */
    return e;
  });
}
function stWeekPdf(person, mon, defPause, prevDoc) {
  /* Wochenrapport im selben Layout wie bei den Mitarbeitern, gefüllt aus den Stempelzeiten */
  const days = emptyWeek();
  person.rows.forEach(function (r) {
    const i = Math.round((fromKey(r.tag) - mon) / 864e5);
    if (i < 0 || i > 6) return;
    stSegRows(r, defPause).forEach(function (g) {
      const e = blank();
      e.nr = g.nr || "";
      e.obj = g.obj || "";
      e.von = stHv(g.von);
      e.bis = g.bis ? stHv(g.bis) : "";
      e.pause = g.bis ? String(g.pause) : "";
      if (g.bis && zkey(g.bis) > zkey(g.von)) e.nacht = "1"; /* Feierabend nach Mitternacht */
      if (days[i].length === 1 && isEmptyEntry(days[i][0])) days[i] = [e];
      else if (days[i].length < MAXROWS) days[i].push(e);
    });
  });
  return buildPdf({ week: key(mon), name: person.name, days: days, sig: { m: null, v: null } }, prevDoc);
}
function stRepPdf(person, mon, defPause) {
  /* Stempelrapport: eine Woche, eine Person, A4 hoch */
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  let doc = new J({ orientation: "portrait", unit: "mm", format: "a4" }),
    mx = 14;
  pos.y = 18;
  let W = 182;
  const cx = [mx, mx + 20, mx + 56, mx + 70, mx + 116, mx + 130, mx + 144],
    cw = [20, 36, 14, 46, 14, 14, 38];
  stRepPdfKopf(person, mon, defPause, pos, doc, mx, W);
  stRepPdfTage(person, mon, defPause, pos, doc, mx, W, cx, cw);
  stRepPdfFuss(pos, doc, mx, W, cx, cw);
  return doc;
}

/* Kopf mit Firma, Person und Woche */
function stRepPdfKopf(person, mon, defPause, pos, doc, mx, W) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.text("Stempelrapport", mx, pos.y);
  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.text("Temporäre Mitarbeitende", mx, pos.y + 5);
  const fm = memberGet();
  doc.text(String((fm && fm.firma) || ""), mx + W, pos.y, { align: "right" });
  doc.text("Erstellt " + dmy(new Date()), mx + W, pos.y + 5, { align: "right" });
  doc.setLineWidth(0.6);
  doc.line(mx, pos.y + 8, mx + W, pos.y + 8);
  const fri = addDays(mon, 6);
  pos.y += 16;
  doc.setFontSize(8);
  doc.setTextColor(110);
  doc.text("NAME", mx, pos.y);
  doc.text("WOCHE", mx + 70, pos.y);
  doc.text("PAUSE-STANDARD", mx + 130, pos.y);
  doc.setTextColor(0);
  doc.setFontSize(11);
  doc.text(person.name, mx, pos.y + 5);
  doc.text("KW " + isoWeek(mon).w + " · " + dmy(mon) + " – " + dmy(fri), mx + 70, pos.y + 5);
  doc.text(defPause + " Min.", mx + 130, pos.y + 5);
  pos.y += 13;
}

/* Tabelle mit den Tagen der Woche */
function stRepPdfTage(person, mon, defPause, pos, doc, mx, W, cx, cw) {
  let heads = ["Datum", "Baustelle", "Ein", "Pause", "Aus", "Std.", "Hinweis"];
  pos.rh = 8;
  doc.setFillColor(31, 26, 82);
  doc.rect(mx, pos.y, W, pos.rh, "F");
  pos.rh = 11;
  doc.setTextColor(245, 217, 138);
  doc.setFontSize(8);
  doc.setFont("helvetica", "bold");
  heads.forEach(function (h, i) {
    doc.text(h.toUpperCase(), cx[i] + 1.5, pos.y + 5.4);
  });
  doc.setTextColor(0);
  pos.y += 8;
  pos.tot = 0;
  for (var i = 0; i < 7; i++) {
    var dk = key(addDays(mon, i)),
      r = person.rows.filter(function (x) {
        return x.tag === dk;
      })[0];
    if (!r) continue;
    var c = stCalc(r, defPause);
    if (c.work != null) pos.tot += c.work;
    var hint = [];
    if (c.art === "auto") hint.push("Pause automatisch");
    if (c.offen) hint.push("Pause nicht beendet: prüfen");
    if (!r.aus) hint.push("Feierabend fehlt");
    const kl = (person.korr || []).filter(function (k) {
      return k.tag === dk;
    });
    if (kl.length) {
      var lk = kl[kl.length - 1],
        dd = new Date(lk.wann),
        lb = [];
      kl.forEach(function (k) {
        stDiff(k).forEach(function (d) {
          if (lb.indexOf(d.lab) < 0) lb.push(d.lab);
        });
      });
      hint.push(
        (lk.art === "nachtrag" ? "nachgetragen " : "korrigiert ") +
          pad(dd.getDate()) +
          "." +
          pad(dd.getMonth() + 1) +
          ". " +
          pad(dd.getHours()) +
          ":" +
          pad(dd.getMinutes()) +
          " (" +
          lb.join(", ") +
          ")"
      );
    } else if (r.korr) hint.push("korrigiert: " + stKorr(r));
    var pz = c.pause + " Min.";
    let sgr = stSegRows(r, defPause);
    if (sgr.length < 2) sgr = [null];
    sgr.forEach(function (g, gi) {
      const cells = [
        gi === 0
          ? ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][i] +
            " " +
            pad(fromKey(dk).getDate()) +
            "." +
            pad(fromKey(dk).getMonth() + 1) +
            "."
          : "",
        g ? g.obj || g.nr || "" : r.obj || r.nr || "",
        g ? stHm(g.von) : stHm(r.ein),
        g ? g.pause + " Min." : pz,
        g ? (g.bis ? stHm(g.bis) : "") : stHm(r.aus),
        g ? stStd(g.work) : stStd(c.work),
        ""
      ];
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      cells.forEach(function (s, k) {
        if (k === 6) return;
        const t = doc.splitTextToSize(String(s), cw[k] - 2)[0] || "";
        if (k === 5) {
          doc.setFont("helvetica", "bold");
          doc.text(t, cx[k] + cw[k] - 1.5, pos.y + 4.4, { align: "right" });
          doc.setFont("helvetica", "normal");
        } else doc.text(t, cx[k] + 1.5, pos.y + 4.4);
      });
      if (gi === 0) {
        doc.setFontSize(7);
        const hl = doc.splitTextToSize(hint.join("; "), cw[6] - 1);
        doc.text(hl.slice(0, 3), cx[6] + 1, pos.y + 3.4);
      }
      if (c.art === "gestempelt" && gi === 0) {
        const pl = doc.splitTextToSize(stPz(r), cw[3] - 2);
        doc.text(pl.slice(0, 2), cx[3] + 1.5, pos.y + 8);
      }
      doc.setLineWidth(0.1);
      doc.line(mx, pos.y + pos.rh, mx + W, pos.y + pos.rh);
      pos.y += pos.rh;
    });
  }
}

/* Total der Woche und Unterschriften */
function stRepPdfFuss(pos, doc, mx, W, cx, cw) {
  doc.setFillColor(246, 241, 225);
  doc.rect(mx, pos.y, W, pos.rh + 1, "F");
  doc.setLineWidth(0.4);
  doc.line(mx, pos.y, mx + W, pos.y);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("Total Woche", mx + 1.5, pos.y + 6);
  doc.text(stStd(pos.tot), cx[5] + cw[5] - 1.5, pos.y + 6, { align: "right" });
  pos.y += pos.rh + 9;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(100);
  doc.text(
    doc.splitTextToSize(
      "Stunden.Minuten (z. B. 8.30 = 8 Std. 30 Min.). «Pause automatisch»: keine Pause gestempelt, die " +
        "Standardpause wurde abgezogen. «korrigiert»: Zeit vom Büro von Hand geändert.",
      W
    ),
    mx,
    pos.y
  );
  doc.setTextColor(0);
  pos.y += 26;
  doc.setLineWidth(0.2);
  doc.line(mx, pos.y, mx + 80, pos.y);
  doc.line(mx + 100, pos.y, mx + W, pos.y);
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text("Datum / Unterschrift Büro", mx, pos.y + 4);
  doc.text("Datum / Unterschrift Mitarbeiter", mx + 100, pos.y + 4);
}
function stFmtP(arr) {
  return (
    (arr || [])
      .map(function (x) {
        return stHm(x.von) + "–" + (x.bis ? stHm(x.bis) : "?");
      })
      .join(", ") || "keine"
  );
}
function stSnapTxt(o) {
  if (!o) return "";
  return (
    stHm(o.ein) +
    " – " +
    (o.aus ? stHm(o.aus) : "fehlt") +
    ", Pausen: " +
    stFmtP(o.pausen) +
    (o.pause_man != null ? ", Pause gesamt " + o.pause_man + " Min." : "") +
    (o.obj ? ", " + o.obj : "") +
    (o.segs && o.segs.length
      ? ", Wechsel: " +
        o.segs
          .map(function (g) {
            return (g.obj || g.nr) + " ab " + stHm(g.von);
          })
          .join(", ")
      : "")
  );
}
function stDiff(k) {
  /* Liste der Änderungen eines Korrektur-Stempels: {lab, txt} */
  const a = k.alt || {},
    n = k.neu || {},
    out = [],
    T = function (v) {
      return v ? stHm(v) : "fehlte";
    };
  if (k.art === "loeschen") return [{ lab: "gelöscht", txt: "Tag gelöscht: " + stSnapTxt(k.alt) }];
  if (k.art === "nachtrag") return [{ lab: "nachgetragen", txt: "Tag nachgetragen: " + stSnapTxt(k.neu) }];
  if (T(a.ein) !== T(n.ein)) out.push({ lab: "Ein", txt: "Einstempeln: " + T(a.ein) + " → " + T(n.ein) });
  if (stFmtP(a.pausen) !== stFmtP(n.pausen))
    out.push({ lab: "Pause", txt: "Pausen: " + stFmtP(a.pausen) + " → " + stFmtP(n.pausen) });
  if ((a.pause_man == null ? "" : a.pause_man) !== (n.pause_man == null ? "" : n.pause_man))
    out.push({
      lab: "Pause",
      txt:
        "Pause gesamt: " +
        (a.pause_man == null ? "gestempelt/Standard" : a.pause_man + " Min.") +
        " → " +
        (n.pause_man == null ? "gestempelt/Standard" : n.pause_man + " Min.")
    });
  if (T(a.aus) !== T(n.aus)) out.push({ lab: "Aus", txt: "Feierabend: " + T(a.aus) + " → " + T(n.aus) });
  if (JSON.stringify(a.segs || []) !== JSON.stringify(n.segs || [])) {
    const SF = function (z) {
      return (
        (z || [])
          .map(function (g) {
            return (g.obj || g.nr) + " ab " + stHm(g.von);
          })
          .join(", ") || "keine"
      );
    };
    out.push({ lab: "Baustelle", txt: "Baustellenwechsel: " + SF(a.segs) + " → " + SF(n.segs) });
  }
  if ((a.nr || "") !== (n.nr || ""))
    out.push({
      lab: "Baustelle",
      txt: "Baustelle: " + (a.obj || a.nr || "keine") + " → " + (n.obj || n.nr || "keine")
    });
  return out;
}
function stWann(k) {
  const d = new Date(k.wann);
  return dmy(d) + " um " + pad(d.getHours()) + ":" + pad(d.getMinutes());
}
function stKorrBox(list) {
  /* roter Kasten: wann, wer, was (alt → neu) */
  const box = el("div", {
    style:
      "background:#fff3f3;border:1.5px solid #e9b4b4;border-radius:10px;padding:9px 10px;margin:4px 0 " +
      "8px;font-size:13px;line-height:1.5"
  });
  list.forEach(function (k) {
    const h =
      (k.art === "loeschen" ? "Gelöscht am " : k.art === "nachtrag" ? "Nachgetragen am " : "Korrigiert am ") +
      stWann(k) +
      " · " +
      (k.wer || "");
    box.appendChild(el("div", { style: "color:#9b1c1c;font-weight:700;margin-top:4px", text: h }));
    stDiff(k).forEach(function (d) {
      box.appendChild(el("div", { text: d.txt }));
    });
  });
  return box;
}
function openStempel() {
  const ctx = {};
  closeStempel();
  closeTemp();
  closeMembers();
  closeSites();
  hideSug();
  ctx.busy = false;
  ctx.wk = key(mondayOf(new Date()));
  ctx.cfg = 60;
  ctx.chips = [];
  ctx.tage = [];
  ctx.korrs = [];
  ctx.stationN = null;
  ctx.edit = null;
  ctx.members = [];
  ctx.pinSet = false;
  const msg = el("div", { "class": "status", role: "status" });
  ctx.say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  ctx.stBox = el("div", { "class": "editbox" });
  ctx.cfgBox = el("div", { "class": "editbox" });
  ctx.chipList = el("div", { "class": "slist", role: "list" });
  ctx.wkBox = el("div", {});
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Zeiterfassung" }),
    el("p", {
      text:
        "Temporäre stempeln mit ihrem Chip auf der Station (eigene Seite). Hier siehst du die Zeiten, " +
        "korrigierst sie und gibst den Stempelrapport und den Wochenrapport als PDF aus."
    }),
    ctx.stBox,
    ctx.cfgBox,
    msg,
    el("div", { "class": "lbl", text: "Chips" }),
    ctx.chipList,
    el("div", { "class": "lbl", text: "Zeiten" }),
    ctx.wkBox,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "stempelAdm", role: "dialog", "aria-modal": "true", "aria-label": "Zeiterfassung" },
    [sheet]
  );

  close.addEventListener("click", closeStempel);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeStempel();
  });
  document.body.appendChild(ov);
  stempelDrawAll(ctx);
  stempelLoad(ctx);
}

async function stempelCall(fn, args) {
  if (!sb || !user) return { er: "Bitte zuerst anmelden." };
  if (!navigator.onLine) return { er: "Keine Verbindung. Dafür brauchst du Internet." };
  try {
    const r = await sb.rpc(fn, args || {});
    return r.error ? { er: stMsg(r.error) } : { data: r.data };
  } catch (e) {
    return { er: stMsg(e) };
  }
}

function stempelSitesList() {
  const s = sharedGet();
  return s && s.rows ? s.rows : [];
}

async function stempelLoad(ctx) {
  const a = await stempelCall("st_admin_chips");
  if (a.er) {
    ctx.say(a.er, "bad");
    return;
  }
  ctx.chips = a.data || [];
  const c = await stempelCall("st_cfg_get");
  if (!c.er && typeof c.data === "number") ctx.cfg = c.data;
  const pn = await stempelCall("st_pin_status");
  ctx.pinSet = !pn.er && pn.data === true;
  const ml = await stempelCall("members_list");
  ctx.members = ml.er ? [] : ml.data || [];
  const n = await stempelCall("st_station_status");
  if (!n.er) ctx.stationN = n.data;
  const t = await stempelCall("st_admin_tage", { p_d1: ctx.wk, p_d2: key(addDays(fromKey(ctx.wk), 6)) });
  if (t.er) {
    ctx.say(t.er, "bad");
    return;
  }
  ctx.tage = t.data || [];
  const kk = await stempelCall("st_admin_korr", { p_d1: ctx.wk, p_d2: key(addDays(fromKey(ctx.wk), 6)) });
  ctx.korrs = kk.er ? [] : kk.data || [];
  ctx.korrs.forEach(function (k) {
    k.tag = String(k.tag).slice(0, 10);
  });
  ctx.say("");
  stempelDrawAll(ctx);
}

async function stempelRun(ctx, fn, args, okText) {
  if (ctx.busy) return null;
  ctx.busy = true;
  ctx.say("Einen Moment …");
  try {
    const r = await stempelCall(fn, args);
    if (r.er) {
      ctx.say(r.er, "bad");
      return null;
    }
    await stempelLoad(ctx);
    if (okText) ctx.say(okText, "ok");
    return r;
  } finally {
    ctx.busy = false;
  }
}

function stempelDrawStation(ctx) {
  ctx.stBox.textContent = "";
  ctx.stBox.appendChild(el("div", { "class": "lbl", text: "Station" }));
  const link = location.origin + location.pathname.replace(/[^/]*$/, "") + "station.html";
  ctx.stBox.appendChild(
    el("div", {
      "class": "status",
      text: ctx.stationN
        ? "Eingerichtet (" + ctx.stationN + (ctx.stationN === 1 ? " Gerät" : " Geräte") + ")."
        : "Noch keine Station eingerichtet."
    })
  );
  ctx.stBox.appendChild(el("div", { "class": "status", text: "Adresse für das Station-Gerät: " + link }));
  const em = el("input", {
    type: "email",
    autocomplete: "off",
    placeholder: "E-Mail des Station-Kontos (aus Supabase)",
    "aria-label": "E-Mail des Station-Kontos"
  });
  const go = el("button", { type: "button", "class": "btn", text: "Station einrichten" });
  go.addEventListener("click", function () {
    const v = em.value.trim();
    if (!v) {
      ctx.say("Bitte die E-Mail des Station-Kontos eingeben.", "bad");
      return;
    }
    stempelRun(ctx, "st_station_registrieren", { p_email: v }, "Station eingerichtet.");
  });
  ctx.stBox.appendChild(em);
  ctx.stBox.appendChild(el("div", { "class": "actions" }, [go]));
  ctx.stBox.appendChild(
    el("small", {
      text:
        "Einmalig: In Supabase unter Authentication ein Konto für das Gerät anlegen (E-Mail und Passwort), " +
        "die E-Mail hier eintragen. Auf dem Gerät meldest du dich damit an."
    })
  );
  ctx.stBox.appendChild(
    el("div", { "class": "lbl", style: "margin-top:14px", text: "PIN für die Einstellungen der Station" })
  );
  ctx.stBox.appendChild(
    el("div", { "class": "status", text: ctx.pinSet ? "PIN ist gesetzt." : "Noch kein PIN gesetzt." })
  );
  const pi = el("input", {
    type: "password",
    inputmode: "numeric",
    maxlength: "4",
    autocomplete: "off",
    placeholder: "4 Ziffern",
    "aria-label": "PIN der Station"
  });
  const ps = el("button", { type: "button", "class": "btn", text: "PIN speichern" }),
    pd = el("button", { type: "button", "class": "btn", text: "PIN entfernen" });
  ps.addEventListener("click", function () {
    const v = pi.value.trim();
    if (!/^[0-9]{4}$/.test(v)) {
      ctx.say("Der PIN muss aus 4 Ziffern bestehen.", "bad");
      return;
    }
    stempelRun(
      ctx,
      "st_pin_set",
      { p_pin: v },
      "PIN gespeichert. Die Station übernimmt ihn beim nächsten Synchronisieren."
    );
  });
  pd.addEventListener("click", function () {
    stempelRun(ctx, "st_pin_set", { p_pin: "" }, "PIN entfernt.");
  });
  ctx.stBox.appendChild(pi);
  ctx.stBox.appendChild(el("div", { "class": "actions" }, [ps, pd]));
  ctx.stBox.appendChild(
    el("small", {
      text: "Schützt «Chip-Nummer von Hand» und «Station abmelden». Das Stempeln mit dem Chip braucht keinen PIN."
    })
  );
}

function stempelDrawCfg(ctx) {
  ctx.cfgBox.textContent = "";
  ctx.cfgBox.appendChild(el("div", { "class": "lbl", text: "Pause automatisch (Minuten)" }));
  const inp = el("input", {
    type: "number",
    inputmode: "numeric",
    min: "0",
    max: "240",
    value: String(ctx.cfg),
    "aria-label": "Pause in Minuten"
  });
  const sv = el("button", { type: "button", "class": "btn", text: "Speichern" });
  sv.addEventListener("click", function () {
    const v = parseInt(inp.value, 10);
    if (!(v >= 0 && v <= 240)) {
      ctx.say("Pause von 0 bis 240 Minuten.", "bad");
      return;
    }
    stempelRun(ctx, "st_cfg_set", { p_pause: v }, "Gespeichert.");
  });
  ctx.cfgBox.appendChild(inp);
  ctx.cfgBox.appendChild(el("div", { "class": "actions" }, [sv]));
  ctx.cfgBox.appendChild(el("small", { text: "Wird abgezogen, wenn eine Person die Pause nicht stempelt." }));
}

function stempelDrawChips(ctx) {
  ctx.chipList.textContent = "";
  if (!ctx.chips.length) {
    ctx.chipList.appendChild(
      el("div", {
        "class": "status",
        role: "listitem",
        text: "Noch keine Chips. Neue Chips werden direkt auf der Station einer Person zugeordnet."
      })
    );
    return;
  }
  ctx.chips.forEach(function (c) {
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: c.name }));
    t.appendChild(
      el("small", {
        text:
          "Chip …" +
          String(c.uid).slice(-6) +
          " · " +
          (c.gesperrt ? "gesperrt" : "aktiv") +
          (c.email ? " · Konto: " + c.email : " · kein Konto (Temporär)")
      })
    );
    const ks = el(
      "select",
      { "aria-label": "Konto des Mitarbeiters" },
      [el("option", { value: "", text: "Kein Konto (Temporär)" })].concat(
        ctx.members.map(function (m) {
          return el("option", { value: m.email, text: m.email + " (" + m.rolle + ")" });
        })
      )
    );
    if (
      c.email &&
      !ctx.members.some(function (m) {
        return String(m.email).toLowerCase() === c.email;
      })
    )
      ks.appendChild(el("option", { value: c.email, text: c.email }));
    ks.value = c.email || "";
    ks.style.cssText = "margin-top:6px;max-width:100%";
    ks.addEventListener("change", function () {
      stempelRun(
        ctx,
        "st_admin_chip_set",
        { p_id: c.id, p_name: c.name, p_gesperrt: c.gesperrt, p_email: ks.value },
        ks.value ? c.name + " ist dem Konto " + ks.value + " zugeordnet." : "Zuordnung entfernt."
      );
    });
    t.appendChild(ks);
    const b1 = el("button", { type: "button", text: "Umbenennen" }),
      b2 = el("button", { type: "button", text: c.gesperrt ? "Entsperren" : "Sperren" }),
      b3 = el("button", { type: "button", "class": "x", text: "Entfernen" });
    b1.addEventListener("click", function () {
      const n = prompt("Neuer Name:", c.name);
      if (n && n.trim().length > 1)
        stempelRun(
          ctx,
          "st_admin_chip_set",
          { p_id: c.id, p_name: n.trim(), p_gesperrt: c.gesperrt },
          "Name gespeichert."
        );
    });
    b2.addEventListener("click", function () {
      stempelRun(
        ctx,
        "st_admin_chip_set",
        { p_id: c.id, p_name: c.name, p_gesperrt: !c.gesperrt },
        c.gesperrt ? c.name + " ist entsperrt." : c.name + " ist gesperrt."
      );
    });
    b3.addEventListener("click", function () {
      if (
        confirm(
          c.name +
            " entfernen? Der Badge kann nicht mehr stempeln und lässt sich danach neu vergeben. Die " +
            "gestempelten Stunden bleiben bei den Baustellen."
        )
      )
        stempelRun(ctx, "st_admin_chip_loeschen", { p_id: c.id }, c.name + " ist entfernt.");
    });
    const b4 = el("button", { type: "button", text: "Link / QR-Code" });
    b4.addEventListener("click", function () {
      stempelLinkDlg(ctx, c, false);
    });
    ctx.chipList.appendChild(
      el("div", { "class": "srow stack", role: "listitem" }, [t, el("div", { "class": "acts" }, [b4, b1, b2, b3])])
    );
  });
}

async function stempelLinkDlg(ctx, c, neu) {
  /* Link und QR-Code für die Wochenansicht per Badge */
  let r;
  try {
    r = await sb.rpc("st_admin_link", { p_id: c.id, p_neu: !!neu });
  } catch (e) {
    r = { error: e };
  }
  if (r.error || !r.data) {
    ctx.say("Der Link konnte nicht erstellt werden. Ist das neue SQL (Stempeluhr_SQL_Badge.sql) ausgeführt?", "bad");
    return;
  }
  let url = location.origin + location.pathname + "#w=" + r.data,
    M = null;
  try {
    M = qrMatrix(url);
  } catch (e) {
    M = null;
  }
  const n = M ? M.length : 0,
    sc = 8,
    q = 4,
    W = (n + 2 * q) * sc,
    H = W + 76;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const g = cv.getContext("2d");
  g.fillStyle = "#fff";
  g.fillRect(0, 0, W, H);
  g.fillStyle = "#000";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (M[y][x]) g.fillRect((x + q) * sc, (y + q) * sc, sc, sc);
  g.textAlign = "center";
  g.font = "bold 30px sans-serif";
  g.fillText(c.name, W / 2, W + 26);
  g.font = "20px sans-serif";
  g.fillText("Wochenrapport", W / 2, W + 56);
  const img = M
    ? el("img", { src: cv.toDataURL("image/png"), alt: "QR-Code für " + c.name })
    : el("p", {
        text: "QR-Code nicht möglich (Link zu lang). Link: " + url,
        style: "word-break:break-all;user-select:all"
      });
  const st = el("div", { "class": "status", role: "status" });
  const bCopy = el("button", { type: "button", "class": "btn", text: "Link kopieren" }),
    bShare = el("button", { type: "button", "class": "btn primary", text: "QR-Code teilen / speichern" }),
    bNew = el("button", { type: "button", "class": "btn", text: "Neuen Link erzeugen" }),
    bClose = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet", style: "max-height:92vh;overflow:auto" }, [
    el("h2", { text: "Wochenansicht für " + c.name }),
    el("p", {
      "class": "mut",
      text:
        "Wer diesen QR-Code scannt oder den Link öffnet, sieht die Wochenstunden von " +
        c.name +
        " (nur ansehen) und kann das PDF erstellen. Den Link kann man auch auf den Chip schreiben."
    }),
    el("div", { "class": "qrbox" }, [img]),
    el("div", { "class": "status", text: url, style: "word-break:break-all;font-size:.75rem" }),
    el("div", { "class": "actions" }, [bShare, bCopy, bNew, bClose]),
    st
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", role: "dialog", "aria-modal": "true", "aria-label": "Link und QR-Code" },
    [sheet]
  );
  document.body.appendChild(ov);
  bClose.addEventListener("click", function () {
    ov.remove();
  });
  bCopy.addEventListener("click", async function () {
    try {
      await navigator.clipboard.writeText(url);
      st.textContent = "Link kopiert.";
      st.className = "status ok";
    } catch (e) {
      st.textContent = "Kopieren nicht möglich. Link von Hand markieren.";
      st.className = "status bad";
    }
  });
  bShare.addEventListener("click", function () {
    cv.toBlob(async function (b) {
      const fn = "QR_" + String(c.name).replace(/[^\wÄÖÜäöü-]+/g, "_") + ".png";
      try {
        const f = new File([b], fn, { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) {
          await navigator.share({ files: [f], title: "QR-Code " + c.name });
          return;
        }
      } catch (e) {
        if (e && e.name === "AbortError") return;
      }
      const a = document.createElement("a");
      a.href = URL.createObjectURL(b);
      a.download = fn;
      document.body.appendChild(a);
      a.click();
      a.remove();
      st.textContent = "Bild gespeichert.";
      st.className = "status ok";
    }, "image/png");
  });
  bNew.addEventListener("click", function () {
    if (
      confirm(
        "Neuen Link für " + c.name + " erzeugen? Der alte QR-Code und der alte Link funktionieren dann nicht mehr."
      )
    ) {
      ov.remove();
      stempelLinkDlg(ctx, c, true);
    }
  });
}

function stempelPersons(ctx) {
  const P = {};
  ctx.chips.forEach(function (c) {
    P[c.id] = { id: c.id, name: c.name, rows: [], korr: [] };
  });
  ctx.tage.forEach(function (r) {
    if (!P[r.chip_id]) P[r.chip_id] = { id: r.chip_id, name: r.name, rows: [], korr: [] };
    r.tag = String(r.tag).slice(0, 10);
    P[r.chip_id].rows.push(r);
  });
  ctx.korrs.forEach(function (k) {
    if (!P[k.chip_id]) P[k.chip_id] = { id: k.chip_id, name: k.chip_name || "(entfernt)", rows: [], korr: [] };
    P[k.chip_id].korr.push(k);
  });
  return Object.keys(P)
    .map(function (k) {
      return P[k];
    })
    .filter(function (p) {
      return p.rows.length || p.korr.length;
    })
    .sort(function (a, b) {
      return a.name.localeCompare(b.name, "de");
    });
}

async function stempelPdfOut(ctx, kind, p, all) {
  let mon = fromKey(ctx.wk),
    doc = null;
  try {
    if (kind === "stempel") doc = stRepPdf(p, mon, ctx.cfg);
    else if (all) {
      let n = 0;
      stempelPersons(ctx).forEach(function (x) {
        if (!x.rows.length) return;
        const d = stWeekPdf(x, mon, ctx.cfg, doc);
        if (d) {
          doc = d;
          n++;
        }
      });
      if (!n) doc = null;
    } else doc = stWeekPdf(p, mon, ctx.cfg);
  } catch (e) {
    doc = null;
  }
  if (!doc) {
    ctx.say("PDF-Bibliothek nicht geladen. Bitte Internet prüfen.", "bad");
    return;
  }
  const nm = all
    ? "Temporaere"
    : String(p.name)
        .replace(/ä/g, "ae")
        .replace(/ö/g, "oe")
        .replace(/ü/g, "ue")
        .replace(/Ä/g, "Ae")
        .replace(/Ö/g, "Oe")
        .replace(/Ü/g, "Ue")
        .replace(/ß/g, "ss")
        .replace(/[^\w-]+/g, "_");
  await sharePdf(
    doc,
    (kind === "stempel" ? "Stempelrapport_" : "Wochenrapport_") + nm + "_KW" + isoWeek(mon).w + ".pdf",
    kind === "stempel" ? "Stempelrapport" : "Wochenrapport"
  );
}

function stempelDrawEdit(ctx, p, r, dk) {
  /* Tag bearbeiten oder nachtragen */
  const form = {};
  const box = el("div", { "class": "editbox" }),
    f = {};
  form.IS = "width:100%;min-width:0;max-width:100%;box-sizing:border-box";
  form.RS = "display:flex;gap:10px;align-items:flex-end";
  form.CS = "flex:1;min-width:0";

  box.appendChild(el("div", { "class": "lbl", text: p.name + " · " + dmy(fromKey(dk)) }));
  f.ein = stempelEditInp(form, "Einstempeln", "time", r ? stHm(r.ein) : "");
  f.aus = stempelEditInp(form, "Feierabend", "time", r ? stHm(r.aus) : "");
  box.appendChild(
    el("div", { style: form.RS }, [
      stempelEditCol(form, "Einstempeln", f.ein),
      stempelEditCol(form, "Feierabend", f.aus)
    ])
  );
  form.PZ = (r ? stPausen(r) : []).map(function (x) {
    return { von: stHm(x.von), bis: stHm(x.bis) };
  });
  form.pzBox = el("div", {});

  stempelEditDrawPz(form);
  box.appendChild(form.pzBox);
  box.appendChild(
    el("div", {
      "class": "lbl",
      text: "Pause gesamt in Minuten (überschreibt die Pausen, leer = gestempelt oder Standard)"
    })
  );
  f.pm = stempelEditInp(form, "Pause gesamt in Minuten", "number", r && r.pause_man != null ? String(r.pause_man) : "");
  f.pm.setAttribute("style", form.IS + ";border:1.5px solid #cfd2e0;border-radius:10px;padding:10px");
  f.pm.setAttribute("inputmode", "numeric");
  box.appendChild(f.pm);
  form.sl = stempelSitesList();
  form.sel = null;
  form.nrI = null;
  if (form.sl.length) {
    form.sel = el("select", { "aria-label": "Baustelle", style: form.IS });
    form.sel.appendChild(el("option", { value: "", text: "(keine)" }));
    form.sl.forEach(function (s) {
      const o = el("option", { value: String(s.nr), text: String(s.nr) + " · " + (s.name || "") });
      form.sel.appendChild(o);
    });
    if (r && r.nr) {
      const has = form.sl.some(function (s) {
        return String(s.nr) === String(r.nr);
      });
      if (!has) form.sel.appendChild(el("option", { value: String(r.nr), text: String(r.nr) + " · " + (r.obj || "") }));
      form.sel.value = String(r.nr);
    }
    box.appendChild(el("div", { "class": "lbl", text: "Baustelle" }));
    box.appendChild(form.sel);
  } else {
    form.nrI = stempelEditInp(form, "Baustelle (Nummer)", "text", r ? r.nr : "");
    box.appendChild(el("div", { "class": "lbl", text: "Baustelle (Nummer)" }));
    box.appendChild(form.nrI);
  }
  form.SG = (r && Array.isArray(r.segs) ? r.segs : []).map(function (g) {
    return { von: stHm(g.von), nr: String(g.nr || ""), obj: g.obj || "", handy: !!g.handy, vonIso: g.von };
  });
  form.sgBox = el("div", {});
  form.sgDirty = false;

  stempelEditDrawSg(form);
  box.appendChild(form.sgBox);
  const sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
    cn = el("button", { type: "button", "class": "btn", text: "Abbrechen" }),
    acts = [sv];
  if (r) {
    const dl = el("button", { type: "button", "class": "x", text: "Tag löschen" });
    dl.addEventListener("click", function () {
      if (confirm("Diesen Tag löschen? Er bleibt im Korrektur-Verlauf sichtbar.")) {
        ctx.edit = null;
        stempelRun(ctx, "st_admin_tag_loeschen", { p_id: r.id }, "Tag gelöscht.");
      }
    });
    acts.push(dl);
  }
  acts.push(cn);
  sv.addEventListener("click", function () {
    return stempelEditSpeichern(ctx, p, r, dk, form, f);
  });
  cn.addEventListener("click", function () {
    ctx.edit = null;
    stempelDrawWeek(ctx);
  });
  box.appendChild(el("div", { "class": "actions" }, acts));
  return box;
}

/* Änderung speichern (mit Grund für das Protokoll) */
function stempelEditSpeichern(ctx, p, r, dk, form, f) {
  if (!f.ein.value && !f.aus.value) {
    ctx.say("Mindestens Einstempeln oder Feierabend eintragen.", "bad");
    return;
  }
  const ein = stIso(dk, f.ein.value),
    aus = stIso(dk, f.aus.value, ein),
    pz = [];
  form.PZ.forEach(function (x) {
    if (x.von) pz.push({ von: stIso(dk, x.von), bis: x.bis ? stIso(dk, x.bis) : null });
  });
  let nr = form.sel ? form.sel.value : form.nrI.value.trim(),
    ob = "";
  if (form.sel) {
    form.sl.forEach(function (s) {
      if (String(s.nr) === nr) ob = s.name || "";
    });
    if (!ob && r && String(r.nr) === nr) ob = r.obj || "";
  } else if (r && String(r.nr) === nr) ob = r.obj || "";
  const pm = f.pm.value === "" ? null : Math.max(0, Math.min(240, parseInt(f.pm.value, 10) || 0));
  let sgs = null;
  if (form.sgDirty) {
    sgs = [];
    for (let q = 0; q < form.SG.length; q++) {
      var g = form.SG[q];
      if (!g.von && !g.nr) continue;
      if (!g.von || !g.nr) {
        ctx.say("Bei jedem Baustellenwechsel Uhrzeit und Baustelle eintragen.", "bad");
        return;
      }
      var gi = stIso(dk, g.von, ein),
        gob = "";
      form.sl.forEach(function (s) {
        if (String(s.nr) === g.nr) gob = s.name || "";
      });
      if (!gob) gob = g.obj || "";
      if (ein && Date.parse(gi) <= Date.parse(ein)) {
        ctx.say("Ein Baustellenwechsel muss nach dem Einstempeln liegen.", "bad");
        return;
      }
      if (aus && Date.parse(gi) >= Date.parse(aus)) {
        ctx.say("Ein Baustellenwechsel muss vor dem Feierabend liegen.", "bad");
        return;
      }
      const sgo = { von: gi, nr: g.nr, obj: gob };
      if (g.handy && g.vonIso && stHm(g.vonIso) === g.von) {
        sgo.von = g.vonIso;
        sgo.handy = true;
      }
      sgs.push(sgo);
    }
    sgs.sort(function (a, b) {
      return Date.parse(a.von) - Date.parse(b.von);
    });
  }
  ctx.edit = null;
  stempelRun(
    ctx,
    "st_admin_tag_set",
    {
      p_chip_id: p.id,
      p_tag: dk,
      p_nr: nr,
      p_obj: ob,
      p_ein: ein,
      p_pausen: pz,
      p_aus: aus,
      p_pause_man: pm,
      p_segs: sgs
    },
    "Gespeichert."
  );
}

function stempelEditInp(form, lab, type, val) {
  return el("input", { type: type, value: val || "", "aria-label": lab, style: form.IS });
}

function stempelEditCol(form, lab, i) {
  return el("div", { style: form.CS }, [el("div", { "class": "lbl", text: lab }), i]);
}

function stempelEditDrawPz(form) {
  form.pzBox.textContent = "";
  form.pzBox.appendChild(el("div", { "class": "lbl", text: "Pausen" }));
  form.PZ.forEach(function (x, i) {
    const a = stempelEditInp(form, "Pause " + (i + 1) + " von", "time", x.von),
      b = stempelEditInp(form, "Pause " + (i + 1) + " bis", "time", x.bis),
      d = el("button", { type: "button", "class": "x", text: "Entfernen" });
    a.addEventListener("input", function () {
      x.von = a.value;
    });
    b.addEventListener("input", function () {
      x.bis = b.value;
    });
    d.addEventListener("click", function () {
      form.PZ.splice(i, 1);
      stempelEditDrawPz(form);
    });
    form.pzBox.appendChild(
      el("div", { style: "border:1.5px solid #e3d3a4;border-radius:12px;padding:8px 10px;margin-bottom:8px" }, [
        el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:4px" }, [
          el("b", { text: "Pause " + (i + 1) }),
          d
        ]),
        el("div", { style: form.RS }, [stempelEditCol(form, "von", a), stempelEditCol(form, "bis", b)])
      ])
    );
  });
  const ad = el("button", { type: "button", text: "Pause hinzufügen" });
  ad.addEventListener("click", function () {
    form.PZ.push({ von: "", bis: "" });
    stempelEditDrawPz(form);
  });
  form.pzBox.appendChild(el("div", { "class": "actions" }, [ad]));
}

function stempelEditDrawSg(form) {
  form.sgBox.textContent = "";
  form.sgBox.appendChild(el("div", { "class": "lbl", text: "Baustellenwechsel (neue Baustelle ab Uhrzeit)" }));
  form.SG.forEach(function (x, i) {
    let tI = stempelEditInp(form, "Wechsel " + (i + 1) + " ab", "time", x.von),
      d = el("button", { type: "button", "class": "x", text: "Entfernen" }),
      sI;
    if (form.sl.length) {
      sI = el("select", { "aria-label": "Baustelle ab Wechsel " + (i + 1), style: form.IS });
      sI.appendChild(el("option", { value: "", text: "(Baustelle wählen)" }));
      form.sl.forEach(function (s) {
        sI.appendChild(el("option", { value: String(s.nr), text: String(s.nr) + " · " + (s.name || "") }));
      });
      if (
        x.nr &&
        !form.sl.some(function (s) {
          return String(s.nr) === x.nr;
        })
      )
        sI.appendChild(el("option", { value: x.nr, text: x.nr + " · " + (x.obj || "") }));
      sI.value = x.nr;
      sI.addEventListener("change", function () {
        x.nr = sI.value;
        form.sgDirty = true;
      });
    } else {
      sI = stempelEditInp(form, "Baustelle (Nummer)", "text", x.nr);
      sI.addEventListener("input", function () {
        x.nr = sI.value.trim();
        form.sgDirty = true;
      });
    }
    tI.addEventListener("input", function () {
      x.von = tI.value;
      form.sgDirty = true;
    });
    d.addEventListener("click", function () {
      form.SG.splice(i, 1);
      form.sgDirty = true;
      stempelEditDrawSg(form);
    });
    form.sgBox.appendChild(
      el("div", { style: "border:1.5px solid #e3d3a4;border-radius:12px;padding:8px 10px;margin-bottom:8px" }, [
        el("div", { style: "display:flex;justify-content:space-between;align-items:center;margin-bottom:4px" }, [
          el("b", { text: "Wechsel " + (i + 1) }),
          d
        ]),
        el("div", { style: form.RS }, [stempelEditCol(form, "ab", tI), stempelEditCol(form, "Baustelle", sI)])
      ])
    );
  });
  const ad = el("button", { type: "button", text: "Baustellenwechsel hinzufügen" });
  ad.addEventListener("click", function () {
    form.SG.push({ von: "", nr: "", obj: "" });
    form.sgDirty = true;
    stempelEditDrawSg(form);
  });
  form.sgBox.appendChild(el("div", { "class": "actions" }, [ad]));
}

function stempelDrawWeek(ctx) {
  ctx.wkBox.textContent = "";
  const mon = stempelWocheNav(ctx);
  const P = stempelPersons(ctx);
  if (!P.length)
    ctx.wkBox.appendChild(el("div", { "class": "status", text: "In dieser Woche wurde noch nichts gestempelt." }));
  if (P.length > 1) {
    const all = el("button", { type: "button", "class": "btn", text: "Alle Wochenrapporte (1 PDF)" });
    all.addEventListener("click", function () {
      stempelPdfOut(ctx, "woche", null, true);
    });
    ctx.wkBox.appendChild(all);
  }
  P.forEach(function (p) {
    return stempelWochePerson(ctx, mon, p);
  });
  if (!P.length && ctx.chips.length) {
    /* Tag nachtragen ohne bisherigen Stempel */
    ctx.chips.forEach(function (c) {
      const dI = el("input", {
          type: "date",
          value: ctx.wk,
          min: ctx.wk,
          max: key(addDays(mon, 6)),
          "aria-label": "Tag nachtragen"
        }),
        nb = el("button", { type: "button", text: c.name + ": Tag nachtragen" });
      nb.addEventListener("click", function () {
        if (!dI.value) return;
        ctx.edit = { id: c.id, dk: dI.value, name: c.name };
        const p = { id: c.id, name: c.name, rows: [] };
        ctx.wkBox.appendChild(stempelDrawEdit(ctx, p, null, dI.value));
      });
      ctx.wkBox.appendChild(el("div", { "class": "actions" }, [dI, nb]));
    });
  }
}

/* Kopf mit Wochenwahl (vorherige / nächste Woche) */
function stempelWocheNav(ctx) {
  const mon = fromKey(ctx.wk),
    nav = el("div", { "class": "actions" }),
    pv = el("button", { type: "button", text: "◀" }),
    nx = el("button", { type: "button", text: "▶" });
  const cur = el("div", {
    "class": "status",
    text: "KW " + isoWeek(mon).w + " · " + dmy(mon) + " – " + dmy(addDays(mon, 6))
  });
  pv.addEventListener("click", function () {
    ctx.wk = key(addDays(fromKey(ctx.wk), -7));
    ctx.edit = null;
    stempelLoad(ctx);
  });
  nx.addEventListener("click", function () {
    ctx.wk = key(addDays(fromKey(ctx.wk), 7));
    ctx.edit = null;
    stempelLoad(ctx);
  });
  nav.appendChild(pv);
  nav.appendChild(cur);
  nav.appendChild(nx);
  ctx.wkBox.appendChild(nav);
  return mon;
}

/* Wochenübersicht einer Person mit allen Tagen */
function stempelWochePerson(ctx, mon, p) {
  const card = el("div", { "class": "editbox stcard" }),
    hdT = el("span", { "class": "stct" });
  card.appendChild(el("div", { "class": "sthd" }, [el("div", { "class": "stnm", text: p.name }), hdT]));
  let tot = 0;
  for (let i = 0; i < 7; i++) {
    var dk = key(addDays(mon, i)),
      r = p.rows.filter(function (x) {
        return x.tag === dk;
      })[0];
    if (!r) continue;
    const c = stCalc(r, ctx.cfg);
    if (c.work != null) tot += c.work;
    const tx = [
      ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"][i] +
        " " +
        pad(fromKey(dk).getDate()) +
        "." +
        pad(fromKey(dk).getMonth() + 1) +
        ".",
      stHm(r.ein) + " – " + (r.aus ? stHm(r.aus) : "fehlt")
    ].join("  ");
    let det =
      "Pause " +
      c.pause +
      " Min." +
      (c.art === "gestempelt" ? " (" + stPz(r) + ")" : c.art === "auto" ? " (automatisch)" : " (von Hand)") +
      (c.offen ? " · Pause nicht beendet: bitte prüfen und die Pause von Hand eintragen (Ändern)" : "") +
      (stSegs(r).length > 1
        ? " · " +
          stSegRows(r, ctx.cfg)
            .map(function (g) {
              return (
                (g.obj || g.nr) +
                " " +
                stHm(g.von) +
                "–" +
                (g.bis ? stHm(g.bis) : "…") +
                (g.work != null ? " (" + stStd(g.work) + ")" : "") +
                (g.handy ? " (per Handy)" : "")
              );
            })
            .join(" · ")
        : r.obj
          ? " · " + r.obj
          : "") +
      (r.nacht || (r.aus && zkey(r.aus) > zkey(r.ein)) ? " · Nachtschicht" : "") +
      (r.korr ? " · korrigiert: " + stKorr(r) : "");
    if (/^Selbst/.test(r.korr || ""))
      det =
        "Selbst eingetragen, nicht gestempelt · Pause " +
        c.pause +
        " Min."; /* Badge-Link: Tag ohne Stempel selbst eingetragen */
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: tx }));
    t.appendChild(el("small", { text: det, "class": !r.aus || r.korr || c.offen ? "bad" : "" }));
    var h = el("b", { text: stStd(c.work), style: "white-space:nowrap" }),
      eb = el("button", { type: "button", text: "Ändern" });
    (function (r, dk) {
      eb.addEventListener("click", function () {
        ctx.edit = { id: p.id, dk: dk };
        stempelDrawWeek(ctx);
      });
    })(r, dk);
    card.appendChild(el("div", { "class": "srow", role: "listitem" }, [t, h, eb]));
    const kl = p.korr.filter(function (k) {
      return k.tag === dk && k.art !== "loeschen";
    });
    if (kl.length) card.appendChild(stKorrBox(kl));
    if (ctx.edit && ctx.edit.id === p.id && ctx.edit.dk === dk) card.appendChild(stempelDrawEdit(ctx, p, r, dk));
  }
  const gl = p.korr.filter(function (k) {
    return !p.rows.some(function (x) {
      return x.tag === k.tag;
    });
  });
  if (gl.length) {
    card.appendChild(el("div", { "class": "lbl", text: "Gelöschte Tage" }));
    card.appendChild(stKorrBox(gl));
  }
  hdT.textContent = "KW " + isoWeek(mon).w + " · " + stStd(tot) + " Std.";
  card.appendChild(el("div", { "class": "status", text: "Total Woche: " + stStd(tot) + " Std." }));
  if (
    ctx.edit &&
    ctx.edit.id === p.id &&
    ctx.edit.dk &&
    !p.rows.some(function (x) {
      return x.tag === ctx.edit.dk;
    })
  )
    card.appendChild(stempelDrawEdit(ctx, p, null, ctx.edit.dk));
  const dI = el("input", {
      type: "date",
      value: ctx.wk,
      min: ctx.wk,
      max: key(addDays(mon, 6)),
      "aria-label": "Tag nachtragen"
    }),
    nb = el("button", { type: "button", text: "Tag nachtragen" });
  nb.addEventListener("click", function () {
    if (!dI.value) return;
    ctx.edit = { id: p.id, dk: dI.value };
    stempelDrawWeek(ctx);
  });
  const b1 = el("button", { type: "button", "class": "btn primary", text: "Wochenrapport " + p.name + " (PDF)" }),
    b2 = el("button", { type: "button", "class": "btn", text: "Stempelrapport " + p.name + " (PDF)" });
  b1.addEventListener("click", function () {
    stempelPdfOut(ctx, "woche", p);
  });
  b2.addEventListener("click", function () {
    stempelPdfOut(ctx, "stempel", p);
  });
  card.appendChild(el("div", { "class": "actions" }, [dI, nb]));
  card.appendChild(el("div", { "class": "actions" }, [b1, b2]));
  ctx.wkBox.appendChild(card);
}

function stempelDrawAll(ctx) {
  stempelDrawStation(ctx);
  stempelDrawCfg(ctx);
  stempelDrawChips(ctx);
  stempelDrawWeek(ctx);
}

/* ---------- Offerte ohne Preise und Stundenvorgabe pro Baustelle ---------- */
var PDFJS_URL = "lib/pdfjs-3.11.174/pdf.min.js",
  PDFJS_WORKER = "lib/pdfjs-3.11.174/pdf.worker.min.js";
var OFF_LONG = 1800,
  OFF_MAXP = 12,
  OFF_MAXCHARS = 5400000;
function closeOfferte() {
  const o = $("offerte");
  if (o) o.remove();
}
function closeOffEdit() {
  const o = $("offEdit");
  if (o) o.remove();
}
function offMsg(er) {
  const m = String((er && er.message) || er || "");
  return /schema cache|does not exist|could not find/i.test(m)
    ? "Die Offerten sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
    : sharedMsg(er);
}
function offCanEdit() {
  const m = memberGet();
  return !!(user && m && (m.rolle === "admin" || m.rolle === "buero"));
}
function offNum(v) {
  const n = parseFloat(
    String(v == null ? "" : v)
      .replace(/[’' ]/g, "")
      .replace(",", ".")
  );
  return isFinite(n) ? n : null;
}
function offStd(h) {
  return (Math.round(h * 10) / 10).toString().replace(".", ",") + " Std.";
}
async function offRpc(fn, args) {
  if (!sb || !user) return { er: "Bitte zuerst anmelden." };
  if (!navigator.onLine) return { er: "Keine Verbindung. Dafür brauchst du Internet." };
  if (fn === "offerte_get") return offGet(args || {});
  if (fn === "offerte_save") return offSave(args || {});
  if (fn === "offerte_delete") return offDel(args || {});
  return offRaw(fn, args);
}
async function offRaw(fn, args) {
  try {
    const r = await sb.rpc(fn, args || {});
    return r.error ? { er: offMsg(r.error) } : { data: r.data };
  } catch (e) {
    return { er: offMsg(e) };
  }
}
/* Offerten: neue Seiten im Speicher (Pfade), ältere Offerten (Text in der Datenbank) werden weiter gelesen */
async function offGet(a) {
  let r;
  try {
    r = await sb.rpc("offerte_get2", a);
  } catch (e) {
    return { er: offMsg(e) };
  }
  if (r.error) return spMissing(r.error) ? offRaw("offerte_get", a) : { er: offMsg(r.error) };
  const row = r.data && r.data[0];
  if (!row) return { data: [] };
  if (Array.isArray(row.o_pfade) && row.o_pfade.length) {
    let seiten = [],
      fail = false;
    for (let i = 0; i < row.o_pfade.length; i++) {
      const d = await spDownload(row.o_pfade[i]);
      if (d.error) {
        fail = true;
        break;
      }
      seiten.push(await blobToDataUrl(new Blob([d.blob], { type: "image/jpeg" })));
    }
    if (!fail) return { data: [{ o_name: row.o_name, o_seiten: seiten, o_updated: row.o_updated }] };
    if (!Array.isArray(row.o_seiten)) return { er: "Die Offerte konnte nicht geladen werden." };
  }
  return { data: [{ o_name: row.o_name, o_seiten: row.o_seiten, o_updated: row.o_updated }] };
}
async function offSave(a) {
  const seiten = a.p_seiten;
  if (!Array.isArray(seiten)) return offRaw("offerte_save", a);
  const paths = [];
  async function undo() {
    for (let i = 0; i < paths.length; i++) await spRemove(paths[i]);
  }
  for (let i = 0; i < seiten.length; i++) {
    const u = await spUpload(dataUrlToBlob(seiten[i]), "jpg", "image/jpeg");
    if (u.error) {
      await undo();
      return { er: offMsg(u.error) };
    }
    if (u.legacy) {
      await undo();
      return offRaw("offerte_save", a);
    }
    paths.push(u.path);
  }
  let r;
  try {
    r = await sb.rpc("offerte_save2", { p_site: a.p_site, p_name: a.p_name, p_pfade: paths });
  } catch (e) {
    r = { error: e };
  }
  if (r.error) {
    await undo();
    return spMissing(r.error) ? offRaw("offerte_save", a) : { er: offMsg(r.error) };
  }
  if (Array.isArray(r.data)) for (let k = 0; k < r.data.length; k++) spRemove(r.data[k]);
  return { data: null };
}
async function offDel(a) {
  let r;
  try {
    r = await sb.rpc("offerte_delete2", a);
  } catch (e) {
    return { er: offMsg(e) };
  }
  if (r.error) return spMissing(r.error) ? offRaw("offerte_delete", a) : { er: offMsg(r.error) };
  if (Array.isArray(r.data)) for (let k = 0; k < r.data.length; k++) spRemove(r.data[k]);
  return { data: null };
}
function offImgOk(x) {
  return typeof x === "string" && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(x);
}

function openOfferte(nr, name) {
  const ctx = {};
  closeOfferte();
  ctx.can = offCanEdit();
  ctx.cur = null;
  ctx.istMin = null;
  ctx.istUeb = "";
  const msg = el("div", { "class": "status", role: "status" });
  ctx.say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  ctx.view = el("div", {});
  ctx.tools = el("div", { "class": "actions" });
  const soll = el("div", { "class": "editbox" });
  soll.hidden = !ctx.can;
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Offerte " + nr }),
    el("p", { text: name || "" }),
    msg,
    ctx.view,
    ctx.tools,
    soll,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "offerte", role: "dialog", "aria-modal": "true", "aria-label": "Offerte" },
    [sheet]
  );
  ctx.fi = el("input", { type: "file", accept: "application/pdf,image/*", multiple: "", style: "display:none" });
  ctx.fc = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });

  ctx.fi.addEventListener("change", function () {
    if (ctx.fi.files && ctx.fi.files.length)
      openOffEdit(nr, Array.prototype.slice.call(ctx.fi.files), function () {
        offerteLoad(ctx, nr);
      });
  });
  ctx.fc.addEventListener("change", function () {
    if (ctx.fc.files && ctx.fc.files.length)
      openOffEdit(
        nr,
        Array.prototype.slice.call(ctx.fc.files),
        function () {
          offerteLoad(ctx, nr);
        },
        true
      );
  });

  offerteWerkzeuge(nr, ctx, soll);
  close.addEventListener("click", closeOfferte);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeOfferte();
  });
  sheet.appendChild(ctx.fi);
  sheet.appendChild(ctx.fc);
  document.body.appendChild(ov);
  offerteDraw(ctx, nr);
  offerteLoad(ctx, nr);
}

/* Werkzeuge für Büro und Admin: hochladen, fotografieren, bearbeiten */
function offerteWerkzeuge(nr, ctx, soll) {
  if (ctx.can) {
    const fS = offerteFld("Offertsumme (CHF, ohne MWST)", "z. B. 18500"),
      fA = offerteFld("Lohnanteil (%)", "z. B. 65"),
      fT = offerteFld("Stundensatz (CHF pro Std.)", "z. B. 95"),
      fV = offerteFld("Stundenvorgabe (ca. Std., selbst eintragen)", "z. B. 120");
    const sug = el("div", { "class": "status" }),
      useB = el("button", { type: "button", text: "Als Vorgabe übernehmen" });
    useB.hidden = true;
    const istBox = el("div", { "class": "status" }),
      istB = el("button", { type: "button", text: "Bisher gearbeitet anzeigen" });
    const saveB = el("button", { type: "button", "class": "btn primary", text: "Stundenvorgabe speichern" });
    let sv = null;
    const calc = function () {
      const S = offNum(fS.i.value),
        A = offNum(fA.i.value),
        T = offNum(fT.i.value);
      if (S > 0 && A > 0 && T > 0) {
        sv = Math.round(((S * A) / 100 / T) * 2) / 2;
        sug.textContent =
          "Vorschlag: " +
          offStd(sv) +
          "  (Offertsumme × Lohnanteil ÷ Stundensatz). Das ist nur eine grobe Richtgrösse.";
        useB.hidden = false;
      } else {
        sv = null;
        sug.textContent = "Trage Offertsumme, Lohnanteil und Stundensatz ein, dann rechnet die App einen Vorschlag.";
        useB.hidden = true;
      }
    };
    [fS.i, fA.i, fT.i].forEach(function (x) {
      x.addEventListener("input", calc);
    });
    useB.addEventListener("click", function () {
      if (sv != null) {
        fV.i.value = String(sv).replace(".", ",");
        showIst();
      }
    });
    var showIst = function () {
      istBox.textContent = "";
      if (ctx.istMin == null) return;
      const h = ctx.istMin / 60,
        V = offNum(fV.i.value);
      istBox.appendChild(
        el("div", {
          text:
            "Bisher gearbeitet: " +
            offStd(h) +
            (V > 0 ? " von " + offStd(V) + " (" + Math.round((h / V) * 100) + " %)" : "")
        })
      );
      if (ctx.istUeb) istBox.appendChild(el("div", { "class": "status", text: "inkl. " + ctx.istUeb }));
      if (V > 0) {
        const p = (h / V) * 100,
          col = p > 100 ? "#b3261e" : p >= 90 ? "#b36b00" : "#1b7a3a";
        istBox.appendChild(
          el("div", { style: "height:10px;border-radius:6px;background:var(--line);overflow:hidden;margin-top:6px" }, [
            el("div", { style: "height:100%;width:" + Math.min(100, p) + "%;background:" + col })
          ])
        );
      }
    };
    fV.i.addEventListener("input", showIst);
    istB.addEventListener("click", async function () {
      ctx.say("Stunden werden geladen …");
      const r = await offRpc("firma_wochen", { p_von: "2020-01-01", p_bis: "9999-99-99" });
      if (r.er) {
        ctx.say(r.er, "bad");
        return;
      }
      const bisT = key(addDays(new Date(), 1)),
        U = await uebListe(),
        u = U.u[String(nr)];
      ctx.istMin = u
        ? (Number(u.min) || 0) + uebNetto(r.data || [], nr, uebStart(u), bisT)
        : uebNetto(r.data || [], nr, "2020-01-01", bisT);
      ctx.istUeb = u ? uebLabel(u, String(nr)) + " " + offStd((Number(u.min) || 0) / 60) : "";
      ctx.say(U.fehler, U.fehler ? "bad" : "");
      showIst();
    });
    saveB.addEventListener("click", async function () {
      const S = offNum(fS.i.value),
        A = offNum(fA.i.value),
        T = offNum(fT.i.value),
        V = offNum(fV.i.value);
      if (fV.i.value.trim() && !(V >= 0)) {
        ctx.say("Bitte eine Zahl für die Stundenvorgabe eingeben.", "bad");
        return;
      }
      const r = await offRpc("soll_save", { p_site: nr, p_summe: S, p_anteil: A, p_satz: T, p_std: V });
      if (r.er) {
        ctx.say(r.er, "bad");
        return;
      }
      if (A > 0 && T > 0) lsSet("wr2:soll:def", JSON.stringify({ a: A, t: T }));
      ctx.say(V == null && S == null ? "Stundenvorgabe gelöscht." : "Stundenvorgabe gespeichert.", "ok");
      showIst();
    });
    soll.appendChild(el("div", { "class": "lbl", text: "Stundenvorgabe (nur Administrator und Büro)" }));
    soll.appendChild(fV.node);
    soll.appendChild(el("div", { "class": "actions" }, [saveB, istB]));
    soll.appendChild(istBox);
    const calcBox = el("details", {}, [
      el("summary", { text: "Vorschlag aus der Offertsumme berechnen" }),
      el("div", { style: "display:flex;flex-direction:column;gap:10px;margin-top:8px" }, [
        fS.node,
        fA.node,
        fT.node,
        sug,
        el("div", { "class": "actions" }, [useB])
      ])
    ]);
    soll.appendChild(calcBox);
    calc();
    (async function () {
      const r = await offRpc("soll_get", { p_site: nr });
      if (r.er) {
        ctx.say(r.er, "bad");
        return;
      }
      let d = Array.isArray(r.data) ? r.data[0] : r.data,
        def = {};
      def = lsJson("wr2:soll:def") || def;
      if (d) {
        if (d.o_summe != null) calcBox.open = true;
        fS.i.value = d.o_summe == null ? "" : String(d.o_summe);
        fA.i.value = d.o_anteil == null ? "" : String(d.o_anteil);
        fT.i.value = d.o_satz == null ? "" : String(d.o_satz);
        fV.i.value = d.o_std == null ? "" : String(d.o_std).replace(".", ",");
      } else {
        if (def.a) fA.i.value = String(def.a);
        if (def.t) fT.i.value = String(def.t);
      }
      calc();
      showIst();
    })();
  }
}

function offerteDraw(ctx, nr) {
  ctx.view.textContent = "";
  ctx.tools.textContent = "";
  if (!ctx.cur) {
    ctx.view.appendChild(
      el("div", {
        "class": "status",
        text: ctx.can
          ? "Noch keine Offerte hinterlegt. Lade ein Foto oder PDF und decke die Preise ab."
          : "Für diese Baustelle ist keine Offerte hinterlegt."
      })
    );
  } else {
    const d = ctx.cur.updated ? new Date(ctx.cur.updated) : null;
    ctx.view.appendChild(
      el("div", {
        "class": "status",
        text:
          "Ohne Preise" +
          (d ? " · Stand " + dmy(d) : "") +
          " · " +
          ctx.cur.seiten.length +
          (ctx.cur.seiten.length === 1 ? " Seite" : " Seiten")
      })
    );
    ctx.cur.seiten.forEach(function (src, i) {
      if (!offImgOk(src)) return;
      ctx.view.appendChild(
        el("img", {
          src: src,
          alt: "Offerte Seite " + (i + 1),
          style: "width:100%;display:block;margin:8px 0;border:1px solid var(--line);border-radius:6px;background:#fff"
        })
      );
    });
    const pb = el("button", { type: "button", "class": "btn primary", text: "Als PDF öffnen / teilen" });
    pb.addEventListener("click", async function () {
      try {
        let doc = new window.jspdf.jsPDF({ unit: "mm", format: "a4" }),
          n = 0;
        for (let i = 0; i < ctx.cur.seiten.length; i++) {
          var src = ctx.cur.seiten[i];
          if (!offImgOk(src)) continue;
          const im = await new Promise(function (ok, no) {
            const g = new Image();
            g.onload = function () {
              ok(g);
            };
            g.onerror = function () {
              no(new Error("Bild"));
            };
            g.src = src;
          });
          if (n) doc.addPage();
          n++;
          const r = Math.min(210 / im.naturalWidth, 297 / im.naturalHeight),
            w = im.naturalWidth * r,
            h = im.naturalHeight * r;
          doc.addImage(src, "JPEG", (210 - w) / 2, (297 - h) / 2, w, h);
        }
        await sharePdf(doc, "Offerte-" + nr + ".pdf", "Offerte");
      } catch (e) {
        ctx.say("Das PDF konnte nicht erstellt werden.", "bad");
      }
    });
    ctx.tools.appendChild(pb);
  }
  if (ctx.can) {
    const up = el("button", {
      type: "button",
      "class": "btn",
      text: ctx.cur ? "Neue Offerte laden (ersetzt)" : "Offerte laden (PDF oder Foto)"
    });
    up.addEventListener("click", function () {
      ctx.fi.value = "";
      ctx.fi.click();
    });
    ctx.tools.appendChild(up);
    const cam = el("button", { type: "button", "class": "btn", text: "Foto aufnehmen" });
    cam.addEventListener("click", function () {
      ctx.fc.value = "";
      ctx.fc.click();
    });
    ctx.tools.appendChild(cam);
    if (ctx.cur) {
      const del = el("button", { type: "button", "class": "btn", text: "Offerte löschen" });
      del.addEventListener("click", async function () {
        if (!confirm("Die Offerte von Baustelle " + nr + " löschen?")) return;
        const r = await offRpc("offerte_delete", { p_site: nr });
        if (r.er) {
          ctx.say(r.er, "bad");
          return;
        }
        ctx.cur = null;
        ctx.say("Offerte gelöscht.", "ok");
        offerteDraw(ctx, nr);
      });
      ctx.tools.appendChild(del);
    }
  }
}

async function offerteLoad(ctx, nr) {
  ctx.say("Offerte wird geladen …");
  const r = await offRpc("offerte_get", { p_site: nr });
  if (r.er) {
    ctx.say(r.er, "bad");
    return;
  }
  ctx.say("");
  const d = Array.isArray(r.data) ? r.data[0] : r.data;
  ctx.cur = d && Array.isArray(d.o_seiten) ? { name: d.o_name, seiten: d.o_seiten, updated: d.o_updated } : null;
  offerteDraw(ctx, nr);
}

/* Stundenvorgabe (nur Administrator und Büro) */
function offerteFld(label, ph) {
  const i = el("input", {
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    placeholder: ph || "",
    "aria-label": label
  });
  return { i: i, node: el("label", {}, [el("span", { "class": "lbl", text: label }), i]) };
}

/* Preise abdecken: Seiten laden (Foto oder PDF), mit dem Finger schwarze Flächen ziehen, ohne Preise speichern */
function openOffEdit(nr, files, onSaved, cam) {
  const ctx = {};
  closeOffEdit();
  ctx.pages = [];
  ctx.idx = 0;
  ctx.busy = false;
  ctx.drag = null;
  const msg = el("div", { "class": "status", role: "status" });
  ctx.say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  ctx.camMode = !!cam;
  ctx.nxt = el("div", { "class": "editbox" });
  ctx.nxt.hidden = true;

  ctx.cv = el("canvas", {
    style:
      "width:100%;display:block;touch-action:none;border:1px solid " +
      "var(--line);border-radius:6px;background:#fff;cursor:crosshair"
  });
  ctx.prev = el("button", { type: "button", "class": "btn", text: "‹" });
  ctx.next = el("button", { type: "button", "class": "btn", text: "›" });
  ctx.lbl = el("div", { "class": "status", style: "flex:1;text-align:center;align-self:center" });
  const undo = el("button", { type: "button", "class": "btn", text: "Rückgängig" }),
    clr = el("button", { type: "button", "class": "btn", text: "Seite leeren" });
  ctx.skip = el("input", { type: "checkbox", style: "width:22px;height:22px;flex:0 0 auto" });
  const skipL = el("label", { style: "display:flex;gap:10px;align-items:center;flex-direction:row;font-size:14px" }, [
    ctx.skip,
    el("span", { text: "Diese Seite weglassen" })
  ]);
  var more = el("button", { type: "button", "class": "btn", text: "Weitere Seiten hinzufügen" }),
    camE = el("button", { type: "button", "class": "btn", text: "Foto aufnehmen" });
  ctx.fc = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });
  const fi = el("input", { type: "file", accept: "application/pdf,image/*", multiple: "", style: "display:none" });
  const ok = el("input", { type: "checkbox", style: "width:22px;height:22px;flex:0 0 auto" });
  const okL = el(
    "label",
    {
      style:
        "display:flex;gap:10px;align-items:flex-start;flex-direction:row;font-size:14px;line-height:1.4;margin:12px 0"
    },
    [ok, el("span", { text: "Ich habe auf allen Seiten alle Preise, Summen und die MWST abgedeckt." })]
  );
  const save = el("button", { type: "button", "class": "btn primary", text: "Ohne Preise speichern" }),
    cancel = el("button", { type: "button", "class": "btn", text: "Abbrechen" });
  save.disabled = true;
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Preise abdecken" }),
    el("p", {
      text:
        "Ziehe mit dem Finger Flächen über alle Preise, Einzelpreise, Summen und die MWST. Die Flächen werden " +
        "schwarz und sind nach dem Speichern endgültig verdeckt. Seiten, die du nicht brauchst (z. B. die " +
        "Preisübersicht), kannst du weglassen."
    }),
    msg,
    ctx.nxt,
    ctx.cv,
    el("div", { "class": "actions", style: "flex-wrap:nowrap" }, [ctx.prev, ctx.lbl, ctx.next]),
    el("div", { "class": "actions" }, [undo, clr]),
    skipL,
    el("div", { "class": "actions" }, [camE, more]),
    okL,
    el("div", { "class": "actions" }, [save, cancel])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "offEdit", role: "dialog", "aria-modal": "true", "aria-label": "Preise abdecken" },
    [sheet]
  );

  offEditBedienung(ctx, undo, clr);
  ok.addEventListener("change", function () {
    save.disabled = !ok.checked || ctx.busy;
  });
  more.addEventListener("click", function () {
    fi.value = "";
    fi.click();
  });
  camE.addEventListener("click", function () {
    ctx.fc.value = "";
    ctx.fc.click();
  });
  ctx.fc.addEventListener("change", async function () {
    if (!ctx.fc.files || !ctx.fc.files.length) return;
    ctx.say("Foto wird geladen …");
    try {
      await offEditAddFiles(ctx, Array.prototype.slice.call(ctx.fc.files));
      ctx.say("");
      ctx.idx = ctx.pages.length - 1;
      offEditPaint(ctx);
      ctx.camMode = true;
      offEditNxtDraw(ctx);
    } catch (e) {
      ctx.say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad");
    }
  });
  fi.addEventListener("change", async function () {
    if (!fi.files || !fi.files.length) return;
    ctx.say("Seiten werden geladen …");
    try {
      await offEditAddFiles(ctx, Array.prototype.slice.call(fi.files));
      ctx.say("");
      if (ctx.pages.length && ctx.idx < 0) ctx.idx = 0;
      offEditPaint(ctx);
    } catch (e) {
      ctx.say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad");
    }
  });

  save.addEventListener("click", function () {
    return offEditSpeichern(nr, onSaved, ctx, ok, save);
  });
  cancel.addEventListener("click", function () {
    if (
      !ctx.pages.some(function (p) {
        return p.rects.length;
      }) ||
      confirm("Abbrechen? Die abgedeckten Stellen gehen verloren.")
    )
      closeOffEdit();
  });
  sheet.appendChild(fi);
  sheet.appendChild(ctx.fc);
  document.body.appendChild(ov);
  ctx.say("Seiten werden geladen …");
  offEditPaint(ctx);
  offEditAddFiles(ctx, files)
    .then(function () {
      ctx.say(ctx.pages.length ? "" : "Keine Seiten gefunden.", ctx.pages.length ? "" : "bad");
      ctx.idx = 0;
      offEditPaint(ctx);
      offEditNxtDraw(ctx);
    })
    .catch(function (e) {
      ctx.say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad");
    });
}

/* Zeichnen mit Finger oder Stift, Rückgängig, Löschen, Blättern */
function offEditBedienung(ctx, undo, clr) {
  ctx.cv.addEventListener("pointerdown", function (ev) {
    if (!ctx.pages[ctx.idx] || ctx.pages[ctx.idx].skip) return;
    ev.preventDefault();
    const q = offEditPt(ctx, ev);
    ctx.drag = { x0: q.x, y0: q.y, x1: q.x, y1: q.y };
    try {
      ctx.cv.setPointerCapture(ev.pointerId);
    } catch (e) {
      /* Zeiger schon losgelassen: der Rahmen geht auch ohne Erfassung */
    }
  });
  ctx.cv.addEventListener("pointermove", function (ev) {
    if (!ctx.drag) return;
    const q = offEditPt(ctx, ev);
    ctx.drag.x1 = q.x;
    ctx.drag.y1 = q.y;
    offEditPaint(ctx);
  });

  ctx.cv.addEventListener("pointerup", offEditEndDrag.bind(null, ctx));
  ctx.cv.addEventListener("pointercancel", function () {
    ctx.drag = null;
    offEditPaint(ctx);
  });
  ctx.prev.addEventListener("click", function () {
    if (ctx.idx > 0) {
      ctx.idx--;
      offEditPaint(ctx);
    }
  });
  ctx.next.addEventListener("click", function () {
    if (ctx.idx < ctx.pages.length - 1) {
      ctx.idx++;
      offEditPaint(ctx);
    }
  });
  undo.addEventListener("click", function () {
    if (ctx.pages[ctx.idx]) {
      ctx.pages[ctx.idx].rects.pop();
      offEditPaint(ctx);
    }
  });
  clr.addEventListener("click", function () {
    if (ctx.pages[ctx.idx]) {
      ctx.pages[ctx.idx].rects = [];
      offEditPaint(ctx);
    }
  });
  ctx.skip.addEventListener("change", function () {
    if (ctx.pages[ctx.idx]) {
      ctx.pages[ctx.idx].skip = ctx.skip.checked;
      offEditPaint(ctx);
    }
  });
}

/* Seiten mit Notizen als Offerte speichern */
async function offEditSpeichern(nr, onSaved, ctx, ok, save) {
  if (ctx.busy) return;
  if (
    !ctx.pages.some(function (p) {
      return !p.skip;
    })
  ) {
    ctx.say("Alle Seiten sind weggelassen. Es gibt nichts zu speichern.", "bad");
    return;
  }
  if (
    !ctx.pages.some(function (p) {
      return !p.skip && p.rects.length;
    }) &&
    !confirm("Du hast nichts abgedeckt. Sind in dieser Offerte wirklich keine Preise?")
  )
    return;
  ctx.busy = true;
  save.disabled = true;
  ctx.say("Offerte wird erstellt …");
  try {
    let out = null,
      tries = [
        [1, 0.74],
        [1, 0.62],
        [0.8, 0.6],
        [0.65, 0.55]
      ];
    for (let t = 0; t < tries.length; t++) {
      out = offEditBuild(ctx, tries[t][0], tries[t][1]);
      if (out.join("").length <= OFF_MAXCHARS) break;
      out = null;
    }
    if (!out) {
      ctx.say("Die Offerte ist zu gross. Bitte weniger Seiten verwenden.", "bad");
      return;
    }
    ctx.say("Wird gespeichert …");
    const r = await offRpc("offerte_save", { p_site: nr, p_name: "Offerte", p_seiten: out });
    if (r.er) {
      ctx.say(r.er, "bad");
      return;
    }
    closeOffEdit();
    toast("Offerte ohne Preise gespeichert ✓");
    if (onSaved) onSaved();
  } catch (e) {
    ctx.say("Das hat nicht geklappt: " + (e && e.message ? e.message : e), "bad");
  } finally {
    ctx.busy = false;
    save.disabled = !ok.checked;
  }
}

function offEditNxtDraw(ctx) {
  ctx.nxt.textContent = "";
  ctx.nxt.hidden = !ctx.camMode || !ctx.pages.length;
  if (ctx.nxt.hidden) return;
  const nb = el("button", { type: "button", "class": "btn primary", text: "Nächste Seite fotografieren" }),
    db = el("button", { type: "button", "class": "btn", text: "Fertig, Preise abdecken" });
  nb.addEventListener("click", function () {
    ctx.fc.value = "";
    ctx.fc.click();
  });
  db.addEventListener("click", function () {
    ctx.camMode = false;
    offEditNxtDraw(ctx);
    zeigen(ctx.cv, { block: "start", behavior: "smooth" });
  });
  ctx.nxt.appendChild(
    el("div", {
      "class": "status",
      text: ctx.pages.length + (ctx.pages.length === 1 ? " Seite aufgenommen." : " Seiten aufgenommen.")
    })
  );
  ctx.nxt.appendChild(el("div", { "class": "actions" }, [nb, db]));
}

function offEditMkCanvas(w, h) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const x = c.getContext("2d");
  x.fillStyle = "#fff";
  x.fillRect(0, 0, c.width, c.height);
  return c;
}

async function offEditImgToCanvas(file) {
  let bmp = null,
    w,
    h,
    srcEl,
    url = "";
  try {
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (e) {
    bmp = null;
  }
  if (bmp) {
    w = bmp.width;
    h = bmp.height;
    srcEl = bmp;
  } else {
    url = URL.createObjectURL(file);
    srcEl = await new Promise(function (okf, no) {
      const g = new Image();
      g.onload = function () {
        okf(g);
      };
      g.onerror = function () {
        no(new Error("Das Bild konnte nicht gelesen werden."));
      };
      g.src = url;
    });
    w = srcEl.naturalWidth;
    h = srcEl.naturalHeight;
  }
  const sc = Math.min(1, OFF_LONG / Math.max(w, h)),
    c = offEditMkCanvas(w * sc, h * sc);
  c.getContext("2d").drawImage(srcEl, 0, 0, c.width, c.height);
  if (bmp && bmp.close) bmp.close();
  if (url)
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 5000);
  return c;
}

async function offEditAddFiles(ctx, list) {
  for (let f = 0; f < list.length; f++) {
    const file = list[f];
    if (ctx.pages.length >= OFF_MAXP) {
      ctx.say("Es sind höchstens " + OFF_MAXP + " Seiten möglich. Weitere wurden nicht geladen.", "bad");
      break;
    }
    if (/pdf/i.test(file.type) || /\.pdf$/i.test(file.name || "")) {
      await expLoad(PDFJS_URL, function () {
        return window.pdfjsLib;
      });
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
      const pdf = await window.pdfjsLib.getDocument({
        data: await file.arrayBuffer(),
        isEvalSupported: false /* Schutz vor CVE-2024-4367 (pdf.js 3.x): kein eval beim Lesen fremder PDFs */
      }).promise;
      for (let p = 1; p <= pdf.numPages; p++) {
        if (ctx.pages.length >= OFF_MAXP) {
          ctx.say("Es sind höchstens " + OFF_MAXP + " Seiten möglich. Weitere wurden nicht geladen.", "bad");
          break;
        }
        const pg = await pdf.getPage(p),
          v1 = pg.getViewport({ scale: 1 }),
          vp = pg.getViewport({ scale: OFF_LONG / Math.max(v1.width, v1.height) });
        const c = offEditMkCanvas(vp.width, vp.height);
        await pg.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
        ctx.pages.push({ src: c, rects: [], skip: false });
      }
    } else {
      ctx.pages.push({ src: await offEditImgToCanvas(file), rects: [], skip: false });
    }
  }
}

function offEditPaint(ctx) {
  const pg = ctx.pages[ctx.idx];
  if (!pg) {
    ctx.cv.width = 600;
    ctx.cv.height = 300;
    const z = ctx.cv.getContext("2d");
    z.fillStyle = "#fff";
    z.fillRect(0, 0, 600, 300);
    ctx.lbl.textContent = "Keine Seiten";
    return;
  }
  ctx.cv.width = pg.src.width;
  ctx.cv.height = pg.src.height;
  const x = ctx.cv.getContext("2d");
  x.drawImage(pg.src, 0, 0);
  x.fillStyle = "#000";
  pg.rects.forEach(function (r) {
    x.fillRect(r.x, r.y, r.w, r.h);
  });
  if (ctx.drag) {
    x.fillStyle = "rgba(0,0,0,.55)";
    x.fillRect(
      Math.min(ctx.drag.x0, ctx.drag.x1),
      Math.min(ctx.drag.y0, ctx.drag.y1),
      Math.abs(ctx.drag.x1 - ctx.drag.x0),
      Math.abs(ctx.drag.y1 - ctx.drag.y0)
    );
  }
  if (pg.skip) {
    x.fillStyle = "rgba(255,255,255,.75)";
    x.fillRect(0, 0, ctx.cv.width, ctx.cv.height);
    x.fillStyle = "#b3261e";
    x.font = "bold " + Math.round(ctx.cv.width / 14) + "px sans-serif";
    x.textAlign = "center";
    x.fillText("Seite wird weggelassen", ctx.cv.width / 2, ctx.cv.height / 2);
  }
  ctx.lbl.textContent = "Seite " + (ctx.idx + 1) + " von " + ctx.pages.length + " · " + pg.rects.length + " abgedeckt";
  ctx.skip.checked = pg.skip;
  ctx.prev.disabled = ctx.idx <= 0;
  ctx.next.disabled = ctx.idx >= ctx.pages.length - 1;
}

function offEditPt(ctx, ev) {
  const r = ctx.cv.getBoundingClientRect();
  return { x: ((ev.clientX - r.left) * ctx.cv.width) / r.width, y: ((ev.clientY - r.top) * ctx.cv.height) / r.height };
}

function offEditEndDrag(ctx, ev) {
  if (!ctx.drag) return;
  const q = offEditPt(ctx, ev);
  ctx.drag.x1 = q.x;
  ctx.drag.y1 = q.y;
  const x = Math.min(ctx.drag.x0, ctx.drag.x1),
    y = Math.min(ctx.drag.y0, ctx.drag.y1),
    w = Math.abs(ctx.drag.x1 - ctx.drag.x0),
    h = Math.abs(ctx.drag.y1 - ctx.drag.y0);
  ctx.drag = null;
  if (w > 6 && h > 6) ctx.pages[ctx.idx].rects.push({ x: x, y: y, w: w, h: h });
  offEditPaint(ctx);
}

function offEditBuild(ctx, sc, q) {
  const out = [];
  ctx.pages.forEach(function (pg) {
    if (pg.skip) return;
    const c = offEditMkCanvas(pg.src.width * sc, pg.src.height * sc),
      x = c.getContext("2d");
    x.drawImage(pg.src, 0, 0, c.width, c.height);
    x.fillStyle = "#000";
    pg.rects.forEach(function (r) {
      x.fillRect(Math.floor(r.x * sc) - 1, Math.floor(r.y * sc) - 1, Math.ceil(r.w * sc) + 2, Math.ceil(r.h * sc) + 2);
    });
    out.push(c.toDataURL("image/jpeg", q));
  });
  return out;
}

$("membersBtn").addEventListener("click", openMembers);
