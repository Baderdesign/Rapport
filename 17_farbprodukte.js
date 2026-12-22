"use strict";
/* Wochenrapport / Bader Design: Teil 17_farbprodukte (Ladereihenfolge siehe index.html) */

/* Eigene Farbprodukte der Firma für den Farbverbrauch-Rechner (SQL «13_Farben_SQL_1_Produkte»).
 * Admin und Büro tragen Produkte ein: Hersteller, Ergiebigkeit, Verbrauch beim Spritzen, Gebinde, Merkblatt (PDF).
 * Alle in der Firma wählen sie im Rechner; die Werte füllen sich aus und bleiben änderbar.
 * Anschluss: openFV (11_dateien_speicher.js) ruft fpRechner auf. */

var FP = { liste: null, fehlt: false }; /* zuletzt geladene Produkte; fehlt = SQL 13 ist noch nicht ausgeführt */
var FP_MAX_PDF = 10 * 1024 * 1024; /* wie bei allen Dateien im Speicher */

function fpVerwalter() {
  return isStaff();
}
function fpName(p) {
  return (p.hersteller ? p.hersteller + " · " : "") + p.produkt;
}
/* «2,5 l und 12,5 l» */
function fpGebindeText(arr, einheit) {
  /* Schutz: gebinde_l ist in der Datenbank eine Zahlenliste, alles andere gilt als leer */
  const t = (Array.isArray(arr) ? arr : []).map(function (g) {
    return fvNf(+g, 2) + " " + einheit;
  });
  return t.length > 1 ? t.slice(0, -1).join(", ") + " und " + t[t.length - 1] : t.join("");
}
function fpZeile(p) {
  return [
    p.ergiebigkeit ? fvNf(+p.ergiebigkeit, 2) + " m²/l" : "",
    p.verbrauch_g ? fvNf(+p.verbrauch_g, 0) + " g/m²" : "",
    (p.gebinde_l || []).length ? fpGebindeText(p.gebinde_l, "l").replace(" und ", ", ") : "",
    p.pdf_pfad ? "PDF" : "ohne PDF"
  ]
    .filter(Boolean)
    .join(" · ");
}

/* Produkte der Firma laden; ohne SQL 13 oder ohne Anmeldung eine leere Liste */
async function fpLaden() {
  if (!sb || !user || !memberGet()) return [];
  try {
    const r = await sb.rpc("farbprodukt_liste");
    if (r.error) {
      FP.fehlt = rpcFehlt(r.error);
      if (!FP.fehlt) logFehler("17_farbprodukte fpLaden", r.error);
      return FP.liste || [];
    }
    FP.fehlt = false;
    FP.liste = Array.isArray(r.data) ? r.data : [];
  } catch (e) {
    logFehler("17_farbprodukte fpLaden", e);
  }
  return FP.liste || [];
}

/* ---------- Im Farbverbrauch-Rechner ---------- */
function fpRechner(ctx, form, actions) {
  ctx.gbStd = ctx.GB.slice();
  ctx.gkStd = ctx.GK.slice();
  const sv = lsJson(ctx.KEY) || {};
  ctx.st.pid = typeof sv.pid === "string" ? sv.pid : "";
  ctx.st.eigen = sv.eigen && typeof sv.eigen === "object" ? sv.eigen : null;
  ctx.fpSel = el("select", { "aria-label": "Produkt" }, [el("option", { value: "", text: "Eigene Werte" })]);
  ctx.fpInfo = el("div", { "class": "hint", hidden: "" });
  ctx.fpBox = el("div", { hidden: "" }, [el("div", { "class": "fl", text: "Produkt" }), ctx.fpSel, ctx.fpInfo]);
  form.insertBefore(ctx.fpBox, form.firstChild);
  ctx.fpSel.addEventListener("change", function () {
    fpWahl(ctx, ctx.fpSel.value);
  });
  if (fpVerwalter()) {
    const b = el("button", { type: "button", "class": "btn", text: "Produkte verwalten" });
    b.addEventListener("click", function () {
      openFarbprodukte(function () {
        fpFuellen(ctx);
      });
    });
    actions.insertBefore(b, actions.firstChild);
  }
  fpFuellen(ctx);
}

