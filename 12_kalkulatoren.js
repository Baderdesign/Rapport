"use strict";
/* Wochenrapport / Bader Design: Teil 12_kalkulatoren (Ladereihenfolge siehe index.html) */
/* ---------- Kalkulator (Offerte und Rechnung) ---------- */
/* Der Maler-Kalkulator läuft als eigene Seite; sein Stand wird pro Firma gespeichert */
var KK_HTML = "kalk_maler.html"; /* Rechner-Seite als eigene Datei */
var kkTmr = null,
  kkLast = null;
function kkFlush() {
  clearTimeout(kkTmr);
  const d = kkLast;
  kkLast = null;
  if (d && sb && user && navigator.onLine && !isDemo()) {
    try {
      sb.rpc("kalk_save", { p_kind: "einst", p_nr: "state", p_data: d }).then(
        function () {},
        function () {}
      );
    } catch (e) {
      logFehler("12_kalkulatoren kkFlush", e);
    }
  }
}
var ncTmr = null,
  ncLast = null;
function ncFlush() {
  clearTimeout(ncTmr);
  const d = ncLast;
  ncLast = null;
  if (d && sb && user && navigator.onLine && !isDemo()) {
    try {
      sb.rpc("kalk_save", { p_kind: "einst", p_nr: "novacolor", p_data: d }).then(
        function () {},
        function () {}
      );
    } catch (e) {
      logFehler("12_kalkulatoren ncFlush", e);
    }
  }
}
var nfTmr = null,
  nfLast = null;
