"use strict";
/* Wochenrapport / Bader Design: Teil 09_speicher_menue (Ladereihenfolge siehe index.html) */
/* ---------- Speicherplatz (Büro/Admin): Belegung der 500 MB Gratis-Datenbank ---------- */
function closeSpeicher() {
  const o = $("speicher");
  if (o) o.remove();
}
function openSpeicher() {
  closeSpeicher();
  closeMenu();
  closeSites();
  closeMembers();
  closeBilanz();
  closeRegie();
  closeAbnahme();
  closeReport();
  hideSug();
  const body = el("div", {}),
    msg = el("div", { "class": "status", role: "status", text: "Einen Moment …" }),
    close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Speicherplatz" }),
    msg,
    body,
    el("div", { "class": "actions" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "speicher", role: "dialog", "aria-modal": "true", "aria-label": "Speicherplatz" },
    [sheet]
  );
  close.addEventListener("click", closeSpeicher);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeSpeicher();
  });
  document.body.appendChild(ov);

  (async function () {
    try {
      if (!sb || !user) {
        msg.textContent = "Bitte zuerst anmelden.";
        return;
      }
      if (!navigator.onLine) {
        msg.textContent = "Keine Verbindung.";
        return;
      }
      const r = await sb.rpc("speicher_info");
      if (r.error) {
        const m0 = String(r.error.message || "");
        msg.textContent =
          /speicher_info/i.test(m0) && /schema cache|does not exist|could not find/i.test(m0)
            ? "Die Speicher-Anzeige ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
            : sharedMsg(r.error);
        return;
      }
      const d = r.data || {},
        lim = +d.limit || 524288000,
        db = +d.db || 0,
        fo = +d.fotos || 0,
        da = +d.dateien || 0,
        rest = Math.max(0, db - fo - da),
        free = Math.max(0, lim - db),
        pc = Math.round((db * 100) / lim),
        col = pc >= 80 ? "#b3261e" : pc >= 60 ? "#e0a800" : "#1e8e3e";
      msg.textContent = "";
      body.textContent = "";
      body.appendChild(
        el("div", {
          "class": "mut",
          style: "font-size:.85rem",
          text: "Gratis-Paket von Supabase: " + speicherMb(lim) + " Datenbank"
        })
      );
      body.appendChild(speicherBar("Fotos (" + (d.fotos_n || 0) + ")", fo, lim, "#6a4ccf"));
      body.appendChild(speicherBar("Rapporte, Wochen, Regie u. a.", rest, lim, "#2a1f6b"));
      body.appendChild(speicherBar("Dateien und Offerten", da, lim, "#c79a1a"));
      body.appendChild(speicherBar("Frei", free, lim, "#cfd3dc"));
      const warn = pc >= 80;
      body.appendChild(
        el(
          "div",
          {
            style:
              "border:1px solid " +
              col +
              ";border-radius:10px;padding:10px 12px;margin-top:12px;background:" +
              (warn ? "#fdecea" : pc >= 60 ? "#fff4d6" : "#e3f4e8")
          },
          [
            el("b", {
              text: (warn ? "Achtung: nur noch " : "Noch ") + speicherMb(free) + " frei (" + (100 - pc) + " %)"
            }),
            el("div", {
              "class": "mut",
              style: "font-size:.85rem",
              text: warn
                ? "Bald voll. Alte Fotos und Dateien löschen oder bei Supabase auf ein grösseres Paket " +
                  "wechseln, sonst können keine Daten mehr gespeichert werden."
                : "Regie-Rapporte, Abnahmen und Fotos werden nach 14 Tagen automatisch gelöscht. Ab 80 % " +
                  "erscheint eine rote Warnung."
            })
          ]
        )
      );
      if (d.speicher != null) {
        /* Datei-Speicher (Fotos, Dateien, Offerten): eigenes Gratis-Limit von 1 GB */
        const sl = +d.speicher_limit || 1073741824,
          su = Math.max(0, +d.speicher || 0),
          sf = Math.max(0, sl - su),
          sp = Math.round((su * 100) / sl),
          sc = sp >= 80 ? "#b3261e" : sp >= 60 ? "#e0a800" : "#1e8e3e";
        body.appendChild(
          el("div", {
            style: "font-weight:800;margin-top:16px;padding-top:12px;border-top:1px solid var(--line,#e3e3ee)",
            text: "Datei-Speicher"
          })
        );
        body.appendChild(
          el("div", {
            "class": "mut",
            style: "font-size:.85rem",
            text: "Fotos, Dateien und Offerten (Gratis: " + (sl === 1073741824 ? "1 GB" : speicherMb(sl)) + ")"
          })
        );
        body.appendChild(speicherBar("Belegt", su, sl, "#6a4ccf"));
        body.appendChild(speicherBar("Frei", sf, sl, "#cfd3dc"));
        body.appendChild(
          el(
            "div",
            {
              style:
                "border:1px solid " +
                sc +
                ";border-radius:10px;padding:10px 12px;margin-top:12px;background:" +
                (sp >= 80 ? "#fdecea" : sp >= 60 ? "#fff4d6" : "#e3f4e8")
            },
            [
              el("b", {
                text: (sp >= 80 ? "Achtung: nur noch " : "Noch ") + speicherMb(sf) + " frei (" + (100 - sp) + " %)"
              })
            ]
          )
        );
      }
      if (isAdmin()) umzugBox(body);
    } catch (e) {
      msg.textContent = sharedMsg(e);
    }
  })();
}

function speicherMb(b) {
  const x = b / 1048576;
  return (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString().replace(".", ",") + " MB";
}

function speicherBar(lbl, b, tot, col) {
  const pc = Math.max(0, Math.min(100, (b * 100) / tot)),
    f = el("div", { style: "height:100%;border-radius:7px;background:" + col + ";width:" + pc + "%" });
  return el("div", { style: "margin:10px 0" }, [
    el("div", { style: "display:flex;justify-content:space-between;gap:8px" }, [
      el("b", { text: lbl }),
      el("span", { text: speicherMb(b) })
    ]),
    el(
      "div",
      {
        style: "height:14px;background:#e6e6ee;border-radius:7px;overflow:hidden;margin-top:4px",
        role: "img",
        "aria-label": lbl + " " + speicherMb(b)
      },
      [f]
    )
  ]);
}
async function abKundeStatus(site) {
  try {
    if (!isStaff() || !sb || site === AB_OHNE) return;
    const r = await sb.rpc("kunden_list");
    if (r.error || !Array.isArray(r.data)) return;
    for (let i = 0; i < r.data.length; i++) {
      var k = kNorm(r.data[i].data),
        b = null;
      k.bau.forEach(function (x) {
        if (x.nr === site) b = x;
      });
      if (!b || b.status !== "arbeit") continue;
      if (
        !confirm("Status beim Kunden «" + (k.name || "") + "» (Baustelle " + site + ") auf «Arbeit ausgeführt» setzen?")
      )
        return;
      b.status = "fertig";
      b.ts = dmy(new Date());
      b.hist.push({ s: "fertig", ts: b.ts });
      await sb.rpc("kunden_save", { p_id: r.data[i].id, p_data: k });
      toast("Kunde: Arbeit ausgeführt ✓");
      return;
    }
  } catch (e) {
    logFehler("09_speicher_menue abKundeStatus", e);
  }
}
function openAbnahme() {
  const ctx = {};
  aufraeumen();
  closeAbnahme();
  closeMenu();
  closeSites();
  closeMembers();
  closeBilanz();
  closeRegie();
  closeReport();
  hideSug();
  ctx.site = "";
  ctx.rows = [];
  ctx.editing = null;
  ctx.inp = el("input", {
    type: "text",
    placeholder: "Baustelle: Nummer oder Name tippen",
    autocomplete: "off",
    "aria-label": "Baustelle"
  });
  ctx.sug = el("div", { "class": "slist pick", role: "list" });
  ctx.sug.hidden = true;
  ctx.nm = el("div", { "class": "status" });
  ctx.list = el("div", { "class": "slist", role: "list" });
  const msg = el("div", { "class": "status", role: "status" });
  ctx.newBtn = el("button", { type: "button", "class": "btn primary", text: "+ Neues Abnahmeprotokoll" });
  ctx.newBtn.hidden = true;
  const ohneBtn = el("button", { type: "button", "class": "btn", text: "Ohne Baustelle" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  ctx.main = el("div", {}, [
    ctx.inp,
    ctx.sug,
    el("div", { "class": "actions" }, [ohneBtn]),
    ctx.nm,
    msg,
    ctx.list,
    el("div", { "class": "actions" }, [ctx.newBtn])
  ]);
  ctx.ed = el("div", {});
  ctx.ed.hidden = true;
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Abnahmeprotokoll" }),
    ctx.main,
    ctx.ed,
    el("div", { "class": "actions", id: "abclose" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "abnahme", role: "dialog", "aria-modal": "true", "aria-label": "Abnahmeprotokoll" },
    [sheet]
  );
  ctx.say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };

  ctx.newBtn.addEventListener("click", function () {
    if (ctx.site) abnahmeEdit(ctx, null, null);
  });
  ohneBtn.addEventListener("click", function () {
    ctx.inp.value = "Ohne Baustelle";
    ctx.sug.hidden = true;
    fitBox(ctx.inp, ctx.sug);
    abnahmePick(ctx, AB_OHNE);
  });
  ctx.inp.addEventListener("input", function () {
    abnahmeSuggest(ctx);
    const nr = abnahmeCurNr(ctx);
    if (siteByNr(nr) && nr !== ctx.site) abnahmePick(ctx, nr);
    else if (!siteByNr(nr)) {
      ctx.site = "";
      ctx.nm.textContent = "";
      ctx.list.textContent = "";
      ctx.newBtn.hidden = true;
      ctx.say("");
    }
  });
  ctx.inp.addEventListener("focus", function () {
    ctx.sug._f = 0;
    abnahmeSuggest(ctx);
  });
  close.addEventListener("click", closeAbnahme);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeAbnahme();
  });
  document.body.appendChild(ov);
  abnahmeSuggest(ctx);
}