async function fpFuellen(ctx) {
  const liste = await fpLaden();
  ctx.fpSel.textContent = "";
  ctx.fpSel.appendChild(el("option", { value: "", text: "Eigene Werte" }));
  liste.forEach(function (p) {
    ctx.fpSel.appendChild(el("option", { value: p.id, text: fpName(p) }));
  });
  ctx.fpBox.hidden = !liste.length;
  const da = liste.some(function (p) {
    return p.id === ctx.st.pid;
  });
  ctx.fpSel.value = da ? ctx.st.pid : "";
  fpWahl(ctx, ctx.fpSel.value);
}

function fpWahl(ctx, id) {
  const p =
    (FP.liste || []).find(function (x) {
      return x.id === id;
    }) || null;
  if (p && !ctx.st.pid) ctx.st.eigen = { er: ctx.st.er, gm: ctx.st.gm, gb: ctx.st.gb.slice(), gk: ctx.st.gk.slice() };
  ctx.st.pid = p ? p.id : "";
  fpAnwenden(ctx, p);
  fvSave(ctx);
  fvChips(ctx);
  fvDraw(ctx);
  fpZeigeInfo(ctx, p);
}

/* Werte des Produkts in den Rechner übernehmen, oder die eigenen Werte zurückholen */
function fpAnwenden(ctx, p) {
  const zahlen = function (a) {
    return (a || []).map(Number).filter(function (x) {
      return x > 0;
    });
  };
  if (p) {
    if (+p.ergiebigkeit > 0) ctx.st.er = fvNf(+p.ergiebigkeit, 2);
    if (+p.verbrauch_g > 0) ctx.st.gm = fvNf(+p.verbrauch_g, 0);
    const gl = zahlen(p.gebinde_l),
      gk = zahlen(p.gebinde_kg);
    ctx.GB = gl.length ? gl : ctx.gbStd.slice();
    ctx.GK = gk.length ? gk : ctx.gkStd.slice();
    if (gl.length) ctx.st.gb = gl.slice();
    if (gk.length) ctx.st.gk = gk.slice();
    return;
  }
  ctx.GB = ctx.gbStd.slice();
  ctx.GK = ctx.gkStd.slice();
  const e = ctx.st.eigen;
  if (e) {
    ctx.st.er = String(e.er || ctx.st.er);
    ctx.st.gm = String(e.gm || ctx.st.gm);
    if (Array.isArray(e.gb)) ctx.st.gb = e.gb.filter((g) => ctx.GB.indexOf(g) >= 0);
    if (Array.isArray(e.gk)) ctx.st.gk = e.gk.filter((g) => ctx.GK.indexOf(g) >= 0);
  }
  ctx.st.gb = ctx.st.gb.filter((g) => ctx.GB.indexOf(g) >= 0);
  ctx.st.gk = ctx.st.gk.filter((g) => ctx.GK.indexOf(g) >= 0);
  ctx.st.eigen = null;
}

function fpZeigeInfo(ctx, p) {
  ctx.fpInfo.textContent = "";
  ctx.fpInfo.hidden = !p;
  if (!p) return;
  const teile = [];
  if (+p.ergiebigkeit > 0) teile.push("Ergiebigkeit " + fvNf(+p.ergiebigkeit, 2) + " m²/l");
  if (+p.verbrauch_g > 0) teile.push("Spritzen " + fvNf(+p.verbrauch_g, 0) + " g/m²");
  if ((p.gebinde_l || []).length) teile.push("Gebinde " + fpGebindeText(p.gebinde_l, "l"));
  ctx.fpInfo.appendChild(el("div", { text: teile.join(" · ") || "Keine Werte hinterlegt." }));
  if (p.bemerkung) ctx.fpInfo.appendChild(el("div", { text: p.bemerkung }));
  if (p.pdf_pfad) {
    const b = el("button", { type: "button", "class": "btn", text: "Merkblatt (PDF) ansehen" });
    b.addEventListener("click", function () {
      fpPdfZeigen(p);
    });
    ctx.fpInfo.appendChild(b);
  }
}