function nfFlush() {
  clearTimeout(nfTmr);
  const d = nfLast;
  nfLast = null;
  if (d && sb && user && navigator.onLine && !isDemo()) {
    try {
      sb.rpc("kalk_save", { p_kind: "einst", p_nr: "naturofloor", p_data: d }).then(
        function () {},
        function () {}
      );
    } catch (e) {
      logFehler("12_kalkulatoren nfFlush", e);
    }
  }
}
function kkMsg(e) {
  if (!e.data || !e.data.s) return;
  if (e.data.app === "nf" && e.data.kk === "save") {
    nfLast = e.data.s;
    clearTimeout(nfTmr);
    nfTmr = setTimeout(nfFlush, 1500);
    return;
  }
  if (e.data.app === "nc" && e.data.kk === "save") {
    ncLast = e.data.s;
    clearTimeout(ncTmr);
    ncTmr = setTimeout(ncFlush, 1500);
    return;
  }
  if (e.data.kk === "pdf") {
    kkSend(e.data.kind === "rechnung" ? "rechnung" : "offerte", e.data.s);
    return;
  }
  if (e.data.kk !== "save") return;
  kkLast = e.data.s;
  clearTimeout(kkTmr);
  kkTmr = setTimeout(kkFlush, 1500);
}
function kkNum(v) {
  const x = parseFloat(String(v == null ? "" : v).replace(",", "."));
  return isFinite(x) ? x : 0;
}
function kkR2(x) {
  return Math.round(x * 100) / 100;
}
function kkChf(x) {
  const s = kkR2(x).toFixed(2).split(".");
  return s[0].replace(/\B(?=(\d{3})+(?!\d))/g, "’") + "." + s[1];
}
function kkQty(x) {
  return (Math.round(kkNum(x) * 100) / 100).toString().replace(".", ",");
}
function kkDch(s) {
  if (!s) return "";
  const p = String(s).split("-");
  return p.length === 3 ? p[2] + "." + p[1] + "." + p[0] : s;
}
function kkPlus(s, n) {
  const d = new Date(s || new Date());
  d.setDate(d.getDate() + kkNum(n));
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}
function kkTot(S, d) {
  const sub = d.positionen.reduce(function (a, p) {
      return a + kkR2(kkNum(p.m) * kkNum(p.p));
    }, 0),
    km = kkR2((sub * kkNum(S.s.kleinmaterial)) / 100),
    b1 = sub + km,
    rab = kkR2((b1 * kkNum(d.rabatt)) / 100),
    net = kkR2(b1 - rab),
    mw = S.s.mwstpflichtig ? kkR2((net * kkNum(S.s.mwst)) / 100) : 0;
  const r05 = function (x) {
      return Math.round(x * 20) / 20;
    },
    total = r05(net + mw),
    ak = kkNum(d.akonto),
    off = r05(total - ak),
    sk = r05((off * kkNum(d.skonto)) / 100);
  return { sub: kkR2(sub), km: km, rab: rab, net: net, mw: mw, total: total, ak: ak, off: off, sk: sk };
}
async function kkPdf(kind, S, sig) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  let d = S[kind],
    isR = kind === "rechnung",
    s = S.s,
    t = kkTot(S, d);
  pos.doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  let X = 18;
  pos.R = 192;
  pos.y = 20;
  let y0 = 20;

  pos.lw = 0;
  pos.lh = 0;
  await kkPdfAbsender(pos, s, X, y0);
  pos.doc.setDrawColor(212, 175, 90);
  pos.doc.setLineWidth(0.9);
  pos.doc.line(X, pos.y + 1, pos.R, pos.y + 1);
  pos.y += 10;
  let ky = pos.y;
  pos.doc.setFontSize(10.5);
  String(d.kunde || "")
    .split("\n")
    .forEach(function (l) {
      if (l.trim()) {
        kkPdfT(pos, l, X, ky);
        ky += 5;
      }
    });
  pos.doc.setFontSize(9.5);
  kkPdfT(pos, (isR ? "Rechnung Nr. " : "Offerte Nr. ") + (d.nr || ""), pos.R, pos.y, { align: "right" });
  kkPdfT(pos, "Datum " + kkDch(d.datum), pos.R, pos.y + 5, { align: "right" });
  if (!isR && d.gueltig)
    kkPdfT(pos, "Gültig bis " + kkDch(kkPlus(d.datum, d.gueltig)), pos.R, pos.y + 10, { align: "right" });
  pos.y = Math.max(ky, pos.y + 14) + 8;
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(18);
  kkPdfT(pos, isR ? "Rechnung" : "Offerte", X, pos.y);
  pos.y += 7;
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(10);
  if (d.objekt) {
    kkPdfT(pos, "Objekt: " + d.objekt, X, pos.y);
    pos.y += 6;
  }
  if (isR && d.ausfuehrung) {
    kkPdfT(pos, "Ausführung: " + d.ausfuehrung, X, pos.y);
    pos.y += 6;
  }
  pos.y += 2;
  pos.doc.setFillColor(44, 33, 102);
  pos.doc.rect(X, pos.y, pos.R - X, 7, "F");
  pos.doc.setTextColor(255);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(9);
  kkPdfT(pos, "Pos.", X + 2, pos.y + 4.8);
  kkPdfT(pos, "Beschreibung", X + 14, pos.y + 4.8);
  kkPdfT(pos, "Menge", 128, pos.y + 4.8, { align: "right" });
  kkPdfT(pos, "Einh.", 131, pos.y + 4.8);
  kkPdfT(pos, "Preis", 160, pos.y + 4.8, { align: "right" });
  kkPdfT(pos, "Total", pos.R - 2, pos.y + 4.8, { align: "right" });
  pos.doc.setTextColor(0);
  pos.doc.setFont("helvetica", "normal");
  pos.y += 12;
  d.positionen.forEach(function (p, i) {
    const lines = pos.doc.splitTextToSize(String(p.t || ""), 74);
    kkPdfChk(pos, lines.length * 4.6 + 4);
    kkPdfT(pos, i + 1, X + 2, pos.y);
    pos.doc.text(lines, X + 14, pos.y);
    kkPdfT(pos, kkQty(p.m), 128, pos.y, { align: "right" });
    kkPdfT(pos, p.e || "", 131, pos.y);
    kkPdfT(pos, kkChf(kkNum(p.p)), 160, pos.y, { align: "right" });
    kkPdfT(pos, kkChf(kkR2(kkNum(p.m) * kkNum(p.p))), pos.R - 2, pos.y, { align: "right" });
    pos.y += lines.length * 4.6 + 1.5;
    pos.doc.setDrawColor(225, 229, 234);
    pos.doc.setLineWidth(0.2);
    pos.doc.line(X, pos.y - 2.5, pos.R, pos.y - 2.5);
  });
  kkPdfChk(pos, 50);
  pos.y += 4;
  pos.doc.setFontSize(10);

  kkPdfS2(pos, "Positionen", kkChf(t.sub));
  if (t.km) kkPdfS2(pos, "Kleinmaterial " + kkQty(s.kleinmaterial) + " %", kkChf(t.km));
  if (t.rab) kkPdfS2(pos, "Rabatt " + kkQty(d.rabatt) + " %", "− " + kkChf(t.rab));
  if (s.mwstpflichtig) {
    kkPdfS2(pos, "Total exkl. MWST", kkChf(t.net));
    kkPdfS2(pos, "MWST " + kkQty(s.mwst) + " %", kkChf(t.mw));
  }
  kkPdfS2(pos, "Total" + (s.mwstpflichtig ? " inkl. MWST" : "") + " CHF", kkChf(t.total), 1);
  if (isR && t.ak) {
    kkPdfS2(pos, "abzüglich Akonto", "− " + kkChf(t.ak));
    kkPdfS2(pos, "Zu bezahlen CHF", kkChf(t.off), 1);
  }
  pos.y += 6;
  kkPdfChk(pos, 60);
  pos.doc.setFontSize(9.5);
  kkPdfRechnung(pos, d, isR, s, t, X);
  pos.y += 8;
  kkPdfChk(pos, 40);
  let cols = [
    [sig.f, X, s.firma || "Firma", "Firma"],
    [sig.k, pos.R - 75, "Kunde", "Kunde"]
  ];
  if (isR && !sig.f && !sig.k) cols = [];
  cols.forEach(function (c) {
    const g = c[0];
    if (g && g.img) {
      try {
        let sw = 40,
          sh = g.w ? (sw * g.h) / g.w : 12;
        if (sh > 15) {
          sh = 15;
          sw = g.w ? (sh * g.w) / g.h : 40;
        }
        pos.doc.addImage(g.img, "PNG", c[1], pos.y - 1, sw, sh);
      } catch (e) {
        logFehler("12_kalkulatoren S2", e);
      }
    }
    pos.doc.setDrawColor(0);
    pos.doc.setLineWidth(0.3);
    pos.doc.line(c[1], pos.y + 16, c[1] + 75, pos.y + 16);
    pos.doc.setFontSize(8.5);
    kkPdfT(
      pos,
      g && g.name ? c[3] + ": " + g.name + (g.ts ? " · " + g.ts : "") : "Ort, Datum, Unterschrift " + c[3],
      c[1],
      pos.y + 20.5
    );
  });
  return pos.doc;
}

