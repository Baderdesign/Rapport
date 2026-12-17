"use strict";
/* Wochenrapport / Bader Design: Teil 05_verwaltung (Ladereihenfolge siehe index.html) */
/* ---------- Baustellen: Vorschläge in den Feldern ---------- */
function fold(v) {
  v = String(v == null ? "" : v).toLowerCase();
  try {
    v = v.normalize("NFD").replace(/[̀-ͯ]/g, "");
  } catch (e) {
    logFehler("05_verwaltung fold", e);
  }
  return v;
}
function mins(v) {
  v = String(v == null ? "" : v).replace(/[^\d]/g, "");
  return v ? String(Math.min(999, parseInt(v, 10))) : "";
}
function travelTxt(x) {
  return x.h || x.z ? "Fahrt hin " + (x.h || "0") + " · zurück " + (x.z || "0") + " Min." : "";
}
function sitesFind(q, limit) {
  const all = sitesList(),
    t = fold(q).split(/\s+/).filter(Boolean);
  if (!t.length) return all.slice(0, limit);
  const out = all.filter(function (x) {
    const h = fold(x.nr + " " + x.n + " " + x.n2);
    return t.every(function (w) {
      return h.indexOf(w) >= 0;
    });
  });
  out.sort(function (a, b) {
    return (String(a.nr).indexOf(t[0]) === 0 ? 0 : 1) - (String(b.nr).indexOf(t[0]) === 0 ? 0 : 1);
  });
  return out.slice(0, limit);
}
/* Such-Liste als kleines Fenster (ca. 7 Zeilen), das beim Tippen über der Tastatur bleibt */
function fitBox(inp, box) {
  const sh = inp.closest ? inp.closest(".sheet") : null;
  if (box.hidden) {
    box._f = 0;
    if (sh) sh.style.paddingBottom = "";
    return;
  }
  if (box._f) return;
  box._f = 1;
  if (sh) sh.style.paddingBottom = "360px";
  setTimeout(function () {
    try {
      inp.scrollIntoView({ block: "start" });
    } catch (e) {
      /* nur Bedienkomfort: ohne weiter */
    }
  }, 80);
}
/* kleine Pfeile oben/unten für die Maus (nur am Laptop) */
function updArrows(box) {
  const u = box.querySelector(".wa.up"),
    d = box.querySelector(".wa.dn");
  if (!u || !d) return;
  u.style.visibility = box.scrollTop > 2 ? "visible" : "hidden";
  d.style.visibility = box.scrollTop + box.clientHeight < box.scrollHeight - 2 ? "visible" : "hidden";
}
function arrows(box) {
  if (!window.matchMedia || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  function mk(cls, txt, label, dir) {
    let b = el("button", { type: "button", "class": "wa " + cls, "aria-label": label, tabindex: "-1", text: txt }),
      t = null;
    function step() {
      box.scrollBy(0, dir * 44);
    }
    b.addEventListener("mousedown", function (e) {
      e.preventDefault();
      step();
      clearInterval(t);
      t = setInterval(step, 120);
    });
    ["mouseup", "mouseleave"].forEach(function (n) {
      b.addEventListener(n, function () {
        clearInterval(t);
      });
    });
    return b;
  }
  box.insertBefore(mk("up", "▲", "Nach oben", -1), box.firstChild);
  box.appendChild(mk("dn", "▼", "Nach unten", 1));
  if (!box._wa) {
    box._wa = 1;
    box.addEventListener("scroll", function () {
      updArrows(box);
    });
  }
  updArrows(box);
  setTimeout(function () {
    updArrows(box);
  }, 0);
}
var sug = el("div", { "class": "sug", id: "sug", role: "listbox", hidden: "" }),
  sugRow = null,
  sugTimer = null,
  sugInp = null;
document.body.appendChild(sug);
function hideSug() {
  sug.hidden = true;
  sugInp = null;
  document.body.style.paddingBottom = "";
}
function fitSug(inp) {
  const vv = window.visualViewport,
    avail = vv ? vv.height : window.innerHeight,
    r = inp.getBoundingClientRect(),
    top = 60;
  sug.style.maxHeight = Math.max(150, Math.min(330, avail - top - r.height - 16)) + "px";
  document.body.style.paddingBottom = "380px";
  if (Math.abs(r.top - top) > 8) window.scrollBy(0, r.top - top);
}
if (window.visualViewport)
  window.visualViewport.addEventListener("resize", function () {
    if (!sug.hidden && sugInp) fitSug(sugInp);
  });
function showSug(inp) {
  const q = inp.value;
  const list = sitesFind(q, 40);
  if (!list.length) {
    hideSug();
    return;
  }
  sug.textContent = "";
  list.forEach(function (x) {
    const b = el("button", { type: "button", "class": "sug-i", role: "option", "data-nr": x.nr });
    b.appendChild(el("b", { text: x.nr }));
    b.appendChild(document.createTextNode(x.n));
    if (x.n2) b.appendChild(el("small", { text: x.n2 }));
    const tr = travelTxt(x);
    if (tr) b.appendChild(el("small", { text: tr }));
    sug.appendChild(b);
  });
  const vw = document.documentElement.clientWidth,
    r = inp.getBoundingClientRect(),
    w = Math.min(Math.max(r.width, 280), vw - 16);
  sug.style.width = w + "px";
  sug.style.left = Math.max(8, Math.min(r.left, vw - w - 8)) + window.pageXOffset + "px";
  sug.style.top = r.bottom + window.pageYOffset + 3 + "px";
  sugRow = inp.closest(".row");
  sug.hidden = false;
  sug.scrollTop = 0;
  sugInp = inp;
  fitSug(inp);
  arrows(sug);
}
function travelDay(d) {
  /* automatisch gesetzte Reisezeiten eines Tages: eine Baustelle = hin und zurück, mehrere = erste nur hin, letzte nur zurück, dazwischen keine */
  const rows = state.days[d] || [],
    idx = [];
  rows.forEach(function (e, i) {
    if (e.nr || e.obj) idx.push(i);
  });
  idx.forEach(function (i, p) {
    const e = rows[i];
    if (!e.ta) return;
    const x = siteByNr(e.nr);
    if (!x) return;
    const one = idx.length === 1,
      first = p === 0,
      last = p === idx.length - 1;
    e.hin = one || first ? x.h || "" : "";
    e.zur = one || last ? x.z || "" : "";
    const rw = document.querySelector('#days .row[data-d="' + d + '"][data-r="' + i + '"]');
    if (rw)
      ["hin", "zur"].forEach(function (k) {
        const inp = rw.querySelector('[data-k="' + k + '"]');
        if (inp) inp.value = e[k];
      });
  });
  recalc();
}
function fillRow(row, x, only2) {
  const e = state.days[+row.dataset.d][+row.dataset.r];
  if (only2) {
    /* Auswahl in der «2. Zeile»: nur diese Zeile wird gefüllt, Nummer und Objekt bleiben unberührt */
    e.obj2 = x.nr + " " + x.n;
    const i2 = row.querySelector('[data-k="obj2"]');
    if (i2) i2.value = e.obj2;
    recalc();
    persist();
    return;
  }
  e.nr = x.nr;
  e.obj = x.n; /* die «2. Zeile» bleibt für sich */
  if (e.ta || (!e.hin && !e.zur)) {
    e.ta = 1;
    e.hin = x.h || "";
    e.zur = x.z || "";
  } else e.ta = 0; /* Vorschlag für die Reise, nur wenn noch nichts von Hand eingetragen ist */
  travelDay(
    +row.dataset.d
  ); /* mehrere Baustellen am Tag: bei der ersten nur die Hinfahrt, bei der letzten nur die Rückfahrt */
  ["nr", "obj", "hin", "zur"].forEach(function (k) {
    const i = row.querySelector('[data-k="' + k + '"]');
    if (i) i.value = e[k];
  });
  recalc();
  persist();
}
sug.addEventListener("mousedown", function (ev) {
  ev.preventDefault();
});
sug.addEventListener("click", function (ev) {
  const b = ev.target.closest ? ev.target.closest(".sug-i") : null;
  if (!b || !sugRow) return;
  const o = siteByNr(b.getAttribute("data-nr")),
    row = sugRow,
    only2 = !!(sugInp && sugInp.dataset.k === "obj2");
  hideSug();
  if (!o) return;
  fillRow(row, o, only2);
  if (!only2) {
    const nx = row.querySelector('[data-k="von"]');
    if (nx) nx.focus();
  } else if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
});
function isSiteInput(i) {
  return i && i.dataset && (i.dataset.k === "nr" || i.dataset.k === "obj" || i.dataset.k === "obj2");
}
$("days").addEventListener("focusin", function (ev) {
  if (isSiteInput(ev.target)) showSug(ev.target);
  else hideSug();
});
$("days").addEventListener("input", function (ev) {
  if (isSiteInput(ev.target)) showSug(ev.target);
});
$("days").addEventListener("keydown", function (ev) {
  if (ev.key === "Enter" && isSiteInput(ev.target) && !sug.hidden) {
    if (ev.target.dataset.k === "obj2") {
      hideSug();
      return;
    }
    const f = sug.querySelector(".sug-i");
    if (f) {
      ev.preventDefault();
      f.click();
    }
  }
});
$("days").addEventListener("focusout", function (ev) {
  const i = ev.target,
    row = i.closest ? i.closest(".row") : null;
  if (!row || !isSiteInput(i)) return;
  clearTimeout(sugTimer);
  sugTimer = setTimeout(hideSug, 220);
  if (i.dataset.k === "nr" && i.value.trim()) {
    /* genaue Nummer getippt: Name automatisch einsetzen */
    const e = state.days[+row.dataset.d][+row.dataset.r],
      o = siteByNr(i.value.trim());
    if (o && !e.obj) fillRow(row, o);
  }
});
document.addEventListener("pointerdown", function (ev) {
  if (!sug.hidden && !sug.contains(ev.target) && !(ev.target.closest && ev.target.closest(".row"))) hideSug();
});
document.addEventListener("keydown", function (ev) {
  if (ev.key === "Escape") {
    hideSug();
    closeSites();
    closeMembers();
    closeBilanz();
    closeKunden();
    closeGleit();
    closeDateien();
    closeM2();
    closeRegieGen();
    closeMenu();
    closeReport();
    closeRapport();
    closeColors();
    closeRegie();
    closeJahr();
    closeKK();
    const uw = $("uebers");
    if (uw) uw.remove();
    const ow = $("owner");
    if (ow) ow.remove();
  }
});
window.addEventListener("resize", hideSug);

/* ---------- Baustellen verwalten ---------- */
var SEED = [
  ["26001", "Werkstatt", ""],
  ["26002", "Fuchs-Movessa?", "Lupfig · 1389/06"],
  ["26003", "Heneggstr.? 144", "2.06 Caskluci? · 1743/1"],
  ["26004", "Heinz Aeberhard, Moosmühle 1", "Abzugshaube, Alten? · 1024/4"],
  ["26005", "Hörfli?, Neudörfli, Harfen?", "1702/1 · alt 25157"],
  ["26006", "Lier, Wettswil", "Boden? Sanierung? 183? · 1689/1"],
  ["26007", "Zürichstr. 151, Affoltern a.A.", "Burkard · Nasszellen · 1734/1"],
  ["26008", "Brugg…weg? 53, Nigg", "1718/2"],
  ["26009", "Fam. Hofner, Kreuzstrasse 24, 5630 Muri", "Zimmer · 0654.03"],
  ["26010", "Freimannbau, Alpenstr. 1A, Rüschlikon", "1126/2 · alt 25121"],
  ["26011", "Thalwil Whg (Griechischer Name), Feldstr. 24", "2,5 Zwhg · 1382/02"],
  ["26012", "RS Sites, Königsfelden", "1472 · alt 25003 / 24326"],
  ["26013", "Garantie Türrahmen Stehlin, Wilgibelweg 15", "1747/1"],
  ["26014", "Alte Hedingerstrasse 59, 8910 Affoltern a.A.", "Leuthard · Fassade 1. Et. · 1749/1"],
  ["26015", "Stefa, Laubstenstr. 11", "1639/1"],
  ["26016", "Wiesengrundstr. 6, Schneebeli", "Ausbesserungen? · 1583/2"],
  ["26017", "Garantie Marti, Bonstetten", "1747/2"]
];
function closeSites() {
  const o = $("sites");
  if (o) {
    o.remove();
  }
  window.__sitesRedraw = null;
  renderSitesInfo();
}
function buildSitesPdf() {
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  const doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  const items = sitesList()
    .slice()
    .sort(function (a, b) {
      return String(a.nr).localeCompare(String(b.nr), undefined, { numeric: true });
    });
  let m = memberGet(),
    firma = (m && m.firma) || "",
    mx = 15,
    cw = [22, 118, 20, 20],
    top = 14,
    bottom = 280,
    y = 0,
    page = 1;
  const cx = [mx, mx + cw[0], mx + cw[0] + cw[1], mx + cw[0] + cw[1] + cw[2]],
    tw = cw[0] + cw[1] + cw[2] + cw[3];
  function head(first) {
    y = top;
    if (first) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.text("Baustellenliste" + (firma ? " " + firma : ""), mx, y + 5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(items.length + " Baustellen, Stand " + dmy(new Date()), mx, y + 10.5);
      y += 15;
    }
    doc.setFillColor(230, 230, 230);
    doc.setLineWidth(0.15);
    doc.rect(mx, y, tw, 7, "F");
    doc.rect(mx, y, tw, 7);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.text("Nr.", cx[0] + 2, y + 4.7);
    doc.text("Baustelle", cx[1] + 2, y + 4.7);
    doc.text("Hin", cx[2] + cw[2] / 2, y + 4.7, { align: "center" });
    doc.text("Zurück", cx[3] + cw[3] / 2, y + 4.7, { align: "center" });
    for (let i = 1; i < 4; i++) doc.line(cx[i], y, cx[i], y + 7);
    y += 7;
  }
  head(true);
  items.forEach(function (x) {
    const l1 = doc.splitTextToSize(String(x.n || ""), cw[1] - 4),
      l2 = x.n2 ? doc.splitTextToSize(String(x.n2), cw[1] - 4) : [];
    const h = Math.max(7, 2.6 + l1.length * 4.1 + l2.length * 3.7 + 1.2);
    if (y + h > bottom) {
      doc.addPage();
      page++;
      head(false);
    }
    doc.setLineWidth(0.15);
    doc.rect(mx, y, tw, h);
    for (let i = 1; i < 4; i++) doc.line(cx[i], y, cx[i], y + h);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.text(String(x.nr), cx[0] + 2, y + 4.8);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    l1.forEach(function (t, k) {
      doc.text(t, cx[1] + 2, y + 4.8 + k * 4.1);
    });
    doc.setFontSize(8);
    l2.forEach(function (t, k) {
      doc.text(t, cx[1] + 2, y + 4.8 + l1.length * 4.1 + k * 3.7 - 0.2);
    });
    doc.setFontSize(9.5);
    if (x.h) doc.text(String(x.h), cx[2] + cw[2] / 2, y + 4.8, { align: "center" });
    if (x.z) doc.text(String(x.z), cx[3] + cw[3] / 2, y + 4.8, { align: "center" });
    y += h;
  });
  const n = doc.getNumberOfPages ? doc.getNumberOfPages() : page;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  for (let p = 1; p <= n; p++) {
    if (doc.setPage) doc.setPage(p);
    doc.text("Fahrzeit pro Weg in Minuten", mx, 289);
    doc.text("Seite " + p + " / " + n, mx + tw, 289, { align: "right" });
  }
  return doc;
}
function openSites(view) {
  /* "search": nur suchen (alle) · "add": Baustellen hinzufügen und ändern (nur Administratoren) */
  closeSites();
  hideSug();
  let adminView = view === "add",
    editNr = null,
    busy = false;
  const q = el("input", {
    type: "text",
    placeholder: "Suchen (Nummer oder Name)",
    autocomplete: "off",
    "aria-label": "Baustellen suchen"
  });
  const info = el("div", { "class": "status" }),
    cnt = el("div", { "class": "status" }),
    list = el("div", { "class": "slist", role: "list" });
  const msg = el("div", { "class": "status", role: "status" });
  const say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  const fh = el("div", { "class": "lbl", text: "Neue Baustelle" });
  const fnr = el("input", {
    type: "text",
    inputmode: "numeric",
    placeholder: "Nr.",
    autocomplete: "off",
    "aria-label": "Baustellen-Nr."
  });
  const fn1 = el("textarea", {
    rows: "1",
    placeholder: "Name / Adresse",
    autocomplete: "off",
    "aria-label": "Name oder Adresse",
    maxlength: "200"
  });
  const fn2 = el("textarea", {
    "class": "full",
    rows: "1",
    placeholder: "2. Zeile (optional)",
    autocomplete: "off",
    "aria-label": "Zweite Zeile",
    maxlength: "200"
  });
  const ffa = el("textarea", {
    "class": "bulk full",
    placeholder: "Farbtöne und Hersteller (optional), z. B.\nWand: NCS S 1005-Y20R, Caparol\nDecke: Weiss, Brillux",
    "aria-label": "Farbtöne und Hersteller",
    maxlength: "2000"
  });
  ffa.style.minHeight = "90px";
  function grow() {
    ffa.style.height = "auto";
    ffa.style.height = Math.min(ffa.scrollHeight + 4, Math.round(window.innerHeight * 0.5)) + "px";
  }
  ffa.addEventListener("focus", function () {
    grow();
    setTimeout(function () {
      try {
        ffa.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch (e) {
        /* nur Bedienkomfort: ohne weiter */
      }
    }, 300);
  });
  ffa.addEventListener("input", grow);
  const fth = el("input", {
    type: "text",
    inputmode: "numeric",
    placeholder: "Fahrt hin (Min.)",
    autocomplete: "off",
    "aria-label": "Fahrzeit hin in Minuten"
  });
  const ftz = el("input", {
    type: "text",
    inputmode: "numeric",
    placeholder: "Fahrt zurück (Min.)",
    autocomplete: "off",
    "aria-label": "Fahrzeit zurück in Minuten"
  });
  const save = el("button", { type: "button", "class": "btn primary", text: "Hinzufügen" }),
    cancel = el("button", { type: "button", "class": "btn", text: "Abbrechen", hidden: "" });
  const fOff = el("input", {
    type: "file",
    accept: "application/pdf,image/*",
    multiple: "multiple",
    "aria-label": "Offerte wählen",
    "class": "full"
  });
  let offCam = [],
    camInfo = el("span", { "class": "status" }),
    fCamIn = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" }),
    fCam = el("button", { type: "button", "class": "btn", text: "Foto aufnehmen" });
  fCam.addEventListener("click", function () {
    fCamIn.value = "";
    fCamIn.click();
  });
  fCamIn.addEventListener("change", function () {
    if (fCamIn.files && fCamIn.files.length) {
      offCam = offCam.concat(Array.prototype.slice.call(fCamIn.files));
      camInfo.textContent = offCam.length + (offCam.length === 1 ? " Foto aufgenommen" : " Fotos aufgenommen");
    }
  });
  const fStd = el("input", {
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    placeholder: "ca. Stunden, z. B. 120",
    "aria-label": "Stundenvorgabe in Stunden",
    "class": "full"
  });
  const form = el("div", { "class": "sform" }, [
    fnr,
    fn1,
    fn2,
    ffa,
    el("div", { "class": "trv full" }, [fth, ftz]),
    el("div", {
      "class": "status full",
      text: "Fahrzeit pro Weg in Minuten. Leer lassen bei «zurück», wenn der Rückweg gleich lang ist."
    }),
    el("div", { "class": "lbl full", text: "Offerte (optional)" }),
    fOff,
    el("div", { "class": "actions full" }, [fCam, camInfo, fCamIn]),
    el("div", {
      "class": "status full",
      text: "Foto oder PDF der Offerte wählen oder die Offerte abfotografieren. Nach dem Speichern deckst du die Preise ab. Danach sehen alle Mitarbeiter die Offerte ohne Preise."
    }),
    el("div", { "class": "lbl full", text: "Stundenvorgabe (optional, nur für Administrator und Büro sichtbar)" }),
    fStd,
    el("div", { "class": "actions full" }, [save, cancel])
  ]);
  [fn1, fn2].forEach(function (t) {
    t.style.cssText =
      "resize:none;overflow:hidden;min-height:42px;line-height:1.3;padding-top:10px;padding-bottom:10px;font:inherit";
    t.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") ev.preventDefault();
    });
    t.addEventListener("input", function () {
      fitTa(t);
    });
  });
  function fitTa(t) {
    t.style.height = "auto";
    t.style.height = Math.max(42, t.scrollHeight + 2) + "px";
  }
  function gAll() {
    fitTa(fn1);
    fitTa(fn2);
    if (typeof grow === "function")
      try {
        grow();
      } catch (e) {
        logFehler("05_verwaltung gAll", e);
      }
  }
  form.addEventListener("focusin", function (ev) {
    const t = ev.target;
    setTimeout(function () {
      try {
        t.scrollIntoView({ block: "center", behavior: "smooth" });
      } catch (e) {
        /* nur Bedienkomfort: ohne weiter */
      }
    }, 350);
  });
  const seedBtn = el("button", {
    type: "button",
    "class": "btn",
    text: "Meine Baustellen aus dem Ordner laden (26001–26017)"
  });
  const upBtn = el("button", { type: "button", "class": "btn", text: "" });
  const ta = el("textarea", {
    "class": "bulk",
    placeholder: "26018 Garantie Müller, Dorfstrasse 4\n26019 Familie Huber, Seeweg 2; Küche",
    "aria-label": "Mehrere Baustellen einfügen"
  });
  const imp = el("button", { type: "button", "class": "btn", text: "Übernehmen" });
  const det = el("details", {}, [
    el("summary", { text: "Mehrere auf einmal einfügen" }),
    el("p", {
      text: "Eine Baustelle pro Zeile: zuerst die Nummer, dann der Name. Eine zweite Zeile trennst du mit Strichpunkt ab. Die Fahrzeit schreibst du so dazu: Fahrt 20 (hin und zurück je 20 Min.) oder Fahrt 20/25."
    }),
    ta,
    imp
  ]);
  const editBox = el("div", { "class": "editbox" }, [fh, form, seedBtn, upBtn, det]);
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const prBtn = el("button", { type: "button", "class": "btn", text: "Liste drucken (A4-PDF)" });
  const intro = el("p", {
    text: adminView
      ? "Hier legst du Baustellen mit Nummer und Fahrzeit an. Alle Mitarbeiter deiner Firma sehen sie danach in ihrer Liste."
      : "Suche nach Nummer oder Name. Im Wochenrapport werden Baustellen im Feld «Nr.» oder «Baustelle» automatisch vorgeschlagen."
  });
  const kids = adminView
    ? [
        el("h2", { text: "Baustelle hinzufügen" }),
        intro,
        info,
        editBox,
        msg,
        q,
        cnt,
        list,
        el("div", { "class": "actions" }, [prBtn, close])
      ]
    : [el("h2", { text: "Baustellen" }), intro, info, q, cnt, list, el("div", { "class": "actions" }, [close])];
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "sites",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": adminView ? "Baustelle hinzufügen" : "Baustellen"
    },
    [el("div", { "class": "sheet" }, kids)]
  );

  function reset() {
    editNr = null;
    fOff.value = "";
    offCam = [];
    camInfo.textContent = "";
    fStd.value = "";
    fnr.value = "";
    fn1.value = "";
    fn2.value = "";
    setTimeout(gAll, 0);
    ffa.value = "";
    fth.value = "";
    ftz.value = "";
    fh.textContent = "Neue Baustelle";
    save.textContent = "Hinzufügen";
    cancel.hidden = true;
  }
  async function run(fn, okText) {
    if (busy) return false;
    busy = true;
    say("Einen Moment …");
    try {
      const er = await fn();
      if (er) {
        say(er, "bad");
        return false;
      }
      if (okText) say(okText, "ok");
      return true;
    } finally {
      busy = false;
      draw();
    }
  }
  function draw() {
    const items = sitesFind(q.value, 300),
      total = sitesList().length,
      can = adminView && canEditSites(),
      sh = sharedOn(),
      m = memberGet();
    info.textContent = sh
      ? "Gemeinsame Liste der Firma " +
        m.firma +
        "." +
        (m.rolle === "admin" || m.rolle === "buero" ? "" : " Du kannst suchen. Hinzufügen dürfen nur Administratoren.")
      : user
        ? noFirma
          ? "Dein Konto ist noch keiner Firma zugeordnet. Es gilt nur die Liste auf diesem Gerät."
          : sharedErr
            ? "Die Firmenliste ist nicht verfügbar: " + sharedErr
            : "Die Firmenliste wird geladen …"
        : "Nur auf diesem Gerät.";
    list.textContent = "";
    list.hidden = !items.length;
    items.forEach(function (x) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: x.nr }));
      t.appendChild(document.createTextNode(x.n));
      if (x.n2) t.appendChild(el("small", { text: x.n2 }));
      if (travelTxt(x)) t.appendChild(el("small", { text: travelTxt(x) }));
      const row = [t];
      if (sh && user) {
        const ob = el("button", { type: "button", text: "Offerte" });
        ob.addEventListener("click", function () {
          openOfferte(x.nr, x.n);
        });
        row.push(ob);
      }
      if (can) {
        const ed = el("button", { type: "button", text: "Ändern" }),
          de = el("button", { type: "button", "class": "x", text: "Löschen" });
        ed.addEventListener("click", function () {
          editNr = x.nr;
          fnr.value = x.nr;
          fn1.value = x.n;
          fn2.value = x.n2 || "";
          setTimeout(gAll, 0);
          ffa.value = x.f || "";
          fth.value = x.h || "";
          ftz.value = x.z || "";
          fh.textContent = "Baustelle " + x.nr + " ändern";
          save.textContent = "Änderung speichern";
          cancel.hidden = false;
          say("");
          fn1.focus();
        });
        de.addEventListener("click", async function () {
          if (confirm("Baustelle " + x.nr + " löschen?")) {
            const ok = await run(function () {
              return sitesSave([], [x.nr]);
            }, "Gelöscht: " + x.nr);
            if (ok && editNr === x.nr) reset();
          }
        });
        row.push(ed, de);
      }
      list.appendChild(el("div", { "class": "srow", role: "listitem" }, row));
    });
    cnt.textContent = total
      ? q.value.trim()
        ? items.length + " von " + total + " Baustellen"
        : total + " Baustellen"
      : "Noch keine Baustellen angelegt.";
    editBox.hidden = !can;
    prBtn.hidden = !adminView || !total;
    seedBtn.hidden = total > 0;
    const loc = sh
      ? localSites().filter(function (l) {
          return !siteByNr(l.nr);
        })
      : [];
    upBtn.hidden = !loc.length;
    upBtn.textContent = loc.length + " Baustellen von diesem Gerät in die Firmenliste übernehmen";
  }
  window.__sitesRedraw = draw;
  q.addEventListener("input", draw);
  cancel.addEventListener("click", function () {
    reset();
    say("");
  });
  save.addEventListener("click", async function () {
    const nr = fnr.value.trim(),
      n = fn1.value.trim(),
      n2 = fn2.value.trim(),
      h = mins(fth.value),
      z = mins(ftz.value) || h;
    if (!nr || !n) {
      say("Bitte Nummer und Name eingeben.", "bad");
      return;
    }
    const ex = siteByNr(nr);
    if (ex && editNr !== nr && !confirm("Die Nummer " + nr + " gibt es schon (" + ex.n + "). Ersetzen?")) return;
    const offFiles = (fOff.files ? Array.prototype.slice.call(fOff.files) : []).concat(offCam),
      stdV = offNum(fStd.value),
      hadCam = offCam.length > 0;
    const old = editNr ? siteByNr(editNr) : null,
      oldNr = editNr,
      chg = !!old && (oldNr !== nr || old.n !== n || (old.n2 || "") !== n2);
    const ok = await run(
      async function () {
        const er = await sitesSave(
          [{ nr: nr, n: n, n2: n2, h: h, z: z, f: ffa.value.trim() }],
          editNr && editNr !== nr ? [editNr] : []
        );
        if (er || !chg || !sharedOn()) return er;
        try {
          const rr = await sb.rpc("site_refs_aendern", {
            p_alt: oldNr,
            p_neu: nr,
            p_obj_alt: old.n,
            p_obj_neu: n,
            p_obj2_alt: old.n2 || "",
            p_obj2_neu: n2
          });
          if (rr.error)
            return (
              "Die Baustelle ist geändert. Die alten Rapporte und Stunden konnten aber nicht angepasst werden: " +
              (/schema cache|does not exist|could not find/i.test(String(rr.error.message))
                ? "Die Funktion ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
                : sharedMsg(rr.error))
            );
          pullAll();
        } catch (e2) {
          return (
            "Die Baustelle ist geändert. Die alten Rapporte und Stunden konnten nicht angepasst werden: " +
            sharedMsg(e2)
          );
        }
        return "";
      },
      "Gespeichert: " + nr + (chg ? " (alte Einträge angepasst)" : "")
    );
    if (ok && stdV != null && stdV >= 0 && sharedOn()) {
      const g0 = await offRpc("soll_get", { p_site: nr }),
        gd = g0.er ? null : Array.isArray(g0.data) ? g0.data[0] : g0.data;
      const g1 = await offRpc("soll_save", {
        p_site: nr,
        p_summe: gd ? gd.o_summe : null,
        p_anteil: gd ? gd.o_anteil : null,
        p_satz: gd ? gd.o_satz : null,
        p_std: stdV
      });
      if (g1.er) toast("Die Stundenvorgabe konnte nicht gespeichert werden: " + g1.er);
    }
    if (ok) {
      reset();
      if (offFiles.length) openOffEdit(nr, offFiles, null, hadCam);
      else fnr.focus();
    }
  });
  seedBtn.addEventListener("click", async function () {
    const ok = await run(function () {
      return sitesSave(
        SEED.map(function (r) {
          return { nr: r[0], n: r[1], n2: r[2] };
        })
      );
    });
    if (ok)
      say(
        SEED.length +
          " Baustellen geladen. Bitte prüfen: Wo ein ? steht, konnte ich die Handschrift auf dem Foto nicht sicher lesen. Tippe auf «Ändern», um es zu korrigieren.",
        "ok"
      );
  });
  upBtn.addEventListener("click", async function () {
    const loc = localSites().filter(function (l) {
      return !siteByNr(l.nr);
    });
    await run(function () {
      return sitesSave(
        loc.map(function (l) {
          return { nr: l.nr, n: l.n, n2: l.n2, h: l.h, z: l.z };
        })
      );
    }, loc.length + " Baustellen in die Firmenliste übernommen.");
  });
  imp.addEventListener("click", async function () {
    let add = [],
      skip = 0;
    ta.value.split(/\r?\n/).forEach(function (ln) {
      if (!ln.trim()) return;
      const m = ln.match(/^\s*(\d{3,})\s*[-–:.,]?\s*(.*)$/);
      if (!m) {
        skip++;
        return;
      }
      let parts = m[2].split(/\s*[;\t|]\s*/).filter(Boolean),
        h = "",
        z = "";
      parts = parts.filter(function (p) {
        const f = p.match(/^fahr(?:t|zeit)\s*(\d{1,3})(?:\s*[/-]\s*(\d{1,3}))?(?:\s*min\.?)?$/i);
        if (!f) return true;
        h = f[1];
        z = f[2] || f[1];
        return false;
      });
      add.push({ nr: m[1], n: parts[0] || "(ohne Namen)", n2: parts.slice(1).join(" · "), h: h, z: z });
    });
    if (!add.length) {
      say("Keine Zeile mit Nummer gefunden." + (skip ? " " + skip + " Zeile(n) übersprungen." : ""), "bad");
      return;
    }
    const ok = await run(function () {
      return sitesSave(add);
    });
    if (ok) {
      ta.value = "";
      say(
        add.length +
          " Baustelle(n) übernommen" +
          (skip ? ", " + skip + " Zeile(n) ohne Nummer übersprungen" : "") +
          ".",
        "ok"
      );
    }
  });
  prBtn.addEventListener("click", async function () {
    let doc = null;
    try {
      doc = buildSitesPdf();
    } catch (e) {
      logFehler("05_verwaltung prBtn click", e);
    }
    if (!doc) {
      say("Das PDF konnte nicht erstellt werden. Seite neu laden und nochmals versuchen.", "bad");
      return;
    }
    let fn = "Baustellenliste_" + new Date().toISOString().slice(0, 10) + ".pdf",
      blob = doc.output("blob"),
      file = null;
    try {
      file = new File([blob], fn, { type: "application/pdf" });
    } catch (e) {
      logFehler("05_verwaltung prBtn click", e);
    }
    if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
      try {
        await navigator.share({ files: [file], title: fn.replace(/\.pdf$/, "") });
        say("Baustellenliste geteilt.", "ok");
        return;
      } catch (e) {
        if (e && e.name === "AbortError") {
          say("Teilen abgebrochen. Tippe nochmals auf den Knopf.", "");
          return;
        }
      }
    }
    showFallback(blob, doc, fn, file, "Baustellenliste");
  });
  close.addEventListener("click", closeSites);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeSites();
  });
  document.body.appendChild(ov);
  draw();
  (adminView ? fnr : q).focus();
  if (user) pullSites();
}
$("sitesBtn").addEventListener("click", function () {
  openSites("search");
});
$("sitesAdd").addEventListener("click", function () {
  openSites("add");
});
/* ---------- Mitarbeiter verwalten (nur Administratoren) ---------- */
function closeMembers() {
  const o = $("members");
  if (o) o.remove();
}
function openMembers() {
  closeMembers();
  closeSites();
  hideSug();
  let busy = false,
    rows = [],
    pend = [];
  const pbox = el("div", { "class": "editbox" });
  pbox.hidden = true;
  const cbox = el("div", { "class": "editbox" });
  cbox.hidden = true;
  let code = "";
  const info = el("div", { "class": "status" }),
    cnt = el("div", { "class": "status" }),
    list = el("div", { "class": "slist", role: "list" });
  const msg = el("div", { "class": "status", role: "status" });
  const say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  const em = el("input", {
    type: "email",
    inputmode: "email",
    autocapitalize: "none",
    autocomplete: "off",
    placeholder: "E-Mail-Adresse des Mitarbeiters",
    "aria-label": "E-Mail-Adresse"
  });
  const role = el(
    "select",
    { "aria-label": "Rolle" },
    [
      el("option", { value: "mitarbeiter", text: "Mitarbeiter (darf suchen)" }),
      el("option", { value: "temporaer", text: "Temporär (wie Mitarbeiter, ohne Gleitzeit)" })
    ].concat(
      isBuero()
        ? []
        : [
            el("option", { value: "buero", text: "Büro (Listen, Auswertung, Export, ohne eigene Stunden)" }),
            el("option", { value: "admin", text: "Administrator (darf auch hinzufügen)" })
          ]
    )
  );
  const add = el("button", { type: "button", "class": "btn primary", text: "Hinzufügen" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const form = el("div", { "class": "editbox" }, [
    el("div", { "class": "lbl", text: "Neue Person" }),
    em,
    role,
    el("div", { "class": "actions" }, [add])
  ]);
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Mitarbeiter" }),
    el("p", {
      text: "Neue Leute registrieren sich mit dem Firmen-Code (siehe unten) und du nimmst sie auf. Du kannst auch direkt eine E-Mail-Adresse eintragen."
    }),
    info,
    cbox,
    pbox,
    form,
    msg,
    cnt,
    list,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "members", role: "dialog", "aria-modal": "true", "aria-label": "Mitarbeiter" },
    [sheet]
  );
  async function call(fn, args) {
    if (!sb || !user) return "Bitte zuerst anmelden.";
    if (!navigator.onLine) return "Keine Verbindung. Dafür brauchst du Internet.";
    try {
      const r = await sb.rpc(fn, args || {});
      return r.error ? sharedMsg(r.error) : "";
    } catch (e) {
      return sharedMsg(e);
    }
  }
  async function load() {
    if (!sb || !user || !navigator.onLine) {
      say("Keine Verbindung. Die Liste kann gerade nicht geladen werden.", "bad");
      return;
    }
    try {
      const r = await sb.rpc("members_list");
      if (r.error) {
        say(sharedMsg(r.error), "bad");
        return;
      }
      rows = (r.data || []).filter(function (x) {
        return !/@temp\.invalid$/i.test(String(x.email || ""));
      });
      try {
        const pr = await sb.rpc("pending_users");
        pend = pr && !pr.error && pr.data ? pr.data : [];
      } catch (e2) {
        pend = [];
      }
      try {
        const cr = await sb.rpc("firma_code");
        code = cr && !cr.error && typeof cr.data === "string" ? cr.data : "";
      } catch (e3) {
        code = "";
      }
      draw();
    } catch (e) {
      say(sharedMsg(e), "bad");
    }
  }
  async function run(fn, okText) {
    if (busy) return false;
    busy = true;
    say("Einen Moment …");
    try {
      const er = await fn();
      if (er) {
        say(er, "bad");
        return false;
      }
      await load();
      if (okText) say(okText, "ok");
      return true;
    } finally {
      busy = false;
    }
  }
  function draw() {
    const me = String((user && user.email) || "").toLowerCase(),
      m = memberGet();
    info.textContent = m ? "Firma " + m.firma + "." + (aboText() ? " " + aboText() + "." : "") : "";
    cbox.textContent = "";
    cbox.hidden = !code;
    if (code) {
      cbox.appendChild(el("div", { "class": "lbl", text: "Firmen-Code für neue Mitarbeiter" }));
      cbox.appendChild(el("div", { "class": "big", style: "letter-spacing:.12em", text: code }));
      cbox.appendChild(
        el("div", {
          "class": "status",
          text: "Gib diesen Code deinen Leuten. Sie wählen bei «Registrieren» «Ich gehöre zu einer Firma» und tippen ihn ein. Danach erscheinen sie unten bei «Neue Registrierungen», und du nimmst sie auf."
        })
      );
      const nc = el("button", { type: "button", text: "Neuen Code erzeugen" });
      nc.addEventListener("click", function () {
        if (
          confirm(
            "Neuen Code erzeugen? Der alte Code gilt dann nicht mehr. Wer sich schon mit dem alten Code registriert hat, erscheint nicht mehr in der Liste."
          )
        )
          run(function () {
            return call("firma_code_neu");
          }, "Neuer Code erzeugt.");
      });
      if (!isBuero()) cbox.appendChild(el("div", { "class": "actions" }, [nc]));
      cbox.appendChild(el("div", { "class": "lbl", text: "Mitarbeiter per E-Mail einladen" }));
      const ie = el("input", {
        type: "text",
        inputmode: "email",
        placeholder: "E-Mail-Adresse(n), mit Komma getrennt",
        autocomplete: "off",
        "aria-label": "E-Mail-Adressen"
      });
      const ib = el("button", { type: "button", "class": "btn primary", text: "Einladung senden" });
      ib.addEventListener("click", function () {
        const to = ie.value.split(/[,;\s]+/).filter(function (x) {
          return /^\S+@\S+\.\S+$/.test(x);
        });
        if (!to.length) {
          ie.focus();
          toast("Bitte mindestens eine gültige E-Mail-Adresse eingeben.");
          return;
        }
        const link = location.origin + location.pathname.replace(/[^/]*$/, ""),
          fn = (m && m.firma) || "";
        const body =
          "Hallo\n\nbitte benutze für die Stunden- und Baustellenrapporte unsere App «Wochenrapport»" +
          (fn ? " (" + fn + ")" : "") +
          ".\n\n" +
          "App öffnen: " +
          link +
          "\n\n" +
          "So meldest du dich an:\n1. Link öffnen und «Registrieren» wählen.\n2. «Ich gehöre zu einer Firma» wählen.\n3. Firmen-Code eingeben: " +
          code +
          "\n4. E-Mail und Passwort wählen, danach die Bestätigungs-E-Mail öffnen.\n5. Ich nehme dich dann in der App an.\n\n" +
          "Tipp iPhone: Link in Safari öffnen, unten auf Teilen tippen und «Zum Home-Bildschirm» wählen.\n\nGruss";
        location.href =
          "mailto:" +
          to.map(encodeURIComponent).join(",") +
          "?subject=" +
          encodeURIComponent("Einladung zur App Wochenrapport") +
          "&body=" +
          encodeURIComponent(body);
      });
      cbox.appendChild(ie);
      cbox.appendChild(el("div", { "class": "actions" }, [ib]));
      cbox.appendChild(
        el("div", {
          "class": "status",
          text: "Öffnet dein E-Mail-Programm mit fertigem Text, Link und Firmen-Code. Du sendest die Mail selbst ab."
        })
      );
    }
    pbox.textContent = "";
    pbox.hidden = !pend.length;
    if (pend.length) {
      pbox.appendChild(el("div", { "class": "lbl", text: "Neue Registrierungen (" + pend.length + ")" }));
      pbox.appendChild(
        el("div", {
          "class": "status",
          text: "Diese Personen haben sich mit dem Firmen-Code deiner Firma registriert. Nimm sie auf, wenn du sie kennst."
        })
      );
      pend.forEach(function (p) {
        const d = p.created ? new Date(p.created) : null;
        const t = el("div", { "class": "t" });
        t.appendChild(el("b", { text: p.email }));
        t.appendChild(
          el("small", {
            text:
              (d ? "registriert am " + dmy(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) : "") +
              (p.confirmed ? "" : " · E-Mail noch nicht bestätigt")
          })
        );
        const b = el("button", { type: "button", text: "Als Mitarbeiter aufnehmen" }),
          bt = el("button", { type: "button", text: "Als Temporär aufnehmen" });
        b.addEventListener("click", function () {
          run(function () {
            return call("member_set", { p_email: p.email, p_rolle: "mitarbeiter" });
          }, p.email + " ist jetzt Mitarbeiter.");
        });
        bt.addEventListener("click", function () {
          run(function () {
            return call("member_set", { p_email: p.email, p_rolle: "temporaer" });
          }, p.email + " ist jetzt Temporär.");
        });
        const x = el("button", { type: "button", "class": "x", text: "Löschen" });
        x.addEventListener("click", function () {
          if (confirm(p.email + " löschen? Das Konto wird entfernt. Die Person kann sich später neu registrieren."))
            run(function () {
              return call("pending_delete", { p_email: p.email });
            }, "Gelöscht: " + p.email);
        });
        pbox.appendChild(
          el("div", { "class": "srow stack", role: "listitem" }, [t, el("div", { "class": "acts" }, [b, bt, x])])
        );
      });
    }
    const ichMail = myMail();
    if (
      isOwner() &&
      ichMail &&
      !rows.some(function (x) {
        return x.email === ichMail;
      })
    )
      rows = [{ email: ichMail, rolle: "admin" }].concat(rows);
    cnt.textContent =
      rows.length +
      (rows.length === 1 ? " Person" : " Personen") +
      (isOwner()
        ? ""
        : " · Passwort vergessen? Die Person meldet sich mit ihrer E-Mail beim Entwickler (davidbader@gmx.ch), der setzt ein neues Passwort.");
    list.textContent = "";
    list.hidden = !rows.length;
    rows.forEach(function (r) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: r.email }));
      const prot = isOwner() && r.email === ichMail; /* eigenes Betreiber-Konto: der Server schützt es zusätzlich */
      t.appendChild(
        el("small", {
          text: roleLbl(r.rolle) + (r.email === me ? " · du" : "") + (prot ? " · Entwickler · geschützt" : "")
        })
      );
      if (r.pw_resets > 0) {
        let pd = "";
        try {
          pd = r.pw_reset_am
            ? " · zuletzt am " +
              (function (d) {
                return (
                  d.toLocaleDateString("de-CH") +
                  ", " +
                  d.toLocaleTimeString("de-CH", { hour: "2-digit", minute: "2-digit" }) +
                  " Uhr"
                );
              })(new Date(r.pw_reset_am))
            : "";
        } catch (e) {
          logFehler("05_verwaltung x click", e);
        }
        t.appendChild(el("small", { text: "Passwort " + r.pw_resets + "× zurückgesetzt" + pd }));
      }
      const kids = [t];
      if (r.email !== me && !prot && !(isBuero() && (r.rolle === "admin" || r.rolle === "buero"))) {
        const tog = el("button", { type: "button", text: r.rolle === "admin" ? "Zu Mitarbeiter" : "Zu Administrator" }),
          del = el("button", { type: "button", "class": "x", text: "Entfernen" });
        tog.addEventListener("click", function () {
          run(
            function () {
              return call("member_set", { p_email: r.email, p_rolle: r.rolle === "admin" ? "mitarbeiter" : "admin" });
            },
            r.email + " ist jetzt " + (r.rolle === "admin" ? "Mitarbeiter" : "Administrator") + "."
          );
        });
        let tmp = null;
        let bu = null;
        if (isAdmin() && r.rolle !== "admin") {
          bu = el("button", { type: "button", text: r.rolle === "buero" ? "Zu Mitarbeiter" : "Zu Büro" });
          bu.addEventListener("click", function () {
            const nr2 = r.rolle === "buero" ? "mitarbeiter" : "buero";
            run(
              function () {
                return call("member_set", { p_email: r.email, p_rolle: nr2 });
              },
              r.email + " ist jetzt " + roleLbl(nr2) + "."
            );
          });
        }
        if (r.rolle !== "admin" && r.rolle !== "buero") {
          tmp = el("button", { type: "button", text: r.rolle === "temporaer" ? "Zu Mitarbeiter" : "Zu Temporär" });
          tmp.addEventListener("click", function () {
            const nr = r.rolle === "temporaer" ? "mitarbeiter" : "temporaer";
            run(
              function () {
                return call("member_set", { p_email: r.email, p_rolle: nr });
              },
              r.email + " ist jetzt " + roleLbl(nr) + "."
            );
          });
        }
        del.addEventListener("click", function () {
          if (
            confirm(
              r.email +
                " entfernen? Die Person sieht danach keine Baustellen mehr. Ihre Stunden, Wochen- und Regierapporte bleiben bei den Baustellen."
            )
          )
            run(function () {
              return call("member_remove", { p_email: r.email });
            }, "Entfernt: " + r.email);
        });
        let pwb = null;
        if (isOwner()) {
          pwb = el("button", { type: "button", text: "Neues Passwort" });
          pwb.addEventListener("click", function () {
            const v = window.prompt("Neues Passwort für " + r.email + " (mindestens 6 Zeichen):", "");
            if (v === null) return;
            if (v.length < 6) {
              say("Das Passwort braucht mindestens 6 Zeichen.", "bad");
              return;
            }
            run(
              function () {
                return call("member_passwort", { p_email: r.email, p_pw: v });
              },
              "Neues Passwort für " +
                r.email +
                " gesetzt. Gib es der Person weiter. Sie kann es danach selbst ändern (Konto → Passwort ändern)."
            );
          });
        }
        let emb = null;
        if (isAdmin()) {
          emb = el("button", { type: "button", text: "E-Mail ändern" });
          emb.addEventListener("click", function () {
            let v = window.prompt(
              "Neue E-Mail-Adresse für " +
                r.email +
                ". Alle Daten (Rapporte, Konto) bleiben erhalten. Die Person meldet sich danach mit der neuen Adresse und dem bisherigen Passwort an.",
              ""
            );
            if (v === null) return;
            v = v.trim().toLowerCase();
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) {
              say("Bitte eine gültige E-Mail-Adresse eingeben.", "bad");
              return;
            }
            run(
              function () {
                return call("member_email_wechseln", { p_alt: r.email, p_neu: v });
              },
              "E-Mail geändert: " +
                r.email +
                " → " +
                v +
                ". Die Person meldet sich mit der neuen Adresse an (Passwort bleibt gleich)."
            );
          });
        }
        if (!isBuero()) kids.push(tog);
        if (bu) kids.push(bu);
        if (tmp) kids.push(tmp);
        if (pwb) kids.push(pwb);
        if (emb) kids.push(emb);
        kids.push(del);
      }
      list.appendChild(
        el(
          "div",
          { "class": "srow stack", role: "listitem" },
          kids.length > 1 ? [kids[0], el("div", { "class": "acts" }, kids.slice(1))] : kids
        )
      );
    });
  }
  add.addEventListener("click", async function () {
    const v = em.value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v)) {
      say("Bitte eine gültige E-Mail-Adresse eingeben.", "bad");
      return;
    }
    const ok = await run(
      function () {
        return call("member_set", { p_email: v, p_rolle: role.value });
      },
      "Hinzugefügt: " + v + ". Die Person registriert sich jetzt mit dieser Adresse."
    );
    if (ok) {
      em.value = "";
      em.focus();
    }
  });
  em.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      ev.preventDefault();
      add.click();
    }
  });
  close.addEventListener("click", closeMembers);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeMembers();
  });
  document.body.appendChild(ov);
  draw();
  em.focus();
  load();
}
/* ---------- Temporäre Personen: Zugang mit Code und PIN (Administrator und Büro) ---------- */
function closeTemp() {
  const o = $("tempAdm");
  if (o) o.remove();
}
function tempMsg(er) {
  const m = String((er && er.message) || er || "");
  return /schema cache|does not exist|could not find/i.test(m)
    ? "Der temporäre Zugang ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
    : sharedMsg(er);
}

