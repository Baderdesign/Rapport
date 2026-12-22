"use strict";
/* Wochenrapport / Bader Design: Teil 07_export_kunden (Ladereihenfolge siehe index.html) */
/* ---------- Export (Administrator und Büro): Excel, CSV, Word ---------- */
function expLoad(url, test) {
  return new Promise(function (ok, no) {
    if (test()) return ok();
    const s = document.createElement("script");
    s.src = url;
    s.onload = function () {
      test() ? ok() : no(new Error("Bibliothek nicht verfügbar"));
    };
    s.onerror = function () {
      no(new Error("Die Bibliothek für den Export konnte nicht geladen werden. Bitte Internet prüfen."));
    };
    document.head.appendChild(s);
  });
}
function expDmy(dk) {
  return dmy(fromKey(dk));
}
async function expCollect(rows, a, b, nr, withSp, withRg) {
  const res = bilanz(rows, a, b),
    pick = nr === "*" ? null : Array.isArray(nr) ? nr : [nr],
    sites = res.sites.filter(function (s) {
      return !pick || pick.indexOf(s.nr) >= 0;
    }),
    people = res.people;
  function pn(em) {
    return people[em] || em;
  }
  const D = { a: a, b: b, nr: nr, stunden: [], summen: [], spesen: [], regie: [], total: 0, spTotal: 0, warn: [] },
    seen = {};
  sites.forEach(function (s) {
    const info = siteByNr(s.nr),
      nm = (info && info.n) || s.name || (s.nr ? "" : "Einträge ohne Nummer"),
      h = siteHours(rows, s.nr, a, b);
    Object.keys(h.days)
      .sort()
      .forEach(function (dk) {
        Object.keys(h.days[dk])
          .sort()
          .forEach(function (em) {
            const hh = Math.round(h.days[dk][em]) / 60;
            D.stunden.push({ d: dk, nr: s.nr, bs: nm, ma: pn(em), h: hh });
            seen[em + "|" + dk] = 1;
            D.total += hh;
          });
      });
    Object.keys(s.who)
      .sort(function (p, q) {
        return s.who[q] - s.who[p];
      })
      .forEach(function (em) {
        D.summen.push({ nr: s.nr, bs: nm, ma: pn(em), h: Math.round(s.who[em]) / 60 });
      });
  });
  if (withSp) {
    const cfg = spCfg(),
      emails = {};
    rows.forEach(function (r) {
      const em = String(r.email || "").toLowerCase(),
        mon = fromKey(r.week),
        sp = r.data && r.data.sp;
      if (!sp) return;
      for (let di = 0; di < DAYS.length; di++) {
        var dk = key(addDays(mon, di));
        if (dk < a || dk > b) continue;
        if (pick && !seen[em + "|" + dk]) continue;
        spDay(sp, di).forEach(function (it) {
          const v = spNum(it.b);
          if (v <= 0) return;
          D.spesen.push({ d: dk, ma: pn(em), art: it.a || "", n: it.n || "", b: v });
          D.spTotal += v;
        });
      }
    });
    if (cfg.m === "pauschal" && !pick) {
      rows.forEach(function (r) {
        emails[String(r.email || "").toLowerCase()] = 1;
      });
      const y0 = parseInt(a.slice(0, 4), 10),
        m0 = parseInt(a.slice(5, 7), 10) - 1,
        y1 = parseInt(b.slice(0, 4), 10),
        m1 = parseInt(b.slice(5, 7), 10) - 1;
      Object.keys(emails)
        .sort()
        .forEach(function (em) {
          for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m++) {
            if (m > 11) {
              m = 0;
              y++;
              if (y > y1) break;
            }
            const v = spPausch(em, y, m);
            if (v > 0) {
              D.spesen.push({
                d: y + "-" + pad(m + 1) + "-01",
                ma: pn(em),
                art: "Pauschale",
                n: MNAME[m] + " " + y,
                b: v,
                pm: 1
              });
              D.spTotal += v;
            }
          }
        });
    }
    D.spesen.sort(function (p, q) {
      return p.d < q.d ? -1 : p.d > q.d ? 1 : p.ma < q.ma ? -1 : 1;
    });
  }
  if (withRg && sb) {
    const targets = sites.filter(function (s) {
      return s.nr;
    });
    for (var i = 0; i < targets.length; i++) {
      try {
        const r = await sb.rpc("regie_list", { p_site: targets[i].nr });
        if (r.error) throw r.error;
        if (!Array.isArray(r.data)) continue;
        r.data.forEach(function (x) {
          const d = rgNorm(x.data);
          if (d.montag && (d.montag < key(mondayOf(fromKey(a))) || d.montag > b)) return;
          D.regie.push({
            nr: targets[i].nr,
            rnr: x.nr,
            datum: d.datum,
            ag: d.auftraggeber,
            bs: d.baustelle,
            arbeiten: d.arbeiten,
            total: d.total
          });
        });
      } catch (e) {
        logFehler("Export: regie_list " + targets[i].nr, e);
        D.warn.push(targets[i].nr);
      }
    }
  }
  return D;
}
function expCsv(D) {
  const L = [["Typ", "Datum", "Baustelle Nr", "Baustelle", "Mitarbeiter", "Beschreibung", "Stunden", "Betrag CHF"]];
  D.stunden.forEach(function (r) {
    L.push(["Stunden", expDmy(r.d), r.nr, r.bs, r.ma, "", r.h.toFixed(2), ""]);
  });
  D.spesen.forEach(function (r) {
    L.push([
      r.pm ? "Pauschale" : "Spesen",
      r.pm ? "" : expDmy(r.d),
      "",
      "",
      r.ma,
      r.art + (r.n ? " – " + r.n : ""),
      "",
      r.b.toFixed(2)
    ]);
  });
  D.regie.forEach(function (r) {
    L.push([
      "Regie",
      r.datum,
      r.nr,
      r.bs,
      "",
      "Regie Nr. " +
        r.rnr +
        ": " +
        String(r.arbeiten || "")
          .replace(/\s+/g, " ")
          .slice(0, 300),
      "",
      ""
    ]);
  });
  return (
    "﻿" +
    L.map(function (r) {
      return r
        .map(function (c) {
          c = String(c == null ? "" : c);
          return /[;"\r\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c;
        })
        .join(";");
    }).join("\r\n")
  );
}
/* Fester Teil jeder Excel-Datei (.xlsx): Verweis auf die Arbeitsmappe */
var XLSX_RELS =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships ' +
  'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" ' +
  'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" ' +
  'Target="xl/workbook.xml"/></Relationships>';
/* Formate der Export-Excel: 0 Text, 1 Text fett, 2 Zahl, 3 Zahl fett */
var XLSX_STYLES_EXPORT =
  '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet ' +
  'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz ' +
  'val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name ' +
  'val="Calibri"/></font></fonts><fills count="2"><fill><patternFill ' +
  'patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders ' +
  'count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs ' +
  'count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf ' +
  'numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" ' +
  'borderId="0" xfId="0" applyFont="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" ' +
  'applyNumberFormat="1"/><xf numFmtId="2" fontId="1" fillId="0" borderId="0" xfId="0" ' +
  'applyNumberFormat="1" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" ' +
  'xfId="0" builtinId="0"/></cellStyles></styleSheet>';
/* Spaltenbuchstabe für eine Excel-Zelle: 0 → A, 25 → Z, 26 → AA */
function xlsxSpalte(n) {
  let t = "";
  n++;
  while (n > 0) {
    const m = (n - 1) % 26;
    t = String.fromCharCode(65 + m) + t;
    n = Math.floor((n - 1) / 26);
  }
  return t;
}
async function expXlsx(D) {
  await expLoad("lib/jszip-3.10.2/jszip.min.js", function () {
    return window.JSZip;
  });
  function xe(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  const sheets = [];
  function add(name, aoa, w) {
    sheets.push({ name: name, aoa: aoa, w: w });
  }
  const st = [["Datum", "Baustelle Nr", "Baustelle", "Mitarbeiter", "Stunden"]];
  D.stunden.forEach(function (r) {
    st.push([expDmy(r.d), r.nr, r.bs, r.ma, Math.round(r.h * 100) / 100]);
  });
  st.push([]);
  st.push(["Total", "", "", "", Math.round(D.total * 100) / 100]);
  add("Stunden", st, [12, 13, 28, 24, 10]);
  const su = [["Baustelle Nr", "Baustelle", "Mitarbeiter", "Stunden"]];
  D.summen.forEach(function (r) {
    su.push([r.nr, r.bs, r.ma, Math.round(r.h * 100) / 100]);
  });
  add("Summen", su, [13, 28, 24, 10]);
  if (D.spesen.length) {
    const sp = [["Datum", "Mitarbeiter", "Art", "Notiz", "Betrag CHF"]];
    D.spesen.forEach(function (r) {
      sp.push([r.pm ? "" : expDmy(r.d), r.ma, r.art, r.n, Math.round(r.b * 100) / 100]);
    });
    sp.push([]);
    sp.push(["Total", "", "", "", Math.round(D.spTotal * 100) / 100]);
    add("Spesen", sp, [12, 24, 14, 34, 12]);
  }
  if (D.regie.length) {
    const rg = [["Baustelle Nr", "Regie Nr.", "Datum", "Auftraggeber", "Arbeiten", "Total"]];
    D.regie.forEach(function (r) {
      rg.push([r.nr, r.rnr, r.datum, r.ag, r.arbeiten, r.total]);
    });
    add("Regie", rg, [13, 10, 12, 24, 60, 14]);
  }
  function sheetXml(sh) {
    let x =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet ' +
      'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols>' +
      sh.w
        .map(function (n, i) {
          return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + n + '" customWidth="1"/>';
        })
        .join("") +
      "</cols><sheetData>";
    sh.aoa.forEach(function (r, ri) {
      const bold = ri === 0 || r[0] === "Total";
      x += '<row r="' + (ri + 1) + '">';
      r.forEach(function (v, ci) {
        if (v === "" || v == null) return;
        const ref = xlsxSpalte(ci) + (ri + 1);
        if (typeof v === "number") x += '<c r="' + ref + '" s="' + (bold ? 3 : 2) + '"><v>' + v + "</v></c>";
        else
          x +=
            '<c r="' +
            ref +
            '" t="inlineStr" s="' +
            (bold ? 1 : 0) +
            '"><is><t xml:space="preserve">' +
            xe(v) +
            "</t></is></c>";
      });
      x += "</row>";
    });
    return x + "</sheetData></worksheet>";
  }
  const z = new window.JSZip();
  z.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types ' +
      'xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ' +
      'ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ' +
      'ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override ' +
      'PartName="/xl/styles.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
      sheets
        .map(function (s, i) {
          return (
            '<Override PartName="/xl/worksheets/sheet' +
            (i + 1) +
            '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
          );
        })
        .join("") +
      "</Types>"
  );
  z.file("_rels/.rels", XLSX_RELS);
  z.file(
    "xl/workbook.xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook ' +
      'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>' +
      sheets
        .map(function (s, i) {
          return '<sheet name="' + xe(s.name) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
        })
        .join("") +
      "</sheets></workbook>"
  );
  z.file(
    "xl/_rels/workbook.xml.rels",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships ' +
      'xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets
        .map(function (s, i) {
          return (
            '<Relationship Id="rId' +
            (i + 1) +
            '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" ' +
            'Target="worksheets/sheet' +
            (i + 1) +
            '.xml"/>'
          );
        })
        .join("") +
      '<Relationship Id="rId' +
      (sheets.length + 1) +
      '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" ' +
      'Target="styles.xml"/></Relationships>'
  );
  z.file("xl/styles.xml", XLSX_STYLES_EXPORT);
  sheets.forEach(function (sh, i) {
    z.file("xl/worksheets/sheet" + (i + 1) + ".xml", sheetXml(sh));
  });
  return z.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  });
}
async function expDocx(D, firma) {
  await expLoad("lib/jszip-3.10.2/jszip.min.js", function () {
    return window.JSZip;
  });
  function xe(t) {
    return String(t == null ? "" : t).replace(/[&<>]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c];
    });
  }
  function P(t, o) {
    o = o || {};
    return (
      '<w:p><w:pPr><w:spacing w:after="' +
      (o.after == null ? 80 : o.after) +
      '"/></w:pPr><w:r><w:rPr>' +
      (o.b ? "<w:b/>" : "") +
      '<w:sz w:val="' +
      (o.sz || 20) +
      '"/></w:rPr><w:t xml:space="preserve">' +
      xe(t) +
      "</w:t></w:r></w:p>"
    );
  }
  function T(rows, widths, boldLast) {
    let x =
      '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>' +
      ["top", "left", "bottom", "right", "insideH", "insideV"]
        .map(function (s) {
          return "<w:" + s + ' w:val="single" w:sz="4" w:color="999999"/>';
        })
        .join("") +
      "</w:tblBorders></w:tblPr><w:tblGrid>" +
      widths
        .map(function (w) {
          return '<w:gridCol w:w="' + w + '"/>';
        })
        .join("") +
      "</w:tblGrid>";
    rows.forEach(function (r, i) {
      const b = i === 0 || (boldLast && i === rows.length - 1);
      x +=
        "<w:tr>" +
        r
          .map(function (c, j) {
            return (
              '<w:tc><w:tcPr><w:tcW w:w="' +
              widths[j] +
              '" w:type="dxa"/>' +
              (i === 0 ? '<w:shd w:val="clear" w:color="auto" w:fill="E6E3F5"/>' : "") +
              "</w:tcPr>" +
              P(c, { b: b, sz: 18, after: 0 }) +
              "</w:tc>"
            );
          })
          .join("") +
        "</w:tr>";
    });
    return x + "</w:tbl>" + P("", { after: 120 });
  }
  let body =
    P((firma || "") + " – Auswertung", { b: 1, sz: 32, after: 60 }) +
    P(
      "Zeitraum " +
        expDmy(D.a) +
        " bis " +
        expDmy(D.b) +
        (D.nr !== "*"
          ? Array.isArray(D.nr) && D.nr.length > 1
            ? " · Baustellen " + D.nr.join(", ")
            : " · Baustelle " + [].concat(D.nr).join("")
          : " · alle Baustellen"),
      { after: 200 }
    );
  const bySite = {};
  D.stunden.forEach(function (r) {
    (bySite[r.nr + "|" + r.bs] = bySite[r.nr + "|" + r.bs] || []).push(r);
  });
  Object.keys(bySite).forEach(function (k) {
    let l = bySite[k],
      t = 0,
      rows = [["Datum", "Mitarbeiter", "Stunden"]];
    l.forEach(function (r) {
      rows.push([expDmy(r.d), r.ma, r.h.toFixed(2)]);
      t += r.h;
    });
    rows.push(["Total", "", t.toFixed(2)]);
    body += P((l[0].nr || "–") + " " + l[0].bs, { b: 1, sz: 24, after: 60 }) + T(rows, [2000, 5000, 1600], true);
  });
  if (D.spesen.length) {
    const sr = [["Datum", "Mitarbeiter", "Art", "Betrag CHF"]];
    D.spesen.forEach(function (r) {
      sr.push([r.pm ? "" : expDmy(r.d), r.ma, r.art + (r.n ? " – " + r.n : ""), r.b.toFixed(2)]);
    });
    sr.push(["Total", "", "", D.spTotal.toFixed(2)]);
    body += P("Spesen", { b: 1, sz: 24, after: 60 }) + T(sr, [1500, 2600, 3500, 1500], true);
  }
  D.regie.forEach(function (r) {
    body +=
      P("Regie Nr. " + r.rnr + " · Baustelle " + r.nr + (r.datum ? " · " + r.datum : ""), { b: 1, after: 40 }) +
      P(String(r.arbeiten || ""), { after: 120 });
  });
  const z = new window.JSZip();
  z.file(
    "[Content_Types].xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types ' +
      'xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ' +
      'ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ' +
      'ContentType="application/xml"/><Override PartName="/word/document.xml" ' +
      'ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'
  );
  z.file(
    "_rels/.rels",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships ' +
      'xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" ' +
      'Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" ' +
      'Target="word/document.xml"/></Relationships>'
  );
  z.file(
    "word/document.xml",
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' +
      'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' +
      body +
      '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1000" w:right="1000" w:bottom="1000" ' +
      'w:left="1000" w:header="500" w:footer="500" w:gutter="0"/></w:sectPr></w:body></w:document>'
  );
  return z.generateAsync({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  });
}
/* Export-Bereich in der Auswertung (Administrator und Büro) */
function expBuild(getRows, getRange) {
  const ctx = {};
  if (!isStaff()) return null;
  ctx.site = el("button", {
    type: "button",
    "class": "btn",
    "aria-label": "Baustellen für den Export auswählen",
    style: "width:100%;justify-content:space-between;margin:6px 0"
  });
  const fmt = el("select", { "aria-label": "Dateiformat" }, [
    el("option", { value: "xlsx", text: "Excel (.xlsx)" }),
    el("option", { value: "csv", text: "CSV (Banana, bexio u. a.)" }),
    el("option", { value: "docx", text: "Word (.docx)" })
  ]);
  const cs = el("input", { type: "checkbox", id: "expSp" }),
    cr = el("input", { type: "checkbox", id: "expRg" });
  cs.checked = true;
  const go = el("button", { type: "button", "class": "btn primary", text: "Export erstellen" }),
    out = el("div", {}),
    msg = el("div", { "class": "status", role: "status" });
  const box = el("div", { "class": "editbox" }, [
    el("div", { "class": "lbl", text: "Export" }),
    ctx.site,
    fmt,
    el("label", { "for": "expSp", "class": "chk" }, [cs, el("span", { text: "Spesen" })]),
    el("label", { "for": "expRg", "class": "chk" }, [cr, el("span", { text: "Regie-Rapporte" })]),
    el("div", { "class": "actions" }, [go]),
    msg,
    out
  ]);
  box.hidden = true;
  ctx.ALL = "*";
  ctx.chosen = { "*": true };
  ctx.siteList = [];

  ctx.site.addEventListener("click", expBuildOpenSel.bind(null, ctx));
  const api = {
    node: box,
    fill: function (res) {
      const valid = {};
      ctx.siteList = [];
      res.sites.forEach(function (x) {
        if (x.nr) {
          valid[x.nr] = 1;
          const info = siteByNr(x.nr);
          ctx.siteList.push({ nr: x.nr, t: (info && info.n) || x.name || "" });
        }
      });
      const keep = ctx.chosen;
      ctx.chosen = {};
      Object.keys(keep).forEach(function (k) {
        if (k === ctx.ALL || valid[k]) ctx.chosen[k] = keep[k];
      });
      if (
        !Object.keys(ctx.chosen).some(function (k) {
          return ctx.chosen[k];
        })
      )
        ctx.chosen[ctx.ALL] = true;
      expBuildLbl(ctx);
      box.hidden = false;
    }
  };
  go.addEventListener("click", function () {
    return expBuildStart(getRows, getRange, ctx, fmt, cs, cr, go, out, msg);
  });
  return api;
}