/* Absender mit Logo, Adresse, Kontakt */
async function kkPdfAbsender(pos, s, X, y0) {
  if (s.logo) {
    await new Promise(function (ok) {
      const im = new Image();
      im.onload = function () {
        pos.lw = im.width;
        pos.lh = im.height;
        ok();
      };
      im.onerror = ok;
      im.src = s.logo;
    });
  }
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(15);
  kkPdfT(pos, s.firma || "", X, pos.y);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(9.5);
  pos.y += 5.5;
  pos.doc.splitTextToSize(String(s.adresse || ""), 90).forEach(function (l) {
    if (String(l).trim()) {
      kkPdfT(pos, l, X, pos.y);
      pos.y += 4.5;
    }
  });
  if (s.tel) {
    kkPdfT(pos, "Tel. " + s.tel, X, pos.y);
    pos.y += 4.5;
  }
  if (s.mail) {
    kkPdfT(pos, s.mail, X, pos.y);
    pos.y += 4.5;
  }
  if (s.mwstpflichtig && s.uid) {
    kkPdfT(pos, s.uid, X, pos.y);
    pos.y += 4.5;
  }
  if (s.logo && pos.lw && pos.lh) {
    const h2 = Math.min(22, (60 * pos.lh) / pos.lw),
      w2 = (h2 * pos.lw) / pos.lh;
    try {
      pos.doc.addImage(s.logo, "PNG", pos.R - w2, y0 - 5, w2, h2);
    } catch (e) {
      logFehler("12_kalkulatoren onload", e);
    }
  }
}

/* Rechnung: Zahlungsangaben */
function kkPdfRechnung(pos, d, isR, s, t, X) {
  if (isR) {
    kkPdfT(pos, "Zahlbar innert " + kkQty(d.frist) + " Tagen, bis " + kkDch(kkPlus(d.datum, d.frist)) + ".", X, pos.y);
    pos.y += 5;
    if (kkNum(d.skonto)) {
      kkPdfT(
        pos,
        "Bei Zahlung innert " +
          kkQty(d.skontotage) +
          " Tagen " +
          kkQty(d.skonto) +
          " % Skonto (CHF " +
          kkChf(t.sk) +
          ").",
        X,
        pos.y
      );
      pos.y += 5;
    }
    if (s.iban) {
      kkPdfT(pos, "IBAN: " + s.iban, X, pos.y);
      pos.y += 5;
    }
  } else {
    kkPdfT(
      pos,
      "Diese Offerte ist gültig bis " + kkDch(kkPlus(d.datum, d.gueltig)) + ". Abrechnung nach effektivem Ausmass.",
      X,
      pos.y
    );
    pos.y += 5;
    kkPdfT(pos, "Wir danken für Ihre Anfrage und freuen uns auf Ihren Auftrag.", X, pos.y);
    pos.y += 5;
  }
}

function kkPdfT(pos, x, xx, yy, o) {
  pos.doc.text(String(x), xx, yy, o);
}

function kkPdfChk(pos, h) {
  if (pos.y + h > 275) {
    pos.doc.addPage();
    pos.y = 20;
  }
}