function tempDT(iso) {
  const d = new Date(iso);
  return dmy(d) + " " + pad(d.getHours()) + ":" + pad(d.getMinutes());
}
function tempText(name, code, pin, bis) {
  const link = location.origin + location.pathname.replace(/[^/]*$/, "");
  return (
    "Hallo " +
    name +
    "\n\nHier ist dein Zugang zur App «Wochenrapport»:\n\nApp öffnen: " +
    link +
    "\nUnter «Temporärer Zugang» eingeben:\nCode: TEMP-" +
    code +
    "\nPIN: " +
    pin +
    "\n" +
    "Der Zugang gilt, bis er gesperrt wird.\n" +
    "\nTipp: Link in Safari oder Chrome öffnen und über Teilen «Zum Home-Bildschirm» wählen."
  );
}
function openTemp() {
  closeTemp();
  closeMembers();
  closeSites();
  hideSug();
  let busy = false,
    rows = [];
  const msg = el("div", { "class": "status", role: "status" });
  const say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  const nm = el("input", {
    type: "text",
    autocomplete: "off",
    placeholder: "Name, z. B. Marco (Aushilfe)",
    "aria-label": "Name"
  });
  const go = el("button", { type: "button", "class": "btn primary", text: "Zugang erstellen" });
  const goT = el("button", { type: "button", "class": "btn", text: "Test-Handy anlegen" });
  goT.hidden = !isAdmin();
  const res = el("div", { "class": "editbox" });
  res.hidden = true;
  const list = el("div", { "class": "slist", role: "list" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Temporäre Personen" }),
    el("p", {
      text: "Für Aushilfen ohne E-Mail. Du bekommst einen Code und einen PIN und gibst beides der Person. Sie meldet sich damit unter «Temporärer Zugang» an und kann Stunden und Baustellenrapporte erfassen. Der Zugang gilt, bis du ihn selbst sperrst."
    }),
    el("div", { "class": "editbox" }, [
      el("div", { "class": "lbl", text: "Neue Person" }),
      nm,
      el("div", { "class": "actions" }, [go, goT]),
      el("small", {
        text: "«Test-Handy» ist nur für dich zum Vorführen: Es arbeitet in deiner Firma und wechselt in der App zwischen Mitarbeiter, Büro und Admin. Sperren kannst du es jederzeit.",
        style: "display:block;margin-top:6px"
      })
    ]),
    res,
    msg,
    list,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    {
      "class": "overlay sites",
      id: "tempAdm",
      role: "dialog",
      "aria-modal": "true",
      "aria-label": "Temporäre Personen"
    },
    [sheet]
  );
  async function call(fn, args) {
    if (!sb || !user) return { er: "Bitte zuerst anmelden." };
    if (!navigator.onLine) return { er: "Keine Verbindung. Dafür brauchst du Internet." };
    try {
      const r = await sb.rpc(fn, args || {});
      return r.error ? { er: tempMsg(r.error) } : { data: r.data };
    } catch (e) {
      return { er: tempMsg(e) };
    }
  }
  async function load() {
    const r = await call("temp_liste");
    if (r.er) {
      say(r.er, "bad");
      return;
    }
    rows = r.data || [];
    draw();
  }
  async function run(fn, args, okText) {
    if (busy) return null;
    busy = true;
    say("Einen Moment …");
    try {
      const r = await call(fn, args);
      if (r.er) {
        say(r.er, "bad");
        return null;
      }
      await load();
      if (okText) say(okText, "ok");
      return r;
    } finally {
      busy = false;
    }
  }
  function showRes(name, code, pin, bis) {
    res.textContent = "";
    res.hidden = false;
    const tx = tempText(name, code, pin, bis);
    res.appendChild(el("div", { "class": "lbl", text: "Zugang für " + name }));
    res.appendChild(el("div", { "class": "big", style: "letter-spacing:.08em", text: "TEMP-" + code }));
    res.appendChild(el("div", { "class": "big", style: "letter-spacing:.3em", text: "PIN " + pin }));
    res.appendChild(
      el("div", {
        "class": "status",
        text: "Der Zugang gilt, bis du ihn sperrst. Den PIN siehst du nur jetzt. Geht er verloren, vergibst du einen neuen."
      })
    );
    const sh = el("button", { type: "button", "class": "btn primary", text: "Per WhatsApp / Teilen" }),
      cp = el("button", { type: "button", "class": "btn", text: "Text kopieren" });
    sh.addEventListener("click", function () {
      if (navigator.share) {
        navigator.share({ text: tx }).catch(function (e) {
          logFehler("05_verwaltung sh click", e);
        });
      } else {
        window.open("https://wa.me/?text=" + encodeURIComponent(tx), "_blank");
      }
    });
    cp.addEventListener("click", function () {
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(tx).then(
          function () {
            toast("Kopiert ✓");
          },
          function () {
            toast("Kopieren nicht möglich.");
          }
        );
      else toast("Kopieren nicht möglich.");
    });
    res.appendChild(el("div", { "class": "actions" }, [sh, cp]));
    try {
      res.scrollIntoView({ block: "nearest" });
    } catch (e) {
      /* nur Bedienkomfort: ohne weiter */
    }
  }
  function stat(r) {
    return r.gesperrt ? "gesperrt" : "aktiv";
  }
  function draw() {
    list.textContent = "";
    if (!rows.length) {
      list.appendChild(el("div", { "class": "status", text: "Noch keine temporären Personen." }));
      return;
    }
    rows.forEach(function (r) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: r.name }));
      t.appendChild(
        el("small", {
          text:
            "TEMP-" +
            r.code +
            " · " +
            stat(r) +
            (r.testhandy
              ? " · Test-Handy (jetzt: " +
                ({ mitarbeiter: "Mitarbeiter", buero: "Büro", admin: "Admin" }[r.rolle] || r.rolle || "?") +
                ")"
              : "")
        })
      );
      t.appendChild(
        el("small", { text: r.letzter_login ? "Letzte Anmeldung " + tempDT(r.letzter_login) : "Noch nie angemeldet" })
      );
      const b1 = el("button", { type: "button", text: r.gesperrt ? "Entsperren" : "Sperren" });
      b1.addEventListener("click", function () {
        run(
          "temp_sperren",
          { p_id: r.id, p_sperre: !r.gesperrt },
          r.gesperrt ? r.name + " ist entsperrt." : r.name + " ist gesperrt."
        );
      });
      const b3 = el("button", { type: "button", text: "Neuer PIN" });
      b3.addEventListener("click", async function () {
        if (
          !confirm(
            "Neuen PIN für " + r.name + " vergeben? Der alte PIN gilt dann nicht mehr, und die Person wird abgemeldet."
          )
        )
          return;
        const x = await run("temp_pin_neu", { p_id: r.id }, "Neuer PIN für " + r.name + ".");
        if (x && x.data) showRes(r.name, r.code, String(x.data), r.ablauf);
      });
      const b4 = el("button", { type: "button", "class": "x", text: "Entfernen" });
      b4.addEventListener("click", function () {
        if (
          confirm(
            r.name +
              " entfernen? Der Zugang wird gesperrt und verschwindet aus der Liste. Die erfassten Stunden und Rapporte bleiben erhalten."
          )
        )
          run("temp_entfernen", { p_id: r.id }, r.name + " ist entfernt.");
      });
      list.appendChild(
        el("div", { "class": "srow stack", role: "listitem" }, [t, el("div", { "class": "acts" }, [b1, b3, b4])])
      );
    });
  }
  go.addEventListener("click", async function () {
    const n = nm.value.trim();
    if (n.length < 2) {
      say("Bitte einen Namen eingeben.", "bad");
      nm.focus();
      return;
    }
    const x = await run("temp_anlegen", { p_name: n, p_ablauf: null }, "Zugang erstellt.");
    if (x && x.data) {
      const d = Array.isArray(x.data) ? x.data[0] : x.data;
      if (d) {
        showRes(n, d.o_code, d.o_pin, d.o_ablauf);
        nm.value = "";
      }
    }
  });
  goT.addEventListener("click", async function () {
    const n = nm.value.trim() || "Test-Handy";
    const x = await run("temp_anlegen_test", { p_name: n }, "Test-Handy erstellt.");
    if (x && x.data) {
      const d = Array.isArray(x.data) ? x.data[0] : x.data;
      if (d) {
        showRes(n, d.o_code, d.o_pin, null);
        nm.value = "";
      }
    }
  });
  nm.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter") {
      ev.preventDefault();
      go.click();
    }
  });
  close.addEventListener("click", closeTemp);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeTemp();
  });
  document.body.appendChild(ov);
  draw();
  load();
}