/* Export erstellen: Daten laden, Datei bauen, teilen */
async function expBuildStart(getRows, getRange, ctx, fmt, cs, cr, go, out, msg) {
  if (!isStaff()) return;
  const rg = getRange(),
    rows = getRows();
  if (!rows || !rg.a) {
    msg.textContent = "Bitte zuerst «Anzeigen» tippen.";
    msg.className = "status bad";
    return;
  }
  go.disabled = true;
  out.textContent = "";
  msg.textContent = "Einen Moment …";
  msg.className = "status";
  try {
    const pk = expBuildSel(ctx);
    if (pk !== "*" && !pk.length) {
      msg.textContent = "Bitte mindestens eine Baustelle ankreuzen.";
      msg.className = "status bad";
      go.disabled = false;
      return;
    }
    let D = await expCollect(rows, rg.a, rg.b, pk, cs.checked, cr.checked),
      blob,
      ext = fmt.value,
      mb = memberGet();
    if (ext === "csv") blob = new Blob([expCsv(D)], { type: "text/csv;charset=utf-8" });
    else if (ext === "xlsx") blob = await expXlsx(D);
    else blob = await expDocx(D, mb && mb.firma);
    const fn =
      "Auswertung_" +
      (pk === "*" ? "Alle" : pk.length === 1 ? pk[0] : "Auswahl_" + pk.length) +
      "_" +
      rg.a +
      "_" +
      rg.b +
      "." +
      ext;
    msg.textContent =
      "Fertig: " +
      D.stunden.length +
      " Zeilen Stunden" +
      (D.spesen.length ? ", " + D.spesen.length + " Spesen" : "") +
      (D.regie.length ? ", " + D.regie.length + " Regie" : "") +
      ".";
    msg.className = "status ok";
    if (D.warn.length) {
      msg.textContent +=
        " Achtung: Die Regie-Rapporte von Baustelle " +
        D.warn.join(", ") +
        " konnten nicht gelesen werden und fehlen in der Datei.";
      msg.className = "status bad";
    }
    const sb2 = el("button", { type: "button", "class": "btn primary", text: "Datei teilen / speichern" });
    out.appendChild(el("div", { "class": "mut", text: fn }));
    out.appendChild(sb2);
    sb2.addEventListener("click", async function () {
      let file = null;
      try {
        file = new File([blob], fn, { type: blob.type });
      } catch (e) {
        logFehler("07_export_kunden sb2 click", e);
      }
      if (file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
        try {
          await navigator.share({ files: [file], title: fn });
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
      }
      const u = URL.createObjectURL(blob),
        l = el("a", { href: u, download: fn });
      document.body.appendChild(l);
      l.click();
      l.remove();
      setTimeout(function () {
        URL.revokeObjectURL(u);
      }, 20000);
    });
  } catch (e) {
    msg.textContent = String((e && e.message) || e).slice(0, 200);
    msg.className = "status bad";
  } finally {
    go.disabled = false;
  }
}

function expBuildSel(ctx) {
  if (ctx.chosen["*"]) return "*";
  return Object.keys(ctx.chosen).filter(function (k) {
    return k !== ctx.ALL && ctx.chosen[k];
  });
}

function expBuildLbl(ctx) {
  const a = expBuildSel(ctx);
  ctx.site.textContent =
    a === "*"
      ? "Baustellen: alle (" + ctx.siteList.length + ")"
      : "Baustellen: " + a.length + " von " + ctx.siteList.length + " gewählt  ▾";
  if (a === "*") ctx.site.textContent += "  ▾";
}

function expBuildOpenSel(ctx) {
  const boxes = {},
    list = el("div", {
      style:
        "overflow:auto;-webkit-overflow-scrolling:touch;max-height:55vh;border:1px solid " +
        "var(--line);border-radius:12px;padding:4px 12px;margin:10px 0"
    });
  function sync() {
    Object.keys(boxes).forEach(function (k) {
      boxes[k].checked = !!ctx.chosen[k];
    });
    cnt.textContent = ctx.chosen[ctx.ALL]
      ? "Alle Baustellen"
      : expBuildSel(ctx).length + " von " + ctx.siteList.length + " gewählt";
  }
  var cnt = el("div", { "class": "mut", role: "status" });
  function row(v, text, bold) {
    const cb = el("input", {
      type: "checkbox",
      style: "width:24px;height:24px;accent-color:var(--accent);flex:none"
    });
    boxes[v] = cb;
    cb.addEventListener("change", function () {
      if (v === ctx.ALL) {
        ctx.chosen = {};
        ctx.chosen[ctx.ALL] = cb.checked;
      } else {
        ctx.chosen[v] = cb.checked;
        if (cb.checked) ctx.chosen[ctx.ALL] = false;
      }
      sync();
    });
    return el(
      "label",
      {
        style:
          "display:flex;align-items:center;gap:12px;padding:11px 0;font-size:1rem;border-bottom:1px solid var(--line)" +
          (bold ? ";font-weight:700" : "")
      },
      [cb, el("span", { text: text })]
    );
  }
  list.appendChild(row(ctx.ALL, "Alle Baustellen", true));
  ctx.siteList.forEach(function (x) {
    list.appendChild(row(x.nr, x.nr + " " + x.t, false));
  });
  const none = el("button", { type: "button", "class": "btn", text: "Keine" }),
    done = el("button", { type: "button", "class": "btn primary", text: "Fertig" });
  none.addEventListener("click", function () {
    ctx.chosen = {};
    ctx.chosen[ctx.ALL] = false;
    sync();
  });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Baustellen für den Export" }),
    el("p", { text: "Kreuze die Baustellen an, die in den Export kommen sollen. Zum Suchen nach unten scrollen." }),
    cnt,
    list,
    el("div", { "class": "actions" }, [done, none])
  ]);
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "expsel",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Baustellen für den Export"
    },
    [sheet]
  );
  function shut() {
    ov.remove();
    expBuildLbl(ctx);
  }
  done.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.body.appendChild(ov);
  sync();
}