async function fpPdfZeigen(p) {
  toast("Merkblatt wird geladen …");
  let d;
  try {
    d = await spDownload(p.pdf_pfad);
  } catch (e) {
    d = { error: e };
  }
  if (d.error) {
    logFehler("17_farbprodukte fpPdfZeigen", d.error);
    toast("Merkblatt nicht lesbar: " + sharedMsg(d.error));
    return;
  }
  const fn = p.pdf_name || fpName(p).replace(/[^\wäöüÄÖÜ .-]+/g, "_") + ".pdf";
  let f = null;
  try {
    f = new File([d.blob], fn, { type: "application/pdf" });
  } catch (e) {
    logFehler("17_farbprodukte fpPdfZeigen", e);
  }
  const ohneDoc = {
    output: function () {
      return "";
    }
  };
  showFallback(d.blob, ohneDoc, fn, f, "Merkblatt");
}

/* ---------- Werte aus dem Text eines Merkblatts (reine Textsuche) ---------- */
function fpPdfWerte(text) {
  const t = String(text || "")
    .replace(/\s+/g, " ")
    .replace(/m\s*[²2](?!\d)/g, "m²");
  const Z = "(\\d+(?:[.,]\\d+)?)",
    BIS = "(?:\\s*(?:[-–]|bis)\\s*" + Z + ")?",
    PRO = "\\s*(?:/|pro|je)\\s*";
  const num = function (s) {
    return parseFloat(String(s).replace(",", "."));
  };
  const spanne = function (m) {
    const a = num(m[1]),
      b = m[2] ? num(m[2]) : a;
    return [Math.min(a, b), Math.max(a, b)];
  };
  const out = { erg: null, gm: null, gebinde: [] };
  let m = new RegExp(Z + BIS + "\\s*m²" + PRO + "(?:liter|ltr|l)\\b", "i").exec(t);
  if (m) out.erg = spanne(m);
  else {
    m = new RegExp(Z + BIS + "\\s*(ml|l)" + PRO + "m²", "i").exec(t);
    if (m) {
      const f = m[3].toLowerCase() === "ml" ? 1 : 1000,
        s = spanne(m);
      out.erg = [Math.round(100000 / (s[1] * f)) / 100, Math.round(100000 / (s[0] * f)) / 100];
    }
  }
  if (out.erg && (out.erg[0] < 0.5 || out.erg[1] > 50)) out.erg = null;
  m = new RegExp(Z + BIS + "\\s*g" + PRO + "m²", "i").exec(t);
  if (m) out.gm = spanne(m);
  if (out.gm && (out.gm[0] < 10 || out.gm[1] > 3000)) out.gm = null;
  const k = /gebinde|lieferform|packungsgr|verpackung/i.exec(t);
  if (k) {
    const s = t.slice(k.index, k.index + 160);
    for (const g of s.matchAll(/(\d+(?:[.,]\d+)?)\s*(?:liter|ltr|l)\b/gi)) {
      const v = num(g[1]);
      if (v >= 0.1 && v <= 1000 && out.gebinde.indexOf(v) < 0) out.gebinde.push(v);
    }
    out.gebinde.sort((a, b) => a - b).splice(10);
  }
  return out;
}

/* Text eines PDFs lesen (höchstens 8 Seiten); bei einem eingescannten PDF bleibt er leer */
async function fpPdfText(file) {
  await expLoad(PDFJS_URL, function () {
    return window.pdfjsLib;
  });
  window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
  const pdf = await window.pdfjsLib.getDocument({ data: await file.arrayBuffer(), isEvalSupported: false }).promise;
  let text = "";
  for (let i = 1; i <= Math.min(pdf.numPages, 8); i++) {
    const tc = await (await pdf.getPage(i)).getTextContent();
    text +=
      tc.items
        .map(function (x) {
          return x.str;
        })
        .join(" ") + "\n";
  }
  return text;
}