function abnahmeCurNr(ctx) {
  const m = /^(\S+)/.exec(ctx.inp.value.trim());
  return m ? m[1] : "";
}

function abnahmeSuggest(ctx) {
  const q = ctx.inp.value.trim(),
    items = sitesFind(q, 40);
  ctx.sug.textContent = "";
  ctx.sug.scrollTop = 0;
  if (q && items.length === 1 && items[0].nr === abnahmeCurNr(ctx) && ctx.site === items[0].nr) {
    ctx.sug.hidden = true;
    fitBox(ctx.inp, ctx.sug);
    return;
  }
  ctx.sug.hidden = !items.length;
  fitBox(ctx.inp, ctx.sug);
  items.forEach(function (x) {
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: x.nr }));
    t.appendChild(document.createTextNode(x.n || ""));
    ctx.sug.appendChild(
      tapRow(t, function () {
        ctx.inp.value = x.nr;
        ctx.sug.hidden = true;
        fitBox(ctx.inp, ctx.sug);
        abnahmePick(ctx, x.nr);
      })
    );
  });
  arrows(ctx.sug);
}

async function abnahmePick(ctx, nr) {
  ctx.site = nr;
  const info = siteByNr(nr);
  ctx.nm.textContent = nr
    ? nr === AB_OHNE
      ? "Protokolle ohne Baustelle"
      : info
        ? info.n || ""
        : "Diese Nummer steht nicht in der Baustellen-Liste."
    : "";
  ctx.list.textContent = "";
  ctx.newBtn.hidden = !nr;
  if (!nr) return;
  await abnahmeLoadList(ctx);
}

async function abnahmeLoadList(ctx) {
  if (!sb || !user) {
    ctx.say("Bitte zuerst anmelden.", "bad");
    return;
  }
  ctx.say("Einen Moment …");
  try {
    const r = await sb.rpc("abnahme_list", { p_site: ctx.site });
    if (r.error && !navigator.onLine) {
      ctx.say("");
      return;
    }
    if (r.error) {
      ctx.say(abMsg(r.error), "bad");
      return;
    }
    ctx.rows = r.data || [];
    ctx.say("");
    abnahmeDrawList(ctx);
  } catch (e) {
    ctx.say(abMsg(e), "bad");
  }
}

function abnahmeDrawList(ctx) {
  ctx.list.textContent = "";
  ctx.list.hidden = !ctx.rows.length;
  if (!ctx.rows.length) {
    ctx.say("Für diese Baustelle gibt es noch kein Abnahmeprotokoll.");
    return;
  }
  ctx.rows.forEach(function (r) {
    const d = abNorm(r.data),
      n = Object.keys(d.sig).length,
      t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: "Nr. " + r.nr + " · " + (d.datum || "") }));
    t.appendChild(
      el("small", {
        text: [
          AB_ERG.filter(function (x) {
            return x[0] === d.erg;
          })[0][1].replace(" (Liste unten)", ""),
          n ? "✓ " + n + " Unterschrift" + (n > 1 ? "en" : "") : "noch nicht unterschrieben",
          d.auftraggeber
        ]
          .filter(Boolean)
          .join(" · ")
      })
    );
    ctx.list.appendChild(
      tapRow(t, function () {
        abnahmeEdit(ctx, r.nr, d);
      })
    );
  });
}

function abnahmeEdit(ctx, nr, d0) {
  const form = {};
  form.d = abNorm(d0 || abBlank());
  form.cur = "m";
  let firstSig = function () {
    let r = "";
    AB_SIG.forEach(function (z) {
      if (!r && (form.d.gew[z[0]] || form.d.sig[z[0]])) r = z[0];
    });
    return r || "m";
  };
  form.locked = function () {
    return Object.keys(form.d.sig).length > 0;
  };
  ctx.editing = { nr: nr };
  ctx.main.hidden = true;
  $("abclose").hidden = true;
  ctx.ed.hidden = false;
  ctx.ed.textContent = "";
  form.fc = fotoCtl("regie", "ABN|" + ctx.site + "|" + (nr || "n" + fotoRid()));
  if (nr) form.fc.load();
  form.title = el("h3", {
    text:
      "Abnahmeprotokoll " +
      (nr ? "Nr. " + nr : "(neu)") +
      (ctx.site === AB_OHNE ? " · ohne Baustelle" : " · Baustelle " + ctx.site)
  });
  const emsg = el("div", { "class": "status", role: "status" });
  const es = function (t, c) {
    emsg.textContent = t || "";
    emsg.className = "status" + (c ? " " + c : "");
  };
  form.ctrls = [];

  ctx.ed.appendChild(form.title);
  abnahmeEditFld(form, ctx, "Datum", "datum", "z. B. 5.11.2026");
  abnahmeEditFld(form, ctx, "Auftraggeber / Kunde", "auftraggeber", "Name");
  abnahmeEditFld(form, ctx, "Objekt / Ort", "objekt", "Adresse der Baustelle");
  (function () {
    return abnahmeEditBaustelle(ctx, form);
  })();
  abnahmeEditFld(
    form,
    ctx,
    "Beschreibung / Ausgeführte Arbeiten",
    "arbeiten",
    "Was wurde abgenommen bzw. ausgeführt?",
    true
  );
  abnahmeEditFld(form, ctx, "Anwesend", "anwesend", "Namen");
  abnahmeEditBewertung(ctx, form, firstSig);
  /* Mängel */
  ctx.ed.appendChild(el("div", { "class": "lbl", text: "Mängel / Bemerkungen" }));
  form.mbox = el("div", { style: "display:flex;flex-direction:column;gap:8px" });
  form.addM = el("button", { type: "button", "class": "btn", text: "+ Mangel" });

  form.addM.addEventListener("click", function () {
    return abnahmeEditMangelNeu(form);
  });
  ctx.ed.appendChild(form.mbox);
  ctx.ed.appendChild(form.addM);
  abnahmeEditDrawM(form);
  ctx.ed.appendChild(form.fc.node);
  abnahmeEditUnterschriftFeld(ctx, form, es);
  const sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
    pf = el("button", { type: "button", "class": "btn", text: "Als PDF" }),
    del = el("button", { type: "button", "class": "btn", text: "Löschen" }),
    back = el("button", { type: "button", "class": "btn", text: "Zurück" });
  del.hidden = !(isStaff() && nr);
  ctx.ed.appendChild(emsg);
  ctx.ed.appendChild(el("div", { "class": "actions" }, [sv, pf, del, back]));
  form.cur = firstSig();
  AB_SIG.forEach(function (z) {
    if (form.d.sig[z[0]] && !form.d.sig[form.cur]) form.cur = z[0];
  });
  abnahmeEditSigDraw(form);

  sv.addEventListener("click", function () {
    return abnahmeEditSpeichern(ctx, form, es, sv);
  });
  pf.addEventListener("click", function () {
    return abnahmeEditPdf(ctx, form, es);
  });
  del.addEventListener("click", function () {
    return abnahmeEditLoeschen(ctx, form, es, back);
  });
  back.addEventListener("click", function () {
    ctx.ed.hidden = true;
    ctx.main.hidden = false;
    $("abclose").hidden = false;
    ctx.editing = null;
    abnahmeLoadList(ctx);
  });
}