/* ---------- Auswertung pro Baustelle (nur Administratoren) ---------- */
function bilanz(rows, von, bis) {
  /* rows: [{email, week, data}] aus firma_wochen. Reisezeit-Abzug (max. taraFor(Tag) Min.) wird nach Arbeitszeit auf
     die Baustellen des Tages verteilt, damit die Summe stimmt. */
  const sites = {},
    people = {},
    tot = { net: 0, work: 0, abs: 0, reise: 0, absBy: {} };
  rows.forEach(function (r) {
    const mon = fromKey(r.week),
      d = r.data || {},
      days = deserialize(d.days),
      em = String(r.email || "").toLowerCase();
    const nm = String(d.name || "").trim();
    if (nm) people[em] = nm;
    else if (!people[em]) people[em] = "";
    days.forEach(function (list, di) {
      const dk = key(addDays(mon, di));
      if (dk < von || dk > bis) return;
      const ds = dayStats(list, dk);
      const ef = effs(list);
      list.forEach(function (e, ei) {
        const c = calcRow(e, ef[ei]);
        tot.abs += c.abs;
        if (c.abs) {
          const tk = e.typ && ABS_T[e.typ] ? ABS_T[e.typ] : "Andere";
          tot.absBy[tk] = (tot.absBy[tk] || 0) + c.abs;
        }
        if (c.work <= 0) return;
        const nr = String(e.nr == null ? "" : e.nr).trim(),
          k = nr || "";
        const st = sites[k] || (sites[k] = { nr: nr, name: "", net: 0, work: 0, reise: 0, days: {}, who: {} });
        if (!st.name && e.obj) st.name = String(e.obj).trim();
        const share = rowTara(ds, c),
          net = c.work - share;
        st.net += net;
        st.work += c.work;
        st.reise += c.reise;
        st.days[em + "|" + dk] = 1;
        st.who[em] = (st.who[em] || 0) + net;
        tot.net += net;
        tot.work += c.work;
        tot.reise += c.reise;
      });
    });
  });
  const out = Object.keys(sites).map(function (k) {
    const st = sites[k];
    st.ndays = Object.keys(st.days).length;
    st.nwho = Object.keys(st.who).length;
    return st;
  });
  out.sort(function (a, b) {
    return b.net - a.net;
  });
  return { sites: out, people: people, tot: tot };
}
function closeBilanz() {
  const o = $("bilanz");
  if (o) o.remove();
}
/* ---------- Wochen-Status (Büro / Administrator): wer hat die Woche eingetragen und das PDF verschickt ---------- */
function closeWstat() {
  const o = $("wstat");
  if (o) o.remove();
}
function openWstat() {
  const ctx = {};
  aufraeumen();
  closeWstat();
  closeBilanz();
  closeSites();
  closeMembers();
  hideSug();
  ctx.mon = addDays(mondayOf(new Date()), -7);
  ctx.busy = false;
  ctx.title = el("div", { style: "flex:1;text-align:center;font-weight:700;padding-top:10px" });
  const prev = el("button", {
      type: "button",
      "class": "btn",
      style: "padding:10px 14px",
      text: "‹",
      "aria-label": "Vorherige Woche"
    }),
    next = el("button", {
      type: "button",
      "class": "btn",
      style: "padding:10px 14px",
      text: "›",
      "aria-label": "Nächste Woche"
    });
  ctx.info = el("div", { style: "border-radius:10px;padding:10px 12px;margin-bottom:10px", hidden: "" });
  ctx.list = el("div", { "class": "slist", role: "list" });
  ctx.msg = el("div", { "class": "status", role: "status" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Wochen-Status" }),
    el("div", { style: "display:flex;gap:8px;margin:6px 0 10px" }, [prev, ctx.title, next]),
    ctx.info,
    ctx.msg,
    ctx.list,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "wstat", role: "dialog", "aria-modal": "true", "aria-label": "Wochen-Status" },
    [sheet]
  );
  ctx.COL = { ok: "#1e8e3e", warn: "#e0a800", bad: "#c62828" };

  prev.addEventListener("click", function () {
    ctx.mon = addDays(ctx.mon, -7);
    wstatLoad(ctx);
  });
  next.addEventListener("click", function () {
    ctx.mon = addDays(ctx.mon, 7);
    wstatLoad(ctx);
  });
  close.addEventListener("click", closeWstat);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeWstat();
  });
  document.body.appendChild(ov);
  wstatLoad(ctx);
}