function kkPdfS2(pos, a, b, bold) {
  if (bold) {
    pos.doc.setLineWidth(0.5);
    pos.doc.setDrawColor(44, 33, 102);
    pos.doc.line(115, pos.y - 4.5, pos.R, pos.y - 4.5);
    pos.doc.setFont("helvetica", "bold");
    pos.doc.setFontSize(11.5);
  }
  kkPdfT(pos, a, 115, pos.y);
  kkPdfT(pos, b, pos.R - 2, pos.y, { align: "right" });
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(10);
  pos.y += 6;
}
function kkSend(kind, S) {
  const ks = {};
  const old = $("kksend");
  if (old) old.remove();
  let d = S[kind],
    isR = kind === "rechnung",
    ref = "kk-" + (d.nr || "neu");
  ks.SK = "wr2:kks:" + kind + ":" + (d.nr || "neu");
  ks.sig = { f: null, k: null };
  ks.msg = el("div", { "class": "status", role: "status" });
  const o = lsJson(ks.SK);
  if (o && typeof o === "object") ks.sig = { f: o.f || null, k: o.k || null };

  const fc = fotoGet("offerte", ref);
  const pdfB = el("button", {
      type: "button",
      "class": "btn primary",
      text: "PDF erstellen & senden",
      style: "width:100%;min-height:52px;font-size:1.05rem"
    }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  pdfB.addEventListener("click", async function () {
    ks.msg.textContent = "Einen Moment …";
    ks.msg.className = "status";
    let doc = null;
    try {
      doc = await kkPdf(kind, S, ks.sig);
    } catch (e) {
      logFehler("12_kalkulatoren pdfB click", e);
    }
    if (!doc) {
      ks.msg.textContent = "Das PDF konnte nicht erstellt werden. Bitte Internet prüfen.";
      ks.msg.className = "status bad";
      return;
    }
    let fw = "";
    try {
      const fa = await fc.all();
      fw = fotoHinweis(fa);
      fotoPdf(doc, fa, (isR ? "Rechnung " : "Offerte ") + (d.nr || ""));
    } catch (e) {
      logFehler("Offerte/Rechnung: Fotos ins PDF", e);
      fw = "Die Fotos konnten nicht ins PDF übernommen werden.";
    }
    ks.msg.textContent = fw;
    ks.msg.className = "status" + (fw ? " bad" : "");
    await sharePdf(
      doc,
      (isR ? "Rechnung_" : "Offerte_") + String(d.nr || "neu").replace(/[^\w-]+/g, "_") + ".pdf",
      isR ? "Rechnung" : "Offerte"
    );
  });
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: (isR ? "Rechnung " : "Offerte ") + (d.nr || "") + " senden" }),
    el("p", {
      text:
        "Fotos und Unterschriften sind freiwillig. Das PDF öffnet danach das Teilen-Menü: per E-Mail, " +
        "WhatsApp oder AirDrop senden."
    }),
    kkSendBlock(ks, "f", "Firma"),
    kkSendBlock(ks, "k", isR ? "Kunde (optional)" : "Kunde"),
    fc.node,
    ks.msg,
    pdfB,
    el("div", { "class": "actions" }, [cl])
  ]);
  ks.ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "kksend",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "PDF senden",
      style: "z-index:70"
    },
    [sheet]
  );

  cl.addEventListener("click", kkSendSchliessen.bind(null, ks));
  document.body.appendChild(ks.ov);
  fc.load();
}

function kkSendSpeichern(ks) {
  lsSet(ks.SK, JSON.stringify(ks.sig));
}

function kkSendBlock(ks, key, label) {
  const box = el("div", {
    "class": "fc",
    style: "background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:14px;margin:12px 0"
  });
  function draw() {
    box.textContent = "";
    box.appendChild(el("b", { text: "Unterschrift " + label }));
    const g = ks.sig[key];
    if (g) {
      const im = el("img", {
        alt: "Unterschrift",
        style:
          "display:block;max-width:220px;max-height:90px;background:#fff;border:1px solid " +
          "var(--line);border-radius:10px;margin:8px 0;padding:4px"
      });
      im.src = g.img;
      box.appendChild(im);
      box.appendChild(el("div", { "class": "mut", text: g.name + " · " + g.ts }));
      const rm = el("button", { type: "button", "class": "btn", text: "Entfernen", style: "margin-top:6px" });
      rm.addEventListener("click", function () {
        ks.sig[key] = null;
        kkSendSpeichern(ks);
        draw();
      });
      box.appendChild(rm);
      return;
    }
    const nm = el("input", {
      type: "text",
      autocomplete: "off",
      placeholder: "Name " + label,
      "aria-label": "Name " + label,
      style: "width:100%;height:46px;border-radius:14px;padding:0 14px;font-size:1.05rem;margin:8px 0"
    });
    if (key === "f") nm.value = lsGet("wr2:name") || "";
    const go = el("button", { type: "button", "class": "btn primary", text: "Unterschreiben", style: "width:100%" });
    go.addEventListener("click", function () {
      if (!nm.value.trim()) {
        nm.focus();
        ks.msg.textContent = "Bitte zuerst den Namen eintragen.";
        ks.msg.className = "status bad";
        return;
      }
      ks.msg.textContent = "";
      sigPad(function (r) {
        const t = new Date();
        ks.sig[key] = {
          img: r.img,
          w: r.w,
          h: r.h,
          name: nm.value.trim(),
          ts: dmy(t) + ", " + pad(t.getHours()) + ":" + pad(t.getMinutes()) + " Uhr"
        };
        kkSendSpeichern(ks);
        draw();
      });
    });
    box.appendChild(nm);
    box.appendChild(go);
  }
  draw();
  return box;
}