/* Gesamteindruck und Ergebnis der Abnahme */
function abnahmeEditBewertung(ctx, form, firstSig) {
  /* Unternehmen */
  ctx.ed.appendChild(el("div", { "class": "lbl", text: "Wer unterschreibt (Auswahl)" }));
  const gbox = el("div", { style: "display:flex;gap:14px;flex-wrap:wrap;margin:4px 0 8px" });
  [
    ["m", "Maler"],
    ["g", "Gipser"],
    ["k", "Kunde"]
  ].forEach(function (z) {
    const cb = el("input", { type: "checkbox", id: "abgew" + z[0] });
    cb.checked = !!form.d.gew[z[0]];
    cb.addEventListener("change", function () {
      form.d.gew[z[0]] = cb.checked;
      if (!cb.checked && form.cur === z[0]) form.cur = firstSig();
      abnahmeEditSigDraw(form);
    });
    form.ctrls.push(cb);
    gbox.appendChild(el("label", { "for": "abgew" + z[0], "class": "chk" }, [cb, el("span", { text: z[1] })]));
  });
  ctx.ed.appendChild(gbox);
  /* Ergebnis */
  ctx.ed.appendChild(el("div", { "class": "lbl", text: "Ergebnis" }));
  const ebox = el("div", { style: "display:flex;flex-direction:column;gap:6px;margin:4px 0 8px" });
  AB_ERG.forEach(function (x) {
    const rb = el("input", { type: "radio", name: "aberg", id: "aberg" + x[0], value: x[0] });
    rb.checked = form.d.erg === x[0];
    rb.addEventListener("change", function () {
      if (rb.checked) form.d.erg = x[0];
    });
    form.ctrls.push(rb);
    ebox.appendChild(el("label", { "for": "aberg" + x[0], "class": "chk" }, [rb, el("span", { text: x[1] })]));
  });
  ctx.ed.appendChild(ebox);
}

/* Unterschriften: Auswahl, Name, Vorschau */
function abnahmeEditUnterschriftFeld(ctx, form, es) {
  /* Unterschrift */
  form.sigName = el("input", {
    type: "text",
    maxlength: "80",
    "aria-label": "Name Unterzeichner",
    placeholder: "Name in Druckschrift"
  });
  form.tabs = el("div", { style: "display:flex;gap:8px;margin:6px 0;flex-wrap:wrap" });
  form.prev = el("div", {
    style:
      "border:1px dashed var(--line);border-radius:8px;min-height:80px;display:flex;align-items:center;" +
      "justify-content:center;margin:6px 0"
  });
  form.info = el("div", { "class": "mut", style: "font-size:.85rem" });
  form.go = el("button", { type: "button", "class": "btn primary", text: "✍ Unterschreiben" });
  form.rm = el("button", { type: "button", "class": "btn", text: "Unterschrift entfernen" });
  form.names = {};
  AB_SIG.forEach(function (z) {
    form.names[z[0]] = "";
  });

  form.go.addEventListener("click", function () {
    return abnahmeEditUnterschreiben(form, es);
  });
  form.rm.addEventListener("click", function () {
    if (!confirm("Unterschrift entfernen? Das Protokoll kann danach wieder geändert werden.")) return;
    delete form.d.sig[form.cur];
    abnahmeEditSigDraw(form);
  });
  ctx.ed.appendChild(el("div", { "class": "lbl", text: "Unterschrift" }));
  ctx.ed.appendChild(form.tabs);
  ctx.ed.appendChild(form.sigName);
  ctx.ed.appendChild(form.prev);
  ctx.ed.appendChild(el("div", { "class": "actions" }, [form.go, form.rm]));
  ctx.ed.appendChild(form.info);
}

/* Baustelle wählen oder eingeben */
function abnahmeEditBaustelle(ctx, form) {
  const ai = el("input", {
      type: "text",
      maxlength: "60",
      autocomplete: "off",
      placeholder: "Abnahme: tippen oder auswählen",
      "aria-label": "Abnahme"
    }),
    asg = el("div", { "class": "slist pick", role: "list" });
  asg.hidden = true;
  ai.value = form.d.art;
  form.ctrls.push(ai);
  function show() {
    const q = ai.value.trim().toLowerCase(),
      it = AB_ART.filter(function (x) {
        return !q || x.toLowerCase().indexOf(q) >= 0;
      });
    asg.textContent = "";
    asg.hidden = ai.disabled || !it.length || (it.length === 1 && it[0].toLowerCase() === q);
    it.forEach(function (x) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: x }));
      asg.appendChild(
        tapRow(t, function () {
          ai.value = x;
          form.d.art = x;
          asg.hidden = true;
        })
      );
    });
    if (
      !asg.hidden &&
      q &&
      !AB_ART.some(function (x) {
        return x.toLowerCase() === q;
      })
    ) {
      const o = el("div", { "class": "t" });
      o.appendChild(el("b", { text: "«" + ai.value.trim() + "» übernehmen" }));
      asg.appendChild(
        tapRow(o, function () {
          form.d.art = ai.value.trim();
          asg.hidden = true;
        })
      );
    }
  }
  ai.addEventListener("input", function () {
    form.d.art = ai.value;
    show();
  });
  ai.addEventListener("focus", show);
  ai.addEventListener("blur", function () {
    setTimeout(function () {
      asg.hidden = true;
    }, 200);
  });
  ctx.ed.appendChild(el("div", { "class": "lbl", text: "Abnahme" }));
  ctx.ed.appendChild(ai);
  ctx.ed.appendChild(asg);
}

/* Neuen Mangel anfügen */
function abnahmeEditMangelNeu(form) {
  if (form.d.maengel.length < 30) {
    form.d.maengel.push({ t: "", frist: "" });
    if (form.d.erg === "ohne") {
      form.d.erg = "mit";
      const rb = $("aberg" + "mit");
      if (rb) rb.checked = true;
    }
    abnahmeEditDrawM(form);
  }
}

/* Unterschrift erfassen */
function abnahmeEditUnterschreiben(form, es) {
  const nmv = form.sigName.value.trim();
  if (!nmv) {
    es("Bitte zuerst den Namen eintragen.", "bad");
    return;
  }
  es("");
  const k = form.cur;
  sigPad(function (out) {
    const t = new Date();
    form.d.sig[k] = {
      img: out.img,
      w: out.w,
      h: out.h,
      name: nmv,
      ts: dmy(t) + ", " + pad(t.getHours()) + ":" + pad(t.getMinutes()) + " Uhr"
    };
    abnahmeEditSigDraw(form);
  });
}