async function wstatLoad(ctx) {
  if (ctx.busy) return;
  ctx.busy = true;
  ctx.list.textContent = "";
  ctx.info.hidden = true;
  ctx.title.textContent = "KW " + isoWeek(ctx.mon).w + " · " + ctx.mon.getDate() + ".–" + dmy(addDays(ctx.mon, 4));
  if (!sb || !user) {
    ctx.msg.textContent = "Bitte zuerst anmelden.";
    ctx.msg.className = "status bad";
    ctx.busy = false;
    return;
  }
  if (!rcOn()) {
    ctx.msg.textContent = "Keine Verbindung. Der Wochen-Status braucht Internet.";
    ctx.msg.className = "status bad";
    ctx.busy = false;
    return;
  }
  ctx.msg.textContent = "Einen Moment …";
  ctx.msg.className = "status";
  try {
    const wk = key(ctx.mon),
      r = await sb.rpc("firma_wochen", { p_von: key(addDays(ctx.mon, -49)), p_bis: wk });
    if (r.error) {
      ctx.msg.textContent = sharedMsg(r.error);
      ctx.msg.className = "status bad";
      return;
    }
    const P = {};
    (r.data || []).forEach(function (row) {
      const em = String(row.email || "").toLowerCase();
      if (!em) return;
      const p = P[em] || (P[em] = { em: em, name: "", cur: null });
      const nm = String((row.data || {}).name || "").trim();
      if (nm) p.name = nm;
      if (row.week === wk) p.cur = row.data || {};
    });
    if (isAdmin()) {
      try {
        const ml = await sb.rpc("members_list");
        if (!ml.error)
          (ml.data || []).forEach(function (m) {
            const em = String(m.email || "").toLowerCase();
            if (em && m.rolle === "mitarbeiter" && !P[em]) P[em] = { em: em, name: "", cur: null };
          });
      } catch (e) {
        logFehler("Wochenstatus: members_list", e);
      }
    }
    const arr = Object.keys(P).map(function (k) {
      let p = P[k],
        nm = p.name || p.em.split("@")[0],
        st = "bad",
        tx = "nichts eingetragen";
      if (p.cur) {
        const days = deserialize(p.cur.days),
          t = totals(days, wk).tot,
          any = days.some(function (d) {
            return d.some(function (e) {
              return !isEmptyEntry(e) || e.typ;
            });
          });
        if (any && p.cur.sent) {
          st = "ok";
          tx = "PDF verschickt " + p.cur.sent + " · " + hm(t) + " Std.";
        } else if (any) {
          st = "warn";
          tx = "angefangen · " + hm(t) + " Std. · PDF fehlt";
        }
      }
      return { nm: nm, st: st, tx: tx };
    });
    const ord = { bad: 0, warn: 1, ok: 2 };
    arr.sort(function (a, b) {
      return ord[a.st] - ord[b.st] || a.nm.localeCompare(b.nm);
    });
    ctx.msg.textContent = "";
    ctx.list.textContent = "";
    if (!arr.length) {
      ctx.msg.textContent = "Noch keine Mitarbeiter mit Einträgen in den letzten Wochen.";
      return;
    }
    const miss = arr.filter(function (a) {
        return a.st !== "ok";
      }),
      nb = arr.filter(function (a) {
        return a.st === "bad";
      }).length;
    ctx.info.hidden = false;
    ctx.info.textContent = "";
    ctx.info.style.background = miss.length ? "#fff4d6" : "#e3f4e8";
    ctx.info.style.border = "1px solid " + (miss.length ? "#e0a800" : "#1e8e3e");
    ctx.info.appendChild(
      el("b", {
        text: miss.length
          ? miss.length + " von " + arr.length + " fehlen noch"
          : "Alle " + arr.length + " sind fertig ✓"
      })
    );
    if (miss.length)
      ctx.info.appendChild(
        el("div", {
          "class": "mut",
          style: "font-size:.85rem",
          text: nb + " nichts eingetragen · " + (miss.length - nb) + " nicht verschickt"
        })
      );
    arr.forEach(function (a) {
      ctx.list.appendChild(
        el("div", { "class": "srow", style: "display:flex;align-items:center;gap:12px;padding:12px 14px" }, [
          el("span", { style: "width:14px;height:14px;border-radius:50%;flex:none;background:" + ctx.COL[a.st] }),
          el("div", { style: "flex:1" }, [
            el("b", { text: a.nm }),
            el("div", { "class": "mut", style: "font-size:.85rem", text: a.tx })
          ])
        ])
      );
    });
  } catch (e) {
    ctx.msg.textContent = sharedMsg(e);
    ctx.msg.className = "status bad";
  } finally {
    ctx.busy = false;
  }
}