/* ---------- Produkte verwalten (Admin und Büro) ---------- */
function closeFarbprodukte() {
  const o = $("fprod");
  if (o) o.remove();
}
function openFarbprodukte(fertig) {
  closeFarbprodukte();
  const ctx = { fertig: fertig || null };
  ctx.msg = el("div", { "class": "status", role: "status" });
  ctx.body = el("div", {});
  const cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  cl.addEventListener("click", function () {
    fpSchliessen(ctx);
  });
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Farbprodukte der Firma" }),
    el("p", { text: "Alle in der Firma wählen diese Produkte im Farbverbrauch-Rechner." }),
    ctx.body,
    ctx.msg,
    el("div", { "class": "actions" }, [cl])
  ]);
  ctx.ov = el(
    "div",
    { "class": "overlay sites", id: "fprod", role: "dialog", "aria-modal": "true", "aria-label": "Farbprodukte" },
    [sheet]
  );
  ctx.ov.addEventListener("click", function (ev) {
    if (ev.target === ctx.ov) fpSchliessen(ctx);
  });
  document.body.appendChild(ctx.ov);
  fpListe(ctx);
}
function fpSchliessen(ctx) {
  closeFarbprodukte();
  if (ctx.fertig) ctx.fertig();
}
function fpSay(ctx, t, c) {
  ctx.msg.textContent = t || "";
  ctx.msg.className = "status" + (c ? " " + c : "");
}

async function fpListe(ctx) {
  ctx.body.textContent = "";
  ctx.body.appendChild(el("div", { "class": "status", text: "Wird geladen …" }));
  const liste = await fpLaden();
  ctx.body.textContent = "";
  if (FP.fehlt) {
    fpSay(ctx, "In Supabase fehlt noch das SQL «13_Farben_SQL_1_Produkte».", "bad");
    return;
  }
  const list = el("div", { "class": "slist", role: "list" });
  if (!liste.length)
    list.appendChild(el("div", { "class": "status", role: "listitem", text: "Noch keine Produkte eingetragen." }));
  liste.forEach(function (p) {
    const b = el("button", { type: "button", text: "Ändern", "aria-label": fpName(p) + " ändern" });
    b.addEventListener("click", function () {
      fpFormular(ctx, p);
    });
    const t = el("div", { "class": "t" }, [el("b", { text: fpName(p) }), el("small", { text: fpZeile(p) })]);
    list.appendChild(el("div", { "class": "srow", role: "listitem" }, [t, b]));
  });
  const neu = el("button", { type: "button", "class": "btn primary", text: "+ Neues Produkt" });
  neu.addEventListener("click", function () {
    fpFormular(ctx, null);
  });
  ctx.body.appendChild(list);
  ctx.body.appendChild(el("div", { "class": "actions" }, [neu]));
}

function fpFeld(label, wert, opt) {
  const i = el("input", Object.assign({ type: "text", autocomplete: "off", "aria-label": label }, opt || {}));
  i.value = wert == null ? "" : String(wert);
  /* Einheiten in Klammern nicht in Grossbuchstaben (sonst «M²/L») */
  const k = label.indexOf(" ("),
    teile = k < 0 ? [document.createTextNode(label)] : [document.createTextNode(label.slice(0, k + 1))];
  if (k >= 0) teile.push(el("span", { style: "text-transform:none;letter-spacing:0", text: label.slice(k + 1) }));
  return { label: el("label", { "class": "lbl" }, teile), input: i };
}