/* Speichern (bei fehlender Verbindung in die Warteschlange) */
async function abnahmeEditSpeichern(ctx, form, es, sv) {
  if (isDemo()) {
    es(DEMO_MSG, "bad");
    return;
  }
  if (!sb || !user) {
    es("Bitte zuerst anmelden.", "bad");
    return;
  }
  es("Einen Moment …");
  sv.disabled = true;
  try {
    const n2 = await abnahmeEditEnsureSaved(form, ctx);
    closeAbnahme();
    toast(n2 ? "Abnahmeprotokoll Nr. " + n2 + " gespeichert ✓" : "Abnahmeprotokoll gespeichert ✓");
    if (Object.keys(form.d.sig).length && form.d.erg !== "verweigert") abKundeStatus(ctx.site);
  } catch (e) {
    es(abMsg(e), "bad");
  } finally {
    sv.disabled = false;
  }
}

/* PDF erstellen und teilen */
async function abnahmeEditPdf(ctx, form, es) {
  es("Einen Moment …");
  try {
    if (!isDemo() && sb && user) await abnahmeEditEnsureSaved(form, ctx);
  } catch (e) {
    logFehler("09_speicher_menue pf click", e);
  }
  let si = ctx.site === AB_OHNE ? null : siteByNr(ctx.site),
    doc = null;
  try {
    doc = buildAbnahmePdf(ctx.editing.nr || "", ctx.site, si ? si.n : "", form.d);
  } catch (e) {
    logFehler("09_speicher_menue pf click", e);
  }
  if (!doc) {
    es("Das PDF konnte nicht erstellt werden.", "bad");
    return;
  }
  let fw = "";
  try {
    const fa = await form.fc.all();
    fw = fotoHinweis(fa);
    fotoPdf(
      doc,
      fa,
      "Abnahmeprotokoll " +
        (ctx.editing.nr ? "Nr. " + ctx.editing.nr : "") +
        (ctx.site === AB_OHNE ? "" : " · " + ctx.site)
    );
  } catch (e) {
    logFehler("Abnahme: Fotos ins PDF", e);
    fw = "Die Fotos konnten nicht ins PDF übernommen werden.";
  }
  if (isDemo()) {
    demoPdf(doc, "Abnahmeprotokoll");
    return;
  }
  const fn = "Abnahmeprotokoll_" + ctx.site + "_Nr" + (ctx.editing.nr || "neu") + ".pdf";
  es(fw, fw ? "bad" : "");
  await sharePdf(doc, fn, "Abnahmeprotokoll");
}

/* Abnahme löschen (nur Büro und Admin) */
async function abnahmeEditLoeschen(ctx, form, es, back) {
  if (!ctx.editing.nr || !confirm("Abnahmeprotokoll Nr. " + ctx.editing.nr + " löschen?")) return;
  try {
    const r = await sb.rpc("abnahme_delete", { p_site: ctx.site, p_nr: ctx.editing.nr });
    if (r.error) {
      es(abMsg(r.error), "bad");
      return;
    }
    await form.fc.removeAll();
    back.click();
  } catch (e) {
    es(abMsg(e), "bad");
  }
}

function abnahmeEditFld(form, ctx, lbl, key, ph, area) {
  const i = el(
    area ? "textarea" : "input",
    area
      ? { "class": "bulk", maxlength: "3000", placeholder: ph || "", "aria-label": lbl }
      : { type: "text", placeholder: ph || "", "aria-label": lbl, maxlength: "200" }
  );
  i.value = form.d[key];
  if (area) i.style.minHeight = "90px";
  i.addEventListener("input", function () {
    form.d[key] = i.value;
  });
  form.ctrls.push(i);
  ctx.ed.appendChild(el("div", { "class": "lbl", text: lbl }));
  ctx.ed.appendChild(i);
}

function abnahmeEditDrawM(form) {
  form.mbox.textContent = "";
  form.d.maengel.forEach(function (m, i) {
    const t = el("input", {
        type: "text",
        placeholder: "Mangel " + (i + 1),
        "aria-label": "Mangel " + (i + 1),
        maxlength: "400"
      }),
      f = el("button", {
        type: "button",
        "class": "btn",
        style: "flex:1;min-width:0;text-align:left",
        "aria-label": "Frist " + (i + 1)
      }),
      x = el("button", { type: "button", "class": "btn", text: "×", "aria-label": "Mangel entfernen" }),
      zb = el("button", {
        type: "button",
        "class": "btn",
        style: "width:100%;text-align:left",
        "aria-label": "Zuständig " + (i + 1)
      });
    zb.textContent = m.zu && m.zu.length ? "👤 Zuständig: " + pNames(m.zu) : "👤 Zuständig wählen";
    zb.addEventListener("click", function () {
      abPick(m.zu || [], function (v) {
        m.zu = v;
        abnahmeEditDrawM(form);
      });
    });
    const ok = el("input", { type: "checkbox", id: "abok" + i }),
      okl = el("label", { "for": "abok" + i, "class": "chk", style: "font-size:.85rem" }, [
        ok,
        el("span", { text: "behoben" })
      ]);
    ok.checked = !!m.ok;
    t.value = m.t;
    f.textContent = m.frist ? "📅 " + abLang(m.frist) : "📅 Frist wählen";
    t.addEventListener("input", function () {
      m.t = t.value;
    });
    f.addEventListener("click", function () {
      abCal(m.frist, function (v) {
        m.frist = v;
        abnahmeEditDrawM(form);
      });
    });
    ok.addEventListener("change", function () {
      m.ok = ok.checked;
      m.okts = ok.checked ? abIso(new Date()) : "";
    });
    x.addEventListener("click", function () {
      form.d.maengel.splice(i, 1);
      abnahmeEditDrawM(form);
    });
    [t, f, x, zb].forEach(function (c) {
      c.disabled = form.locked();
    });
    form.mbox.appendChild(
      el(
        "div",
        {
          style:
            "display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid " +
            "var(--line,#ddd);border-radius:10px"
        },
        [
          t,
          el("div", { style: "display:flex;gap:6px;align-items:center" }, [
            el("span", { "class": "mut", style: "font-size:.85rem;white-space:nowrap", text: "Frist bis" }),
            f,
            x
          ]),
          zb,
          okl
        ]
      )
    );
  });
  form.addM.disabled = form.locked();
}

function abnahmeEditSigDraw(form) {
  form.tabs.textContent = "";
  AB_SIG.filter(function (z) {
    return form.d.gew[z[0]] || form.d.sig[z[0]];
  }).forEach(function (z) {
    const b = el("button", {
      type: "button",
      "class": "btn" + (form.cur === z[0] ? " primary" : ""),
      style: "flex:1;padding:10px 6px",
      text: (form.d.sig[z[0]] ? "✓ " : "") + z[1]
    });
    b.setAttribute("aria-pressed", form.cur === z[0] ? "true" : "false");
    b.addEventListener("click", function () {
      form.names[form.cur] = form.sigName.value;
      form.cur = z[0];
      abnahmeEditSigDraw(form);
    });
    form.tabs.appendChild(b);
  });
  const g = form.d.sig[form.cur];
  form.sigName.value = g ? g.name : form.names[form.cur];
  form.sigName.disabled = !!g;
  form.prev.textContent = "";
  if (g) {
    form.prev.appendChild(
      el("img", { src: g.img, alt: "Unterschrift " + form.cur, style: "max-width:100%;max-height:130px" })
    );
    form.info.textContent =
      "Unterschrieben am " + g.ts + ". Das Protokoll ist gesperrt. Zum Ändern erst alle Unterschriften entfernen.";
  } else {
    form.prev.appendChild(
      el("span", {
        "class": "mut",
        text: "Noch nicht unterschrieben. «Unterschreiben» tippen und das Handy quer halten."
      })
    );
    form.info.textContent = form.locked()
      ? "Das Protokoll ist gesperrt, weil schon jemand unterschrieben hat."
      : "Wer unterschreibt, oben antippen. Oben unter «Wer unterschreibt» wählst du Maler, Gipser und/oder Kunde.";
  }
  form.go.hidden = !!g;
  form.rm.hidden = !g;
  form.ctrls.forEach(function (c) {
    c.disabled = form.locked();
  });
  abnahmeEditDrawM(form);
}