/* ---------- Kundenkartei (Büro / Administrator): Kunde, Adresse, Kontakt, Baustellen mit Status ---------- */
var KST = [
  ["arbeit", "In Arbeit", "a"],
  ["fertig", "Arbeit ausgeführt", "b"],
  ["rechnung_offen", "Rechnung noch nicht geschickt", "c"],
  ["versendet", "Rechnung versendet", "d"]
];
function kstOf(k) {
  for (let i = 0; i < KST.length; i++) if (KST[i][0] === k) return KST[i];
  return KST[0];
}
function kBadge(k) {
  const x = kstOf(k);
  return el("span", { "class": "kb " + x[2], text: x[1] });
}
function kNorm(d) {
  d = d || {};
  const S = function (v) {
    return String(v == null ? "" : v);
  };
  return {
    name: S(d.name),
    adresse: S(d.adresse),
    tel: S(d.tel),
    email: S(d.email),
    notiz: S(d.notiz),
    bau: (Array.isArray(d.bau) ? d.bau : []).map(function (b) {
      return {
        nr: S(b.nr),
        status: kstOf(b.status)[0],
        ts: S(b.ts),
        hist: Array.isArray(b.hist)
          ? b.hist.map(function (h) {
              return { s: kstOf(h.s)[0], ts: S(h.ts) };
            })
          : []
      };
    })
  };
}
function kMsg(e) {
  const m = String((e && e.message) || e || "");
  if (/kunden_/i.test(m) && /schema cache|does not exist|could not find/i.test(m))
    return "Die Kundenkartei ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
  return sharedMsg(e);
}
function closeKunden() {
  const o = $("kunden");
  if (o) o.remove();
}
function openKunden() {
  const ctx = {};
  closeKunden();
  closeMenu();
  closeSites();
  closeMembers();
  closeBilanz();
  hideSug();
  ctx.rows = [];
  ctx.flt = "";
  ctx.q = "";
  ctx.cur = null;
  ctx.loaded = false;
  ctx.root = el("div", {
    "class": "kpage",
    id: "kunden",
    role: "dialog",
    "aria-modal": "true",
    "aria-label": "Kunden"
  });
  ctx.inn = el("div", { "class": "kin" });
  ctx.root.appendChild(ctx.inn);
  ctx.msg = el("div", { "class": "status", role: "status" });

  document.body.appendChild(ctx.root);
  kundenDraw(ctx);
  ctx.root.scrollTop = 0;
  kundenLoad(ctx);
}

