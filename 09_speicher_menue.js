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
  function mb(b) {
    const x = b / 1048576;
    return (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString().replace(".", ",") + " MB";
  }
  function bar(lbl, b, tot, col) {
    const pc = Math.max(0, Math.min(100, (b * 100) / tot)),
      f = el("div", { style: "height:100%;border-radius:7px;background:" + col + ";width:" + pc + "%" });
    return el("div", { style: "margin:10px 0" }, [
      el("div", { style: "display:flex;justify-content:space-between;gap:8px" }, [
        el("b", { text: lbl }),
        el("span", { text: mb(b) })
      ]),
      el(
        "div",
        {
          style: "height:14px;background:#e6e6ee;border-radius:7px;overflow:hidden;margin-top:4px",
          role: "img",
          "aria-label": lbl + " " + mb(b)
        },
        [f]
      )
    ]);
  }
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
          text: "Gratis-Paket von Supabase: " + mb(lim) + " Datenbank"
        })
      );
      body.appendChild(bar("Fotos (" + (d.fotos_n || 0) + ")", fo, lim, "#6a4ccf"));
      body.appendChild(bar("Rapporte, Wochen, Regie u. a.", rest, lim, "#2a1f6b"));
      body.appendChild(bar("Dateien und Offerten", da, lim, "#c79a1a"));
      body.appendChild(bar("Frei", free, lim, "#cfd3dc"));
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
            el("b", { text: (warn ? "Achtung: nur noch " : "Noch ") + mb(free) + " frei (" + (100 - pc) + " %)" }),
            el("div", {
              "class": "mut",
              style: "font-size:.85rem",
              text: warn
                ? "Bald voll. Alte Fotos und Dateien löschen oder bei Supabase auf ein grösseres Paket wechseln, sonst können keine Daten mehr gespeichert werden."
                : "Regie-Rapporte, Abnahmen und Fotos werden nach 14 Tagen automatisch gelöscht. Ab 80 % erscheint eine rote Warnung."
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
            text: "Fotos, Dateien und Offerten (Gratis: " + (sl === 1073741824 ? "1 GB" : mb(sl)) + ")"
          })
        );
        body.appendChild(bar("Belegt", su, sl, "#6a4ccf"));
        body.appendChild(bar("Frei", sf, sl, "#cfd3dc"));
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
            [el("b", { text: (sp >= 80 ? "Achtung: nur noch " : "Noch ") + mb(sf) + " frei (" + (100 - sp) + " %)" })]
          )
        );
      }
      if (isAdmin()) umzugBox(body);
    } catch (e) {
      msg.textContent = sharedMsg(e);
    }
  })();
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
  aufraeumen();
  closeAbnahme();
  closeMenu();
  closeSites();
  closeMembers();
  closeBilanz();
  closeRegie();
  closeReport();
  hideSug();
  let site = "",
    rows = [],
    editing = null;
  const inp = el("input", {
    type: "text",
    placeholder: "Baustelle: Nummer oder Name tippen",
    autocomplete: "off",
    "aria-label": "Baustelle"
  });
  const sug = el("div", { "class": "slist pick", role: "list" });
  sug.hidden = true;
  const nm = el("div", { "class": "status" }),
    list = el("div", { "class": "slist", role: "list" }),
    msg = el("div", { "class": "status", role: "status" });
  const newBtn = el("button", { type: "button", "class": "btn primary", text: "+ Neues Abnahmeprotokoll" });
  newBtn.hidden = true;
  const ohneBtn = el("button", { type: "button", "class": "btn", text: "Ohne Baustelle" });
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const main = el("div", {}, [
    inp,
    sug,
    el("div", { "class": "actions" }, [ohneBtn]),
    nm,
    msg,
    list,
    el("div", { "class": "actions" }, [newBtn])
  ]);
  const ed = el("div", {});
  ed.hidden = true;
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Abnahmeprotokoll" }),
    main,
    ed,
    el("div", { "class": "actions", id: "abclose" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "abnahme", role: "dialog", "aria-modal": "true", "aria-label": "Abnahmeprotokoll" },
    [sheet]
  );
  const say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  function curNr() {
    const m = /^(\S+)/.exec(inp.value.trim());
    return m ? m[1] : "";
  }
  function suggest() {
    const q = inp.value.trim(),
      items = sitesFind(q, 40);
    sug.textContent = "";
    sug.scrollTop = 0;
    if (q && items.length === 1 && items[0].nr === curNr() && site === items[0].nr) {
      sug.hidden = true;
      fitBox(inp, sug);
      return;
    }
    sug.hidden = !items.length;
    fitBox(inp, sug);
    items.forEach(function (x) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: x.nr }));
      t.appendChild(document.createTextNode(x.n || ""));
      sug.appendChild(
        tapRow(t, function () {
          inp.value = x.nr;
          sug.hidden = true;
          fitBox(inp, sug);
          pick(x.nr);
        })
      );
    });
    arrows(sug);
  }
  async function pick(nr) {
    site = nr;
    const info = siteByNr(nr);
    nm.textContent = nr
      ? nr === AB_OHNE
        ? "Protokolle ohne Baustelle"
        : info
          ? info.n || ""
          : "Diese Nummer steht nicht in der Baustellen-Liste."
      : "";
    list.textContent = "";
    newBtn.hidden = !nr;
    if (!nr) return;
    await loadList();
  }
  async function loadList() {
    if (!sb || !user) {
      say("Bitte zuerst anmelden.", "bad");
      return;
    }
    say("Einen Moment …");
    try {
      const r = await sb.rpc("abnahme_list", { p_site: site });
      if (r.error && !navigator.onLine) {
        say("");
        return;
      }
      if (r.error) {
        say(abMsg(r.error), "bad");
        return;
      }
      rows = r.data || [];
      say("");
      drawList();
    } catch (e) {
      say(abMsg(e), "bad");
    }
  }
  function drawList() {
    list.textContent = "";
    list.hidden = !rows.length;
    if (!rows.length) {
      say("Für diese Baustelle gibt es noch kein Abnahmeprotokoll.");
      return;
    }
    rows.forEach(function (r) {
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
      list.appendChild(
        tapRow(t, function () {
          edit(r.nr, d);
        })
      );
    });
  }
  function edit(nr, d0) {
    let d = abNorm(d0 || abBlank()),
      cur = "m",
      firstSig = function () {
        let r = "";
        AB_SIG.forEach(function (z) {
          if (!r && (d.gew[z[0]] || d.sig[z[0]])) r = z[0];
        });
        return r || "m";
      },
      locked = function () {
        return Object.keys(d.sig).length > 0;
      };
    editing = { nr: nr };
    main.hidden = true;
    $("abclose").hidden = true;
    ed.hidden = false;
    ed.textContent = "";
    const fc = fotoCtl("regie", "ABN|" + site + "|" + (nr || "n" + fotoRid()));
    if (nr) fc.load();
    const title = el("h3", {
        text:
          "Abnahmeprotokoll " +
          (nr ? "Nr. " + nr : "(neu)") +
          (site === AB_OHNE ? " · ohne Baustelle" : " · Baustelle " + site)
      }),
      emsg = el("div", { "class": "status", role: "status" });
    const es = function (t, c) {
      emsg.textContent = t || "";
      emsg.className = "status" + (c ? " " + c : "");
    };
    const ctrls = [];
    function fld(lbl, key, ph, area) {
      const i = el(
        area ? "textarea" : "input",
        area
          ? { "class": "bulk", maxlength: "3000", placeholder: ph || "", "aria-label": lbl }
          : { type: "text", placeholder: ph || "", "aria-label": lbl, maxlength: "200" }
      );
      i.value = d[key];
      if (area) i.style.minHeight = "90px";
      i.addEventListener("input", function () {
        d[key] = i.value;
      });
      ctrls.push(i);
      ed.appendChild(el("div", { "class": "lbl", text: lbl }));
      ed.appendChild(i);
    }
    ed.appendChild(title);
    fld("Datum", "datum", "z. B. 5.11.2026");
    fld("Auftraggeber / Kunde", "auftraggeber", "Name");
    fld("Objekt / Ort", "objekt", "Adresse der Baustelle");
    (function () {
      const ai = el("input", {
          type: "text",
          maxlength: "60",
          autocomplete: "off",
          placeholder: "Abnahme: tippen oder auswählen",
          "aria-label": "Abnahme"
        }),
        asg = el("div", { "class": "slist pick", role: "list" });
      asg.hidden = true;
      ai.value = d.art;
      ctrls.push(ai);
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
              d.art = x;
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
              d.art = ai.value.trim();
              asg.hidden = true;
            })
          );
        }
      }
      ai.addEventListener("input", function () {
        d.art = ai.value;
        show();
      });
      ai.addEventListener("focus", show);
      ai.addEventListener("blur", function () {
        setTimeout(function () {
          asg.hidden = true;
        }, 200);
      });
      ed.appendChild(el("div", { "class": "lbl", text: "Abnahme" }));
      ed.appendChild(ai);
      ed.appendChild(asg);
    })();
    fld("Beschreibung / Ausgeführte Arbeiten", "arbeiten", "Was wurde abgenommen bzw. ausgeführt?", true);
    fld("Anwesend", "anwesend", "Namen");
    /* Unternehmen */
    ed.appendChild(el("div", { "class": "lbl", text: "Wer unterschreibt (Auswahl)" }));
    const gbox = el("div", { style: "display:flex;gap:14px;flex-wrap:wrap;margin:4px 0 8px" });
    [
      ["m", "Maler"],
      ["g", "Gipser"],
      ["k", "Kunde"]
    ].forEach(function (z) {
      const cb = el("input", { type: "checkbox", id: "abgew" + z[0] });
      cb.checked = !!d.gew[z[0]];
      cb.addEventListener("change", function () {
        d.gew[z[0]] = cb.checked;
        if (!cb.checked && cur === z[0]) cur = firstSig();
        sigDraw();
      });
      ctrls.push(cb);
      gbox.appendChild(el("label", { "for": "abgew" + z[0], "class": "chk" }, [cb, el("span", { text: z[1] })]));
    });
    ed.appendChild(gbox);
    /* Ergebnis */
    ed.appendChild(el("div", { "class": "lbl", text: "Ergebnis" }));
    const ebox = el("div", { style: "display:flex;flex-direction:column;gap:6px;margin:4px 0 8px" });
    AB_ERG.forEach(function (x) {
      const rb = el("input", { type: "radio", name: "aberg", id: "aberg" + x[0], value: x[0] });
      rb.checked = d.erg === x[0];
      rb.addEventListener("change", function () {
        if (rb.checked) d.erg = x[0];
      });
      ctrls.push(rb);
      ebox.appendChild(el("label", { "for": "aberg" + x[0], "class": "chk" }, [rb, el("span", { text: x[1] })]));
    });
    ed.appendChild(ebox);
    /* Mängel */
    ed.appendChild(el("div", { "class": "lbl", text: "Mängel / Bemerkungen" }));
    const mbox = el("div", { style: "display:flex;flex-direction:column;gap:8px" }),
      addM = el("button", { type: "button", "class": "btn", text: "+ Mangel" });
    function drawM() {
      mbox.textContent = "";
      d.maengel.forEach(function (m, i) {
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
            drawM();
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
            drawM();
          });
        });
        ok.addEventListener("change", function () {
          m.ok = ok.checked;
          m.okts = ok.checked ? abIso(new Date()) : "";
        });
        x.addEventListener("click", function () {
          d.maengel.splice(i, 1);
          drawM();
        });
        [t, f, x, zb].forEach(function (c) {
          c.disabled = locked();
        });
        mbox.appendChild(
          el(
            "div",
            {
              style:
                "display:flex;flex-direction:column;gap:6px;padding:8px;border:1px solid var(--line,#ddd);border-radius:10px"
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
      addM.disabled = locked();
    }
    addM.addEventListener("click", function () {
      if (d.maengel.length < 30) {
        d.maengel.push({ t: "", frist: "" });
        if (d.erg === "ohne") {
          d.erg = "mit";
          const rb = $("aberg" + "mit");
          if (rb) rb.checked = true;
        }
        drawM();
      }
    });
    ed.appendChild(mbox);
    ed.appendChild(addM);
    drawM();
    ed.appendChild(fc.node);
    /* Unterschrift */
    const sigName = el("input", {
        type: "text",
        maxlength: "80",
        "aria-label": "Name Unterzeichner",
        placeholder: "Name in Druckschrift"
      }),
      tabs = el("div", { style: "display:flex;gap:8px;margin:6px 0;flex-wrap:wrap" }),
      prev = el("div", {
        style:
          "border:1px dashed var(--line);border-radius:8px;min-height:80px;display:flex;align-items:center;justify-content:center;margin:6px 0"
      }),
      info = el("div", { "class": "mut", style: "font-size:.85rem" });
    const go = el("button", { type: "button", "class": "btn primary", text: "✍ Unterschreiben" }),
      rm = el("button", { type: "button", "class": "btn", text: "Unterschrift entfernen" });
    const names = {};
    AB_SIG.forEach(function (z) {
      names[z[0]] = "";
    });
    function sigDraw() {
      tabs.textContent = "";
      AB_SIG.filter(function (z) {
        return d.gew[z[0]] || d.sig[z[0]];
      }).forEach(function (z) {
        const b = el("button", {
          type: "button",
          "class": "btn" + (cur === z[0] ? " primary" : ""),
          style: "flex:1;padding:10px 6px",
          text: (d.sig[z[0]] ? "✓ " : "") + z[1]
        });
        b.setAttribute("aria-pressed", cur === z[0] ? "true" : "false");
        b.addEventListener("click", function () {
          names[cur] = sigName.value;
          cur = z[0];
          sigDraw();
        });
        tabs.appendChild(b);
      });
      const g = d.sig[cur];
      sigName.value = g ? g.name : names[cur];
      sigName.disabled = !!g;
      prev.textContent = "";
      if (g) {
        prev.appendChild(
          el("img", { src: g.img, alt: "Unterschrift " + cur, style: "max-width:100%;max-height:130px" })
        );
        info.textContent =
          "Unterschrieben am " + g.ts + ". Das Protokoll ist gesperrt. Zum Ändern erst alle Unterschriften entfernen.";
      } else {
        prev.appendChild(
          el("span", {
            "class": "mut",
            text: "Noch nicht unterschrieben. «Unterschreiben» tippen und das Handy quer halten."
          })
        );
        info.textContent = locked()
          ? "Das Protokoll ist gesperrt, weil schon jemand unterschrieben hat."
          : "Wer unterschreibt, oben antippen. Oben unter «Wer unterschreibt» wählst du Maler, Gipser und/oder Kunde.";
      }
      go.hidden = !!g;
      rm.hidden = !g;
      ctrls.forEach(function (c) {
        c.disabled = locked();
      });
      drawM();
    }
    go.addEventListener("click", function () {
      const nmv = sigName.value.trim();
      if (!nmv) {
        es("Bitte zuerst den Namen eintragen.", "bad");
        return;
      }
      es("");
      const k = cur;
      sigPad(function (out) {
        const t = new Date();
        d.sig[k] = {
          img: out.img,
          w: out.w,
          h: out.h,
          name: nmv,
          ts: dmy(t) + ", " + pad(t.getHours()) + ":" + pad(t.getMinutes()) + " Uhr"
        };
        sigDraw();
      });
    });
    rm.addEventListener("click", function () {
      if (!confirm("Unterschrift entfernen? Das Protokoll kann danach wieder geändert werden.")) return;
      delete d.sig[cur];
      sigDraw();
    });
    ed.appendChild(el("div", { "class": "lbl", text: "Unterschrift" }));
    ed.appendChild(tabs);
    ed.appendChild(sigName);
    ed.appendChild(prev);
    ed.appendChild(el("div", { "class": "actions" }, [go, rm]));
    ed.appendChild(info);
    const sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
      pf = el("button", { type: "button", "class": "btn", text: "Als PDF" }),
      del = el("button", { type: "button", "class": "btn", text: "Löschen" }),
      back = el("button", { type: "button", "class": "btn", text: "Zurück" });
    del.hidden = !(isStaff() && nr);
    ed.appendChild(emsg);
    ed.appendChild(el("div", { "class": "actions" }, [sv, pf, del, back]));
    cur = firstSig();
    AB_SIG.forEach(function (z) {
      if (d.sig[z[0]] && !d.sig[cur]) cur = z[0];
    });
    sigDraw();
    async function viaQueue() {
      editing.qid = editing.qid || "q" + fotoRid();
      await oqPutRec({
        qid: editing.qid,
        rpc: "abnahme_save",
        kind: "regie",
        abn: true,
        site: site,
        nr: editing.nr || null,
        data: d,
        from: fc.ref
      });
      if (navigator.onLine) {
        const mp = await oqSync();
        if (mp[editing.qid]) {
          editing.nr = mp[editing.qid];
          fc.ref = "ABN|" + site + "|" + editing.nr;
          delete editing.qid;
          title.textContent =
            "Abnahmeprotokoll Nr. " + editing.nr + (site === AB_OHNE ? " · ohne Baustelle" : " · Baustelle " + site);
        }
      }
      return editing.nr;
    }
    async function ensureSaved() {
      if (!navigator.onLine || editing.qid) return await viaQueue();
      let r;
      try {
        r = await sb.rpc("abnahme_save", { p_site: site, p_nr: editing.nr, p_data: d });
      } catch (e0) {
        r = { error: e0 };
      }
      if (r.error && isNetErr(r.error)) return await viaQueue();
      if (r.error) throw r.error;
      pushMae(site, r.data, d);
      if (!editing.nr) {
        await fc.move("ABN|" + site + "|" + r.data);
        editing.nr = r.data;
        title.textContent =
          "Abnahmeprotokoll Nr. " + r.data + (site === AB_OHNE ? " · ohne Baustelle" : " · Baustelle " + site);
      }
      return editing.nr;
    }
    sv.addEventListener("click", async function () {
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
        const n2 = await ensureSaved();
        closeAbnahme();
        toast(n2 ? "Abnahmeprotokoll Nr. " + n2 + " gespeichert ✓" : "Abnahmeprotokoll gespeichert ✓");
        if (Object.keys(d.sig).length && d.erg !== "verweigert") abKundeStatus(site);
      } catch (e) {
        es(abMsg(e), "bad");
      } finally {
        sv.disabled = false;
      }
    });
    pf.addEventListener("click", async function () {
      es("Einen Moment …");
      try {
        if (!isDemo() && sb && user) await ensureSaved();
      } catch (e) {
        logFehler("09_speicher_menue pf click", e);
      }
      let si = site === AB_OHNE ? null : siteByNr(site),
        doc = null;
      try {
        doc = buildAbnahmePdf(editing.nr || "", site, si ? si.n : "", d);
      } catch (e) {
        logFehler("09_speicher_menue pf click", e);
      }
      if (!doc) {
        es("Das PDF konnte nicht erstellt werden.", "bad");
        return;
      }
      let fw = "";
      try {
        const fa = await fc.all();
        fw = fotoHinweis(fa);
        fotoPdf(
          doc,
          fa,
          "Abnahmeprotokoll " + (editing.nr ? "Nr. " + editing.nr : "") + (site === AB_OHNE ? "" : " · " + site)
        );
      } catch (e) {
        logFehler("Abnahme: Fotos ins PDF", e);
        fw = "Die Fotos konnten nicht ins PDF übernommen werden.";
      }
      if (isDemo()) {
        demoPdf(doc, "Abnahmeprotokoll");
        return;
      }
      const fn = "Abnahmeprotokoll_" + site + "_Nr" + (editing.nr || "neu") + ".pdf";
      es(fw, fw ? "bad" : "");
      await sharePdf(doc, fn, "Abnahmeprotokoll");
    });
    del.addEventListener("click", async function () {
      if (!editing.nr || !confirm("Abnahmeprotokoll Nr. " + editing.nr + " löschen?")) return;
      try {
        const r = await sb.rpc("abnahme_delete", { p_site: site, p_nr: editing.nr });
        if (r.error) {
          es(abMsg(r.error), "bad");
          return;
        }
        await fc.removeAll();
        back.click();
      } catch (e) {
        es(abMsg(e), "bad");
      }
    });
    back.addEventListener("click", function () {
      ed.hidden = true;
      main.hidden = false;
      $("abclose").hidden = false;
      editing = null;
      loadList();
    });
  }
  newBtn.addEventListener("click", function () {
    if (site) edit(null, null);
  });
  ohneBtn.addEventListener("click", function () {
    inp.value = "Ohne Baustelle";
    sug.hidden = true;
    fitBox(inp, sug);
    pick(AB_OHNE);
  });
  inp.addEventListener("input", function () {
    suggest();
    const nr = curNr();
    if (siteByNr(nr) && nr !== site) pick(nr);
    else if (!siteByNr(nr)) {
      site = "";
      nm.textContent = "";
      list.textContent = "";
      newBtn.hidden = true;
      say("");
    }
  });
  inp.addEventListener("focus", function () {
    sug._f = 0;
    suggest();
  });
  close.addEventListener("click", closeAbnahme);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeAbnahme();
  });
  document.body.appendChild(ov);
  suggest();
}