async function abnahmeEditViaQueue(form, ctx) {
  ctx.editing.qid = ctx.editing.qid || "q" + fotoRid();
  await oqPutRec({
    qid: ctx.editing.qid,
    rpc: "abnahme_save",
    kind: "regie",
    abn: true,
    site: ctx.site,
    nr: ctx.editing.nr || null,
    data: form.d,
    from: form.fc.ref
  });
  if (navigator.onLine) {
    const mp = await oqSync();
    if (mp[ctx.editing.qid]) {
      ctx.editing.nr = mp[ctx.editing.qid];
      form.fc.ref = "ABN|" + ctx.site + "|" + ctx.editing.nr;
      delete ctx.editing.qid;
      form.title.textContent =
        "Abnahmeprotokoll Nr. " +
        ctx.editing.nr +
        (ctx.site === AB_OHNE ? " · ohne Baustelle" : " · Baustelle " + ctx.site);
    }
  }
  return ctx.editing.nr;
}

async function abnahmeEditEnsureSaved(form, ctx) {
  if (!navigator.onLine || ctx.editing.qid) return await abnahmeEditViaQueue(form, ctx);
  let r;
  try {
    r = await sb.rpc("abnahme_save", { p_site: ctx.site, p_nr: ctx.editing.nr, p_data: form.d });
  } catch (e0) {
    r = { error: e0 };
  }
  if (r.error && isNetErr(r.error)) return await abnahmeEditViaQueue(form, ctx);
  if (r.error) throw r.error;
  pushMae(ctx.site, r.data, form.d);
  if (!ctx.editing.nr) {
    await form.fc.move("ABN|" + ctx.site + "|" + r.data);
    ctx.editing.nr = r.data;
    form.title.textContent =
      "Abnahmeprotokoll Nr. " + r.data + (ctx.site === AB_OHNE ? " · ohne Baustelle" : " · Baustelle " + ctx.site);
  }
  return ctx.editing.nr;
}

function openRegie(pre) {
  const ctx = {};
  pre = pre || {};
  aufraeumen();
  closeRegie();
  closeMenu();
  closeSites();
  closeMembers();
  if (!pre.nr) closeBilanz();
  closeRapport();
  closeReport();
  closeColors();
  hideSug();
  ctx.site = "";
  ctx.rows = [];
  ctx.editing = null; /* editing: {nr|null, d} */
  ctx.inp = el("input", {
    type: "text",
    placeholder: "Baustelle: Nummer oder Name tippen",
    autocomplete: "off",
    "aria-label": "Baustelle"
  });
  ctx.sug = el("div", { "class": "slist pick", role: "list" });
  ctx.sug.hidden = true;
  ctx.nm = el("div", { "class": "status" });
  ctx.list = el("div", { "class": "slist", role: "list" });
  const msg = el("div", { "class": "status", role: "status" });
  ctx.newBtn = el("button", { type: "button", "class": "btn primary", text: "+ Neuer Regie-Rapport" });
  ctx.newBtn.hidden = true;
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  ctx.dbox = el("div", {});
  ctx.genBtn = el("button", { type: "button", "class": "btn", text: "Aus Rapporten erstellen" });
  ctx.genBtn.hidden = true;
  ctx.main = el("div", { "class": "regmain" }, [
    ctx.inp,
    ctx.sug,
    ctx.nm,
    msg,
    ctx.list,
    el("div", { "class": "actions" }, [ctx.newBtn, ctx.genBtn]),
    ctx.dbox
  ]);
  ctx.ed = el("div", { "class": "regedit" });
  ctx.ed.hidden = true;
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Regie-Rapport" }),
    ctx.main,
    ctx.ed,
    el("div", { "class": "actions", id: "regclose" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "regie", role: "dialog", "aria-modal": "true", "aria-label": "Regie-Rapport" },
    [sheet]
  );
  ctx.say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };

  ctx.newBtn.addEventListener("click", function () {
    if (ctx.site) regieEdit(ctx, null, null);
  });
  ctx.genBtn.addEventListener("click", function () {
    if (ctx.site) openRegieGen(ctx.site);
  });
  ctx.inp.addEventListener("input", function () {
    regieSuggest(ctx);
    const nr = regieCurNr(ctx);
    if (siteByNr(nr) && nr !== ctx.site) regiePick(ctx, nr);
    else if (!siteByNr(nr)) {
      ctx.site = "";
      ctx.nm.textContent = "";
      ctx.list.textContent = "";
      ctx.newBtn.hidden = true;
      ctx.say("");
    }
  });
  ctx.inp.addEventListener("focus", function () {
    ctx.sug._f = 0;
    regieSuggest(ctx);
  });
  close.addEventListener("click", closeRegie);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeRegie();
  });
  document.body.appendChild(ov);
  if (pre.nr) {
    ctx.inp.value = pre.nr;
    regiePick(ctx, pre.nr);
  } else regieSuggest(ctx);
  if (pre.draft && pre.nr) {
    ctx.site = pre.nr;
    regieEdit(ctx, null, pre.draft);
  }
}

function regieCurNr(ctx) {
  const m = /^(\S+)/.exec(ctx.inp.value.trim());
  return m ? m[1] : "";
}

function regieSuggest(ctx) {
  const q = ctx.inp.value.trim(),
    items = sitesFind(q, 40);
  ctx.sug.textContent = "";
  ctx.sug.scrollTop = 0;
  if (q && items.length === 1 && items[0].nr === regieCurNr(ctx) && ctx.site === items[0].nr) {
    ctx.sug.hidden = true;
    fitBox(ctx.inp, ctx.sug);
    return;
  }
  ctx.sug.hidden = !items.length;
  fitBox(ctx.inp, ctx.sug);
  items.forEach(function (x) {
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: x.nr }));
    t.appendChild(document.createTextNode(x.n || ""));
    ctx.sug.appendChild(
      tapRow(t, function () {
        ctx.inp.value = x.nr;
        ctx.sug.hidden = true;
        fitBox(ctx.inp, ctx.sug);
        regiePick(ctx, x.nr);
      })
    );
  });
  arrows(ctx.sug);
}

async function regiePick(ctx, nr) {
  ctx.site = nr;
  const info = siteByNr(nr);
  ctx.nm.textContent = nr ? (info ? info.n || "" : "Diese Nummer steht nicht in der Baustellen-Liste.") : "";
  ctx.list.textContent = "";
  ctx.newBtn.hidden = !nr;
  ctx.genBtn.hidden = !nr || !isStaff();
  ctx.dbox.textContent = "";
  if (!nr) return;
  dateienLoad(nr, "regie", ctx.dbox);
  await regieLoadList(ctx);
}

async function regieLoadList(ctx) {
  if (!sb || !user) {
    ctx.say("Bitte zuerst anmelden.", "bad");
    return;
  }
  ctx.say("Einen Moment …");
  try {
    const r = await sb.rpc("regie_list", { p_site: ctx.site });
    if (r.error && !navigator.onLine) {
      ctx.say("");
      return;
    }
    if (r.error) {
      ctx.say(regieMeldung(r.error), "bad");
      return;
    }
    ctx.rows = r.data || [];
    ctx.say("");
    regieDrawList(ctx);
  } catch (e) {
    ctx.say(regieMeldung(e), "bad");
  }
}

function regieMeldung(er) {
  const m = String((er && er.message) || er || "");
  if (/regie_/i.test(m) && /schema cache|does not exist|could not find/i.test(m))
    return (
      "Die Regie-Rapporte sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt). Technische Meldung: " +
      m.slice(0, 140)
    );
  return sharedMsg(er);
}

function regieNextNr(ctx) {
  let m = 0;
  (ctx.rows || []).forEach(function (r) {
    if (r.nr > m) m = r.nr;
  });
  return m + 1;
}