function kundenSay(ctx, t, c) {
  ctx.msg.textContent = t || "";
  ctx.msg.className = "status" + (c ? " " + c : "");
}

function kundenHead(title, backFn, backTxt) {
  const b = el("button", { type: "button", "class": "btn", text: "‹ " + backTxt, "aria-label": backTxt });
  b.addEventListener("click", backFn);
  return el("div", { "class": "khead" }, [b, el("h2", { text: title })]);
}

function kundenCity(a) {
  const m = /\d{4}\s+(.+)$/.exec(a || "");
  return m ? m[1] : a || "";
}

function kundenMatch(ctx, r) {
  const d = r.d,
    t = fold(ctx.q.trim());
  if (
    ctx.flt &&
    !d.bau.some(function (b) {
      return b.status === ctx.flt;
    })
  )
    return false;
  if (!t) return true;
  return (
    fold(
      d.name +
        " " +
        d.adresse +
        " " +
        d.bau
          .map(function (b) {
            return b.nr;
          })
          .join(" ")
    ).indexOf(t) >= 0
  );
}

async function kundenLoad(ctx) {
  if (!sb || !user) {
    kundenSay(ctx, "Bitte zuerst anmelden.", "bad");
    return;
  }
  if (!rcOn()) {
    kundenSay(ctx, "Keine Verbindung. Die Kundenkartei braucht Internet.", "bad");
    return;
  }
  kundenSay(ctx, "Einen Moment …");
  try {
    const r = await sb.rpc("kunden_list");
    if (r.error) {
      kundenSay(ctx, kMsg(r.error), "bad");
      return;
    }
    ctx.rows = (r.data || []).map(function (x) {
      return { id: x.id, d: kNorm(x.data) };
    });
    ctx.loaded = true;
    kundenSay(ctx, "");
    kundenDraw(ctx);
  } catch (e) {
    kundenSay(ctx, kMsg(e), "bad");
  }
}

function kundenDraw(ctx) {
  const y = ctx.root.scrollTop;
  ctx.inn.textContent = "";
  ctx.cur ? kundenDrawEdit(ctx) : kundenDrawList(ctx);
  ctx.inn.appendChild(ctx.msg);
  ctx.root.scrollTop = y;
}

function kundenDrawList(ctx) {
  ctx.inn.appendChild(kundenHead("Kunden", closeKunden, "Zurück"));
  const si = el("input", {
    type: "search",
    placeholder: "Kunde, Ort oder Baustellen-Nr. suchen",
    value: ctx.q,
    "aria-label": "Suchen",
    autocomplete: "off"
  });
  const chips = el("div", { "class": "chips" }),
    lst = el("div", { "class": "slist", role: "list" });
  function cnt(k) {
    return ctx.rows.filter(function (r) {
      return (
        !k ||
        r.d.bau.some(function (b) {
          return b.status === k;
        })
      );
    }).length;
  }
  [
    ["", "Alle"],
    ["arbeit", "In Arbeit"],
    ["fertig", "Ausgeführt"],
    ["rechnung_offen", "Rechnung offen"],
    ["versendet", "Versendet"]
  ].forEach(function (c) {
    const b = el("button", {
      type: "button",
      "class": "btn" + (ctx.flt === c[0] ? " primary" : ""),
      text: c[1] + (ctx.loaded ? " (" + cnt(c[0]) + ")" : "")
    });
    b.setAttribute("aria-pressed", ctx.flt === c[0] ? "true" : "false");
    b.addEventListener("click", function () {
      ctx.flt = c[0];
      kundenDraw(ctx);
    });
    chips.appendChild(b);
  });
  function fill() {
    lst.textContent = "";
    const l = ctx.rows.filter(kundenMatch.bind(null, ctx)).sort(function (a, b) {
      return a.d.name.localeCompare(b.d.name);
    });
    if (!l.length) {
      lst.appendChild(
        el("div", {
          "class": "srow mut",
          role: "listitem",
          text: ctx.loaded
            ? ctx.rows.length
              ? "Keine Kunden gefunden."
              : "Noch keine Kunden. Mit «+ Neuer Kunde» anlegen."
            : ""
        })
      );
      return;
    }
    l.forEach(function (r) {
      const d = r.d,
        sub = [
          kundenCity(d.adresse),
          d.bau
            .map(function (b) {
              return b.nr;
            })
            .join(", ")
        ]
          .filter(Boolean)
          .join(" · ");
      const seen = {},
        bs = el("div", { style: "display:flex;flex-wrap:wrap;gap:5px;margin-top:5px" });
      d.bau.forEach(function (b) {
        if (!seen[b.status]) {
          seen[b.status] = 1;
          bs.appendChild(kBadge(b.status));
        }
      });
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: d.name || "(ohne Namen)" }));
      if (sub) t.appendChild(el("small", { text: sub }));
      if (bs.firstChild) t.appendChild(bs);
      lst.appendChild(
        tapRow(t, function () {
          ctx.cur = { id: r.id, d: JSON.parse(JSON.stringify(r.d)) };
          kundenDraw(ctx);
          ctx.root.scrollTop = 0;
        })
      );
    });
  }
  si.addEventListener("input", function () {
    ctx.q = si.value;
    fill();
  });
  const nw = el("button", { type: "button", "class": "btn primary", text: "+ Neuer Kunde" });
  nw.addEventListener("click", function () {
    ctx.cur = { id: "", d: kNorm({}) };
    kundenDraw(ctx);
    ctx.root.scrollTop = 0;
  });
  ctx.inn.appendChild(si);
  ctx.inn.appendChild(chips);
  ctx.inn.appendChild(lst);
  ctx.inn.appendChild(nw);
  fill();
}