function kkSendSchliessen(ks) {
  ks.ov.remove();
}
var KALK_CACHE = {};
/* Rechner-Seite (eigene Datei) laden. Gibt null zurück und meldet es, wenn sie nicht geladen werden kann. */
async function kalkSeite(datei) {
  if (KALK_CACHE[datei]) return KALK_CACHE[datei];
  try {
    const r = await fetch(datei);
    if (!r.ok) throw new Error("HTTP " + r.status);
    KALK_CACHE[datei] = await kalkTeile(await r.text()); /* gemeinsame Teile einsetzen (22) */
    return KALK_CACHE[datei];
  } catch (e) {
    logFehler("Kalkulator laden " + datei, e);
    toast("Der Kalkulator konnte nicht geladen werden. Bitte Internet prüfen und nochmals öffnen.");
    return null;
  }
}
function closeKK() {
  const o = $("kk");
  if (o) o.remove();
  window.removeEventListener("message", kkMsg);
  kkFlush();
  ncFlush();
  nfFlush();
}
var NC_HTML = "kalk_novacolor.html"; /* Rechner-Seite als eigene Datei */
async function openNC() {
  closeKK();
  closeMenu();
  let mb = memberGet(),
    fm = (mb && mb.firma) || "",
    init = null,
    firma = null;
  try {
    if (sb && user && rcOn()) {
      const r = await sb.rpc("kalk_list");
      if (!r.error && Array.isArray(r.data)) {
        r.data.forEach(function (k) {
          if (k.kind !== "einst") return;
          if (k.nr === "novacolor") init = k.data;
          if (k.nr === "state" && k.data && k.data.s) {
            const s = k.data.s;
            firma = {
              firma: s.firma,
              adresse: s.adresse,
              tel: s.tel,
              mail: s.mail,
              uid: s.uid,
              iban: s.iban,
              logo: s.logo,
              mwstpflichtig: s.mwstpflichtig
            };
          }
        });
      }
    }
  } catch (e) {
    logFehler("12_kalkulatoren openNC", e);
  }
  if (!firma) {
    const l = lsJson("wr2:kk2:" + fm);
    if (l && l.s)
      firma = {
        firma: l.s.firma,
        adresse: l.s.adresse,
        tel: l.s.tel,
        mail: l.s.mail,
        uid: l.s.uid,
        iban: l.s.iban,
        logo: l.s.logo,
        mwstpflichtig: l.s.mwstpflichtig
      };
  }
  const dk = document.documentElement.getAttribute("data-theme"),
    js = function (v) {
      return JSON.stringify(v).replace(/<\//g, "<\\/");
    };
  let html = await kalkSeite(NC_HTML);
  if (html == null) return;
  html = html.replace("/*NC_INIT*/", function () {
    return (
      "window.NC_APP=true;window.NC_KEY=" +
      js("wr2:nc:" + fm) +
      ";window.NC_INIT=" +
      js(init) +
      ";window.NC_FIRMA=" +
      js(firma) +
      ";"
    );
  });
  if (dk === "dark" || dk === "light")
    html = html.replace("<html ", function () {
      /* Hell/Dunkel der App mitgeben; die Seite beginnt mit <html lang="de"> */
      return '<html data-theme="' + dk + '" ';
    });
  const fr = el("iframe", {
    title: "Novacolor Kalkulator",
    allow: "clipboard-write; microphone",
    style: "flex:1;width:100%;border:0;background:var(--bg)"
  });
  const cl = el("button", { type: "button", "class": "btn primary", text: "Schliessen", style: "margin:8px 12px" });
  cl.addEventListener("click", closeKK);
  const bar = el(
    "div",
    {
      style:
        "display:flex;justify-content:flex-end;padding-top:env(safe-area-inset-top,0px);" +
        "background:var(--bg);border-bottom:1px solid var(--line)"
    },
    [cl]
  );
  const ov = el(
    "div",
    {
      id: "kk",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Novacolor Kalkulator",
      style: "position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:var(--bg)"
    },
    [bar, fr]
  );
  window.addEventListener("message", kkMsg);
  document.body.appendChild(ov);
  fr.srcdoc = html;
}
var NF_HTML = "kalk_naturofloor.html"; /* Rechner-Seite als eigene Datei */
async function openNF() {
  closeKK();
  closeMenu();
  let mb = memberGet(),
    fm = (mb && mb.firma) || "",
    init = null,
    firma = null;
  try {
    if (sb && user && rcOn()) {
      const r = await sb.rpc("kalk_list");
      if (!r.error && Array.isArray(r.data)) {
        r.data.forEach(function (k) {
          if (k.kind !== "einst") return;
          if (k.nr === "naturofloor") init = k.data;
          if (k.nr === "state" && k.data && k.data.s) {
            const s = k.data.s;
            firma = {
              firma: s.firma,
              adresse: s.adresse,
              tel: s.tel,
              mail: s.mail,
              uid: s.uid,
              iban: s.iban,
              logo: s.logo,
              mwstpflichtig: s.mwstpflichtig
            };
          }
        });
      }
    }
  } catch (e) {
    logFehler("12_kalkulatoren openNF", e);
  }
  if (!firma) {
    const l = lsJson("wr2:kk2:" + fm);
    if (l && l.s)
      firma = {
        firma: l.s.firma,
        adresse: l.s.adresse,
        tel: l.s.tel,
        mail: l.s.mail,
        uid: l.s.uid,
        iban: l.s.iban,
        logo: l.s.logo,
        mwstpflichtig: l.s.mwstpflichtig
      };
  }
  const dk = document.documentElement.getAttribute("data-theme"),
    js = function (v) {
      return JSON.stringify(v).replace(/<\//g, "<\\/");
    };
  let html = await kalkSeite(NF_HTML);
  if (html == null) return;
  html = html.replace("/*NF_INIT*/", function () {
    return (
      "window.NC_APP=true;window.NC_KEY=" +
      js("wr2:nf:" + fm) +
      ";window.NC_INIT=" +
      js(init) +
      ";window.NC_FIRMA=" +
      js(firma) +
      ";"
    );
  });
  if (dk === "dark" || dk === "light")
    html = html.replace("<html ", function () {
      return '<html data-theme="' + dk + '" ';
    });
  const fr = el("iframe", {
    title: "Naturofloor Kalkulator",
    allow: "clipboard-write; microphone",
    style: "flex:1;width:100%;border:0;background:var(--bg)"
  });
  const cl = el("button", { type: "button", "class": "btn primary", text: "Schliessen", style: "margin:8px 12px" });
  cl.addEventListener("click", closeKK);
  const bar = el(
    "div",
    {
      style:
        "display:flex;justify-content:flex-end;padding-top:env(safe-area-inset-top,0px);" +
        "background:var(--bg);border-bottom:1px solid var(--line)"
    },
    [cl]
  );
  const ov = el(
    "div",
    {
      id: "kk",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Naturofloor Kalkulator",
      style: "position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:var(--bg)"
    },
    [bar, fr]
  );
  window.addEventListener("message", kkMsg);
  document.body.appendChild(ov);
  fr.srcdoc = html;
}
async function openKK() {
  closeKK();
  closeMenu();
  let mb = memberGet(),
    fm = (mb && mb.firma) || "",
    init = null;
  try {
    if (sb && user && rcOn()) {
      const r = await sb.rpc("kalk_list");
      if (!r.error && Array.isArray(r.data)) {
        const x = r.data.filter(function (k) {
          return k.kind === "einst" && k.nr === "state";
        })[0];
        if (x) init = x.data;
      }
    }
  } catch (e) {
    logFehler("12_kalkulatoren openKK", e);
  }
  const dk = document.documentElement.getAttribute("data-theme"),
    js = function (v) {
      return JSON.stringify(v).replace(/<\//g, "<\\/");
    };
  let html = await kalkSeite(KK_HTML);
  if (html == null) return;
  html = html.replace("/*KK_INIT*/", function () {
    return "window.KK_KEY=" + js("wr2:kk2:" + fm) + ";window.KK_INIT=" + js(init) + ";";
  });
  if (dk === "dark" || dk === "light")
    html = html.replace("<html ", function () {
      return '<html data-theme="' + dk + '" ';
    });
  const fr = el("iframe", {
    title: "Kalkulator",
    allow: "clipboard-write; microphone",
    style: "flex:1;width:100%;border:0;background:var(--bg)"
  });
  const cl = el("button", { type: "button", "class": "btn primary", text: "Schliessen", style: "margin:8px 12px" });
  cl.addEventListener("click", closeKK);
  const bar = el(
    "div",
    {
      style:
        "display:flex;justify-content:flex-end;padding-top:env(safe-area-inset-top,0px);" +
        "background:var(--bg);border-bottom:1px solid var(--line)"
    },
    [cl]
  );
  const ov = el(
    "div",
    {
      id: "kk",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Kalkulator",
      style: "position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;background:var(--bg)"
    },
    [bar, fr]
  );
  window.addEventListener("message", kkMsg);
  document.body.appendChild(ov);
  fr.srcdoc = html;
}

function openZugriffe() {
  /* Betreiber-Zugriffe: Admin sieht die Zugriffe auf die eigene Firma, der Inhaber sieht alle (Protokoll aus
     «Inhaber_SQL_1_Protokoll») */
  const ex = $("zugr");
  if (ex) ex.remove();
  const owner = isOwner(),
    msg = el("div", { "class": "status", role: "status" }),
    list = el("div", { "class": "slist", role: "list" });
  let close = el("button", { type: "button", "class": "btn", text: "Schliessen" }),
    sel = null;
  const intro = owner
    ? "Hier siehst du, wann du mit «Inhaber: Firma wechseln» in welcher Firma warst. Jede Firma sieht nur " +
      "ihre eigenen Zugriffe, ohne deine E-Mail-Adresse."
    : "Der Betreiber der App (Bader Design) kann zu Support-Zwecken in deine Firma wechseln. Jeder Zugriff " +
      "wird hier aufgeschrieben. Nur Admin und Büro sehen diese Liste.";
  const kids = [el("h2", { text: owner ? "Meine Zugriffe" : "Betreiber-Zugriffe" }), el("p", { text: intro })];
  if (owner) {
    sel = el("select", { "aria-label": "Firma" }, [el("option", { value: "", text: "Alle Firmen" })]);
    kids.push(el("label", {}, [el("span", { "class": "lbl", text: "Firma" }), sel]));
  }
  kids.push(msg, list, el("div", { "class": "actions" }, [close]));
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "zugr",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": owner ? "Meine Zugriffe" : "Betreiber-Zugriffe"
    },
    [el("div", { "class": "sheet bil" }, kids)]
  );
  function shut() {
    ov.remove();
  }
  close.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.body.appendChild(ov);
  const fD = new Intl.DateTimeFormat("de-CH", {
      timeZone: "Europe/Zurich",
      day: "2-digit",
      month: "2-digit",
      year: "numeric"
    }),
    fT = new Intl.DateTimeFormat("de-CH", {
      timeZone: "Europe/Zurich",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    });
  function when(z) {
    const v = new Date(z.von),
      t = fD.format(v) + ", " + fT.format(v) + " bis ";
    if (!z.bis) return t + "noch offen";
    const b = new Date(z.bis),
      mins = Math.max(0, Math.round((b - v) / 60000));
    return (
      t +
      (fD.format(b) === fD.format(v) ? "" : fD.format(b) + ", ") +
      fT.format(b) +
      " Uhr · " +
      (mins >= 60 ? Math.floor(mins / 60) + " Std. " + (mins % 60) + " Min." : mins + " Min.")
    );
  }
  async function load() {
    msg.textContent = "Einen Moment …";
    msg.className = "status";
    if (!sb || !user || !navigator.onLine) {
      msg.textContent = "Dafür brauchst du Internet.";
      msg.className = "status bad";
      return;
    }
    try {
      const r = owner
        ? await sb.rpc("inhaber_zugriff_liste", { p_firma: sel.value || null })
        : await sb.rpc("firma_zugriffe");
      if (r.error) {
        msg.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message))
          ? "Das Zugriffs-Protokoll ist in Supabase noch nicht eingerichtet (SQL «Inhaber_SQL_1_Protokoll» fehlt)."
          : sharedMsg(r.error);
        msg.className = "status bad";
        return;
      }
      msg.textContent = "";
      list.textContent = "";
      const rows = r.data || [];
      if (!rows.length) {
        msg.textContent = owner ? "Noch keine Zugriffe aufgeschrieben." : "Es gab noch keinen Zugriff des Betreibers.";
        return;
      }
      rows.forEach(function (z) {
        const t = el("div", { "class": "t" });
        if (owner) t.appendChild(el("b", { text: z.firma }));
        t.appendChild(el("small", { text: when(z) }));
        list.appendChild(el("div", { "class": "srow stack", role: "listitem" }, [t]));
      });
    } catch (e) {
      msg.textContent = "Konnte nicht geladen werden.";
      msg.className = "status bad";
    }
  }
  if (owner) {
    sel.addEventListener("change", load);
    sb.rpc("inhaber_firmen")
      .then(function (r) {
        (r.data || []).forEach(function (f) {
          sel.appendChild(el("option", { value: f.name, text: f.name }));
        });
      })
      .catch(function (e) {
        logFehler("12_kalkulatoren sel change", e);
      });
  }
  load();
}
function openAbos() {
  const ex = $("abos");
  if (ex) ex.remove();
  const msg = el("div", { "class": "status", role: "status" }),
    list = el("div", { "class": "slist", role: "list" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Inhaber: Abos" }),
    el("p", {
      text:
        "Neue Firmen starten mit 14 Tagen Testphase. Gratis-Firmen sind unten markiert; ändern mit «Gratis» " +
        "oder «Gratis aus». Dein eigenes Konto bleibt immer gratis."
    }),
    msg,
    list,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "abos", role: "dialog", "aria-modal": "true", "aria-label": "Abos" },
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
  function lab(f) {
    const b = f.abo_bis ? dmy(new Date(f.abo_bis + "T00:00:00")) : "";
    return f.status === "gratis"
      ? "Gratis"
      : f.status === "probe"
        ? "Testphase bis " + b
        : f.status === "aktiv"
          ? b
            ? "Bezahlt bis " + b
            : "Aktiv, ohne Ende"
          : "ABGELAUFEN am " + b;
  }
  async function set(f, gratis, bis, probe) {
    const r = await sb.rpc("inhaber_abo_setzen", { p_firma: f.name, p_gratis: gratis, p_bis: bis, p_probe: probe });
    if (r.error) {
      msg.textContent = sharedMsg(r.error);
      msg.className = "status bad";
      return;
    }
    load();
  }
  async function load() {
    msg.textContent = "Einen Moment …";
    msg.className = "status";
    try {
      const r = await sb.rpc("inhaber_abo_liste");
      if (r.error) {
        msg.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message))
          ? "Die Abo-Funktion ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
          : sharedMsg(r.error);
        msg.className = "status bad";
        return;
      }
      msg.textContent = "";
      list.textContent = "";
      (r.data || []).forEach(function (f) {
        const t = el("div", { "class": "t" });
        t.appendChild(el("b", { text: f.name }));
        t.appendChild(el("small", { text: lab(f) + " · " + f.mitarbeiter + " Mitarbeiter" }));
        const plus = el("button", { type: "button", "class": "btn", text: "+1 Monat" }),
          gr = el("button", { type: "button", "class": "btn", text: f.gratis ? "Gratis aus" : "Gratis" });
        const dl = el("button", { type: "button", "class": "btn", text: "Firma löschen" });
        [plus, gr, dl].forEach(function (b) {
          b.style.cssText = "min-height:0;height:2.2em";
        });
        dl.addEventListener("click", async function () {
          if (
            !confirm(
              "Firma «" +
                f.name +
                "» mit allen Baustellen, Rapporten, Regie-Rapporten, Ausmassen, Dateien und " +
                "Mitarbeiter-Zuordnungen LÖSCHEN? Das kann nicht rückgängig gemacht werden. Die " +
                "Wochenrapporte der Leute bleiben auf deren Geräten."
            )
          )
            return;
          const t2 = prompt("Zur Bestätigung den Firmennamen eintippen:");
          if (t2 === null) return;
          if (String(t2).trim().toLowerCase() !== f.name.toLowerCase()) {
            msg.textContent = "Name stimmt nicht. Nichts gelöscht.";
            msg.className = "status bad";
            return;
          }
          let fp = await sb.rpc("speicher_firma_pfade", { p_firma: f.name }),
            fnames = [];
          if (fp.error) {
            if (!/schema cache|does not exist|could not find/i.test(String(fp.error.message || ""))) {
              msg.textContent = sharedMsg(fp.error);
              msg.className = "status bad";
              return;
            }
          } else
            fnames = (fp.data || [])
              .map(function (x) {
                return x.name;
              })
              .filter(Boolean);
          const rr = await sb.rpc("inhaber_firma_loeschen", { p_firma: f.name });
          if (rr.error) {
            msg.textContent = /eigene firma/i.test(String(rr.error.message))
              ? "Die eigene Firma kann nicht gelöscht werden."
              : /schema cache|does not exist|could not find/i.test(String(rr.error.message))
                ? "Die Lösch-Funktion ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
                : sharedMsg(rr.error);
            msg.className = "status bad";
            return;
          }
          for (let fi = 0; fi < fnames.length; fi += 50) {
            try {
              await sb.storage.from(SPB).remove(fnames.slice(fi, fi + 50));
            } catch (e) {
              logFehler("12_kalkulatoren dl click", e);
            }
          }
          toast("Firma «" + f.name + "» gelöscht.");
          load();
        });
        plus.addEventListener("click", function () {
          const base =
            f.abo_bis && new Date(f.abo_bis + "T00:00:00") > new Date()
              ? new Date(f.abo_bis + "T00:00:00")
              : new Date();
          base.setMonth(base.getMonth() + 1);
          set(f, false, key(base), false);
        });
        gr.addEventListener("click", function () {
          if (f.gratis) set(f, false, key(addDays(new Date(), 14)), true);
          else set(f, true, null, false);
        });
        list.appendChild(
          el("div", { "class": "srow stack", role: "listitem" }, [t, el("div", { "class": "acts" }, [plus, gr, dl])])
        );
      });
    } catch (e) {
      msg.textContent = sharedMsg(e);
      msg.className = "status bad";
    }
  }
  load();
}