function regieDrawList(ctx) {
  ctx.list.textContent = "";
  ctx.list.hidden = !ctx.rows.length;
  ctx.rows.forEach(function (r) {
    const d = rgNorm(r.data),
      u = r.updated ? new Date(r.updated) : null;
    const t = el("div", { "class": "t" });
    t.appendChild(el("b", { text: "Nr. " + r.nr }));
    t.appendChild(
      el("small", {
        text: [
          d.sent || rgSentGet(ctx.site, r.nr) ? "✓ verschickt " + (d.sent || rgSentGet(ctx.site, r.nr)) : "",
          d.datum || "",
          d.auftraggeber || "",
          u ? "geändert " + dm(u) + pad(u.getFullYear() % 100) : "",
          isStaff() && r.autor ? r.autor : "",
          d.sig || d.sigU
            ? "✍ " +
              (d.sig && d.sigU
                ? "beide unterschrieben"
                : d.sig
                  ? "Auftraggeber unterschrieben"
                  : "Unternehmung unterschrieben")
            : ""
        ]
          .filter(Boolean)
          .join(" · ")
      })
    );
    ctx.list.appendChild(
      tapRow(t, function () {
        regieEdit(ctx, r.nr, d);
      })
    );
  });
  if (!ctx.rows.length)
    ctx.say(
      "Für diese Baustelle gibt es noch keinen Regie-Rapport." + (isStaff() ? "" : " Du siehst nur deine eigenen."),
      ""
    );
}

function regieField(label, node) {
  return el("div", {}, [el("div", { "class": "lbl", text: label }), node]);
}

function regieEdit(ctx, nr, d) {
  const form = {};
  form.d = rgNorm(d);
  ctx.editing = { nr: nr };
  ctx.main.hidden = true;
  ctx.ed.hidden = false;
  $("regclose").hidden = true;
  ctx.ed.textContent = "";
  const tx = function (v, ph, al) {
    return el("input", { type: "text", value: v, placeholder: ph || "", "aria-label": al || ph || "" });
  };
  const { grid, addM } = regieEditFelder(ctx, form, tx);

  const emsg = el("div", { "class": "status", role: "status" });
  form.sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" });
  form.pf = el("button", { type: "button", "class": "btn", text: "Als PDF" });
  form.del = el("button", { type: "button", "class": "btn", text: "Löschen" });
  form.del.hidden = !(isStaff() && nr);
  form.back = el("button", { type: "button", "class": "btn", text: "Zurück" });
  regieEditUnterschriftFeld(ctx, form, tx);

  form.title = el("h3", {
    text: "Regie-Rapport " + (ctx.editing.nr ? "Nr. " + ctx.editing.nr : "(neu)") + " · Baustelle " + ctx.site
  });
  ctx.ed.appendChild(form.title);
  ctx.ed.appendChild(regieField("Regie-Nr. (leer lassen = automatisch)", form.fnr));
  ctx.ed.appendChild(regieField("Datum", form.fd));
  ctx.ed.appendChild(regieField("Auftraggeber", form.fa));
  ctx.ed.appendChild(regieField("Baustelle", form.fb));
  ctx.ed.appendChild(regieField("Montag der Woche (füllt die Datumszeile)", form.fm));
  ctx.ed.appendChild(regieField("Ausgeführte Arbeiten", form.fw));
  ctx.ed.appendChild(regieField("Stunden", grid));
  ctx.ed.appendChild(regieField("Transporte", form.ftr));
  ctx.ed.appendChild(regieField("Material (Bezeichnung · Einheit · Total)", form.matBox));
  ctx.ed.appendChild(addM);
  ctx.ed.appendChild(regieField("Total", form.ft));
  ctx.ed.appendChild(form.fcR.node);
  ctx.ed.appendChild(form.sigBox);
  form.sentBtn = el("button", { type: "button", "class": "btn" });

  form.sentBtn.addEventListener("click", function () {
    return regieEditGesendet(ctx, form);
  });
  ctx.ed.appendChild(form.sentBtn);
  ctx.ed.appendChild(emsg);
  ctx.ed.appendChild(el("div", { "class": "actions" }, [form.sv, form.pf, form.del, form.back]));
  regieEditSigDraw(form, ctx);
  regieEditSentSync(form);
  form.es = function (t, c) {
    emsg.textContent = t || "";
    emsg.className = "status" + (c ? " " + c : "");
  };

  form.sv.addEventListener("click", function () {
    return regieEditSpeichern(ctx, form);
  });
  form.pf.addEventListener("click", function () {
    return regieEditPdf(ctx, form);
  });
  form.del.addEventListener("click", function () {
    return regieEditLoeschen(ctx, form);
  });
  form.back.addEventListener("click", function () {
    ctx.ed.hidden = true;
    ctx.main.hidden = false;
    $("regclose").hidden = false;
    ctx.editing = null;
    regieLoadList(ctx);
    window.scrollTo(0, 0);
  });
}

/* Eingabefelder: Kopf, Arbeiten, Stunden, Material, Total, Fotos */
function regieEditFelder(ctx, form, tx) {
  form.fnr = tx(
    form.d.rnr,
    ctx.editing.nr ? "Nr. " + ctx.editing.nr + " (automatisch)" : "automatisch: Nr. " + regieNextNr(ctx),
    "Regie-Nr."
  );
  form.fd = tx(form.d.datum, "z. B. 5.10.2026", "Datum");
  form.fa = tx(form.d.auftraggeber, "Auftraggeber", "Auftraggeber");
  form.fb = tx(form.d.baustelle, "Baustelle (Text für das PDF)", "Baustelle");
  form.fm = el("input", { type: "date", "aria-label": "Montag der Woche" });
  form.fm.value = form.d.montag || "";
  form.fw = el("textarea", { "class": "bulk", "aria-label": "Ausgeführte Arbeiten", maxlength: "5000" });
  form.fw.value = form.d.arbeiten;
  form.fw.style.minHeight = "130px";
  const grid = el("div", { "class": "rg" });
  grid.appendChild(el("div", { "class": "rgh", text: "" }));
  RG_DAYS.forEach(function (n) {
    grid.appendChild(el("div", { "class": "rgh", text: n }));
  });
  form.rin = form.d.rows.map(function (r) {
    const l = el("input", { type: "text", value: r.l, "aria-label": "Bezeichnung" });
    grid.appendChild(l);
    const hs = r.h.map(function (v, i) {
      const h = el("input", { type: "text", inputmode: "decimal", value: v, "aria-label": RG_DAYS[i] + " Stunden" });
      grid.appendChild(h);
      return h;
    });
    return { l: l, hs: hs };
  });
  form.ftr = tx(form.d.transporte, "Transporte (Text)", "Transporte");
  form.matBox = el("div", { "class": "rgm" });
  form.mrows = [];

  form.d.mat.forEach(regieEditAddMat.bind(null, form));
  if (!form.d.mat.length) regieEditAddMat(form);

  form.mrows.forEach(function (m) {
    if (/kleinmaterial/i.test(m.b.value) && m.t.value.trim() && m.t.value.trim() !== rgFmt(regieEditKmSum(form)))
      m.t.dataset.man = "1";
  });
  ctx.ed.addEventListener("input", regieEditKmSync.bind(null, form));
  regieEditKmSync(form);
  const addM = el("button", { type: "button", "class": "btn", text: "+ Material-Zeile" });
  addM.addEventListener("click", function () {
    regieEditAddMat(form);
  });
  form.ft = tx(form.d.total, "Total (Text)", "Total");
  form.fcR = fotoCtl("regie", ctx.site + "|" + (ctx.editing.nr || "n" + fotoRid()));
  if (ctx.editing.nr) form.fcR.load();
  form.sentVal = form.d.sent || (ctx.editing.nr ? rgSentGet(ctx.site, ctx.editing.nr) : "");
  return { grid, addM };
}