function kundenDrawEdit(ctx) {
  const d = ctx.cur.d,
    isNew = !ctx.cur.id;
  ctx.inn.appendChild(
    kundenHead(
      isNew ? "Neuer Kunde" : d.name || "Kunde",
      function () {
        ctx.cur = null;
        kundenDraw(ctx);
      },
      "Liste"
    )
  );
  const fld = function (lbl, key, ph, type) {
    const i = el("input", {
      type: type || "text",
      value: d[key],
      placeholder: ph || "",
      "aria-label": lbl,
      maxlength: "200",
      autocomplete: "off"
    });
    i.addEventListener("input", function () {
      d[key] = i.value;
    });
    return [el("div", { "class": "lbl", text: lbl }), i];
  };
  const card = el("div", { "class": "kcard" });
  fld("Name", "name", "Name oder Firma")
    .concat(
      fld("Adresse", "adresse", "Strasse, PLZ Ort"),
      fld("Telefon", "tel", "", "tel"),
      fld("E-Mail", "email", "", "email")
    )
    .forEach(function (n) {
      card.appendChild(n);
    });
  const nt = el("textarea", {
    "aria-label": "Notiz",
    placeholder: "Notiz (z. B. Ansprechperson)",
    maxlength: "2000"
  });
  nt.value = d.notiz;
  nt.addEventListener("input", function () {
    d.notiz = nt.value;
  });
  card.appendChild(el("div", { "class": "lbl", text: "Notiz" }));
  card.appendChild(nt);
  ctx.inn.appendChild(card);
  ctx.inn.appendChild(el("div", { "class": "lbl", text: "Baustellen und Status" }));
  if (!d.bau.length) ctx.inn.appendChild(el("div", { "class": "mut", text: "Noch keine Baustelle zugeordnet." }));
  d.bau.forEach(function (b, bi) {
    return kundenBaustelle(ctx, d, b, bi);
  });
  const free = sitesList().filter(function (x) {
    return !d.bau.some(function (b) {
      return b.nr === x.nr;
    });
  });
  if (free.length) {
    const as = el(
      "select",
      { "aria-label": "Baustelle zuordnen" },
      [el("option", { value: "", text: "Baustelle zuordnen …" })].concat(
        free.map(function (x) {
          return el("option", { value: x.nr, text: x.nr + " " + (x.n || "") });
        })
      )
    );
    as.addEventListener("change", function () {
      if (!as.value) return;
      const t = dmy(new Date());
      d.bau.push({ nr: as.value, status: "arbeit", ts: t, hist: [{ s: "arbeit", ts: t }] });
      kundenDraw(ctx);
    });
    ctx.inn.appendChild(as);
  }
  const sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
    dl = el("button", { type: "button", "class": "btn", text: "Kunde löschen" });
  dl.hidden = isNew;
  sv.addEventListener("click", function () {
    return kundenSpeichern(ctx, d, sv);
  });
  dl.addEventListener("click", function () {
    return kundenLoeschen(ctx, d);
  });
  ctx.inn.appendChild(el("div", { "class": "actions" }, [sv, dl]));
}

/* Eine zugeordnete Baustelle des Kunden */
function kundenBaustelle(ctx, d, b, bi) {
  const s = siteByNr(b.nr),
    c = el("div", { "class": "kcard" });
  c.appendChild(el("div", {}, [el("b", { text: b.nr }), document.createTextNode(s && s.n ? " " + s.n : "")]));
  c.appendChild(el("div", {}, [kBadge(b.status)]));
  if (b.ts)
    c.appendChild(el("div", { "class": "mut", style: "font-size:.85rem", text: kstOf(b.status)[1] + " seit " + b.ts }));
  const sel = el(
    "select",
    { "aria-label": "Status " + b.nr },
    KST.map(function (x) {
      return el("option", { value: x[0], text: x[1] });
    })
  );
  sel.value = b.status;
  sel.addEventListener("change", function () {
    if (sel.value === b.status) return;
    b.status = sel.value;
    b.ts = dmy(new Date());
    b.hist.push({ s: b.status, ts: b.ts });
    kundenDraw(ctx);
  });
  c.appendChild(el("div", { "class": "lbl", text: "Status ändern" }));
  c.appendChild(sel);
  if (b.hist.length > 1)
    c.appendChild(
      el("div", {
        "class": "mut",
        style: "font-size:.8rem",
        text:
          "Verlauf: " +
          b.hist
            .map(function (h) {
              return kstOf(h.s)[1] + " " + h.ts;
            })
            .join(" → ")
      })
    );
  const ac = el("div", { "class": "actions" }),
    fb = el("button", { type: "button", "class": "btn", text: "Dateien ablegen" }),
    rb = el("button", { type: "button", "class": "btn", text: "Baustelle entfernen" });
  fb.addEventListener("click", function () {
    openDateien();
    const o = $("dateien"),
      x = o && o.querySelector("select");
    if (x) {
      x.value = b.nr;
      x.dispatchEvent(new Event("change"));
    }
  });
  rb.addEventListener("click", function () {
    if (!confirm("Baustelle " + b.nr + " von diesem Kunden entfernen?")) return;
    d.bau.splice(bi, 1);
    kundenDraw(ctx);
  });
  ac.appendChild(fb);
  ac.appendChild(rb);
  c.appendChild(ac);
  ctx.inn.appendChild(c);
}

/* Kunde speichern */
async function kundenSpeichern(ctx, d, sv) {
  if (!d.name.trim()) {
    kundenSay(ctx, "Bitte einen Namen eintragen.", "bad");
    return;
  }
  sv.disabled = true;
  kundenSay(ctx, "Wird gespeichert …");
  try {
    const id = ctx.cur.id || "k" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    const r = await sb.rpc("kunden_save", { p_id: id, p_data: d });
    if (r.error) {
      kundenSay(ctx, kMsg(r.error), "bad");
      return;
    }
    ctx.cur = null;
    await kundenLoad(ctx);
    toast("Kunde gespeichert ✓");
    ctx.root.scrollTop = 0;
  } catch (e) {
    kundenSay(ctx, kMsg(e), "bad");
  } finally {
    sv.disabled = false;
  }
}

/* Kunde löschen (nach Rückfrage) */
async function kundenLoeschen(ctx, d) {
  if (!confirm("Kunde «" + (d.name || "") + "» löschen?")) return;
  try {
    const r = await sb.rpc("kunden_delete", { p_id: ctx.cur.id });
    if (r.error) {
      kundenSay(ctx, kMsg(r.error), "bad");
      return;
    }
    ctx.cur = null;
    await kundenLoad(ctx);
    toast("Kunde gelöscht ✓");
  } catch (e) {
    kundenSay(ctx, kMsg(e), "bad");
  }
}