function openRegie(pre) {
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
  let site = "",
    rows = [],
    editing = null; /* editing: {nr|null, d} */
  const inp = el("input", {
    type: "text",
    placeholder: "Baustelle: Nummer oder Name tippen",
    autocomplete: "off",
    "aria-label": "Baustelle"
  });
  const sug = el("div", { "class": "slist pick", role: "list" });
  sug.hidden = true;
  const nm = el("div", { "class": "status" }),
    list = el("div", { "class": "slist", role: "list" }),
    msg = el("div", { "class": "status", role: "status" });
  const newBtn = el("button", { type: "button", "class": "btn primary", text: "+ Neuer Regie-Rapport" });
  newBtn.hidden = true;
  const close = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const dbox = el("div", {});
  const genBtn = el("button", { type: "button", "class": "btn", text: "Aus Rapporten erstellen" });
  genBtn.hidden = true;
  const main = el("div", { "class": "regmain" }, [
    inp,
    sug,
    nm,
    msg,
    list,
    el("div", { "class": "actions" }, [newBtn, genBtn]),
    dbox
  ]);
  const ed = el("div", { "class": "regedit" });
  ed.hidden = true;
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Regie-Rapport" }),
    main,
    ed,
    el("div", { "class": "actions", id: "regclose" }, [close])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "regie", role: "dialog", "aria-modal": "true", "aria-label": "Regie-Rapport" },
    [sheet]
  );
  const say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };
  function curNr() {
    const m = /^(\S+)/.exec(inp.value.trim());
    return m ? m[1] : "";
  }
  function suggest() {
    const q = inp.value.trim(),
      items = sitesFind(q, 40);
    sug.textContent = "";
    sug.scrollTop = 0;
    if (q && items.length === 1 && items[0].nr === curNr() && site === items[0].nr) {
      sug.hidden = true;
      fitBox(inp, sug);
      return;
    }
    sug.hidden = !items.length;
    fitBox(inp, sug);
    items.forEach(function (x) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: x.nr }));
      t.appendChild(document.createTextNode(x.n || ""));
      sug.appendChild(
        tapRow(t, function () {
          inp.value = x.nr;
          sug.hidden = true;
          fitBox(inp, sug);
          pick(x.nr);
        })
      );
    });
    arrows(sug);
  }
  async function pick(nr) {
    site = nr;
    const info = siteByNr(nr);
    nm.textContent = nr ? (info ? info.n || "" : "Diese Nummer steht nicht in der Baustellen-Liste.") : "";
    list.textContent = "";
    newBtn.hidden = !nr;
    genBtn.hidden = !nr || !isStaff();
    dbox.textContent = "";
    if (!nr) return;
    dateienLoad(nr, "regie", dbox);
    await loadList();
  }
  async function loadList() {
    if (!sb || !user) {
      say("Bitte zuerst anmelden.", "bad");
      return;
    }
    say("Einen Moment …");
    try {
      const r = await sb.rpc("regie_list", { p_site: site });
      if (r.error && !navigator.onLine) {
        say("");
        return;
      }
      if (r.error) {
        say(regieMsg(r.error), "bad");
        return;
      }
      rows = r.data || [];
      say("");
      drawList();
    } catch (e) {
      say(regieMsg(e), "bad");
    }
  }
  function regieMsg(er) {
    const m = String((er && er.message) || er || "");
    if (/regie_/i.test(m) && /schema cache|does not exist|could not find/i.test(m))
      return (
        "Die Regie-Rapporte sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt). Technische Meldung: " +
        m.slice(0, 140)
      );
    return sharedMsg(er);
  }
  function nextNr() {
    let m = 0;
    (rows || []).forEach(function (r) {
      if (r.nr > m) m = r.nr;
    });
    return m + 1;
  }
  function drawList() {
    list.textContent = "";
    list.hidden = !rows.length;
    rows.forEach(function (r) {
      const d = rgNorm(r.data),
        u = r.updated ? new Date(r.updated) : null;
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: "Nr. " + r.nr }));
      t.appendChild(
        el("small", {
          text: [
            d.sent || rgSentGet(site, r.nr) ? "✓ verschickt " + (d.sent || rgSentGet(site, r.nr)) : "",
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
      list.appendChild(
        tapRow(t, function () {
          edit(r.nr, d);
        })
      );
    });
    if (!rows.length)
      say(
        "Für diese Baustelle gibt es noch keinen Regie-Rapport." + (isStaff() ? "" : " Du siehst nur deine eigenen."),
        ""
      );
  }
  function field(label, node) {
    return el("div", {}, [el("div", { "class": "lbl", text: label }), node]);
  }
  function edit(nr, d) {
    d = rgNorm(d);
    editing = { nr: nr };
    main.hidden = true;
    ed.hidden = false;
    $("regclose").hidden = true;
    ed.textContent = "";
    const tx = function (v, ph, al) {
      return el("input", { type: "text", value: v, placeholder: ph || "", "aria-label": al || ph || "" });
    };
    const fnr = tx(
        d.rnr,
        editing.nr ? "Nr. " + editing.nr + " (automatisch)" : "automatisch: Nr. " + nextNr(),
        "Regie-Nr."
      ),
      fd = tx(d.datum, "z. B. 5.10.2026", "Datum"),
      fa = tx(d.auftraggeber, "Auftraggeber", "Auftraggeber"),
      fb = tx(d.baustelle, "Baustelle (Text für das PDF)", "Baustelle");
    const fm = el("input", { type: "date", "aria-label": "Montag der Woche" });
    fm.value = d.montag || "";
    const fw = el("textarea", { "class": "bulk", "aria-label": "Ausgeführte Arbeiten", maxlength: "5000" });
    fw.value = d.arbeiten;
    fw.style.minHeight = "130px";
    const grid = el("div", { "class": "rg" });
    grid.appendChild(el("div", { "class": "rgh", text: "" }));
    RG_DAYS.forEach(function (n) {
      grid.appendChild(el("div", { "class": "rgh", text: n }));
    });
    const rin = d.rows.map(function (r) {
      const l = el("input", { type: "text", value: r.l, "aria-label": "Bezeichnung" });
      grid.appendChild(l);
      const hs = r.h.map(function (v, i) {
        const h = el("input", { type: "text", inputmode: "decimal", value: v, "aria-label": RG_DAYS[i] + " Stunden" });
        grid.appendChild(h);
        return h;
      });
      return { l: l, hs: hs };
    });
    const ftr = tx(d.transporte, "Transporte (Text)", "Transporte");
    const matBox = el("div", { "class": "rgm" }),
      mrows = [];
    function addMat(m) {
      if (mrows.length >= RG_MAT) return;
      m = m || { b: "", e: "", t: "" };
      const b = el("input", { type: "text", value: m.b, placeholder: "Material", "aria-label": "Material" }),
        e = el("input", { type: "text", value: m.e, placeholder: "Einheit", "aria-label": "Einheit" }),
        t = el("input", { type: "text", value: m.t, placeholder: "Total", "aria-label": "Total" });
      matBox.appendChild(b);
      matBox.appendChild(e);
      matBox.appendChild(t);
      mrows.push({ b: b, e: e, t: t });
    }
    d.mat.forEach(addMat);
    if (!d.mat.length) addMat();
    /* Kleinmaterial: Total = alle Stunden aller Zeilen zusammen (bleibt von Hand änderbar) */
    function kmSum() {
      let t = 0;
      rin.forEach(function (r) {
        t += rgSum(
          r.hs.map(function (h) {
            return h.value;
          })
        );
      });
      return t;
    }
    function kmSync(ev) {
      mrows.forEach(function (m) {
        if (!/kleinmaterial/i.test(m.b.value)) return;
        if (ev && ev.target === m.t) {
          m.t.dataset.man = "1";
          return;
        }
        if (m.t.dataset.man === "1") return;
        const v = rgFmt(kmSum());
        m.t.value = v;
        if (v && !m.e.value.trim()) m.e.value = "Std.";
      });
    }
    mrows.forEach(function (m) {
      if (/kleinmaterial/i.test(m.b.value) && m.t.value.trim() && m.t.value.trim() !== rgFmt(kmSum()))
        m.t.dataset.man = "1";
    });
    ed.addEventListener("input", kmSync);
    kmSync();
    const addM = el("button", { type: "button", "class": "btn", text: "+ Material-Zeile" });
    addM.addEventListener("click", function () {
      addMat();
    });
    const ft = tx(d.total, "Total (Text)", "Total");
    const fcR = fotoCtl("regie", site + "|" + (editing.nr || "n" + fotoRid()));
    if (editing.nr) fcR.load();
    let sentVal = d.sent || (editing.nr ? rgSentGet(site, editing.nr) : "");
    function setSent(on) {
      sentVal = on ? dm(new Date()) + pad(new Date().getFullYear() % 100) : "";
      rgSentSet(site, editing.nr, on);
    }
    const emsg = el("div", { "class": "status", role: "status" });
    const sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
      pf = el("button", { type: "button", "class": "btn", text: "Als PDF" });
    const del = el("button", { type: "button", "class": "btn", text: "Löschen" });
    del.hidden = !(isStaff() && nr);
    const back = el("button", { type: "button", "class": "btn", text: "Zurück" });
    let SL = {
        A: {
          st: d.sig || null,
          nm: d.sig ? d.sig.name : "",
          label: "Bauleiter / Auftraggeber",
          ph: "Name in Druckschrift (z. B. Peter Keller, Bauleiter)"
        },
        U: {
          st: d.sigU || null,
          nm: d.sigU ? d.sigU.name : "",
          label: "Unternehmung",
          ph: "Name in Druckschrift (z. B. Max Muster, Polier)"
        }
      },
      curK = !SL.A.st && SL.U.st ? "A" : "A";
    const sigName = tx("", "", "Name Unterzeichner"),
      tabA = el("button", { type: "button", "class": "btn", style: "flex:1;padding:10px 6px" }),
      tabU = el("button", { type: "button", "class": "btn", style: "flex:1;padding:10px 6px" });
    const prev = el("div", {
        style:
          "min-height:96px;border:2px dashed var(--line);border-radius:12px;background:#fff;display:flex;align-items:center;justify-content:center;margin:6px 0;padding:6px"
      }),
      info = el("div", { "class": "mut" });
    const go = el("button", { type: "button", "class": "btn primary", text: "✍ Unterschreiben" }),
      rm = el("button", { type: "button", "class": "btn", text: "Unterschrift entfernen" });
    const sigBox = el("div", { style: "margin-bottom:14px" }, [
      el("div", { "class": "lbl", text: "Unterschrift" }),
      el("div", { style: "display:flex;gap:8px;margin:6px 0" }, [tabA, tabU]),
      sigName,
      prev,
      el("div", { "class": "actions" }, [go, rm]),
      info
    ]);
    function applyLock() {
      const lock = !!(SL.A.st || SL.U.st);
      [].slice.call(ed.querySelectorAll("input,textarea,select,button")).forEach(function (n) {
        if (sigBox.contains(n) || n === sv || n === pf || n === back || n === del) return;
        n.disabled = lock;
      });
    }
    function sigDraw() {
      const z = SL[curK];
      tabA.textContent = (SL.A.st ? "✓ " : "") + "Auftraggeber";
      tabU.textContent = (SL.U.st ? "✓ " : "") + "Unternehmung";
      tabA.className = "btn" + (curK === "A" ? " primary" : "");
      tabU.className = "btn" + (curK === "U" ? " primary" : "");
      tabA.setAttribute("aria-pressed", curK === "A" ? "true" : "false");
      tabU.setAttribute("aria-pressed", curK === "U" ? "true" : "false");
      sigName.value = z.st ? z.st.name : z.nm;
      sigName.placeholder = z.ph;
      sigName.setAttribute("aria-label", "Name " + z.label);
      sigName.disabled = !!z.st;
      prev.textContent = "";
      if (z.st) {
        prev.appendChild(
          el("img", { src: z.st.img, alt: "Unterschrift " + z.label, style: "max-width:100%;max-height:130px" })
        );
        info.textContent =
          "Unterschrieben am " +
          z.st.ts +
          ". Der Rapport ist gesperrt. Zum Ändern erst die Unterschrift entfernen. Zum Sichern «Speichern» tippen.";
      } else {
        prev.appendChild(
          el("span", {
            "class": "mut",
            text: "Noch nicht unterschrieben. «Unterschreiben» tippen und das Handy quer halten."
          })
        );
        info.textContent =
          SL.A.st || SL.U.st
            ? "Der Rapport ist gesperrt, weil die andere Seite schon unterschrieben hat."
            : "Wer unterschreibt, oben antippen. Beide können unterschreiben.";
      }
      go.hidden = !!z.st;
      rm.hidden = !z.st;
      applyLock();
    }
    sigName.addEventListener("input", function () {
      SL[curK].nm = sigName.value;
    });
    tabA.addEventListener("click", function () {
      SL[curK].nm = sigName.value;
      curK = "A";
      sigDraw();
    });
    tabU.addEventListener("click", function () {
      SL[curK].nm = sigName.value;
      curK = "U";
      sigDraw();
    });
    go.addEventListener("click", function () {
      const z = SL[curK];
      if (!sigName.value.trim()) {
        es("Bitte zuerst den Namen eintragen (" + z.label + ").", "bad");
        sigName.focus();
        return;
      }
      es("");
      sigPad(function (o) {
        const t = new Date();
        z.st = {
          img: o.img,
          w: o.w,
          h: o.h,
          name: sigName.value.trim(),
          ts: dmy(t) + ", " + pad(t.getHours()) + ":" + pad(t.getMinutes()) + " Uhr"
        };
        sigDraw();
      });
    });
    rm.addEventListener("click", function () {
      if (!confirm("Unterschrift entfernen? Der Rapport kann danach wieder geändert werden.")) return;
      SL[curK].st = null;
      sigDraw();
    });
    function collect() {
      return {
        sent: sentVal,
        rnr: fnr.value.trim().slice(0, 12),
        datum: fd.value.trim(),
        auftraggeber: fa.value.trim(),
        baustelle: fb.value.trim(),
        montag: fm.value,
        arbeiten: fw.value,
        transporte: ftr.value.trim(),
        total: ft.value.trim(),
        rows: rin.map(function (r) {
          return {
            l: r.l.value,
            h: r.hs.map(function (h) {
              return h.value.trim();
            })
          };
        }),
        mat: mrows
          .map(function (m) {
            return { b: m.b.value.trim(), e: m.e.value.trim(), t: m.t.value.trim() };
          })
          .filter(function (m) {
            return m.b || m.e || m.t;
          }),
        sig: SL.A.st,
        sigU: SL.U.st
      };
    }
    const title = el("h3", {
      text: "Regie-Rapport " + (editing.nr ? "Nr. " + editing.nr : "(neu)") + " · Baustelle " + site
    });
    ed.appendChild(title);
    ed.appendChild(field("Regie-Nr. (leer lassen = automatisch)", fnr));
    ed.appendChild(field("Datum", fd));
    ed.appendChild(field("Auftraggeber", fa));
    ed.appendChild(field("Baustelle", fb));
    ed.appendChild(field("Montag der Woche (füllt die Datumszeile)", fm));
    ed.appendChild(field("Ausgeführte Arbeiten", fw));
    ed.appendChild(field("Stunden", grid));
    ed.appendChild(field("Transporte", ftr));
    ed.appendChild(field("Material (Bezeichnung · Einheit · Total)", matBox));
    ed.appendChild(addM);
    ed.appendChild(field("Total", ft));
    ed.appendChild(fcR.node);
    ed.appendChild(sigBox);
    const sentBtn = el("button", { type: "button", "class": "btn" });
    function sentSync() {
      const v = sentVal;
      sentBtn.hidden = false;
      sentBtn.textContent = v ? "✓ Verschickt " + v + " (Markierung entfernen)" : "Als verschickt markieren";
      sentBtn.setAttribute("aria-pressed", v ? "true" : "false");
    }
    sentBtn.addEventListener("click", async function () {
      setSent(!sentVal);
      sentSync();
      if (editing.nr) {
        await silentSave();
        es(sentVal ? "Als verschickt markiert." : "Markierung entfernt.", "ok");
        return;
      }
      if (!sentVal) {
        es("");
        return;
      }
      es("Einen Moment …");
      let okS = false;
      try {
        okS = await ensureSaved();
      } catch (e) {
        logFehler("09_speicher_menue sentBtn click", e);
      }
      if (okS) {
        rgSentSet(site, editing.nr, true);
        es("Gespeichert als Nr. " + editing.nr + " und als verschickt markiert.", "ok");
      } else {
        setSent(false);
        sentSync();
        es("Nicht markiert: Das Rapport konnte nicht gespeichert werden (Internet?).", "bad");
      }
    });
    ed.appendChild(sentBtn);
    ed.appendChild(emsg);
    ed.appendChild(el("div", { "class": "actions" }, [sv, pf, del, back]));
    sigDraw();
    sentSync();
    var es = function (t, c) {
      emsg.textContent = t || "";
      emsg.className = "status" + (c ? " " + c : "");
    };
    async function viaQueue() {
      editing.qid = editing.qid || "q" + fotoRid();
      await oqPutRec({
        qid: editing.qid,
        rpc: "regie_save",
        kind: "regie",
        abn: false,
        site: site,
        nr: editing.nr || null,
        data: collect(),
        from: fcR.ref
      });
      if (navigator.onLine) {
        const mp = await oqSync();
        if (mp[editing.qid]) {
          editing.nr = mp[editing.qid];
          fcR.ref = site + "|" + editing.nr;
          delete editing.qid;
          title.textContent = "Regie-Rapport Nr. " + editing.nr + " · Baustelle " + site;
          sentSync();
        }
      }
      return true;
    }
    async function silentSave() {
      try {
        if (isDemo() || !sb || !user) return;
        if (!navigator.onLine || editing.qid) {
          await viaQueue();
          return;
        }
        if (editing.nr) await sb.rpc("regie_save", { p_site: site, p_nr: editing.nr, p_data: collect() });
      } catch (e) {
        logFehler("09_speicher_menue silentSave", e);
      }
    }
    async function ensureSaved() {
      if (editing.nr) return true;
      if (!sb || !user || isDemo()) return false;
      if (!navigator.onLine || editing.qid) return await viaQueue();
      const r = await sb.rpc("regie_save", { p_site: site, p_nr: null, p_data: collect() });
      if (r.error) {
        if (isNetErr(r.error)) return await viaQueue();
        es(regieMsg(r.error), "bad");
        return false;
      }
      await fcR.move(site + "|" + r.data);
      editing.nr = r.data;
      title.textContent = "Regie-Rapport Nr. " + r.data + " · Baustelle " + site;
      sentSync();
      return true;
    }
    sv.addEventListener("click", async function () {
      if (isDemo()) {
        es(DEMO_MSG, "bad");
        return;
      }
      if (!sb || !user) {
        es("Bitte zuerst anmelden.", "bad");
        return;
      }
      es("Einen Moment …");
      try {
        if (!navigator.onLine || editing.qid) {
          await viaQueue();
          closeRegie();
          toast("Regie-Rapport gespeichert ✓");
          return;
        }
        const r = await sb.rpc("regie_save", { p_site: site, p_nr: editing.nr, p_data: collect() });
        if (r.error && isNetErr(r.error)) {
          await viaQueue();
          closeRegie();
          toast("Regie-Rapport gespeichert ✓");
          return;
        }
        if (r.error) {
          es(regieMsg(r.error), "bad");
          return;
        }
        if (!editing.nr) await fcR.move(site + "|" + r.data);
        editing.nr = r.data;
        title.textContent = "Regie-Rapport Nr. " + r.data + " · Baustelle " + site;
        closeRegie();
        toast("Regie-Rapport Nr. " + r.data + " gespeichert ✓");
      } catch (e) {
        es(regieMsg(e), "bad");
      }
    });
    pf.addEventListener("click", async function () {
      es("Einen Moment …");
      try {
        await ensureSaved();
      } catch (e) {
        logFehler("09_speicher_menue pf click", e);
      }
      let doc = null;
      try {
        doc = buildRegiePdf(editing.nr || "", collect());
      } catch (e) {
        logFehler("09_speicher_menue pf click", e);
      }
      if (!doc) {
        es("Das PDF konnte nicht erstellt werden.", "bad");
        return;
      }
      let fw = "";
      try {
        const fa = await fcR.all();
        fw = fotoHinweis(fa);
        fotoPdf(doc, fa, "Regie-Rapport " + (editing.nr ? "Nr. " + editing.nr : "") + " · " + site);
      } catch (e) {
        logFehler("Regie: Fotos ins PDF", e);
        fw = "Die Fotos konnten nicht ins PDF übernommen werden.";
      }
      if (isDemo()) {
        demoPdf(doc, "Regie-Rapport");
        return;
      }
      let fn =
          "Regie-Rapport_" + site + "_Nr" + (fnr.value.trim().replace(/[^\w-]+/g, "") || editing.nr || "neu") + ".pdf",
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
          setSent(true);
          sentSync();
          await silentSave();
          es(fw ? "Als verschickt markiert. " + fw : "Als verschickt markiert.", fw ? "bad" : "ok");
          return;
        } catch (e) {
          if (e && e.name === "AbortError") return;
        }
      }
      showFallback(blob, doc, fn, file, "Regie-Rapport");
      setSent(true);
      sentSync();
      await silentSave();
      es(fw, fw ? "bad" : "");
    });
    del.addEventListener("click", async function () {
      if (!editing.nr || !confirm("Regie-Rapport Nr. " + editing.nr + " löschen?")) return;
      try {
        const r = await sb.rpc("regie_delete", { p_site: site, p_nr: editing.nr });
        if (r.error) {
          es(regieMsg(r.error), "bad");
          return;
        }
        await fcR.removeAll();
        back.click();
      } catch (e) {
        es(regieMsg(e), "bad");
      }
    });
    back.addEventListener("click", function () {
      ed.hidden = true;
      main.hidden = false;
      $("regclose").hidden = false;
      editing = null;
      loadList();
      window.scrollTo(0, 0);
    });
  }
  newBtn.addEventListener("click", function () {
    if (site) edit(null, null);
  });
  genBtn.addEventListener("click", function () {
    if (site) openRegieGen(site);
  });
  inp.addEventListener("input", function () {
    suggest();
    const nr = curNr();
    if (siteByNr(nr) && nr !== site) pick(nr);
    else if (!siteByNr(nr)) {
      site = "";
      nm.textContent = "";
      list.textContent = "";
      newBtn.hidden = true;
      say("");
    }
  });
  inp.addEventListener("focus", function () {
    sug._f = 0;
    suggest();
  });
  close.addEventListener("click", closeRegie);
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeRegie();
  });
  document.body.appendChild(ov);
  if (pre.nr) {
    inp.value = pre.nr;
    pick(pre.nr);
  } else suggest();
  if (pre.draft && pre.nr) {
    site = pre.nr;
    edit(null, pre.draft);
  }
}

/* ---------- Menü rechts ---------- */
function closeMenu() {
  const o = $("menu");
  if (o) o.remove();
  const b = $("menuBtn");
  if (b) b.setAttribute("aria-expanded", "false");
}