/* Unterschrift: Auftraggeber oder Unternehmer, Vorschau */
function regieEditUnterschriftFeld(ctx, form, tx) {
  form.SL = {
    A: {
      st: form.d.sig || null,
      nm: form.d.sig ? form.d.sig.name : "",
      label: "Bauleiter / Auftraggeber",
      ph: "Name in Druckschrift (z. B. Peter Keller, Bauleiter)"
    },
    U: {
      st: form.d.sigU || null,
      nm: form.d.sigU ? form.d.sigU.name : "",
      label: "Unternehmung",
      ph: "Name in Druckschrift (z. B. Max Muster, Polier)"
    }
  };
  form.curK = !form.SL.A.st && form.SL.U.st ? "A" : "A";
  form.sigName = tx("", "", "Name Unterzeichner");
  form.tabA = el("button", { type: "button", "class": "btn", style: "flex:1;padding:10px 6px" });
  form.tabU = el("button", { type: "button", "class": "btn", style: "flex:1;padding:10px 6px" });
  form.prev = el("div", {
    style:
      "min-height:96px;border:2px dashed " +
      "var(--line);border-radius:12px;background:#fff;display:flex;align-items:center;" +
      "justify-content:center;margin:6px 0;padding:6px"
  });
  form.info = el("div", { "class": "mut" });
  form.go = el("button", { type: "button", "class": "btn primary", text: "✍ Unterschreiben" });
  form.rm = el("button", { type: "button", "class": "btn", text: "Unterschrift entfernen" });
  form.sigBox = el("div", { style: "margin-bottom:14px" }, [
    el("div", { "class": "lbl", text: "Unterschrift" }),
    el("div", { style: "display:flex;gap:8px;margin:6px 0" }, [form.tabA, form.tabU]),
    form.sigName,
    form.prev,
    el("div", { "class": "actions" }, [form.go, form.rm]),
    form.info
  ]);

  form.sigName.addEventListener("input", function () {
    form.SL[form.curK].nm = form.sigName.value;
  });
  form.tabA.addEventListener("click", function () {
    form.SL[form.curK].nm = form.sigName.value;
    form.curK = "A";
    regieEditSigDraw(form, ctx);
  });
  form.tabU.addEventListener("click", function () {
    form.SL[form.curK].nm = form.sigName.value;
    form.curK = "U";
    regieEditSigDraw(form, ctx);
  });
  form.go.addEventListener("click", function () {
    return regieEditUnterschreiben(ctx, form);
  });
  form.rm.addEventListener("click", function () {
    if (!confirm("Unterschrift entfernen? Der Rapport kann danach wieder geändert werden.")) return;
    form.SL[form.curK].st = null;
    regieEditSigDraw(form, ctx);
  });
}

/* Unterschrift erfassen */
function regieEditUnterschreiben(ctx, form) {
  const z = form.SL[form.curK];
  if (!form.sigName.value.trim()) {
    form.es("Bitte zuerst den Namen eintragen (" + z.label + ").", "bad");
    form.sigName.focus();
    return;
  }
  form.es("");
  sigPad(function (o) {
    const t = new Date();
    z.st = {
      img: o.img,
      w: o.w,
      h: o.h,
      name: form.sigName.value.trim(),
      ts: dmy(t) + ", " + pad(t.getHours()) + ":" + pad(t.getMinutes()) + " Uhr"
    };
    regieEditSigDraw(form, ctx);
  });
}

/* Als gesendet markieren oder zurücknehmen */
async function regieEditGesendet(ctx, form) {
  regieEditSetSent(form, ctx, !form.sentVal);
  regieEditSentSync(form);
  if (ctx.editing.nr) {
    await regieEditSilentSave(form, ctx);
    form.es(form.sentVal ? "Als verschickt markiert." : "Markierung entfernt.", "ok");
    return;
  }
  if (!form.sentVal) {
    form.es("");
    return;
  }
  form.es("Einen Moment …");
  let okS = false;
  try {
    okS = await regieEditEnsureSaved(form, ctx);
  } catch (e) {
    logFehler("09_speicher_menue sentBtn click", e);
  }
  if (okS) {
    rgSentSet(ctx.site, ctx.editing.nr, true);
    form.es("Gespeichert als Nr. " + ctx.editing.nr + " und als verschickt markiert.", "ok");
  } else {
    regieEditSetSent(form, ctx, false);
    regieEditSentSync(form);
    form.es("Nicht markiert: Das Rapport konnte nicht gespeichert werden (Internet?).", "bad");
  }
}

/* Speichern (bei fehlender Verbindung in die Warteschlange) */
async function regieEditSpeichern(ctx, form) {
  if (isDemo()) {
    form.es(DEMO_MSG, "bad");
    return;
  }
  if (!sb || !user) {
    form.es("Bitte zuerst anmelden.", "bad");
    return;
  }
  form.es("Einen Moment …");
  try {
    if (!navigator.onLine || ctx.editing.qid) {
      await regieEditViaQueue(form, ctx);
      closeRegie();
      toast("Regie-Rapport gespeichert ✓");
      return;
    }
    const r = await sb.rpc("regie_save", { p_site: ctx.site, p_nr: ctx.editing.nr, p_data: regieEditCollect(form) });
    if (r.error && isNetErr(r.error)) {
      await regieEditViaQueue(form, ctx);
      closeRegie();
      toast("Regie-Rapport gespeichert ✓");
      return;
    }
    if (r.error) {
      form.es(regieMeldung(r.error), "bad");
      return;
    }
    if (!ctx.editing.nr) await form.fcR.move(ctx.site + "|" + r.data);
    ctx.editing.nr = r.data;
    form.title.textContent = "Regie-Rapport Nr. " + r.data + " · Baustelle " + ctx.site;
    closeRegie();
    toast("Regie-Rapport Nr. " + r.data + " gespeichert ✓");
  } catch (e) {
    form.es(regieMeldung(e), "bad");
  }
}

/* PDF erstellen und teilen */
async function regieEditPdf(ctx, form) {
  form.es("Einen Moment …");
  try {
    await regieEditEnsureSaved(form, ctx);
  } catch (e) {
    logFehler("09_speicher_menue pf click", e);
  }
  let doc = null;
  try {
    doc = buildRegiePdf(ctx.editing.nr || "", regieEditCollect(form));
  } catch (e) {
    logFehler("09_speicher_menue pf click", e);
  }
  if (!doc) {
    form.es("Das PDF konnte nicht erstellt werden.", "bad");
    return;
  }
  let fw = "";
  try {
    const fa = await form.fcR.all();
    fw = fotoHinweis(fa);
    fotoPdf(doc, fa, "Regie-Rapport " + (ctx.editing.nr ? "Nr. " + ctx.editing.nr : "") + " · " + ctx.site);
  } catch (e) {
    logFehler("Regie: Fotos ins PDF", e);
    fw = "Die Fotos konnten nicht ins PDF übernommen werden.";
  }
  if (isDemo()) {
    demoPdf(doc, "Regie-Rapport");
    return;
  }
  let fn =
      "Regie-Rapport_" +
      ctx.site +
      "_Nr" +
      (form.fnr.value.trim().replace(/[^\w-]+/g, "") || ctx.editing.nr || "neu") +
      ".pdf",
    blob = doc.output("blob"),
    file = null;
  try {
    file = new File([blob], fn, { type: "application/pdf" });
  } catch (e) {
    logFehler("09_speicher_menue pf click", e);
  }
  if (isMobile() && file && navigator.share && (!navigator.canShare || navigator.canShare({ files: [file] }))) {
    try {
      await navigator.share({ files: [file], title: fn.replace(/\.pdf$/, "") });
      regieEditSetSent(form, ctx, true);
      regieEditSentSync(form);
      await regieEditSilentSave(form, ctx);
      form.es(fw ? "Als verschickt markiert. " + fw : "Als verschickt markiert.", fw ? "bad" : "ok");
      return;
    } catch (e) {
      if (e && e.name === "AbortError") return;
    }
  }
  showFallback(blob, doc, fn, file, "Regie-Rapport");
  regieEditSetSent(form, ctx, true);
  regieEditSentSync(form);
  await regieEditSilentSave(form, ctx);
  form.es(fw, fw ? "bad" : "");
}