function openBilanz() {
  const ctx = {};
  closeBilanz();
  closeSites();
  closeMembers();
  hideSug();
  ctx.busy = false;
  const now = new Date(),
    y = now.getFullYear(),
    mo = now.getMonth();
  ctx.presets = {
    monat: function () {
      return [key(new Date(y, mo, 1)), key(new Date(y, mo + 1, 0))];
    },
    vormonat: function () {
      return [key(new Date(y, mo - 1, 1)), key(new Date(y, mo, 0))];
    },
    woche4: function () {
      return [key(addDays(mondayOf(now), -21)), key(addDays(mondayOf(now), 6))];
    },
    jahr: function () {
      return [key(new Date(y, 0, 1)), key(new Date(y, 11, 31))];
    }
  };
  ctx.sel = el("select", { "aria-label": "Zeitraum" }, [
    el("option", { value: "monat", text: "Dieser Monat" }),
    el("option", { value: "vormonat", text: "Letzter Monat" }),
    el("option", { value: "woche4", text: "Letzte 4 Wochen" }),
    el("option", { value: "jahr", text: "Dieses Jahr" }),
    el("option", { value: "own", text: "Eigener Zeitraum" })
  ]);
  ctx.von = el("input", { type: "date", "aria-label": "Von" });
  ctx.bis = el("input", { type: "date", "aria-label": "Bis" });
  const go = el("button", { type: "button", "class": "btn primary", text: "Anzeigen" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  let msg = el("div", { "class": "status", role: "status" });
  ctx.head = el("div", { "class": "editbox" });
  ctx.list = el("div", { "class": "slist", role: "list" });
  ctx.lastRows = [];
  ctx.lastA = "";
  ctx.lastB = "";
  ctx.list.style.maxHeight = "46vh";
  ctx.exp = expBuild(
    function () {
      return ctx.lastRows;
    },
    function () {
      return { a: ctx.lastA, b: ctx.lastB };
    }
  );
  ctx.say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  const sheet = el(
    "div",
    { "class": "sheet bil" },
    [
      el("h2", { text: "Auswertung pro Baustelle" }),
      ctx.sel,
      el("div", { "class": "range" }, [ctx.von, ctx.bis]),
      el("div", { "class": "actions" }, [go]),
      msg,
      ctx.head,
      ctx.list
    ]
      .concat(ctx.exp ? [ctx.exp.node] : [])
      .concat([el("div", { "class": "actions" }, [close])])
  );
  const ov = el(
    "div",
    { "class": "overlay sites", id: "bilanz", role: "dialog", "aria-modal": "true", "aria-label": "Auswertung" },
    [sheet]
  );

  ctx.sel.addEventListener("change", function () {
    bilanzSetPreset(ctx);
    bilanzLoad(ctx);
  });
  ctx.von.addEventListener("change", function () {
    ctx.sel.value = "own";
  });
  ctx.bis.addEventListener("change", function () {
    ctx.sel.value = "own";
  });
  go.addEventListener("click", bilanzLoad.bind(null, ctx));
  close.addEventListener("click", closeBilanz);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeBilanz();
  });
  document.body.appendChild(ov);
  bilanzSetPreset(ctx);
  bilanzLoad(ctx);
}

function bilanzSetPreset(ctx) {
  const f = ctx.presets[ctx.sel.value];
  if (f) {
    const r = f();
    ctx.von.value = r[0];
    ctx.bis.value = r[1];
  }
}

function bilanzNameOf(people, em) {
  return people[em] || em;
}

function bilanzUebZeilen(sub, nr, ueb) {
  const x = ueb && ueb[nr];
  if (!x) return;
  sub.appendChild(el("div", {}, [el("span", { text: x.label }), el("b", { text: hm(x.min) })]));
  if (x.seit != null)
    sub.appendChild(
      el("div", {}, [el("span", {}, [el("b", { text: "Total seit Beginn" })]), el("b", { text: hm(x.seit) })])
    );
}

function bilanzDraw(ctx, res) {
  if (ctx.exp) ctx.exp.fill(res);
  ctx.head.textContent = "";
  ctx.list.textContent = "";
  const da = {};
  res.sites.forEach(function (s) {
    da[s.nr] = 1;
  });
  const nurUeb = Object.keys(res.ueb || {}).filter(function (nr) {
    return !da[nr] && siteByNr(nr);
  });
  ctx.list.hidden = !res.sites.length && !nurUeb.length;
  if (!res.sites.length)
    ctx.head.appendChild(
      el("div", { "class": "status", text: "In diesem Zeitraum gibt es keine Einträge mit Zeiten." })
    );
  res.sites.forEach(function (s) {
    const info = siteByNr(s.nr),
      nm = (info && info.n) || s.name || (s.nr ? "" : "Einträge ohne Nummer");
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: s.nr || "–" }));
    t.appendChild(document.createTextNode(nm));
    const sub = el("div", { "class": "sub" });
    Object.keys(s.who)
      .sort(function (p, q) {
        return s.who[q] - s.who[p];
      })
      .forEach(function (e) {
        sub.appendChild(
          el("div", {}, [el("span", { text: bilanzNameOf(res.people, e) }), el("b", { text: hm(s.who[e]) })])
        );
      });
    bilanzUebZeilen(sub, s.nr, res.ueb);
    const rb = el("button", { type: "button", text: "Rapport" });
    rb.addEventListener("click", function () {
      openRapport(s.nr, ctx.lastA, ctx.lastB, ctx.lastRows);
    });
    const rg = el("button", { type: "button", text: "Regie" });
    rg.addEventListener("click", function () {
      openRegie({ nr: s.nr });
    });
    const fb = el("button", { type: "button", text: "Farbtöne" });
    fb.addEventListener("click", function () {
      openColors({ nr: s.nr });
    });
    const ofb = el("button", { type: "button", text: "Offerte" });
    ofb.addEventListener("click", function () {
      openOfferte(s.nr, nm);
    });
    const bx = el(
      "div",
      { style: "display:flex;flex-direction:column;align-items:flex-end;gap:2px;flex:0 0 76px" },
      s.nr ? [rb, rg, fb].concat(offCanEdit() ? [ofb] : []) : []
    );
    ctx.list.appendChild(
      el("div", { "class": "srow stack", role: "listitem" }, [
        el("div", { "class": "top" }, [t, el("div", { "class": "h", text: hm(s.net) }), bx]),
        sub
      ])
    );
  });
  nurUeb.sort().forEach(function (nr) {
    /* laufende Baustelle ohne Stunden im Zeitraum: Übertrag trotzdem zeigen */
    const t = el("div", { "class": "t" }, [el("b", { text: nr }), document.createTextNode(siteByNr(nr).n || "")]),
      sub = el("div", { "class": "sub" });
    bilanzUebZeilen(sub, nr, res.ueb);
    ctx.list.appendChild(
      el("div", { "class": "srow stack", role: "listitem" }, [
        el("div", { "class": "top" }, [t, el("div", { "class": "h", text: hm(0) })]),
        sub
      ])
    );
  });
}

async function bilanzLoad(ctx) {
  if (ctx.busy) return;
  const a = ctx.von.value,
    b = ctx.bis.value;
  if (!a || !b || a > b) {
    ctx.say("Bitte einen gültigen Zeitraum wählen (Von vor Bis).", "bad");
    return;
  }
  if (!sb || !user) {
    ctx.say("Bitte zuerst anmelden.", "bad");
    return;
  }
  if (!rcOn()) {
    ctx.say("Keine Verbindung. Für die Auswertung brauchst du Internet.", "bad");
    return;
  }
  ctx.busy = true;
  ctx.say("Einen Moment …");
  try {
    const r = await sb.rpc("firma_wochen", { p_von: key(mondayOf(fromKey(a))), p_bis: b });
    if (r.error) {
      ctx.say(sharedMsg(r.error), "bad");
      return;
    }
    ctx.say("");
    ctx.lastRows = r.data || [];
    ctx.lastA = a;
    ctx.lastB = b;
    const res = bilanz(ctx.lastRows, a, b),
      UA = await uebAuswertung(res.sites, b);
    res.ueb = UA.ueb;
    bilanzDraw(ctx, res);
    if (UA.fehler) ctx.say(UA.fehler, "bad");
  } catch (e) {
    ctx.say(sharedMsg(e), "bad");
  } finally {
    ctx.busy = false;
  }
}
$("bilanzBtn").addEventListener("click", openBilanz);
$("colorsBtn").addEventListener("click", function () {
  openColors();
});