function fpFormular(ctx, p) {
  fpSay(ctx, "");
  const f = { p: p, datei: null, pdfWeg: false };
  f.her = fpFeld("Hersteller", p ? p.hersteller : "", { placeholder: "z. B. Kabe" });
  f.pro = fpFeld("Produkt", p ? p.produkt : "", { placeholder: "z. B. Meta Eco Color" });
  f.erg = fpFeld("Ergiebigkeit pro Anstrich (m²/l)", p && p.ergiebigkeit ? fvNf(+p.ergiebigkeit, 2) : "", {
    inputmode: "decimal",
    placeholder: "z. B. 7"
  });
  f.gm = fpFeld("Spritzen: Verbrauch (g/m², freiwillig)", p && p.verbrauch_g ? fvNf(+p.verbrauch_g, 0) : "", {
    inputmode: "decimal",
    placeholder: "z. B. 95"
  });
  const gb = p && (p.gebinde_l || []).length ? p.gebinde_l.map((g) => fvNf(+g, 2)).join("; ") : "";
  f.gb = fpFeld("Gebinde (l)", gb, { inputmode: "decimal", placeholder: "z. B. 2,5; 12,5" });
  f.bem = fpFeld("Bemerkung", p ? p.bemerkung : "", { placeholder: "z. B. saugenden Untergrund grundieren" });
  f.pdfInfo = el("div", { "class": "hint", text: p && p.pdf_pfad ? "Merkblatt: " + (p.pdf_name || "PDF") : "" });
  f.vorschlag = el("div", { "class": "status", hidden: "" });
  const pdfIn = el("input", { type: "file", accept: "application/pdf,.pdf", hidden: "", "aria-label": "Merkblatt" });
  const pdfBtn = el("button", { type: "button", "class": "btn", text: "PDF wählen" });
  pdfBtn.addEventListener("click", function () {
    pdfIn.click();
  });
  pdfIn.addEventListener("change", function () {
    if (pdfIn.files && pdfIn.files[0]) fpPdfGewaehlt(ctx, f, pdfIn.files[0]);
    pdfIn.value = "";
  });
  ctx.body.textContent = "";
  const kids = [f.her, f.pro].flatMap((x) => [x.label, x.input]);
  kids.push(el("label", { "class": "lbl", text: "Merkblatt (PDF)" }), pdfBtn, pdfIn, f.pdfInfo);
  if (p && p.pdf_pfad) kids.push(fpPdfWegKnopf(f));
  kids.push(f.vorschlag);
  [f.erg, f.gm, f.gb, f.bem].forEach((x) => kids.push(x.label, x.input));
  ctx.body.appendChild(el("div", { "class": "editbox" }, kids));
  ctx.body.appendChild(fpFormKnoepfe(ctx, f));
  f.pro.input.focus();
}

function fpPdfWegKnopf(f) {
  const b = el("button", { type: "button", "class": "btn", text: "Merkblatt entfernen" });
  b.addEventListener("click", function () {
    f.pdfWeg = true;
    f.datei = null;
    f.pdfInfo.textContent = "Merkblatt wird beim Speichern entfernt.";
    b.hidden = true;
  });
  return b;
}

function fpFormKnoepfe(ctx, f) {
  const sp = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
    ab = el("button", { type: "button", "class": "btn", text: "Abbrechen" }),
    row = el("div", { "class": "actions" }, [sp, ab]);
  sp.addEventListener("click", function () {
    fpSpeichern(ctx, f, sp);
  });
  ab.addEventListener("click", function () {
    fpSay(ctx, "");
    fpListe(ctx);
  });
  if (f.p) {
    const lo = el("button", { type: "button", "class": "btn", text: "Löschen" });
    lo.addEventListener("click", function () {
      fpLoeschen(ctx, f.p);
    });
    row.appendChild(lo);
  }
  return row;
}

/* PDF gewählt: Grösse prüfen, Text lesen, gefundene Werte zum Übernehmen anbieten */
async function fpPdfGewaehlt(ctx, f, datei) {
  if (datei.size > FP_MAX_PDF) {
    fpSay(ctx, "Das PDF ist grösser als 10 MB. Bitte eine kleinere Datei wählen.", "bad");
    return;
  }
  f.datei = datei;
  f.pdfWeg = false;
  f.pdfInfo.textContent = "Merkblatt: " + datei.name + " (wird beim Speichern hochgeladen)";
  f.vorschlag.hidden = false;
  f.vorschlag.className = "status";
  f.vorschlag.textContent = "PDF wird gelesen …";
  let w = null;
  try {
    w = fpPdfWerte(await fpPdfText(datei));
  } catch (e) {
    logFehler("17_farbprodukte fpPdfGewaehlt", e);
  }
  fpVorschlag(f, w);
}

function fpVorschlag(f, w) {
  f.vorschlag.textContent = "";
  if (!w || (!w.erg && !w.gm && !w.gebinde.length)) {
    f.vorschlag.textContent = "Im PDF keine Angaben gefunden. Bitte die Werte von Hand eintragen.";
    return;
  }
  const spanne = (s, d) => fvNf(s[0], d) + (s[1] !== s[0] ? "–" + fvNf(s[1], d) : "");
  const teile = [];
  if (w.erg) teile.push("Ergiebigkeit " + spanne(w.erg, 2) + " m²/l");
  if (w.gm) teile.push("Verbrauch " + spanne(w.gm, 0) + " g/m²");
  if (w.gebinde.length) teile.push("Gebinde " + fpGebindeText(w.gebinde, "l"));
  f.vorschlag.className = "status ok";
  f.vorschlag.appendChild(el("div", { text: "Im PDF gefunden: " + teile.join(", ") }));
  const b = el("button", { type: "button", "class": "btn", text: "Übernehmen" });
  b.addEventListener("click", function () {
    if (w.erg) f.erg.input.value = fvNf(w.erg[0], 2); /* untere Grenze: lieber etwas mehr Farbe */
    if (w.gm) f.gm.input.value = fvNf(w.gm[1], 0); /* obere Grenze, aus demselben Grund */
    if (w.gebinde.length) f.gb.input.value = w.gebinde.map((g) => fvNf(g, 2)).join("; ");
    b.hidden = true;
  });
  f.vorschlag.appendChild(b);
}