/* Regierapport löschen (nur Büro und Admin) */
async function regieEditLoeschen(ctx, form) {
  if (!ctx.editing.nr || !confirm("Regie-Rapport Nr. " + ctx.editing.nr + " löschen?")) return;
  try {
    const r = await sb.rpc("regie_delete", { p_site: ctx.site, p_nr: ctx.editing.nr });
    if (r.error) {
      form.es(regieMeldung(r.error), "bad");
      return;
    }
    await form.fcR.removeAll();
    form.back.click();
  } catch (e) {
    form.es(regieMeldung(e), "bad");
  }
}

function regieEditAddMat(form, m) {
  if (form.mrows.length >= RG_MAT) return;
  m = m || { b: "", e: "", t: "" };
  const b = el("input", { type: "text", value: m.b, placeholder: "Material", "aria-label": "Material" }),
    e = el("input", { type: "text", value: m.e, placeholder: "Einheit", "aria-label": "Einheit" }),
    t = el("input", { type: "text", value: m.t, placeholder: "Total", "aria-label": "Total" });
  form.matBox.appendChild(b);
  form.matBox.appendChild(e);
  form.matBox.appendChild(t);
  form.mrows.push({ b: b, e: e, t: t });
}

/* Kleinmaterial: Total = alle Stunden aller Zeilen zusammen (bleibt von Hand änderbar) */
function regieEditKmSum(form) {
  let t = 0;
  form.rin.forEach(function (r) {
    t += rgSum(
      r.hs.map(function (h) {
        return h.value;
      })
    );
  });
  return t;
}

function regieEditKmSync(form, ev) {
  form.mrows.forEach(function (m) {
    if (!/kleinmaterial/i.test(m.b.value)) return;
    if (ev && ev.target === m.t) {
      m.t.dataset.man = "1";
      return;
    }
    if (m.t.dataset.man === "1") return;
    const v = rgFmt(regieEditKmSum(form));
    m.t.value = v;
    if (v && !m.e.value.trim()) m.e.value = "Std.";
  });
}

function regieEditSetSent(form, ctx, on) {
  form.sentVal = on ? dm(new Date()) + pad(new Date().getFullYear() % 100) : "";
  rgSentSet(ctx.site, ctx.editing.nr, on);
}

function regieEditApplyLock(form, ctx) {
  const lock = !!(form.SL.A.st || form.SL.U.st);
  [].slice.call(ctx.ed.querySelectorAll("input,textarea,select,button")).forEach(function (n) {
    if (form.sigBox.contains(n) || n === form.sv || n === form.pf || n === form.back || n === form.del) return;
    n.disabled = lock;
  });
}

function regieEditSigDraw(form, ctx) {
  const z = form.SL[form.curK];
  form.tabA.textContent = (form.SL.A.st ? "✓ " : "") + "Auftraggeber";
  form.tabU.textContent = (form.SL.U.st ? "✓ " : "") + "Unternehmung";
  form.tabA.className = "btn" + (form.curK === "A" ? " primary" : "");
  form.tabU.className = "btn" + (form.curK === "U" ? " primary" : "");
  form.tabA.setAttribute("aria-pressed", form.curK === "A" ? "true" : "false");
  form.tabU.setAttribute("aria-pressed", form.curK === "U" ? "true" : "false");
  form.sigName.value = z.st ? z.st.name : z.nm;
  form.sigName.placeholder = z.ph;
  form.sigName.setAttribute("aria-label", "Name " + z.label);
  form.sigName.disabled = !!z.st;
  form.prev.textContent = "";
  if (z.st) {
    form.prev.appendChild(
      el("img", { src: z.st.img, alt: "Unterschrift " + z.label, style: "max-width:100%;max-height:130px" })
    );
    form.info.textContent =
      "Unterschrieben am " +
      z.st.ts +
      ". Der Rapport ist gesperrt. Zum Ändern erst die Unterschrift entfernen. Zum Sichern «Speichern» tippen.";
  } else {
    form.prev.appendChild(
      el("span", {
        "class": "mut",
        text: "Noch nicht unterschrieben. «Unterschreiben» tippen und das Handy quer halten."
      })
    );
    form.info.textContent =
      form.SL.A.st || form.SL.U.st
        ? "Der Rapport ist gesperrt, weil die andere Seite schon unterschrieben hat."
        : "Wer unterschreibt, oben antippen. Beide können unterschreiben.";
  }
  form.go.hidden = !!z.st;
  form.rm.hidden = !z.st;
  regieEditApplyLock(form, ctx);
}

function regieEditCollect(form) {
  return {
    sent: form.sentVal,
    rnr: form.fnr.value.trim().slice(0, 12),
    datum: form.fd.value.trim(),
    auftraggeber: form.fa.value.trim(),
    baustelle: form.fb.value.trim(),
    montag: form.fm.value,
    arbeiten: form.fw.value,
    transporte: form.ftr.value.trim(),
    total: form.ft.value.trim(),
    rows: form.rin.map(function (r) {
      return {
        l: r.l.value,
        h: r.hs.map(function (h) {
          return h.value.trim();
        })
      };
    }),
    mat: form.mrows
      .map(function (m) {
        return { b: m.b.value.trim(), e: m.e.value.trim(), t: m.t.value.trim() };
      })
      .filter(function (m) {
        return m.b || m.e || m.t;
      }),
    sig: form.SL.A.st,
    sigU: form.SL.U.st
  };
}

function regieEditSentSync(form) {
  const v = form.sentVal;
  form.sentBtn.hidden = false;
  form.sentBtn.textContent = v ? "✓ Verschickt " + v + " (Markierung entfernen)" : "Als verschickt markieren";
  form.sentBtn.setAttribute("aria-pressed", v ? "true" : "false");
}

async function regieEditViaQueue(form, ctx) {
  ctx.editing.qid = ctx.editing.qid || "q" + fotoRid();
  await oqPutRec({
    qid: ctx.editing.qid,
    rpc: "regie_save",
    kind: "regie",
    abn: false,
    site: ctx.site,
    nr: ctx.editing.nr || null,
    data: regieEditCollect(form),
    from: form.fcR.ref
  });
  if (navigator.onLine) {
    const mp = await oqSync();
    if (mp[ctx.editing.qid]) {
      ctx.editing.nr = mp[ctx.editing.qid];
      form.fcR.ref = ctx.site + "|" + ctx.editing.nr;
      delete ctx.editing.qid;
      form.title.textContent = "Regie-Rapport Nr. " + ctx.editing.nr + " · Baustelle " + ctx.site;
      regieEditSentSync(form);
    }
  }
  return true;
}

async function regieEditSilentSave(form, ctx) {
  try {
    if (isDemo() || !sb || !user) return;
    if (!navigator.onLine || ctx.editing.qid) {
      await regieEditViaQueue(form, ctx);
      return;
    }
    if (ctx.editing.nr)
      await sb.rpc("regie_save", { p_site: ctx.site, p_nr: ctx.editing.nr, p_data: regieEditCollect(form) });
  } catch (e) {
    logFehler("09_speicher_menue silentSave", e);
  }
}

async function regieEditEnsureSaved(form, ctx) {
  if (ctx.editing.nr) return true;
  if (!sb || !user || isDemo()) return false;
  if (!navigator.onLine || ctx.editing.qid) return await regieEditViaQueue(form, ctx);
  const r = await sb.rpc("regie_save", { p_site: ctx.site, p_nr: null, p_data: regieEditCollect(form) });
  if (r.error) {
    if (isNetErr(r.error)) return await regieEditViaQueue(form, ctx);
    form.es(regieMeldung(r.error), "bad");
    return false;
  }
  await form.fcR.move(ctx.site + "|" + r.data);
  ctx.editing.nr = r.data;
  form.title.textContent = "Regie-Rapport Nr. " + r.data + " · Baustelle " + ctx.site;
  regieEditSentSync(form);
  return true;
}

/* ---------- Menü rechts ---------- */
function closeMenu() {
  const o = $("menu");
  if (o) o.remove();
  const b = $("menuBtn");
  if (b) b.setAttribute("aria-expanded", "false");
}