function fpZahl(v) {
  const s = String(v == null ? "" : v).trim();
  if (!s) return null;
  const x = parseFloat(s.replace(",", "."));
  return isFinite(x) ? x : NaN;
}
function fpGebinde(s) {
  return (String(s || "").match(/\d+(?:[.,]\d+)?/g) || []).map((x) => parseFloat(x.replace(",", ".")));
}

/* Speichern: zuerst ein neues Merkblatt hochladen, dann das Produkt; alte Datei danach entfernen */
async function fpSpeichern(ctx, f, knopf) {
  const erg = fpZahl(f.erg.input.value),
    gm = fpZahl(f.gm.input.value);
  if (!f.pro.input.value.trim()) return fpSay(ctx, "Bitte den Produktnamen eintragen.", "bad");
  if (Number.isNaN(erg) || Number.isNaN(gm)) return fpSay(ctx, "Ergiebigkeit und Verbrauch als Zahl eintragen.", "bad");
  knopf.disabled = true;
  fpSay(ctx, "Speichert …");
  try {
    const alt = f.p ? f.p.pdf_pfad || null : null;
    let pfad = f.pdfWeg ? null : alt,
      name = f.pdfWeg ? null : f.p ? f.p.pdf_name : null;
    if (f.datei) {
      const u = await spUpload(f.datei, "pdf", "application/pdf");
      if (u.legacy) return fpSay(ctx, "In Supabase fehlt noch das Speicher-SQL für Dateien.", "bad");
      if (u.error) return fpSay(ctx, "Merkblatt nicht hochgeladen: " + sharedMsg(u.error), "bad");
      pfad = u.path;
      name = f.datei.name.slice(0, 120);
    }
    const r = await sb.rpc("farbprodukt_speichern", {
      p: {
        id: f.p ? f.p.id : null,
        hersteller: f.her.input.value.trim(),
        produkt: f.pro.input.value.trim(),
        ergiebigkeit: erg,
        verbrauch_g: gm,
        gebinde_l: fpGebinde(f.gb.input.value),
        bemerkung: f.bem.input.value.trim(),
        pdf_pfad: pfad,
        pdf_name: name
      }
    });
    if (r.error) {
      if (f.datei && pfad) await spRemove(pfad);
      return fpSay(ctx, "Nicht gespeichert: " + sharedMsg(r.error), "bad");
    }
    if (alt && alt !== pfad) await spRemove(alt);
    await fpListe(ctx);
    fpSay(ctx, "Gespeichert.", "ok");
  } catch (e) {
    logFehler("17_farbprodukte fpSpeichern", e);
    fpSay(ctx, "Nicht gespeichert: " + sharedMsg(e), "bad");
  } finally {
    knopf.disabled = false;
  }
}

async function fpLoeschen(ctx, p) {
  if (!confirm("Produkt «" + fpName(p) + "» löschen? Im Rechner steht es danach nicht mehr zur Wahl.")) return;
  try {
    const r = await sb.rpc("farbprodukt_loeschen", { p_id: p.id });
    if (r.error) return fpSay(ctx, "Nicht gelöscht: " + sharedMsg(r.error), "bad");
    if (typeof r.data === "string" && r.data) await spRemove(r.data);
    await fpListe(ctx);
    fpSay(ctx, "Gelöscht.", "ok");
  } catch (e) {
    logFehler("17_farbprodukte fpLoeschen", e);
    fpSay(ctx, "Nicht gelöscht: " + sharedMsg(e), "bad");
  }
}
