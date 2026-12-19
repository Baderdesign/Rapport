"use strict";
/* Wochenrapport / Bader Design: Teil 11_dateien_speicher (Ladereihenfolge siehe index.html) */
/* ---------- Dateien ablegen (Rapporte als PDF/Foto, unverändert) ---------- */
function dateiOpen(d) {
  const old = $("dviewer");
  if (old) old.remove();
  const body = el("div", { "class": "status", text: "Wird geladen …" }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: d.name }),
    body,
    el("div", { "class": "actions" }, [cl])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "dviewer", role: "dialog", "aria-modal": "true", "aria-label": d.name },
    [sheet]
  );
  ov.style.zIndex = "60";
  let url = "";
  function shut() {
    ov.remove();
    urlFrei(url);
  }
  cl.addEventListener("click", shut);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) shut();
  });
  document.body.appendChild(ov);
  dateiGet(d.id)
    .then(function (g) {
      if (g.error || !g.data || !g.data[0]) {
        body.textContent = "Datei nicht gefunden.";
        body.className = "status bad";
        return;
      }
      const x = g.data[0],
        bin = atob(x.data),
        u8 = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
      url = URL.createObjectURL(new Blob([u8], { type: x.mime }));
      body.textContent = "";
      body.className = "";
      let isImg = /^image\//.test(x.mime),
        view;
      if (isImg) {
        view = el("img", { src: url, alt: x.name });
        view.style.cssText = "width:100%;height:auto;display:block;border-radius:8px";
      } else {
        view = el("iframe", { src: url, title: x.name });
        view.style.cssText =
          "width:100%;height:60vh;border:1px solid var(--line,#ccc);border-radius:8px;background:#fff";
      }
      body.appendChild(view);
      const op = el("a", {
        "class": "btn primary",
        href: url,
        target: "_blank",
        rel: "noopener",
        text: "Gross öffnen / Teilen"
      });
      op.style.cssText = "display:block;text-align:center;margin-top:10px;text-decoration:none";
      body.appendChild(op);
    })
    .catch(function (e) {
      body.textContent = String((e && e.message) || e);
      body.className = "status bad";
    });
}
/* Liste der abgelegten Dateien einer Baustelle (nur Administratoren) in einen Container zeichnen */
async function dateienLoad(nr, ordner, box) {
  box.textContent = "";
  if (!nr || !isStaff() || !sb || !user || !navigator.onLine) return;
  try {
    const r = await sb.rpc("dateien_list", { p_site: nr });
    if (r.error || !r.data) return;
    const l = r.data.filter(function (d) {
      return d.ordner === ordner;
    });
    if (!l.length) return;
    box.appendChild(el("div", { "class": "lbl", text: "Abgelegte Dateien" }));
    const ls = el("div", { "class": "slist", role: "list" });
    l.forEach(function (d) {
      const t = el("div", { "class": "t" });
      t.appendChild(el("b", { text: d.name }));
      t.appendChild(el("small", { text: dmy(new Date(d.created)) }));
      ls.appendChild(
        tapRow(t, function () {
          dateiOpen(d);
        })
      );
    });
    box.appendChild(ls);
  } catch (e) {
    logFehler("11_dateien_speicher dateienLoad", e);
  }
}
function closeDateien() {
  const o = $("dateien");
  if (o) o.remove();
}
function openDateien() {
  const ctx = {};
  closeDateien();
  let busy = false;
  const sl = sitesList();
  ctx.ss = el(
    "select",
    { "aria-label": "Baustelle" },
    sl.map(function (x) {
      return el("option", { value: x.nr, text: x.nr + " " + (x.n || "") });
    })
  );
  const adm = isStaff();
  ctx.os = el(
    "select",
    { "aria-label": "Ordner" },
    (adm
      ? [el("option", { value: "rapport", text: "Baustellenrapport" }), el("option", { value: "regie", text: "Regie" })]
      : []
    ).concat([el("option", { value: "offerte", text: "Offerte (Preise werden abgedeckt)" })])
  );
  const fi = el("input", {
    type: "file",
    accept: "application/pdf,image/*",
    multiple: "multiple",
    "aria-label": "Datei wählen"
  });
  const go = el("button", { type: "button", "class": "btn primary", text: "Ablegen" }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" }),
    camB = el("button", { type: "button", "class": "btn", text: "Foto aufnehmen" }),
    fcD = el("input", { type: "file", accept: "image/*", capture: "environment", style: "display:none" });
  const msg = el("div", { "class": "status", role: "status" });
  ctx.list = el("div", { "class": "slist", role: "list" });
  ctx.list.style.maxHeight = "40vh";
  const sheet = el("div", { "class": "sheet" }, [
    el("h2", { text: "Dateien ablegen" }),
    el("p", {
      text:
        "Rapporte als PDF oder Foto zur Baustelle legen. Sie werden nicht verändert. Bei «Offerte» deckst du " +
        "die Preise ab. Danach sehen alle Mitarbeiter die Offerte ohne Preise."
    }),
    ctx.ss,
    ctx.os,
    fi,
    fcD,
    el("div", { "class": "actions" }, [go, camB, cl]),
    msg,
    ctx.list
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "dateien", role: "dialog", "aria-modal": "true", "aria-label": "Dateien ablegen" },
    [sheet]
  );
  ctx.say = function (t, c) {
    msg.textContent = t || "";
    msg.className = "status" + (c ? " " + c : "");
  };

  go.addEventListener("click", async function () {
    if (ctx.os.value === "offerte") {
      const ff = Array.prototype.slice.call(fi.files || []);
      if (!ff.length) {
        ctx.say("Bitte zuerst ein Foto oder PDF der Offerte wählen.", "bad");
        return;
      }
      fi.value = "";
      openOffEdit(ctx.ss.value, ff, function () {
        dateienShow(ctx);
      });
      return;
    }
    if (isDemo()) {
      ctx.say(DEMO_MSG, "bad");
      return;
    }
    if (busy) return;
    const fs = Array.prototype.slice.call(fi.files || []);
    if (!fs.length) {
      ctx.say("Bitte zuerst eine Datei wählen.", "bad");
      return;
    }
    if (!navigator.onLine) {
      ctx.say("Keine Verbindung.", "bad");
      return;
    }
    busy = true;
    let ok = 0;
    try {
      for (let i = 0; i < fs.length; i++) {
        if (fs[i].size > 10000000) {
          ctx.say("«" + fs[i].name + "» ist zu gross (max. 10 MB).", "bad");
          continue;
        }
        ctx.say("Wird abgelegt … " + (i + 1) + "/" + fs.length);
        const r = await dateiPut(fs[i], ctx.ss.value, ctx.os.value);
        if (r.error) {
          ctx.say(
            /datei_save/i.test(String(r.error.message))
              ? "Dateien sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
              : sharedMsg(r.error),
            "bad"
          );
          busy = false;
          return;
        }
        ok++;
      }
      fi.value = "";
      if (ok) ctx.say(ok + " Datei(en) abgelegt.", "ok");
      await dateienShow(ctx);
      if (ok) ctx.say(ok + " Datei(en) abgelegt.", "ok");
    } catch (e) {
      ctx.say(sharedMsg(e), "bad");
    }
    busy = false;
  });
  const goLbl = function () {
    go.textContent = ctx.os.value === "offerte" ? "Offerte laden" : "Ablegen";
    camB.hidden = ctx.os.value !== "offerte";
  };
  goLbl();
  camB.addEventListener("click", function () {
    fcD.value = "";
    fcD.click();
  });
  fcD.addEventListener("change", function () {
    if (fcD.files && fcD.files.length)
      openOffEdit(
        ctx.ss.value,
        Array.prototype.slice.call(fcD.files),
        function () {
          dateienShow(ctx);
        },
        true
      );
  });
  ctx.os.addEventListener("change", function () {
    goLbl();
    dateienShow(ctx);
  });
  ctx.ss.addEventListener("change", dateienShow.bind(null, ctx));
  cl.addEventListener("click", closeDateien);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeDateien();
  });
  document.body.appendChild(ov);
  dateienShow(ctx);
}

async function dateienShow(ctx) {
  ctx.list.textContent = "";
  if (!ctx.ss.value) {
    ctx.say("Keine Baustelle vorhanden.", "bad");
    return;
  }
  if (ctx.os.value === "offerte") {
    const q = await offRpc("offerte_get", { p_site: ctx.ss.value });
    if (q.er) {
      ctx.say(q.er, "bad");
      return;
    }
    const od = Array.isArray(q.data) ? q.data[0] : q.data;
    if (od && Array.isArray(od.o_seiten)) {
      const nmx = el("span", {
        text:
          "Offerte ohne Preise · " +
          (od.o_updated ? dmy(new Date(od.o_updated)) + " · " : "") +
          od.o_seiten.length +
          (od.o_seiten.length === 1 ? " Seite" : " Seiten")
      });
      nmx.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere";
      const dx = el("button", { type: "button", "class": "btn", text: "Löschen" }),
        rw = el("div", { "class": "srow tap", role: "listitem" }, [nmx, dx]);
      rowTap(rw, function () {
        openOfferte(ctx.ss.value, (siteByNr(ctx.ss.value) || {}).n || "");
      });
      dx.addEventListener("click", async function (e) {
        e.stopPropagation();
        if (!confirm("Die Offerte dieser Baustelle wirklich löschen?")) return;
        const z = await offRpc("offerte_delete", { p_site: ctx.ss.value });
        if (z.er) {
          ctx.say(z.er, "bad");
          return;
        }
        dateienShow(ctx);
      });
      ctx.list.appendChild(rw);
    } else
      ctx.list.appendChild(
        el("div", { "class": "status", text: "Für diese Baustelle ist noch keine Offerte hinterlegt." })
      );
    ctx.say("");
    return;
  }
  try {
    const r = await sb.rpc("dateien_list", { p_site: ctx.ss.value });
    if (r.error) {
      ctx.say(
        /dateien_list/i.test(String(r.error.message))
          ? "Dateien sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
          : sharedMsg(r.error),
        "bad"
      );
      return;
    }
    (r.data || []).forEach(function (d) {
      const nm = el("span", {
        text: (d.ordner === "regie" ? "Regie · " : "Rapport · ") + d.name + " · " + dmy(new Date(d.created))
      });
      nm.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere";
      const del = el("button", { type: "button", "class": "btn", text: "Löschen" });
      const row = el("div", { "class": "srow tap", role: "listitem" }, [nm, del]);
      rowTap(row, function () {
        dateiOpen(d);
      });
      del.addEventListener("click", async function (e) {
        e.stopPropagation();
        if (!confirm("«" + d.name + "» wirklich löschen?")) return;
        const q = await dateiDel(d.id);
        if (q.error) {
          ctx.say(sharedMsg(q.error), "bad");
          return;
        }
        dateienShow(ctx);
      });
      ctx.list.appendChild(row);
    });
    if (!(r.data || []).length)
      ctx.list.appendChild(el("div", { "class": "status", text: "Noch keine Dateien bei dieser Baustelle." }));
    ctx.say("");
  } catch (e) {
    ctx.say(sharedMsg(e), "bad");
  }
}

/* ---------- Quadratmeter-Rechner (Ausmass) ---------- */
var FV_UG = [
  ["Bereits gestrichene, glatte Wand", 1],
  ["Neuer Putz / Gipskarton / Raufaser (saugend)", 1.3],
  ["Rauputz / Strukturputz", 1.4],
  ["Glatte Tapete / Vlies (gestrichen)", 1],
  ["Holz (grundiert)", 0.9],
  ["Fassade (mineralisch)", 1.4]
];
/* ---------- Fotos (Regie-Rapport, Ausmass, Offerte) ---------- */
var FOTOC = {};
function fotoRid() {
  return Math.random().toString(36).slice(2, 10);
}
/* ---------- Offline-Warteschlange ---------- */
/* Regie, Abnahme und deren Fotos werden ohne Netz im Handy gespeichert und automatisch hochgeladen */
var OQ = { db: null, busy: false };
function oqOpen() {
  return new Promise(function (res, rej) {
    if (OQ.db) return res(OQ.db);
    if (!window.indexedDB) return rej(new Error("kein IndexedDB"));
    const rq = indexedDB.open("wr2q", 2);
    rq.onupgradeneeded = function () {
      const d = rq.result;
      if (!d.objectStoreNames.contains("q")) d.createObjectStore("q", { keyPath: "id" });
      if (!d.objectStoreNames.contains("c")) d.createObjectStore("c", { keyPath: "id" });
    };
    rq.onsuccess = function () {
      OQ.db = rq.result;
      res(OQ.db);
    };
    rq.onerror = function () {
      rej(rq.error);
    };
  });
}
function oqRun(mode, fn) {
  return oqOpen().then(function (db) {
    return new Promise(function (res, rej) {
      const tx = db.transaction("q", mode),
        rq = fn(tx.objectStore("q"));
      tx.oncomplete = function () {
        res(rq && rq.result);
      };
      tx.onerror = tx.onabort = function () {
        rej(tx.error);
      };
    });
  });
}
function oqAll() {
  return oqRun("readonly", function (st) {
    return st.getAll();
  }).then(function (a) {
    return a || [];
  });
}
function oqPut(o) {
  return oqRun("readwrite", function (st) {
    return st.put(o);
  }).then(function (x) {
    oqDot();
    return x;
  });
}
function oqDel(id) {
  return oqRun("readwrite", function (st) {
    return st.delete(id);
  }).then(function (x) {
    oqDot();
    return x;
  });
}
/* kleiner gelber Punkt am Menü-Knopf, solange noch etwas aufs Netz wartet */
var APP_VER = "1.3";
async function oqDot() {
  try {
    const b = document.getElementById("menuBtn");
    if (!b) return;
    let n = 0;
    if (window.indexedDB && user) {
      const uid = oqUid();
      n = (await oqAll()).filter(function (x) {
        return x.uid === uid;
      }).length;
    }
    let d = document.getElementById("oqdot");
    if (!n) {
      if (d) d.remove();
      b.removeAttribute("data-wait");
      return;
    }
    if (!d) {
      b.style.position = "relative";
      d = document.createElement("span");
      d.id = "oqdot";
      d.setAttribute("role", "img");
      d.style.cssText =
        "position:absolute;top:6px;right:6px;width:12px;height:12px;border-radius:50%;background:#e0a800;" +
        "border:2px solid #fff;box-shadow:0 0 0 1px #e0a80088;pointer-events:none";
      b.appendChild(d);
    }
    d.setAttribute("aria-label", n + " Eintrag" + (n > 1 ? "e" : "") + " noch nicht hochgeladen");
  } catch (e) {
    logFehler("11_dateien_speicher oqDot", e);
  }
}
function oqUid() {
  return user ? String(user.id || user.email || "") : "";
}
function isNetErr(e) {
  const m = String((e && e.message) || e || "");
  return !navigator.onLine || /failed to fetch|networkerror|network request failed|load failed|timeout|fetch/i.test(m);
}
async function oqPutRec(o) {
  o.id = "r:" + o.qid;
  o.t = "rec";
  o.uid = oqUid();
  o.ts = Date.now();
  await oqPut(o);
}
async function oqSync() {
  if (OQ.busy || !sb || !user || !navigator.onLine || isDemo() || !window.indexedDB) return {};
  OQ.busy = true;
  const done = {};
  try {
    const uid = oqUid(),
      all = (await oqAll()).filter(function (x) {
        return x.uid === uid;
      });
    const recs = all
        .filter(function (x) {
          return x.t === "rec";
        })
        .sort(function (a, b) {
          return a.ts - b.ts;
        }),
      fotos = all.filter(function (x) {
        return x.t === "foto";
      });
    async function up(f, ref) {
      const r = await fotoPut(f.kind, ref, f.note || "", f.thumb, f.data, f.w, f.h);
      if (r.error) throw r.error;
      await oqDel(f.id);
      f.gone = true;
    }
    for (let i = 0; i < recs.length; i++) {
      if (OQ.fails && OQ.fails[String(recs[i].id)] >= 5) continue;
      const q = recs[i],
        r = await sb.rpc(q.rpc, { p_site: q.site, p_nr: q.nr, p_data: q.data });
      if (r.error) {
        if (isNetErr(r.error)) return done;
        const fk = String(q.id);
        OQ.fails = OQ.fails || {};
        OQ.fails[fk] = (OQ.fails[fk] || 0) + 1;
        if (OQ.fails[fk] === 5) {
          try {
            toast("Ein gespeicherter Eintrag konnte nicht gesendet werden: " + sharedMsg(r.error));
          } catch (e) {
            logFehler("Warteschlange: Meldung", e);
          }
        }
        continue;
      }
      const nr = r.data,
        nref = q.abn ? "ABN|" + q.site + "|" + nr : q.site + "|" + nr;
      if (q.rpc === "aufgabe_save") {
        if (q.tmp && nr) {
          const sf = ["v", "e"];
          for (let si = 0; si < sf.length; si++) {
            const oref = "AUF|" + sf[si] + "|n" + q.tmp,
              nrf = "AUF|" + nr + "|" + sf[si];
            try {
              await sb.rpc("foto_move", { p_kind: "regie", p_old: oref, p_new: nrf });
            } catch (e) {
              logFehler("Warteschlange: foto_move Aufgabe", e);
            }
            for (let sk2 = 0; sk2 < fotos.length; sk2++) {
              const sf1 = fotos[sk2];
              if (!sf1.gone && sf1.ref === oref) await up(sf1, nrf);
            }
          }
        }
        await oqDel(q.id);
        done[q.qid] = nr;
        pushNotify({ typ: "aufgabe", id: nr });
        continue;
      }
      if (q.from && q.from !== nref) {
        try {
          await sb.rpc("foto_move", { p_kind: q.kind, p_old: q.from, p_new: nref });
        } catch (e) {
          logFehler("Warteschlange: foto_move", e);
        }
      }
      for (let k = 0; k < fotos.length; k++) {
        const f = fotos[k];
        if (!f.gone && (f.ref === q.from || f.ref === nref) && f.kind === q.kind) await up(f, nref);
      }
      await oqDel(q.id);
      done[q.qid] = nr;
      if (q.rpc === "abnahme_mangel_ok" || (q.rpc === "abnahme_save" && q.abn))
        pushMae(q.site, nr, q.rpc === "abnahme_mangel_ok" ? { maengel: [{ ok: true }] } : q.data);
    }
    for (let m = 0; m < fotos.length; m++) {
      const g = fotos[m];
      if (g.gone) continue;
      if (/\|n[0-9a-z]{4,8}$/.test(g.ref) && Date.now() - g.ts > 86400000) {
        await oqDel(g.id);
        continue;
      }
      if (/\|n[0-9a-z]{4,8}$/.test(g.ref)) continue;
      await up(g, g.ref);
    }
  } catch (e) {
    logFehler("Warteschlange senden", e);
    if (!isNetErr(e) && !OQ.warned) {
      OQ.warned = true;
      toast(
        "Ein gespeicherter Eintrag oder ein Foto konnte noch nicht gesendet werden. Die App versucht es " +
          "später nochmals."
      );
    }
  } finally {
    OQ.busy = false;
  }
  try {
    Object.keys(FOTOC).forEach(function (k) {
      const c = FOTOC[k];
      if (
        c &&
        c.items &&
        c.items.some(function (x) {
          return x.q;
        })
      ) {
        c.items = c.items.filter(function (x) {
          return !x.q;
        });
        c.loaded = false;
        c.load();
      }
    });
  } catch (e) {
    logFehler("11_dateien_speicher up", e);
  }
  return done;
}
window.addEventListener("online", function () {
  setTimeout(oqSync, 1500);
  setTimeout(rcPrefetch, 5000);
});
document.addEventListener("visibilitychange", function () {
  if (!document.hidden) setTimeout(oqSync, 1000);
});
setInterval(function () {
  oqSync();
  oqDot();
  rcPrefetch();
  aufCount();
  nameSync();
}, 45000);
setTimeout(function () {
  oqSync();
  oqDot();
  rcPrefetch();
  aufCount();
  nameSync();
}, 6000);

/* ---------- Lese-Cache ---------- */
/* Listen und Dateien werden bei Internet gespeichert und ohne Netz aus dem Handy angezeigt */
/* Datenbank-Funktionen, deren Antwort für ohne Netz im Handy gespeichert wird */
var RC_READ = new RegExp(
  "^(" +
    [
      "regie_list",
      "abnahme_list",
      "abnahme_alle",
      "aufgabe_list",
      "personen_liste",
      "kalk_list",
      "ausmass_list",
      "dateien_list",
      "datei_get",
      "kunden_list",
      "konten_list",
      "members_list",
      "firma_wochen",
      "firma_reports",
      "firma_spesen",
      "reports_mine",
      "foto_list",
      "foto_list_site",
      "foto_get",
      "soll_get",
      "firma_start_get",
      "firma_kanton",
      "firma_frei",
      "firma_personen_tag",
      "pending_users",
      "speicher_info",
      "inhaber_firmen",
      "inhaber_abo_liste",
      "my_member",
      "abo_status",
      "firma_code",
      "farbprodukt_liste"
    ].join("|") +
    ")$"
);
function rcOn() {
  return navigator.onLine || !!window.indexedDB;
}
function rcStore(mode, fn) {
  return oqOpen().then(function (db) {
    return new Promise(function (res, rej) {
      const tx = db.transaction("c", mode),
        rq = fn(tx.objectStore("c"));
      tx.oncomplete = function () {
        res(rq && rq.result);
      };
      tx.onerror = tx.onabort = function () {
        rej(tx.error);
      };
    });
  });
}
function rcKey(name, args) {
  return oqUid() + "|" + name + "|" + JSON.stringify(args || {});
}
async function rcSet(name, args, data) {
  try {
    if (!user || !window.indexedDB) return;
    const txt = JSON.stringify(data);
    if (txt && txt.length > 6000000) return;
    await rcStore("readwrite", function (st) {
      return st.put({ id: rcKey(name, args), uid: oqUid(), name: name, ts: Date.now(), data: data });
    });
  } catch (e) {
    logFehler("11_dateien_speicher rcSet", e);
  }
}
async function rcGet(name, args) {
  try {
    if (!user || !window.indexedDB) return null;
    return (
      (await rcStore("readonly", function (st) {
        return st.get(rcKey(name, args));
      })) || null
    );
  } catch (e) {
    return null;
  }
}
async function rcClear() {
  try {
    await rcStore("readwrite", function (st) {
      return st.clear();
    });
  } catch (e) {
    logFehler("11_dateien_speicher rcClear", e);
  }
  lsDel("wr2:pf");
}
async function rcPrune() {
  try {
    const all = await rcStore("readonly", function (st) {
      return st.getAll();
    });
    if (!all || all.length < 500) return;
    all.sort(function (a, b) {
      return a.ts - b.ts;
    });
    const del = all.slice(0, all.length - 400);
    for (let i = 0; i < del.length; i++) {
      var id = del[i].id;
      await rcStore("readwrite", function (st) {
        return st.delete(id);
      });
    }
  } catch (e) {
    logFehler("11_dateien_speicher rcPrune", e);
  }
}
function rcWrap(client) {
  const orig0 = client.rpc.bind(client);
  const orig = function (n, a, o) {
    /* Zeitlimit: nach 20 Sekunden ohne Antwort wie ein Netzfehler behandeln */
    let tm;
    return Promise.race([
      Promise.resolve(orig0(n, a, o)),
      new Promise(function (res) {
        tm = setTimeout(function () {
          res({ data: null, error: { message: "Failed to fetch (Zeitüberschreitung)" } });
        }, 20000);
      })
    ]).then(
      function (r) {
        clearTimeout(tm);
        return r;
      },
      function (e) {
        clearTimeout(tm);
        throw e;
      }
    );
  };
  client.rpc = async function (name, args, opt) {
    if (!RC_READ.test(name)) return orig(name, args, opt);
    const fromCache = async function (err) {
      const c = await rcGet(name, args);
      if (c) return { data: c.data, error: null, count: null, status: 200, statusText: "OK" };
      return err || { data: null, error: { message: "Failed to fetch (offline)" } };
    };
    if (!navigator.onLine) return fromCache();
    try {
      const r = await orig(name, args, opt);
      if (r && !r.error) rcSet(name, args, r.data);
      else if (r && r.error && isNetErr(r.error)) return fromCache(r);
      return r;
    } catch (e) {
      const c2 = await fromCache(null);
      if (c2.error) throw e;
      return c2;
    }
  };
}
/* Am Morgen mit WLAN: wichtige Listen im Voraus laden, damit sie auf der Baustelle ohne Netz da sind (höchstens alle 6
   Stunden) */
var RC_PF = false;
async function rcPrefetch(force) {
  if (RC_PF || !sb || !user || !navigator.onLine || isDemo() || !window.indexedDB) return;
  const k = "wr2:pf:" + oqUid(),
    last = +(localStorage.getItem(k) || 0);
  if (!force && Date.now() - last < 6 * 3600 * 1000) return;
  RC_PF = true;
  try {
    const pick = function (n, a) {
      return sb.rpc(n, a).catch(function (e) {
        logFehler("11_dateien_speicher pick", e);
      });
    };
    await pick("my_member");
    await pick("kalk_list");
    await pick("ausmass_list");
    await pick("soll_get");
    await pick("abnahme_alle");
    await pick("aufgabe_list");
    await pick("personen_liste");
    if (isStaff()) {
      await pick("kunden_list");
    }
    let sl = [];
    try {
      sl = sitesList() || [];
    } catch (e) {
      logFehler("11_dateien_speicher pick", e);
    }
    let cnt = 0;
    for (let i = 0; i < sl.length && cnt < 80; i++) {
      if (!navigator.onLine) return;
      const nr = sl[i].nr || sl[i][0];
      if (!nr) continue;
      await pick("dateien_list", { p_site: nr });
      cnt++;
      await new Promise(function (r) {
        setTimeout(r, 120);
      });
    }
    localStorage.setItem(k, String(Date.now()));
    rcPrune();
  } catch (e) {
    logFehler("11_dateien_speicher pick", e);
  } finally {
    RC_PF = false;
  }
}
/* ---------- Speicher (Supabase Storage) ---------- */
/* Grosse Fotos und Dateien liegen als Datei im privaten Speicher, in der Datenbank steht nur der Eintrag.
   Ältere Fotos und Dateien (Text in der Datenbank) werden weiter gelesen.
   Fehlt das Speicher-SQL, wird wie bisher in die Datenbank geschrieben. */
var SPB = "firmendateien";
function spMissing(e) {
  return /does not exist|could not find|schema cache|PGRST202/i.test(String((e && (e.message || e.code)) || e || ""));
}
function tmo(p, ms) {
  let t;
  return Promise.race([
    Promise.resolve(p),
    new Promise(function (res) {
      t = setTimeout(function () {
        res({ data: null, error: { message: "Failed to fetch (Zeitüberschreitung)" } });
      }, ms);
    })
  ]).then(
    function (r) {
      clearTimeout(t);
      return r;
    },
    function (e) {
      clearTimeout(t);
      throw e;
    }
  );
}
function dataUrlToBlob(u) {
  const p = String(u).split(","),
    m = /data:([^;]+)/.exec(p[0]),
    bin = atob(p[1] || ""),
    a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: m ? m[1] : "application/octet-stream" });
}
function blobToDataUrl(b) {
  return new Promise(function (res, rej) {
    const r = new FileReader();
    r.onload = function () {
      res(String(r.result));
    };
    r.onerror = function () {
      rej(r.error);
    };
    r.readAsDataURL(b);
  });
}
async function fileB64(f) {
  return (await blobToDataUrl(f)).split(",")[1] || "";
}
async function spUpload(blob, ext, ctype) {
  /* -> {path} | {legacy:true} | {error} */
  let pr;
  try {
    pr = await sb.rpc("speicher_pfad", { p_ext: ext });
  } catch (e) {
    return { error: e };
  }
  if (pr.error) return spMissing(pr.error) ? { legacy: true } : { error: pr.error };
  let up;
  try {
    up = await tmo(sb.storage.from(SPB).upload(pr.data, blob, { contentType: ctype, upsert: false }), 60000);
  } catch (e) {
    return { error: e };
  }
  if (up.error) return { error: up.error };
  return { path: pr.data };
}
async function spRemove(path) {
  if (!path || typeof path !== "string") return;
  try {
    await sb.storage.from(SPB).remove([path]);
  } catch (e) {
    logFehler("11_dateien_speicher spRemove", e);
  }
}
/* Aufräumen: Dateien im Speicher, zu denen es keinen Datenbank-Eintrag mehr gibt (nur Admin/Büro; nur Dateien über 1
   Stunde alt) */
async function spSweep() {
  try {
    if (!sb || !user || isDemo() || !navigator.onLine) return 0;
    const r = await sb.rpc("speicher_waisen");
    if (r.error || !Array.isArray(r.data) || !r.data.length) return 0;
    let names = r.data
        .map(function (x) {
          return x.name;
        })
        .filter(Boolean),
      n = 0;
    for (let i = 0; i < names.length; i += 50) {
      const part = names.slice(i, i + 50),
        d = await sb.storage.from(SPB).remove(part);
      if (!d.error) n += part.length;
    }
    return n;
  } catch (e) {
    return 0;
  }
}
/* Umzug: bisherige Fotos/Dateien (Text in der Datenbank) in den neuen Speicher kopieren. Die alten Daten bleiben
   bestehen. */
function b64ToBlob(b64, mime) {
  const bin = atob(b64 || ""),
    a = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return new Blob([a], { type: mime || "application/octet-stream" });
}
async function umzugEins(it) {
  /* -> "ok" | "schon" | Fehlertext */
  let g, blob, ext, mime, size;
  if (it.art === "offerte") {
    g = await sb.rpc("offerte_get2", { p_site: it.name });
    if (g.error || !g.data || !g.data[0]) return "Offerte nicht lesbar";
    const og = g.data[0];
    if (Array.isArray(og.o_pfade) && og.o_pfade.length) return "schon";
    if (!Array.isArray(og.o_seiten) || !og.o_seiten.length) return "Offerte leer";
    const op = [];
    async function oUndo() {
      for (let q = 0; q < op.length; q++) await spRemove(op[q]);
    }
    for (let oi = 0; oi < og.o_seiten.length; oi++) {
      const ob = dataUrlToBlob(og.o_seiten[oi]),
        ou = await spUpload(ob, "jpg", "image/jpeg");
      if (ou.error) {
        await oUndo();
        return sharedMsg(ou.error);
      }
      if (ou.legacy) {
        await oUndo();
        return "Speicher-SQL fehlt";
      }
      op.push(ou.path);
      const od2 = await spDownload(ou.path);
      if (od2.error || !od2.blob || od2.blob.size !== ob.size) {
        await oUndo();
        return "Prüfung fehlgeschlagen";
      }
    }
    const os = await sb.rpc("umzug_offerte_setzen", { p_site: it.name, p_pfade: op });
    if (os.error || os.data !== true) {
      await oUndo();
      return os.error ? sharedMsg(os.error) : "Nicht umgestellt";
    }
    return "ok";
  }
  if (it.art === "foto") {
    g = await sb.rpc("foto_get2", { p_id: it.id });
    if (g.error || !g.data || !g.data[0]) return "Foto nicht lesbar";
    if (g.data[0].storage_path) return "schon";
    if (!g.data[0].data) return "Foto leer";
    blob = dataUrlToBlob(g.data[0].data);
    mime = blob.type || "image/jpeg";
    ext = /png/.test(mime) ? "png" : "jpg";
  } else {
    g = await sb.rpc("datei_get2", { p_id: it.id });
    if (g.error || !g.data || !g.data[0]) return "Datei nicht lesbar";
    if (g.data[0].storage_path) return "schon";
    if (!g.data[0].data) return "Datei leer";
    mime = g.data[0].mime || "application/octet-stream";
    blob = b64ToBlob(g.data[0].data, mime);
    ext = (/\.([A-Za-z0-9]{1,5})$/.exec(g.data[0].name || "") || [])[1] || "bin";
  }
  size = blob.size;
  const u = await spUpload(blob, ext, mime);
  if (u.error) return sharedMsg(u.error);
  if (u.legacy) return "Speicher-SQL fehlt";
  const d = await spDownload(u.path);
  if (d.error || !d.blob || d.blob.size !== size) {
    spRemove(u.path);
    return "Prüfung fehlgeschlagen";
  }
  const s2 = await sb.rpc("umzug_setzen", { p_art: it.art, p_id: it.id, p_path: u.path, p_size: size });
  if (s2.error || s2.data !== true) {
    spRemove(u.path);
    return s2.error ? sharedMsg(s2.error) : "Nicht umgestellt";
  }
  return "ok";
}
function umzugBox(body) {
  const box = el("div", { style: "border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin-top:12px" }),
    t = el("b", { text: "Umzug in den neuen Speicher" }),
    st = el("div", { "class": "mut", style: "font-size:.85rem;margin:4px 0", text: "Wird geprüft …" }),
    go = el("button", { type: "button", "class": "btn primary", text: "Umzug starten" });
  go.style.display = "none";
  box.appendChild(t);
  box.appendChild(st);
  box.appendChild(go);
  body.appendChild(box);
  let list = [];
  function zeige(d) {
    const nf = list.filter(function (x) {
        return x.art === "foto";
      }).length,
      no = list.filter(function (x) {
        return x.art === "offerte";
      }).length,
      nd = list.length - nf - no;
    st.textContent =
      d ||
      (list.length
        ? "Noch in der Datenbank: " +
          nf +
          " Fotos, " +
          nd +
          " Dateien, " +
          no +
          " Offerten. Beim Umzug wird nichts gelöscht, die alten Daten bleiben vorerst bestehen."
        : "Alles ist bereits im neuen Speicher.");
    go.style.display = list.length ? "" : "none";
  }
  (async function () {
    try {
      const r = await sb.rpc("umzug_liste");
      if (r.error) {
        st.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message || ""))
          ? "Der Umzug ist in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt)."
          : sharedMsg(r.error);
        return;
      }
      list = r.data || [];
      zeige();
    } catch (e) {
      st.textContent = sharedMsg(e);
    }
  })();
  go.addEventListener("click", async function () {
    if (!navigator.onLine) {
      st.textContent = "Keine Verbindung.";
      return;
    }
    go.disabled = true;
    let ok = 0,
      bad = 0,
      last = "";
    try {
      for (let i = 0; i < list.length; i++) {
        st.textContent = "Umzug: " + (i + 1) + " von " + list.length + " …";
        var e1;
        try {
          e1 = await umzugEins(list[i]);
        } catch (e) {
          e1 = sharedMsg(e);
        }
        if (e1 === "ok" || e1 === "schon") ok++;
        else {
          bad++;
          last = e1;
          if (/Speicher-SQL fehlt/.test(e1)) break;
        }
      }
      const r2 = await sb.rpc("umzug_liste");
      list = (r2 && r2.data) || [];
      zeige(
        ok +
          " umgezogen" +
          (bad ? ", " + bad + " nicht (" + last + "). Nochmal auf «Umzug starten» tippen." : ". Fertig.") +
          (list.length ? " Noch offen: " + list.length + "." : "")
      );
    } catch (e) {
      zeige("Abgebrochen: " + sharedMsg(e) + ". Nochmal auf «Umzug starten» tippen.");
    } finally {
      go.disabled = false;
    }
  });
}
async function spDownload(path) {
  const d = await tmo(sb.storage.from(SPB).download(path), 60000);
  if (d.error || !d.data) return { error: d.error || { message: "Datei nicht gefunden." } };
  return { blob: d.data };
}
async function fotoPut(kind, ref, note, thumb, dataUrl, w, h) {
  /* wie sb.rpc("foto_save"): {data: id} | {error} */
  const u = await spUpload(dataUrlToBlob(dataUrl), "jpg", "image/jpeg");
  if (u.error) return { error: u.error };
  if (u.legacy)
    return sb.rpc("foto_save", {
      p_kind: kind,
      p_ref: ref,
      p_note: note || "",
      p_thumb: thumb,
      p_data: dataUrl,
      p_w: w,
      p_h: h
    });
  let r;
  try {
    r = await sb.rpc("foto_save2", {
      p_kind: kind,
      p_ref: ref,
      p_note: note || "",
      p_thumb: thumb,
      p_path: u.path,
      p_w: w,
      p_h: h
    });
  } catch (e) {
    r = { error: e };
  }
  if (r.error) spRemove(u.path);
  return r;
}
async function fotoHole(id) {
  /* wie sb.rpc("foto_get"): {data:[{note, created, data (Bild-Adresse), w, h}]};
     wird für ohne Netz im Handy abgelegt */
  const args = { p_id: id };
  if (!navigator.onLine) {
    const c0 = await rcGet("foto_get", args);
    if (c0) return { data: c0.data, error: null };
  }
  let r;
  try {
    r = await sb.rpc("foto_get2", args);
  } catch (e) {
    r = { error: e };
  }
  if (r.error && spMissing(r.error)) {
    try {
      r = await sb.rpc("foto_get", args);
    } catch (e2) {
      r = { error: e2 };
    }
  } else if (!r.error && r.data && r.data[0] && r.data[0].storage_path) {
    const d = await spDownload(r.data[0].storage_path);
    if (d.error) r = { error: d.error };
    else {
      const row = Object.assign({}, r.data[0]);
      row.data = await blobToDataUrl(new Blob([d.blob], { type: "image/jpeg" }));
      delete row.storage_path;
      r = { data: [row], error: null };
    }
  }
  if (r.error && isNetErr(r.error)) {
    const c1 = await rcGet("foto_get", args);
    if (c1) return { data: c1.data, error: null };
  }
  if (!r.error && r.data && r.data[0]) rcSet("foto_get", args, r.data);
  return r;
}
async function fotoDel(id) {
  const r = await sb.rpc("foto_delete", { p_id: id });
  if (!r.error) spRemove(r.data);
  return r;
}
async function dateiPut(f, site, ordner) {
  const mime = f.type || "application/octet-stream",
    u = await spUpload(f, (/\.([A-Za-z0-9]{1,5})$/.exec(f.name || "") || [])[1] || "bin", mime);
  if (u.error) return { error: u.error };
  if (u.legacy) {
    if (f.size > 4000000) return { error: { message: "Datei zu gross (max. 4 MB)" } };
    return sb.rpc("datei_save", {
      p_site: site,
      p_ordner: ordner,
      p_name: f.name,
      p_mime: mime,
      p_data: await fileB64(f)
    });
  }
  let r;
  try {
    r = await sb.rpc("datei_save2", {
      p_site: site,
      p_ordner: ordner,
      p_name: f.name,
      p_mime: mime,
      p_path: u.path,
      p_size: f.size
    });
  } catch (e) {
    r = { error: e };
  }
  if (r.error) spRemove(u.path);
  return r;
}
async function dateiGet(id) {
  /* wie sb.rpc("datei_get"): {data:[{name, mime, data (Base64)}]} */
  const args = { p_id: id };
  if (!navigator.onLine) {
    const c0 = await rcGet("datei_get", args);
    if (c0) return { data: c0.data, error: null };
  }
  let r;
  try {
    r = await sb.rpc("datei_get2", args);
  } catch (e) {
    r = { error: e };
  }
  if (r.error && spMissing(r.error)) {
    try {
      r = await sb.rpc("datei_get", args);
    } catch (e2) {
      r = { error: e2 };
    }
  } else if (!r.error && r.data && r.data[0] && r.data[0].storage_path) {
    const d = await spDownload(r.data[0].storage_path);
    if (d.error) r = { error: d.error };
    else {
      const row = Object.assign({}, r.data[0]);
      row.data = await fileB64(d.blob);
      delete row.storage_path;
      r = { data: [row], error: null };
    }
  }
  if (r.error && isNetErr(r.error)) {
    const c1 = await rcGet("datei_get", args);
    if (c1) return { data: c1.data, error: null };
  }
  if (!r.error && r.data && r.data[0]) rcSet("datei_get", args, r.data);
  return r;
}
async function dateiDel(id) {
  const r = await sb.rpc("datei_delete", { p_id: id });
  if (!r.error) spRemove(r.data);
  return r;
}
function fotoScale(file, maxPx, q) {
  return new Promise(function (ok, no) {
    const u = URL.createObjectURL(file),
      im = new Image();
    im.onload = function () {
      const w = im.naturalWidth || 1,
        h = im.naturalHeight || 1,
        s = Math.min(1, maxPx / Math.max(w, h)),
        cw = Math.max(1, Math.round(w * s)),
        ch = Math.max(1, Math.round(h * s));
      const c = document.createElement("canvas");
      c.width = cw;
      c.height = ch;
      const x = c.getContext("2d");
      x.fillStyle = "#fff";
      x.fillRect(0, 0, cw, ch);
      x.drawImage(im, 0, 0, cw, ch);
      URL.revokeObjectURL(u);
      ok({ url: c.toDataURL("image/jpeg", q), w: cw, h: ch });
    };
    im.onerror = function () {
      URL.revokeObjectURL(u);
      no(new Error("Das Bild konnte nicht gelesen werden."));
    };
    im.src = u;
  });
}
function fotoMsg(e) {
  const m = String((e && e.message) || e || "Fehler");
  if (/foto_/i.test(m) && /schema cache|does not exist|could not find/i.test(m))
    return "Fotos sind in Supabase noch nicht eingerichtet (Zusatz-SQL fehlt).";
  return m.slice(0, 160);
}
/* Alle Fotos eines Eintrags löschen (Ausmass/Offerte gelöscht oder verworfen) */
async function fotoPurge(kind, ref) {
  if (!ref) return;
  delete FOTOC[kind + "|" + ref];
  if (!sb || !user || !navigator.onLine || isDemo()) return;
  try {
    const r = await sb.rpc("foto_list", { p_kind: kind, p_ref: ref });
    if (r.error || !r.data) return;
    for (let i = 0; i < r.data.length; i++) {
      try {
        await fotoDel(r.data[i].id);
      } catch (e) {
        logFehler("11_dateien_speicher fotoPurge", e);
      }
    }
  } catch (e) {
    logFehler("11_dateien_speicher fotoPurge", e);
  }
}
function fotoReset(kind) {
  Object.keys(FOTOC).forEach(function (k) {
    if (k.indexOf(kind + "|") === 0) delete FOTOC[k];
  });
}
function fotoGet(kind, ref, opt) {
  const k = kind + "|" + ref;
  return FOTOC[k] || (FOTOC[k] = fotoCtl(kind, ref, opt));
}
function fotoCtl(kind, ref0, opt) {
  const fc = { opt: opt };
  fc.opt = fc.opt || {};
  fc.c = { kind: kind, ref: ref0, items: [], loaded: false, cache: {} };
  if (!document.getElementById("fotocss")) {
    const cs = document.createElement("style");
    cs.id = "fotocss";
    cs.textContent =
      ".fotobox{margin:14px " +
      "0}.fgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:8px 0}" +
      ".fc1{border:1px solid " +
      "var(--line);border-radius:14px;padding:8px;background:var(--surface);display:flex;" +
      "flex-direction:column;gap:6px}" +
      ".fc1 img{width:100%;height:120px;object-fit:cover;border-radius:10px;cursor:pointer;display:block}" +
      ".fc1 input[type=text]{width:100%;height:38px;border-radius:10px;padding:0 10px;font-size:.9rem}" +
      ".fc1 .fx{background:none;border:0;color:var(--muted);font-size:.8rem;text-decoration:underline;" +
      "cursor:pointer;padding:2px}" +
      "#fotobig{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.88);display:flex;" +
      "flex-direction:column;align-items:center;justify-content:center;gap:12px;padding:16px}" +
      "#fotobig img{max-width:100%;max-height:78vh;border-radius:8px}#fotobig .status{color:#fff}";
    document.head.appendChild(cs);
  }
  const box = el("div", { "class": "fotobox" });
  fc.head = el("div", { "class": "lbl", text: fc.opt.head || "Fotos" });
  fc.grid = el("div", { "class": "fgrid" });
  fc.msg = el("div", { "class": "status", role: "status" });
  const inp = el("input", { type: "file", accept: "image/*", multiple: "multiple" });
  inp.style.display = "none";
  const add = el("button", { type: "button", "class": "btn", text: fc.opt.btn || "📷 Foto hinzufügen" });
  box.appendChild(fc.head);
  box.appendChild(fc.grid);
  box.appendChild(el("div", { "class": "actions" }, [add]));
  box.appendChild(inp);
  box.appendChild(fc.msg);
  fc.c.node = box;

  fc.c.load = function () {
    return fotoCtlLaden(fc);
  };
  add.addEventListener("click", function () {
    if (fotoCtlReady(fc)) inp.click();
  });
  inp.addEventListener("change", function () {
    return fotoCtlHinzufuegen(fc, inp);
  });
  fc.c.all = function () {
    return fotoCtlAlle(fc);
  };
  fc.c.cached = function () {
    const out = [];
    fc.c.items.forEach(function (it) {
      const k = fc.c.cache[it.id];
      if (k) out.push({ note: it.note || "", created: k.created, data: k.data, w: k.w, h: k.h });
    });
    return out;
  };
  fc.c.move = async function (newRef) {
    const old = fc.c.ref;
    fc.c.ref = newRef;
    if (fc.c.items.length && old !== newRef) {
      try {
        await sb.rpc("foto_move", { p_kind: fc.c.kind, p_old: old, p_new: newRef });
      } catch (e) {
        logFehler("11_dateien_speicher move", e);
      }
      try {
        if (window.indexedDB)
          (await oqAll()).forEach(function (z) {
            if (z.t === "foto" && z.ref === old && z.kind === fc.c.kind) {
              z.ref = newRef;
              oqPut(z);
            }
          });
      } catch (e) {
        logFehler("11_dateien_speicher move", e);
      }
    }
  };
  fc.c.removeAll = async function () {
    for (let i = 0; i < fc.c.items.length; i++) {
      try {
        if (fc.c.items[i].q) await oqDel("f:" + fc.c.items[i].id);
        else await fotoDel(fc.c.items[i].id);
      } catch (e) {
        logFehler("11_dateien_speicher removeAll", e);
      }
    }
    fc.c.items = [];
    fotoCtlDraw(fc);
  };
  fotoCtlDraw(fc);
  return fc.c;
}

/* Fotos laden und als Vorschau anzeigen */
async function fotoCtlLaden(fc) {
  if (fc.c.loaded || !sb || !user || isDemo()) return;
  const qi = [];
  if (window.indexedDB) {
    try {
      (await oqAll()).forEach(function (z) {
        if (
          z.t === "foto" &&
          z.uid === oqUid() &&
          z.kind === fc.c.kind &&
          z.ref === fc.c.ref &&
          !fc.c.items.some(function (x) {
            return x.id === z.fid;
          })
        ) {
          qi.push({ id: z.fid, q: 1, note: z.note || "", thumb: z.thumb });
          fc.c.cache[z.fid] = { data: z.data, w: z.w, h: z.h, created: new Date(z.ts).toISOString() };
        }
      });
    } catch (e) {
      logFehler("11_dateien_speicher load", e);
    }
  }
  if (!navigator.onLine) {
    if (qi.length) {
      fc.c.items = fc.c.items.concat(qi);
      fotoCtlDraw(fc);
    }
    return;
  }
  fc.c.loaded = true;
  try {
    const r = await sb.rpc("foto_list", { p_kind: fc.c.kind, p_ref: fc.c.ref });
    if (r.error) {
      fotoCtlSay(fc, fotoMsg(r.error), 1);
      fc.c.loaded = false;
      return;
    }
    fc.c.items = (r.data || [])
      .map(function (x) {
        return { id: x.id, note: x.note || "", thumb: x.thumb };
      })
      .concat(qi);
    fotoCtlDraw(fc);
  } catch (e) {
    fc.c.loaded = false;
  }
}

/* Ausgewählte Fotos verkleinern, speichern, hochladen */
async function fotoCtlHinzufuegen(fc, inp) {
  const fl = Array.prototype.slice.call(inp.files || []);
  inp.value = "";
  if (!fl.length || !fotoCtlReady(fc)) return;
  for (let i = 0; i < fl.length; i++) {
    fotoCtlSay(fc, "Foto " + (i + 1) + " von " + fl.length + " wird gespeichert …");
    try {
      const full = await fotoScale(fl[i], 1600, 0.72),
        th = await fotoScale(fl[i], 280, 0.6);
      let r = null;
      if (navigator.onLine || !window.indexedDB) {
        try {
          r = await fotoPut(fc.c.kind, fc.c.ref, "", th.url, full.url, full.w, full.h);
        } catch (e2) {
          r = { error: e2 };
        }
      }
      if ((!r || (r.error && isNetErr(r.error))) && window.indexedDB) {
        const fid = "q" + fotoRid();
        await oqPut({
          id: "f:" + fid,
          fid: fid,
          t: "foto",
          uid: oqUid(),
          ts: Date.now(),
          kind: fc.c.kind,
          ref: fc.c.ref,
          note: "",
          thumb: th.url,
          data: full.url,
          w: full.w,
          h: full.h
        });
        fc.c.items.push({ id: fid, q: 1, note: "", thumb: th.url });
        fc.c.cache[fid] = { data: full.url, w: full.w, h: full.h, created: new Date().toISOString() };
        fotoCtlDraw(fc);
        continue;
      }
      if (r.error) throw r.error;
      fc.c.items.push({ id: r.data, note: "", thumb: th.url });
      fc.c.cache[r.data] = { data: full.url, w: full.w, h: full.h, created: new Date().toISOString() };
      fotoCtlDraw(fc);
    } catch (e) {
      fotoCtlSay(fc, fotoMsg(e), 1);
      return;
    }
  }
  fotoCtlSay(fc, "");
}

/* Alle Fotos laden (für PDF und Export) */
async function fotoCtlAlle(fc) {
  /* alle Fotos für ein PDF; out.fehlt = Anzahl nicht ladbarer Fotos (-1: Liste nicht lesbar) */
  const out = [];
  out.fehlt = 0;
  if (!fc.c.loaded && navigator.onLine && sb && user && !isDemo()) {
    await fc.c.load();
    if (!fc.c.loaded) {
      out.fehlt = -1;
      return out;
    }
  }
  for (let i = 0; i < fc.c.items.length; i++) {
    let it = fc.c.items[i],
      k = fc.c.cache[it.id];
    if (!k) {
      try {
        const r = await fotoHole(it.id);
        if (r.error) throw r.error;
        if (r.data && r.data[0]) {
          const d = r.data[0];
          k = fc.c.cache[it.id] = { data: d.data, w: d.w, h: d.h, created: d.created };
        }
      } catch (e) {
        logFehler("Foto laden (" + fc.c.kind + ")", e);
      }
    }
    if (k) out.push({ note: it.note || "", created: k.created, data: k.data, w: k.w, h: k.h });
    else out.fehlt++;
  }
  return out;
}

function fotoCtlSay(fc, t, bad) {
  fc.msg.textContent = t || "";
  fc.msg.className = "status" + (bad ? " bad" : "");
}

function fotoCtlReady(fc) {
  if (isDemo()) {
    fotoCtlSay(fc, DEMO_MSG, 1);
    return false;
  }
  if (!sb || !user) {
    fotoCtlSay(fc, "Bitte zuerst anmelden.", 1);
    return false;
  }
  if (!navigator.onLine && !window.indexedDB) {
    fotoCtlSay(fc, "Keine Verbindung. Fotos brauchen Internet.", 1);
    return false;
  }
  return true;
}

function fotoCtlBig(fc, f) {
  const o = el("div", { id: "fotobig", role: "dialog", "aria-modal": "true", "aria-label": "Foto" }),
    st = el("div", { "class": "status", text: "Einen Moment …" }),
    cl = el("button", { type: "button", "class": "btn primary", text: "Schliessen" });
  o.appendChild(st);
  o.appendChild(cl);
  document.body.appendChild(o);
  cl.addEventListener("click", function () {
    o.remove();
  });
  o.addEventListener("click", function (ev) {
    if (ev.target === o) o.remove();
  });
  if (f.q) {
    const kq = fc.c.cache[f.id];
    if (kq) {
      o.replaceChild(el("img", { src: kq.data, alt: "Foto" }), st);
      return;
    }
  }
  fotoHole(f.id)
    .then(function (r) {
      if (r.error || !r.data || !r.data[0]) {
        st.textContent = r.error ? fotoMsg(r.error) : "Foto nicht gefunden.";
        return;
      }
      const im = el("img", { src: r.data[0].data, alt: f.note || "Foto" });
      o.replaceChild(im, st);
    })
    .catch(function (e) {
      st.textContent = fotoMsg(e);
    });
}

function fotoCtlDraw(fc) {
  fc.grid.textContent = "";
  fc.head.textContent = (fc.opt.head || "Fotos") + (fc.c.items.length ? " (" + fc.c.items.length + ")" : "");
  if (fc.opt.onChange) {
    try {
      fc.opt.onChange(fc.c);
    } catch (e) {
      logFehler("11_dateien_speicher draw", e);
    }
  }
  fc.c.items.forEach(function (f) {
    const im = el("img", { src: f.thumb, alt: f.note || "Foto" });
    const ni = el("input", {
      type: "text",
      placeholder: "Notiz zum Foto",
      maxlength: "300",
      "aria-label": "Notiz zum Foto"
    });
    ni.value = f.note || "";
    ni.addEventListener("change", async function () {
      f.note = ni.value;
      if (f.q) {
        try {
          const qa = (await oqAll()).filter(function (z) {
            return z.id === "f:" + f.id;
          })[0];
          if (qa) {
            qa.note = f.note;
            await oqPut(qa);
          }
        } catch (e) {
          logFehler("11_dateien_speicher ni change", e);
        }
        return;
      }
      try {
        const r = await sb.rpc("foto_note", { p_id: f.id, p_note: f.note });
        if (r.error) fotoCtlSay(fc, fotoMsg(r.error), 1);
      } catch (e) {
        fotoCtlSay(fc, fotoMsg(e), 1);
      }
    });
    const dl = el("button", { type: "button", "class": "fx", text: "Foto entfernen" });
    dl.addEventListener("click", async function () {
      if (!confirm("Foto entfernen?")) return;
      if (f.q) {
        try {
          await oqDel("f:" + f.id);
        } catch (e) {
          logFehler("11_dateien_speicher dl click", e);
        }
        fc.c.items = fc.c.items.filter(function (x) {
          return x !== f;
        });
        fotoCtlDraw(fc);
        return;
      }
      try {
        const r = await fotoDel(f.id);
        if (r.error) {
          fotoCtlSay(fc, fotoMsg(r.error), 1);
          return;
        }
      } catch (e) {
        fotoCtlSay(fc, fotoMsg(e), 1);
        return;
      }
      fc.c.items = fc.c.items.filter(function (x) {
        return x !== f;
      });
      fotoCtlDraw(fc);
    });
    im.addEventListener("click", function () {
      fotoCtlBig(fc, f);
    });
    fc.grid.appendChild(el("div", { "class": "fc1" }, [im, ni, dl]));
  });
}
/* Fotoseiten ans Ende eines PDF hängen (2 × 2 pro Seite) */
/* Hinweistext, wenn beim PDF Fotos fehlen (leer, wenn alles da ist) */
function fotoHinweis(f) {
  if (!f || !f.fehlt) return "";
  if (f.fehlt < 0) return "Die Fotos konnten nicht geladen werden. Das PDF ist ohne Fotos.";
  return (
    f.fehlt +
    (f.fehlt === 1 ? " Foto konnte" : " Fotos konnten") +
    " nicht geladen werden und " +
    (f.fehlt === 1 ? "fehlt" : "fehlen") +
    " im PDF."
  );
}
function fotoPdf(doc, fotos, titel, footer) {
  if (!doc || !fotos || !fotos.length) return;
  const X = 15,
    cw = 87,
    gap = 6;
  fotos.forEach(function (f, i) {
    const pos = i % 4;
    if (pos === 0) {
      doc.addPage("a4", "portrait");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(0);
      doc.text("Fotos – " + (titel || ""), X, 16);
      doc.setFont("helvetica", "normal");
    }
    let bx = X + (pos % 2) * (cw + gap),
      by = 24 + (pos >> 1) * 128,
      ar = f.w && f.h ? f.w / f.h : 4 / 3,
      w = cw,
      h = w / ar;
    if (h > 100) {
      h = 100;
      w = h * ar;
    }
    try {
      doc.addImage(f.data, "JPEG", bx, by, w, h);
      doc.setDrawColor(200);
      doc.setLineWidth(0.2);
      doc.rect(bx, by, w, h);
    } catch (e) {
      logFehler("11_dateien_speicher fotoPdf", e);
    }
    doc.setFontSize(8.5);
    doc.setTextColor(60);
    const cap = [f.note, f.created ? dmy(new Date(f.created)) : ""].filter(Boolean).join(" · ");
    doc.text(doc.splitTextToSize(cap, cw).slice(0, 3), bx, by + h + 4.5);
    doc.setTextColor(0);
  });
  if (footer) {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.setTextColor(0);
    doc.text(footer, X, 286);
    doc.setFont("helvetica", "normal");
  }
}
/* ---------- Spesen (Beleg oder Pauschal, pro Firma einstellbar) ---------- */
var SPK = "wr2:fsp",
  SP_ARTEN = ["Mittagessen", "Parkplatz", "Material", "Sonstiges"],
  SPOPEN = {};
function spCfg() {
  let o = lsJson(SPK);
  o = o && typeof o === "object" ? o : {};
  return {
    m: o.m || "keine",
    t: o.t == null ? 23 : o.t,
    mo: o.mo == null ? 275 : o.mo,
    ein: o.ein && typeof o.ein === "object" ? o.ein : {}
  };
}
function spMode() {
  return user && memberGet() ? spCfg().m : "keine";
}
function spArten() {
  return spMode() === "pauschal" ? SP_ARTEN.slice(1) : SP_ARTEN;
}
function spNum(v) {
  const x = parseFloat(String(v == null ? "" : v).replace(",", "."));
  return isFinite(x) && x > 0 ? x : 0;
}
function spChf(x) {
  return (Math.round(x * 100) / 100).toFixed(2);
}
function spDay(sp, di) {
  const a = sp && sp[di];
  return Array.isArray(a) ? a : [];
}
function spSumOf(sp, di) {
  let s = 0;
  spDay(sp, di).forEach(function (x) {
    s += spNum(x.b);
  });
  return s;
}
function spWeekOf(sp) {
  let s = 0;
  for (let i = 0; i < DAYS.length; i++) s += spSumOf(sp, i);
  return s;
}
function spEmail() {
  return user && user.email ? String(user.email).toLowerCase() : "x";
}
function spRef(di, it) {
  return spEmail() + "|" + state.week + "|" + di + "|" + it.i;
}
function spOpt(di, it, onc) {
  return { head: "Beleg", btn: "📷 Beleg fotografieren", onChange: onc };
}
/* Pauschale pro Monat; im Eintrittsmonat anteilig nach Arbeitstagen (Mo–Fr), vor dem Eintritt 0 */
function spPausch(email, y, m) {
  const c = spCfg(),
    ein = String(c.ein[String(email || "").toLowerCase()] || ""),
    ym = y + "-" + pad(m + 1);
  if (ein && ein.slice(0, 7) > ym) return 0;
  if (!ein || ein.slice(0, 7) < ym) return c.mo;
  let d0 = parseInt(ein.slice(8, 10), 10) || 1,
    dim = new Date(y, m + 1, 0).getDate(),
    tot = 0,
    from = 0;
  for (let d = 1; d <= dim; d++) {
    const wd = new Date(y, m, d).getDay();
    if (wd !== 0 && wd !== 6) {
      tot++;
      if (d >= d0) from++;
    }
  }
  return tot ? Math.round(((c.mo * from) / tot) * 20) / 20 : c.mo;
}
function spCss() {
  if (document.getElementById("spcss")) return;
  const cs = document.createElement("style");
  cs.id = "spcss";
  cs.textContent =
    ".spbox{margin-top:10px;border:1.5px dashed #cdae6a;border-radius:12px;padding:2px " +
    "12px;background:var(--surface);width:fit-content;max-width:100%}.spbox.open{border-style:solid;" +
    "width:auto;padding:8px 14px}" +
    ".spbox .sph{display:flex;justify-content:space-between;align-items:center;gap:8px;width:100%;" +
    "background:none;border:0;padding:6px 0;font-weight:600;font-size:.9rem;color:var(--ink);" +
    "cursor:pointer;text-align:left}.spbox .sph span+span{color:var(--muted);white-space:nowrap}" +
    ".spi{border:1px solid var(--line);border-radius:14px;padding:10px;margin:10px " +
    "0;display:flex;flex-direction:column;gap:8px;background:var(--bg,transparent)}" +
    ".spi select,.spi input[type=text]{width:100%;height:44px;border-radius:12px;padding:0 " +
    "12px;font-size:1rem}.spi " +
    ".x{align-self:flex-end;background:none;border:0;color:var(--muted);text-decoration:underline;" +
    "font-size:.85rem;cursor:pointer}" +
    ".spbox .spn{font-size:.82rem;color:var(--muted);margin:6px 0}";
  document.head.appendChild(cs);
}
function spBuild() {
  const mode = spMode(),
    secs = document.querySelectorAll(".day");
  spCss();
  state.days.forEach(function (rows, di) {
    const host = secs[di] && secs[di].querySelector("[data-sp]");
    if (!host) return;
    host.textContent = "";
    if (mode === "keine" || absDay(rows)) {
      host.hidden = true;
      return;
    }
    host.hidden = false;
    const cfg = spCfg(),
      open = !!SPOPEN[di];
    host.className = "spbox" + (open ? " open" : "");
    const sumEl = el("span", { text: "" }),
      lbl = mode === "pauschal" ? "Zusätzliche Spesen (Parkplatz usw.)" : "Spesen";
    function upd() {
      const s = spSumOf(state.sp, di);
      sumEl.textContent = (s ? "CHF " + spChf(s) + " " : "") + (open ? "▴" : "▾");
    }
    const hd = el("button", { type: "button", "class": "sph", "aria-expanded": open ? "true" : "false" }, [
      el("span", { text: lbl }),
      sumEl
    ]);
    upd();
    hd.addEventListener("click", function () {
      SPOPEN[di] = !open;
      spBuild();
    });
    host.appendChild(hd);
    if (!open) return;
    if (mode === "pauschal")
      host.appendChild(
        el("div", {
          "class": "spn",
          text:
            "Die Monatspauschale (CHF " +
            spChf(cfg.mo) +
            ") ist fix und wird im Monat verrechnet. Hier nur Zusätzliches mit Beleg eintragen."
        })
      );
    else
      host.appendChild(
        el("div", {
          "class": "spn",
          text:
            "Mit Beleg: Kassenzettel fotografieren und den Betrag vom Zettel eintragen. Mittagessen laut Firma CHF " +
            spChf(cfg.t) +
            " pro Tag."
        })
      );
    const list = spDay(state.sp, di);
    list.forEach(function (it, k) {
      const sel = el("select", { "aria-label": "Art der Spesen" });
      spArten().forEach(function (a) {
        const o = el("option", { value: a, text: a });
        if (a === it.a) o.selected = true;
        sel.appendChild(o);
      });
      if (spArten().indexOf(it.a) < 0) {
        const o2 = el("option", { value: it.a, text: it.a });
        o2.selected = true;
        sel.appendChild(o2);
      }
      const bi = el("input", {
        type: "text",
        inputmode: "decimal",
        autocomplete: "off",
        placeholder: "Betrag CHF",
        "aria-label": "Betrag in Franken"
      });
      bi.value = it.b || "";
      const ni = el("input", {
        type: "text",
        autocomplete: "off",
        placeholder: "Notiz (z. B. Restaurant, Ort)",
        maxlength: "120",
        "aria-label": "Notiz"
      });
      ni.value = it.n || "";
      const fc = fotoGet("spesen", spRef(di, it), spOpt(di, it));
      fc.load();
      const rm = el("button", { type: "button", "class": "x", text: "Spesen entfernen" });
      sel.addEventListener("change", function () {
        it.a = sel.value;
        persist();
        upd();
      });
      bi.addEventListener("input", function () {
        it.b = bi.value;
        persist();
        upd();
      });
      ni.addEventListener("input", function () {
        it.n = ni.value;
        persist();
      });
      rm.addEventListener("click", function () {
        if (!confirm("Diese Spesen mit Belegfoto löschen?")) return;
        fotoPurge("spesen", spRef(di, it));
        list.splice(k, 1);
        persist();
        spBuild();
      });
      host.appendChild(el("div", { "class": "spi" }, [sel, bi, ni, fc.node, rm]));
    });
    const add = el("button", { type: "button", "class": "btn", text: "+ Spesen hinzufügen" });
    add.addEventListener("click", function () {
      if (!state.sp) state.sp = {};
      if (!Array.isArray(state.sp[di])) state.sp[di] = [];
      if (state.sp[di].length >= 10) {
        toast("Maximal 10 Einträge pro Tag.");
        return;
      }
      const a = spArten()[0];
      state.sp[di].push({ i: fotoRid(), a: a, b: "", n: "" });
      persist();
      spBuild();
    });
    host.appendChild(add);
  });
  spPrefetch();
}
/* Belegbilder der aktuellen Woche im Hintergrund laden, damit das PDF sofort (ohne Wartezeit) erstellt werden kann */
async function spPrefetch() {
  if (spMode() === "keine" || !sb || !user || !navigator.onLine) return;
  for (let di = 0; di < DAYS.length; di++) {
    const l = spDay(state.sp, di);
    for (let k = 0; k < l.length; k++) {
      try {
        const c = fotoGet("spesen", spRef(di, l[k]));
        await c.load();
        await c.all();
      } catch (e) {
        logFehler("Spesen: Belege vorladen", e);
      }
    }
  }
}
function spReady() {
  if (spMode() === "keine") return true;
  for (let di = 0; di < DAYS.length; di++) {
    const l = spDay(state.sp, di);
    for (let k = 0; k < l.length; k++) {
      var c = FOTOC["spesen|" + spRef(di, l[k])];
      if (!c) {
        if (navigator.onLine) return false;
        continue;
      }
      if (
        navigator.onLine &&
        (!c.loaded ||
          c.items.some(function (x) {
            return !c.cache[x.id];
          }))
      )
        return false;
    }
  }
  return true;
}
window.__spPausch = spPausch;
/* Belegblatt ans Ende des Wochen-PDF */
function spBelegePdf(doc, st) {
  if (spMode() === "keine" || !st || !st.sp) return;
  let mon = fromKey(st.week),
    out = [],
    tot = 0;
  for (var di = 0; di < DAYS.length; di++) {
    spDay(st.sp, di).forEach(function (it) {
      tot += spNum(it.b);
      const c = FOTOC["spesen|" + spRef(di, it)];
      if (!c) return;
      c.cached().forEach(function (f) {
        out.push({
          data: f.data,
          w: f.w,
          h: f.h,
          created: null,
          note:
            dayLbl(mon, di).replace(/^\s+/, "") +
            " · " +
            it.a +
            " · CHF " +
            spChf(spNum(it.b)) +
            (it.n ? " · " + it.n : "")
        });
      });
    });
  }
  if (out.length)
    fotoPdf(
      doc,
      out,
      "Belege Spesen · " + (st.name || "") + " · " + dmy(mon) + " – " + dmy(addDays(mon, 4)),
      "Total Spesen der Woche: CHF " + spChf(tot)
    );
}
/* Eigenes PDF nur mit den Belegen der Woche (für den Versand ans Büro); null, wenn keine Belegfotos da sind */
function spBelegeDoc(st) {
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  const doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  spBelegePdf(doc, st);
  const n = doc.internal && doc.internal.getNumberOfPages ? doc.internal.getNumberOfPages() : 1;
  if (n < 2) return null;
  doc.deletePage(1);
  return doc;
}
/* Einstellung für die Firma (nur Administrator) */
function closeSpesen() {
  const o = $("spesen");
  if (o) o.remove();
}
function openSpesen() {
  closeSpesen();
  closeMenu();
  let cfg = spCfg(),
    mem = [];
  const ms = el("select", { "aria-label": "Spesen-Art" }, [
    el("option", { value: "keine", text: "Keine Spesen erfassen" }),
    el("option", { value: "beleg", text: "Mit Beleg (Kassenzettel-Foto)" }),
    el("option", { value: "pauschal", text: "Pauschal pro Monat" })
  ]);
  ms.value = cfg.m;
  const ti = el("input", { type: "text", inputmode: "decimal", "aria-label": "Mittagessen pro Tag" }),
    mi = el("input", { type: "text", inputmode: "decimal", "aria-label": "Pauschale pro Monat" });
  ti.value = spChf(cfg.t);
  mi.value = spChf(cfg.mo);
  const tl = el("div", { "class": "lbl", text: "Mittagessen pro Tag (CHF)" }),
    ml = el("div", { "class": "lbl", text: "Pauschale pro Monat (CHF)" }),
    el2 = el("div", {
      "class": "lbl",
      text: "Eintrittsdatum (nur im Eintrittsmonat wird die Pauschale anteilig gerechnet)"
    }),
    box = el("div", {});
  const msg = el("div", { "class": "status", role: "status" }),
    sv = el("button", { type: "button", "class": "btn primary", text: "Speichern" }),
    cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  const eins = {};
  function vis() {
    const m = ms.value;
    tl.hidden = ti.hidden = m !== "beleg";
    ml.hidden = mi.hidden = el2.hidden = box.hidden = m !== "pauschal";
  }
  function drawMem() {
    box.textContent = "";
    mem.forEach(function (e) {
      const d = el("input", { type: "date", "aria-label": "Eintritt " + e });
      d.value = cfg.ein[e] || "";
      eins[e] = d;
      box.appendChild(el("div", {}, [el("div", { "class": "mut", text: e }), d]));
    });
  }
  ms.addEventListener("change", vis);
  vis();
  sb.rpc("members_list")
    .then(function (r) {
      if (r.error || !Array.isArray(r.data)) return;
      mem = r.data.map(function (x) {
        return String(x.email).toLowerCase();
      });
      drawMem();
    })
    .catch(function (e) {
      logFehler("11_dateien_speicher ms change", e);
    });
  sv.addEventListener("click", async function () {
    if (isDemo()) {
      msg.textContent = DEMO_MSG;
      msg.className = "status bad";
      return;
    }
    const n = {
      m: ms.value,
      t: (function (v, d) {
        const q = spNum(v);
        return String(v).trim() === "" || !isFinite(q) ? d : q;
      })(ti.value, 23),
      mo: (function (v, d) {
        const q = spNum(v);
        return String(v).trim() === "" || !isFinite(q) ? d : q;
      })(mi.value, 275),
      ein: {}
    };
    Object.keys(eins).forEach(function (e) {
      if (eins[e].value) n.ein[e] = eins[e].value;
    });
    msg.textContent = "Einen Moment …";
    msg.className = "status";
    try {
      const r = await sb.rpc("firma_spesen_set", { p_cfg: JSON.stringify(n) });
      if (r.error) {
        msg.textContent = /schema cache|does not exist|could not find/i.test(String(r.error.message))
          ? "In Supabase fehlt noch das Zusatz-SQL «Spesen»."
          : String(r.error.message).slice(0, 160);
        msg.className = "status bad";
        return;
      }
      lsSet(SPK, JSON.stringify(n));
      spBuild();
      closeSpesen();
      toast("Spesen-Einstellung gespeichert ✓");
    } catch (e) {
      msg.textContent = String((e && e.message) || e).slice(0, 160);
      msg.className = "status bad";
    }
  });
  cl.addEventListener("click", closeSpesen);
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Spesen" }),
    el("p", {
      text:
        "Gilt für alle Mitarbeiter der Firma. Bei «Mit Beleg» fotografiert der Mitarbeiter den Kassenzettel. " +
        "Bei «Pauschal» ist der Monatsbetrag fix, erfasst werden nur Zusätzliches wie Parkplatz."
    }),
    el("div", { "class": "lbl", text: "Art" }),
    ms,
    tl,
    ti,
    ml,
    mi,
    el2,
    box,
    msg,
    el("div", { "class": "actions" }, [sv, cl])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "spesen", role: "dialog", "aria-modal": "true", "aria-label": "Spesen" },
    [sheet]
  );
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeSpesen();
  });
  document.body.appendChild(ov);
}

function closeFV() {
  const o = $("fv");
  if (o) o.remove();
}
function openFV() {
  const ctx = {};
  closeFV();
  closeMenu();
  ctx.KEY = "wr2:fv";
  ctx.UG = FV_UG;
  ctx.GB = [1, 2.5, 5, 10, 12.5, 15, 20];
  ctx.GK = [5, 10, 22];
  ctx.st = { fl: "", ug: 0, an: 2, er: "7", rs: "10", gb: [5, 10, 15], vf: 0, gm: "95", gk: [10, 22] };
  const sv = lsJson(ctx.KEY);
  if (sv && typeof sv === "object") {
    ctx.st.fl = String(sv.fl || "");
    ctx.st.ug = sv.ug >= 0 && sv.ug < ctx.UG.length ? sv.ug : 0;
    ctx.st.an = sv.an >= 1 && sv.an <= 4 ? sv.an : 2;
    ctx.st.er = String(sv.er || "7");
    ctx.st.rs = String(sv.rs == null ? "10" : sv.rs);
    ctx.st.vf = sv.vf === 1 ? 1 : 0;
    ctx.st.gm = String(sv.gm || "95");
    if (Array.isArray(sv.gk) && sv.gk.length)
      ctx.st.gk = sv.gk.filter(function (g) {
        return ctx.GK.indexOf(g) >= 0;
      });
    if (!ctx.st.gk.length) ctx.st.gk = [10, 22];
    if (Array.isArray(sv.gb) && sv.gb.length)
      ctx.st.gb = sv.gb.filter(function (g) {
        return ctx.GB.indexOf(g) >= 0;
      });
  }

  if (!document.getElementById("fvcss")) {
    const cs = document.createElement("style");
    cs.id = "fvcss";
    cs.textContent =
      "#fv .fc{background:var(--surface);border:1px solid " +
      "var(--line);border-radius:22px;padding:16px;margin:12px 0}#fv " +
      ".fl{font-size:.8rem;font-weight:700;color:var(--muted);margin:12px 0 5px}#fv .fl:first-child{margin-top:0}" +
      "#fv input[type=text],#fv select{width:100%;height:46px;border-radius:14px;padding:0 " +
      "14px;font-size:1.05rem}#fv .row{display:flex;gap:8px;flex-wrap:wrap}" +
      "#fv .chip{flex:1 1 0;min-width:52px;border:1.5px solid var(--line);border-radius:999px;padding:10px " +
      "8px;font-weight:700;font-size:.92rem;background:var(--surface);color:var(--muted);cursor:pointer;" +
      "text-align:center}#fv .chip.on{background:#2c2166;border-color:#2c2166;color:#fff}" +
      "#fv .res{border:1.5px solid #cdae6a;box-shadow:0 6px 16px rgba(0,0,0,.18)}#fv " +
      ".big{font-size:2.2rem;font-weight:800;line-height:1.1}#fv " +
      ".kv{display:flex;justify-content:space-between;gap:8px;padding:7px 0;border-top:1px solid " +
      "var(--line);font-size:.95rem}#fv .kv:first-of-type{border-top:0}#fv " +
      ".hint{font-size:.78rem;color:var(--muted);margin-top:4px}";
    document.head.appendChild(cs);
  }
  ctx.out = el("div", { "class": "fc res" });

  const sel = el("select", { "aria-label": "Untergrund" });
  ctx.UG.forEach(function (u, i) {
    sel.appendChild(el("option", { value: String(i), text: u[0] }));
  });
  sel.value = String(ctx.st.ug);
  sel.addEventListener("change", function () {
    ctx.st.ug = +sel.value;
    fvSave(ctx);
    fvDraw(ctx);
  });
  ctx.anR = el("div", { "class": "row" });
  ctx.gbR = el("div", { "class": "row" });
  ctx.vfR = el("div", { "class": "row" });
  ctx.dyn = el("div", {});
  ctx.gbL = el("div", { "class": "fl", text: "Verfügbare Gebindegrössen" });

  const form = el("div", { "class": "fc" }, [
    el("div", { "class": "fl", text: "Verfahren" }),
    ctx.vfR,
    el("div", { "class": "fl", text: "Zu streichende Fläche (m²)" }),
    fvInp(ctx, "fl", "decimal", "z. B. 85", "Fläche in m²"),
    el("div", { "class": "fl", text: "Untergrund" }),
    sel,
    el("div", { "class": "fl", text: "Anzahl Anstriche" }),
    ctx.anR,
    ctx.dyn,
    el("div", { "class": "fl", text: "Reserve für Ausbesserungen (%)" }),
    fvInp(ctx, "rs", "decimal", "10", "Reserve in Prozent"),
    ctx.gbL,
    ctx.gbR
  ]);
  fvChips(ctx);
  fvDraw(ctx);
  const cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  cl.addEventListener("click", closeFV);
  const actions = el("div", { "class": "actions" }, [cl]);
  fpRechner(ctx, form, actions); /* eigene Farbprodukte der Firma (17_farbprodukte.js) */
  const sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Farbverbrauch-Rechner" }),
    form,
    ctx.out,
    actions
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "fv", role: "dialog", "aria-modal": "true", "aria-label": "Farbverbrauch-Rechner" },
    [sheet]
  );
  ov.addEventListener("click", function (ev) {
    if (ev.target === ov) closeFV();
  });
  document.body.appendChild(ov);
}

function fvPn(v) {
  const x = parseFloat(String(v == null ? "" : v).replace(",", "."));
  return isFinite(x) && x > 0 ? x : 0;
}

function fvNf(x, d) {
  return (Math.round(x * Math.pow(10, d)) / Math.pow(10, d))
    .toFixed(d)
    .replace(".", ",")
    .replace(/,0+$/, "")
    .replace(/(,\d)0$/, "$1");
}

function fvSave(ctx) {
  lsSet(ctx.KEY, JSON.stringify(ctx.st));
}

function fvBest(ctx, need, arr) {
  /* kleinste Menge, die reicht; bei Gleichstand weniger Gebinde */
  const g = (arr || ctx.st.gb).slice().sort(function (a, b) {
    return b - a;
  });
  if (!g.length || !need) return null;
  let big = g[0],
    cap = Math.ceil(need / big) + 1,
    res = null;
  (function rec(i, left, cur, tot, cnt) {
    if (i === g.length) {
      if (tot >= need - 1e-9) {
        if (!res || tot < res.tot - 1e-9 || (Math.abs(tot - res.tot) < 1e-9 && cnt < res.cnt))
          res = { tot: tot, cnt: cnt, c: cur.slice() };
      }
      return;
    }
    const mx = i === 0 ? cap : Math.ceil(need / g[i]);
    for (let n = 0; n <= mx; n++) {
      if (tot + n * g[i] > need + big) break;
      cur.push(n);
      rec(i + 1, left, cur, tot + n * g[i], cnt + n);
      cur.pop();
    }
  })(0, need, [], 0, 0);
  return res
    ? res.c
        .map(function (n, i) {
          return [n, g[i]];
        })
        .filter(function (x) {
          return x[0] > 0;
        })
    : null;
}

function fvDraw(ctx) {
  const fl = fvPn(ctx.st.fl),
    er = fvPn(ctx.st.er),
    gm = fvPn(ctx.st.gm),
    sp = ctx.st.vf === 1,
    rs = Math.max(0, parseFloat(String(ctx.st.rs).replace(",", ".")) || 0),
    f = ctx.UG[ctx.st.ug][1],
    u = sp ? "kg" : "Liter",
    ul = sp ? "kg" : "l";
  ctx.out.innerHTML = "";
  if (!fl || (sp ? !gm : !er)) {
    ctx.out.appendChild(
      el("div", {
        "class": "hint",
        text: sp
          ? "Fläche und Verbrauch (g/m²) eintragen, dann erscheint das Ergebnis."
          : "Fläche und Ergiebigkeit eintragen, dann erscheint das Ergebnis."
      })
    );
    return;
  }
  const pro = sp ? (fl * f * gm) / 1000 : (fl * f) / er,
    tot = pro * ctx.st.an,
    mit = tot * (1 + rs / 100),
    bst = fvBest(ctx, mit, sp ? ctx.st.gk : ctx.st.gb);
  ctx.out.appendChild(el("div", { "class": "fl", text: "Benötigte Farbe (inkl. Reserve)" }));
  ctx.out.appendChild(el("div", { "class": "big", text: fvNf(mit, 1) + " " + u }));
  [
    ["Fläche", fvNf(fl, 1) + " m²"],
    ["Untergrund-Faktor", "× " + fvNf(f, 1)],
    ["Pro Anstrich", fvNf(pro, 1) + " " + u],
    ["Gesamt (" + ctx.st.an + " Anstrich" + (ctx.st.an > 1 ? "e" : "") + ")", fvNf(tot, 1) + " " + u],
    ["Reserve " + fvNf(rs, 0) + " %", "+ " + fvNf(mit - tot, 1) + " " + u]
  ].forEach(function (r) {
    ctx.out.appendChild(el("div", { "class": "kv" }, [el("span", { text: r[0] }), el("b", { text: r[1] })]));
  });
  ctx.out.appendChild(el("div", { "class": "fl", text: "Gebinde-Empfehlung" }));
  if (!bst) ctx.out.appendChild(el("div", { "class": "hint", text: "Bitte mindestens eine Gebindegrösse wählen." }));
  else {
    let sum = 0;
    bst.forEach(function (x) {
      sum += x[0] * x[1];
      ctx.out.appendChild(
        el("div", { "class": "kv" }, [
          el("span", { text: x[0] + " × " + fvNf(x[1], 1) + " " + ul }),
          el("b", { text: fvNf(x[0] * x[1], 1) + " " + ul })
        ])
      );
    });
    ctx.out.appendChild(
      el("div", {
        "class": "hint",
        text:
          "Zusammen " +
          fvNf(sum, 1) +
          " " +
          u +
          (sum - mit >= 0.05 ? " (" + fvNf(sum - mit, 1) + " " + ul + " mehr als berechnet)" : "") +
          "."
      })
    );
  }
  ctx.out.appendChild(
    el("div", {
      "class": "hint",
      text: sp
        ? "Richtwerte, Wasser nicht eingerechnet. Massgebend sind die Angaben des Herstellers auf dem Gebinde."
        : "Richtwerte. Massgebend sind die Angaben des Herstellers auf dem Gebinde."
    })
  );
}

function fvInp(ctx, key, mode, ph, label) {
  const i = el("input", { type: "text", inputmode: mode, autocomplete: "off", placeholder: ph, "aria-label": label });
  i.value = ctx.st[key];
  i.addEventListener("input", function () {
    ctx.st[key] = i.value;
    fvSave(ctx);
    fvDraw(ctx);
  });
  return i;
}

function fvChips(ctx) {
  ctx.anR.innerHTML = "";
  [1, 2, 3].forEach(function (n) {
    const b = el("button", { type: "button", "class": "chip" + (ctx.st.an === n ? " on" : ""), text: n + "×" });
    b.addEventListener("click", function () {
      ctx.st.an = n;
      fvSave(ctx);
      fvChips(ctx);
      fvDraw(ctx);
    });
    ctx.anR.appendChild(b);
  });
  ctx.vfR.innerHTML = "";
  [
    ["Streichen / Rollen", 0],
    ["Spritzen", 1]
  ].forEach(function (v) {
    const b = el("button", {
      type: "button",
      "class": "chip" + (ctx.st.vf === v[1] ? " on" : ""),
      "aria-pressed": String(ctx.st.vf === v[1]),
      text: v[0]
    });
    b.addEventListener("click", function () {
      ctx.st.vf = v[1];
      fvSave(ctx);
      fvChips(ctx);
      fvDraw(ctx);
    });
    ctx.vfR.appendChild(b);
  });
  ctx.dyn.innerHTML = "";
  if (ctx.st.vf === 1) {
    ctx.dyn.appendChild(el("div", { "class": "fl", text: "Verbrauch je Anstrich, unverdünnt (g/m²)" }));
    ctx.dyn.appendChild(fvInp(ctx, "gm", "decimal", "z. B. 95", "Verbrauch in Gramm pro m²"));
    ctx.dyn.appendChild(
      el("div", {
        "class": "hint",
        text: "Spritzen, Dispersion. Das Wasser kommt zusätzlich dazu und ist nicht eingerechnet."
      })
    );
  } else {
    ctx.dyn.appendChild(el("div", { "class": "fl", text: "Ergiebigkeit pro Liter (m²/l), steht auf dem Gebinde" }));
    ctx.dyn.appendChild(fvInp(ctx, "er", "decimal", "z. B. 7", "Ergiebigkeit in m² pro Liter"));
  }
  ctx.gbL.textContent = ctx.st.vf === 1 ? "Verfügbare Gebindegrössen (kg)" : "Verfügbare Gebindegrössen";
  const gl = ctx.st.vf === 1 ? ctx.GK : ctx.GB,
    gs = ctx.st.vf === 1 ? ctx.st.gk : ctx.st.gb;
  ctx.gbR.innerHTML = "";
  gl.forEach(function (g) {
    const on = gs.indexOf(g) >= 0,
      b = el("button", {
        type: "button",
        "class": "chip" + (on ? " on" : ""),
        "aria-pressed": String(on),
        text: fvNf(g, 1) + (ctx.st.vf === 1 ? " kg" : " l")
      });
    b.addEventListener("click", function () {
      const k = gs.indexOf(g);
      if (k >= 0) gs.splice(k, 1);
      else gs.push(g);
      fvSave(ctx);
      fvChips(ctx);
      fvDraw(ctx);
    });
    ctx.gbR.appendChild(b);
  });
}
function closeM2() {
  const o = $("m2");
  if (o) o.remove();
}
function openM2() {
  const ctx = {};
  closeM2();
  closeMenu();
  fotoReset("ausmass");
  ctx.KEY = "wr2:m2";
  ctx.LK = "wr2:m2list";
  ctx.saved = null;

  ctx.ed = {};

  ctx.S = null;
  const o = lsJson(ctx.KEY);
  if (o && o.rooms && o.rooms.length) {
    try {
      ctx.S = m2Norm(o);
    } catch (e) {
      logFehler("11_dateien_speicher Ausmass laden", e);
    }
  }
  if (!ctx.S)
    ctx.S = {
      rooms: [m2MkRoom(1, "2,50")],
      tuer: { b: "1,00", h: "2,10" },
      fenster: { b: "1,20", h: "1,20" },
      hoehe: "2,50",
      grenze: "3,00"
    };
  if (!ctx.S.lt) ctx.S.lt = "0,20";
  if (ctx.S.fw === undefined) ctx.S.fw = 0;
  if (ctx.S.fd === undefined) ctx.S.fd = 0;
  if (!ctx.S.fan) ctx.S.fan = 2;
  if (ctx.S.fer === undefined) ctx.S.fer = "7";

  /* Übermessung: Öffnungen kleiner als diese Fläche werden nicht abgezogen (0 = alle abziehen) */

  /* ab der Grenze: abziehen, Leibung dazu */

  ctx.wrap = el("div", {});
  ctx.refs = null;
  const cl = el("button", { type: "button", "class": "btn", text: "Schliessen" });
  ctx.sheet = el("div", { "class": "sheet bil" }, [
    el("h2", { text: "Ausmass" }),
    ctx.wrap,
    el("div", { "class": "actions" }, [cl])
  ]);
  const ov = el(
    "div",
    { "class": "overlay sites", id: "m2", role: "dialog", "aria-modal": "true", "aria-label": "Flächen-Rechner" },
    [ctx.sheet]
  );
  m2Css();

  cl.addEventListener("click", closeM2);
  ov.addEventListener("click", function (e) {
    if (e.target === ov) closeM2();
  });
  document.body.appendChild(ov);
  m2Draw(ctx);
  m2Calc(ctx);
  m2Pull(ctx);
}

function m2Pn(v) {
  const x = parseFloat(String(v == null ? "" : v).replace(",", "."));
  return isFinite(x) && x > 0 ? x : 0;
}

function m2F2(x) {
  return (Math.round(x * 100) / 100).toFixed(2).replace(".", ",");
}

function m2Css() {
  if (document.getElementById("m2css")) return;
  const st = document.createElement("style");
  st.id = "m2css";
  st.textContent =
    "#m2 .fc{background:var(--surface);border:1px solid var(--line);border-radius:22px;padding:16px;margin:12px 0}" +
    "#m2 .fh{display:flex;justify-content:space-between;align-items:baseline;gap:8px}#m2 .fh " +
    "b{font-size:1.3rem;overflow-wrap:anywhere}" +
    "#m2 .lk{background:none;border:0;color:var(--muted);font-size:.9rem;padding:4px 0;cursor:pointer}" +
    "#m2 .fl{font-size:.8rem;font-weight:700;color:var(--muted);margin:12px 0 5px}#m2 .fl.c{text-align:center}" +
    "#m2 .fc input[type=text]{height:46px;border-radius:14px;padding:0 14px;font-size:1.05rem}" +
    "#m2 .f3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}#m2 .f3 .fl{margin-top:12px}" +
    "#m2 .chips{display:grid;grid-template-columns:repeat(2,minmax(0,150px));gap:10px;justify-content:center}" +
    "#m2 .chip{border:1.5px solid var(--line);border-radius:999px;padding:10px " +
    "8px;font-weight:700;font-size:.92rem;background:var(--surface);color:var(--muted);cursor:pointer;" +
    "text-align:center}" +
    "#m2 .chip.on{background:#2c2166;border-color:#2c2166;color:#fff}" +
    "#m2 .chip.all{grid-column:1/-1;justify-self:center;width:200px;border-color:var(--accent);" +
    "color:var(--accent-text);background:transparent}#m2 .chip.all.on{background:var(--accent);" +
    "color:#2a1f05;border-color:var(--accent)}" +
    "#m2 .addw{display:block;margin:10px auto " +
    "0;background:none;border:0;color:var(--muted);font-size:.85rem;text-decoration:underline;cursor:pointer}" +
    "#m2 .wb{border-top:1px solid var(--line);padding:8px 0}#m2 .wb:first-of-type{border-top:0}" +
    "#m2 .wr{display:flex;flex-direction:column;gap:2px}#m2 " +
    ".sts{display:flex;gap:12px;flex-wrap:wrap;margin-bottom:4px}#m2 " +
    ".stp{display:flex;align-items:center;gap:6px;font-size:.85rem;font-weight:600}#m2 .stp " +
    "b{min-width:1.4em;text-align:center}#m2 .stp span{min-width:3.9em}#m2 .sts .stp " +
    ".pl{padding:0;width:38px;height:36px;font-size:1.2rem}" +
    "#m2 .wl{min-width:0;text-align:left;background:none;border:0;padding:6px " +
    "0;cursor:pointer;display:flex;flex-direction:column;gap:1px;color:inherit}" +
    "#m2 .wl b{font-size:1rem}#m2 .wl .wa{font-size:.82rem;color:var(--muted)}#m2 .wl " +
    ".tg{font-size:.72rem;font-weight:700;color:var(--accent-text)}" +
    "#m2 .wl::after{content:'Masse ändern';font-size:.72rem;color:var(--muted);text-decoration:underline}" +
    "#m2 .st{display:flex;align-items:center;gap:3px;font-size:.78rem;color:var(--muted)}" +
    "#m2 .st button{width:28px;height:28px;min-height:0;border-radius:50%;border:1px solid " +
    "var(--line);background:var(--surface);font-weight:700;font-size:1rem;padding:0;color:var(--ink);" +
    "cursor:pointer}#m2 .st em{font-style:normal;min-width:14px;text-align:center;font-weight:700;color:var(--ink)}" +
    "#m2 .ep{background:var(--surface-2);border-radius:14px;padding:10px 12px;margin:2px 0 6px}#m2 .ep " +
    ".er{display:flex;align-items:center;gap:8px;flex-wrap:wrap}#m2 .ep " +
    "input[type=text]{height:40px;width:88px;text-align:center;padding:0 6px}" +
    "#m2 .ep .btn{min-height:0;height:2.2em;font-size:.85rem}" +
    "#m2 .sts .pl{min-height:0;height:34px;padding:0 " +
    "20px;font-size:.86rem;font-weight:600;letter-spacing:.01em;border-radius:999px;border:2px solid " +
    "#d4af5a !important;background:linear-gradient(180deg,#fff,#f3efe2);box-shadow:0 1px 0 #fff inset,0 " +
    "-2px 3px rgba(212,175,90,.25) inset,0 4px 8px rgba(26,18,68,.22),0 1px 2px rgba(26,18,68,.2) " +
    "!important;color:inherit;transition:transform .1s,box-shadow .1s}#m2 .sts " +
    ".pl:active{transform:translateY(2px);box-shadow:0 1px 0 #fff inset,0 1px 2px rgba(26,18,68,.25) !important}" +
    "#m2 .ep .er{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px}#m2 .ep .er " +
    "label{font-size:.78rem;color:var(--muted,#6b7280)}#m2 .ep .er input[type=text]{width:100%}#m2 .ep .er " +
    ".rs{grid-column:1/-1;justify-self:start;background:none;border:0 !important;box-shadow:none " +
    "!important;height:auto;padding:4px 0;font-size:.82rem;text-decoration:underline;color:var(--muted,#6b7280)}" +
    "#m2 .std{font-size:.8rem;color:var(--muted);margin-top:6px}" +
    "#m2 .chk{display:flex;align-items:center;gap:10px;margin:14px 0 4px;font-size:1rem}#m2 .chk " +
    "input{width:24px;height:24px;accent-color:var(--accent)}" +
    "#m2 .res{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;" +
    "background:var(--surface-2);border-radius:16px;padding:12px 14px;margin-top:12px}#m2 .res " +
    "small{display:block;color:var(--muted);font-size:.78rem}#m2 .res b{font-size:1.05rem;" +
    "font-variant-numeric:tabular-nums}#m2 .res .m{color:var(--bad)}" +
    "#m2 .add{display:block;width:100%;border:1.5px dashed " +
    "var(--line);border-radius:16px;background:transparent;padding:13px;font-weight:700;color:var(--ink);" +
    "cursor:pointer;margin:6px 0 12px}" +
    "#m2 .tot{background:linear-gradient(135deg,#2c2166,#1d1450);border-radius:22px;padding:18px 18px " +
    "16px;color:#fff;box-shadow:inset 0 -4px 0 #d4af5a;margin:6px 0 14px}#m2 .tot h3{margin:0 0 4px;font-size:1.3rem}" +
    "#m2 .tl{display:flex;justify-content:space-between;gap:10px;padding:10px 0;border-bottom:1px solid " +
    "#ffffff2e}#m2 .tl span:last-child{font-weight:700;white-space:nowrap}" +
    "#m2 .tk{margin-top:12px;color:#cfc9ee;font-size:.85rem}#m2 " +
    ".tv{font-size:1.6rem;font-weight:800;font-variant-numeric:tabular-nums}#m2 " +
    ".tg2{font-size:2.3rem;font-weight:800;color:#f1d98f;font-variant-numeric:tabular-nums}";
  document.head.appendChild(st);
}

function m2MkWall() {
  return { on: true, l: "", h: "", t: 0, f: 0 };
}

function m2MkRoom(i, h) {
  const w = [];
  for (let k = 0; k < 4; k++) w.push(m2MkWall());
  return { n: "Zimmer " + i, dl: "", db: "", h: h, deck: true, walls: w };
}

function m2Auto(r, j) {
  return j === 0 || j === 2 ? m2Pn(r.dl) : j === 1 || j === 3 ? m2Pn(r.db) : 0;
}

function m2Norm(o) {
  o.tuer = o.tuer || { b: "1,00", h: "2,10" };
  o.fenster = o.fenster || { b: "1,20", h: "1,20" };
  o.hoehe = o.hoehe || "2,50";
  if (o.grenze === undefined) o.grenze = "3,00";
  o.rooms.forEach(function (r) {
    if (r.h !== undefined && r.walls) return;
    const old = r.walls || [],
      n = Math.max(4, old.length),
      w = [];
    r.h = (old[0] && old[0].h) || o.hoehe;
    r.deck = m2Pn(r.dl) * m2Pn(r.db) > 0;
    for (let j = 0; j < n; j++) {
      const ow = old[j];
      if (ow)
        w.push({
          on: true,
          l: m2Pn(ow.l) && Math.abs(m2Pn(ow.l) - m2Auto(r, j)) > 0.004 ? ow.l : "",
          h: m2Pn(ow.h) && Math.abs(m2Pn(ow.h) - m2Pn(r.h)) > 0.004 ? ow.h : "",
          t: ow.t || 0,
          f: ow.f || 0
        });
      else w.push({ on: false, l: "", h: "", t: 0, f: 0 });
    }
    r.walls = w;
  });
  o.rooms.forEach(function (r) {
    (r.walls || []).forEach(function (w) {
      /* alte Zähler (Fenster / Türen) in einzelne Öffnungen mit Standardmassen umwandeln */
      if (Array.isArray(w.o)) return;
      w.o = [];
      for (let q = 0; q < (w.f || 0); q++) w.o.push({ k: "f", b: o.fenster.b, h: o.fenster.h, lt: "" });
      for (let q2 = 0; q2 < (w.t || 0); q2++) w.o.push({ k: "t", b: o.tuer.b, h: o.tuer.h, lt: "" });
      w.f = 0;
      w.t = 0;
    });
  });
  return o;
}

function m2Save(ctx) {
  lsSet(ctx.KEY, JSON.stringify(ctx.S));
}

function m2UeG(ctx) {
  return m2Pn(ctx.S.grenze);
}

function m2OA(x) {
  return m2Pn(x.b) * m2Pn(x.h);
}

function m2OBig(ctx, x) {
  const a = m2OA(x);
  return a > 0 && (m2UeG(ctx) <= 0 || a >= m2UeG(ctx));
}

function m2OLb(ctx, x) {
  return m2UeG(ctx) > 0 ? (x.k === "t" ? m2Pn(x.b) + 2 * m2Pn(x.h) : 2 * (m2Pn(x.b) + m2Pn(x.h))) * m2Pn(x.lt) : 0;
}

function m2Wc(ctx, r, j) {
  let w = r.walls[j],
    l = m2Pn(w.l) || m2Auto(r, j),
    hh = m2Pn(w.h) || m2Pn(r.h),
    m2 = l * hh,
    ded = 0,
    lb = 0,
    ue = false;
  (w.o || []).forEach(function (x) {
    const a = m2OA(x);
    if (m2OBig(ctx, x)) {
      ded += a;
      lb += m2OLb(ctx, x);
    } else if (a > 0) ue = true;
  });
  const ab = m2 ? Math.min(m2, ded) : 0,
    lbn = m2 ? lb : 0;
  return {
    on: w.on !== false,
    l: l,
    h: hh,
    m2: m2,
    ab: ab,
    lb: lbn,
    net: m2 - ab + lbn,
    ch: !!(m2Pn(w.l) || m2Pn(w.h)),
    ue: !!(m2 && ue)
  };
}

function m2Rc(ctx, r) {
  let wm = 0,
    wa = 0,
    wn = 0,
    wl = 0;
  r.walls.forEach(function (w, j) {
    const c = m2Wc(ctx, r, j);
    if (c.on) {
      wm += c.m2;
      wa += c.ab;
      wn += c.net;
      wl += c.lb;
    }
  });
  const dk = r.deck ? m2Pn(r.dl) * m2Pn(r.db) : 0;
  return { wm: wm, wa: wa, wl: wl, wn: wn, dk: dk, tot: wn + dk };
}

function m2Sp(t, st) {
  const x = el("span", { text: t || "" });
  if (st) x.style.cssText = st;
  return x;
}

function m2Line(children) {
  return el("div", { style: "display:flex;align-items:center;gap:6px;margin:5px 0;flex-wrap:wrap" }, children);
}

function m2NumIn(ctx, obj, key, ph, w) {
  const ip = el("input", {
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    placeholder: ph || "0,00",
    "aria-label": ph || "Mass"
  });
  ip.style.cssText = "min-height:0;height:2.4em;width:" + (w || "4.6em") + ";text-align:center;flex:none";
  ip.value = obj[key] || "";
  ip.addEventListener("input", function () {
    obj[key] = ip.value;
    m2Save(ctx);
    m2Calc(ctx);
  });
  return ip;
}

function m2Fld(ctx, label, aria, obj, key) {
  const ip = el("input", {
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    placeholder: "0,00",
    "aria-label": aria
  });
  ip.value = obj[key] || "";
  ip.addEventListener("input", function () {
    obj[key] = ip.value;
    m2Save(ctx);
    m2Calc(ctx);
  });
  return el("div", {}, [el("div", { "class": "fl", text: label }), ip]);
}

function m2Calc(ctx) {
  let gD = 0,
    gW = 0;
  ctx.refs.rooms.forEach(function (R, i) {
    const r = ctx.S.rooms[i],
      t = m2Rc(ctx, r);
    Object.keys(R.w).forEach(function (j) {
      const c = m2Wc(ctx, r, +j),
        W = R.w[j];
      W.ar.textContent =
        m2F2(c.m2) +
        " m²" +
        (c.ab ? " · Abzug −" + m2F2(c.ab) + " m²" : "") +
        (c.lb ? " · Leibung +" + m2F2(c.lb) + " m²" : "") +
        (c.ue ? " · Öffnungen übermessen" : "");
      W.tag.textContent = c.ch ? "geändert" : "";
      W.il.placeholder = m2Auto(r, +j) ? m2F2(m2Auto(r, +j)) : "Länge";
      W.ih.placeholder = m2Pn(r.h) ? m2F2(m2Pn(r.h)) : "Höhe";
    });
    r.walls.forEach(function (w, j) {
      if (R.chip[j])
        R.chip[j].textContent = "Wand " + (j + 1) + " · " + (m2Wc(ctx, r, j).l ? m2F2(m2Wc(ctx, r, j).l) : "–");
    });
    R.dk.textContent = "Decke streichen (" + m2F2(m2Pn(r.dl) * m2Pn(r.db)) + " m²)";
    R.a.textContent = m2F2(t.wm) + " m²";
    R.b.textContent = "−" + m2F2(t.wa) + " m²" + (t.wl ? " +" + m2F2(t.wl) : "");
    R.c.textContent = m2F2(t.wn) + " m²";
    ctx.refs.tn[i].textContent = r.n || "Zimmer";
    ctx.refs.tv[i].textContent = m2F2(t.tot) + " m²";
    gD += t.dk;
    gW += t.wn;
  });
  ctx.refs.gD.textContent = m2F2(gD) + " m²";
  ctx.refs.gW.textContent = m2F2(gW) + " m²";
  ctx.refs.gT.textContent = m2F2(gD + gW) + " m²";
  const er = m2Pn(ctx.S.fer),
    an = ctx.S.fan || 2;
  if (ctx.refs.fW) {
    if (!er) {
      ctx.refs.fW.textContent = ctx.refs.fD.textContent = ctx.refs.fT.textContent = "–";
    } else {
      const lw = ((gW * FV_UG[ctx.S.fw || 0][1]) / er) * an * 1.1,
        ld = ((gD * FV_UG[ctx.S.fd || 0][1]) / er) * an * 1.1,
        fl1 = function (x) {
          return (Math.round(x * 10) / 10).toFixed(1).replace(".", ",");
        };
      ctx.refs.fW.textContent = fl1(lw) + " l";
      ctx.refs.fD.textContent = fl1(ld) + " l";
      ctx.refs.fT.textContent = fl1(lw + ld) + " Liter";
    }
  }
}

function m2Draw(ctx) {
  ctx.wrap.textContent = "";
  ctx.refs = { rooms: [], tn: [], tv: [] };
  m2Titel(ctx);
  m2Abzuege(ctx);

  m2Farbe(ctx);
  ctx.S.rooms.forEach(function (r, i) {
    return m2Zimmer(ctx, r, i);
  });
  m2ZimmerNeu(ctx);
  m2Gesamt(ctx);
  m2Fotos(ctx);
  m2Aktionen(ctx);
  ctx.saved = el("div", {});
  ctx.wrap.appendChild(ctx.saved);
  m2DrawSaved(ctx);
}

/* Bezeichnung des Ausmasses */
function m2Titel(ctx) {
  const tt = el("input", {
    type: "text",
    autocomplete: "off",
    placeholder: "Bezeichnung / Baustelle (für PDF und Speichern)",
    "aria-label": "Bezeichnung"
  });
  tt.value = ctx.S.titel || "";
  tt.addEventListener("input", function () {
    ctx.S.titel = tt.value;
    m2Save(ctx);
  });
  ctx.wrap.appendChild(tt);
}

/* Standardwerte für Abzüge (Türen, Fenster, Leibungen) */
function m2Abzuege(ctx) {
  const set = el("details", {});
  set.appendChild(el("summary", { text: "Abzüge einstellen (Standardwerte)" }));
  set.appendChild(
    m2Line([
      m2Sp("Tür", "min-width:4.2em"),
      m2NumIn(ctx, ctx.S.tuer, "b", "Breite"),
      m2Sp("×"),
      m2NumIn(ctx, ctx.S.tuer, "h", "Höhe"),
      m2Sp("m")
    ])
  );
  set.appendChild(
    m2Line([
      m2Sp("Fenster", "min-width:4.2em"),
      m2NumIn(ctx, ctx.S.fenster, "b", "Breite"),
      m2Sp("×"),
      m2NumIn(ctx, ctx.S.fenster, "h", "Höhe"),
      m2Sp("m")
    ])
  );
  set.appendChild(
    m2Line([
      m2Sp("Leibungstiefe", "min-width:4.2em"),
      m2NumIn(ctx, ctx.S, "lt", "0,20"),
      m2Sp("m (Standard für Fenster und Türen)")
    ])
  );
  set.appendChild(
    m2Line([
      m2Sp("Öffnungen unter", "min-width:4.2em"),
      m2NumIn(ctx, ctx.S, "grenze", "3,00"),
      m2Sp("m² nicht abziehen (übermessen). 0 = immer abziehen.")
    ])
  );
  set.appendChild(
    m2Line([m2Sp("Wandhöhe", "min-width:4.2em"), m2NumIn(ctx, ctx.S, "hoehe", "Höhe"), m2Sp("m (für neue Zimmer)")])
  );
  ctx.wrap.appendChild(set);
}

/* Farbe: Untergrund, Anstriche, Ergiebigkeit */
function m2Farbe(ctx) {
  const fb = el("div", { "class": "fc", style: "border:1.5px solid #cdae6a" });
  fb.appendChild(el("div", { "class": "fh" }, [el("b", { text: "Farbe (ca.)", style: "font-size:1.1rem" })]));
  fb.appendChild(m2UgSel(ctx, "fw", "Untergrund Wände"));
  fb.appendChild(m2UgSel(ctx, "fd", "Untergrund Decke"));
  const anR = el("div", { "class": "chips", style: "grid-template-columns:repeat(3,minmax(0,1fr));max-width:none" });
  [1, 2, 3].forEach(function (n) {
    const b = el("button", { type: "button", "class": "chip" + ((ctx.S.fan || 2) === n ? " on" : ""), text: n + "×" });
    b.addEventListener("click", function () {
      ctx.S.fan = n;
      m2Save(ctx);
      Array.prototype.forEach.call(anR.children, function (c, k) {
        c.classList.toggle("on", k + 1 === n);
      });
      m2Calc(ctx);
    });
    anR.appendChild(b);
  });
  fb.appendChild(el("div", { "class": "fl", text: "Anzahl Anstriche" }));
  fb.appendChild(anR);
  const ei = el("input", {
    type: "text",
    inputmode: "decimal",
    autocomplete: "off",
    placeholder: "z. B. 7",
    "aria-label": "Ergiebigkeit in m² pro Liter"
  });
  ei.value = ctx.S.fer || "";
  ei.addEventListener("input", function () {
    ctx.S.fer = ei.value;
    m2Save(ctx);
    m2Calc(ctx);
  });
  fb.appendChild(el("div", { "class": "fl", text: "Ergiebigkeit (m²/l), steht auf dem Gebinde" }));
  fb.appendChild(ei);
  ctx.wrap.appendChild(fb);
}

/* Ein Zimmer mit Wänden, Decke und Abzügen */
function m2Zimmer(ctx, r, i) {
  const R = { w: {}, chip: {} },
    card = el("div", { "class": "fc" });
  m2ZimmerKopf(ctx, r, i, card);
  m2ZimmerWandwahl(ctx, r, i, R, card);
  r.walls.forEach(function (w, j) {
    return m2Wand(ctx, r, i, R, card, w, j);
  });
  card.appendChild(
    el("div", {
      "class": "std",
      text:
        "Standard: Fenster " +
        m2F2(m2Pn(ctx.S.fenster.b)) +
        " × " +
        m2F2(m2Pn(ctx.S.fenster.h)) +
        " m · Tür " +
        m2F2(m2Pn(ctx.S.tuer.b)) +
        " × " +
        m2F2(m2Pn(ctx.S.tuer.h)) +
        " m (änderbar oben)"
    })
  );
  m2ZimmerDecke(ctx, r, i, R, card);
  ctx.wrap.appendChild(card);
  ctx.refs.rooms.push(R);
}

/* Kopf des Zimmers: Name, Entfernen, Raumbezeichnung */
function m2ZimmerKopf(ctx, r, i, card) {
  const hn = el("b", { text: r.n || "Zimmer" }),
    rm = el("button", { type: "button", "class": "lk", text: "Entfernen" });
  rm.addEventListener("click", function () {
    if (!confirm("«" + (r.n || "Zimmer") + "» entfernen?")) return;
    ctx.S.rooms.splice(i, 1);
    if (!ctx.S.rooms.length) ctx.S.rooms.push(m2MkRoom(1, ctx.S.hoehe || "2,50"));
    m2Save(ctx);
    m2Draw(ctx);
    m2Calc(ctx);
  });
  card.appendChild(el("div", { "class": "fh" }, [hn, rm]));
  card.appendChild(el("div", { "class": "fl", text: "Raumbezeichnung" }));
  const nm = el("input", { type: "text", autocomplete: "off", "aria-label": "Name des Zimmers" });
  nm.value = r.n;
  nm.addEventListener("input", function () {
    r.n = nm.value;
    hn.textContent = r.n || "Zimmer";
    m2Save(ctx);
    m2Calc(ctx);
  });
  card.appendChild(nm);
  card.appendChild(
    el("div", { "class": "f3" }, [
      m2Fld(ctx, "Länge (m)", "Länge", r, "dl"),
      m2Fld(ctx, "Breite (m)", "Breite", r, "db"),
      m2Fld(ctx, "Höhe (m)", "Höhe", r, "h")
    ])
  );
}

/* Auswahl der Wände, Wand hinzufügen */
function m2ZimmerWandwahl(ctx, r, i, R, card) {
  card.appendChild(el("div", { "class": "fl c", text: "Welche Wände werden gestrichen?" }));
  const chips = el("div", { "class": "chips" }),
    allOn = r.walls.every(function (w) {
      return w.on !== false;
    });
  r.walls.forEach(function (w, j) {
    const on = w.on !== false,
      b = el("button", {
        type: "button",
        "class": "chip" + (on ? " on" : ""),
        "aria-pressed": on ? "true" : "false"
      });
    R.chip[j] = b;
    b.addEventListener("click", function () {
      w.on = !on;
      m2Save(ctx);
      m2Draw(ctx);
      m2Calc(ctx);
    });
    chips.appendChild(b);
  });
  const al = el("button", {
    type: "button",
    "class": "chip all" + (allOn ? " on" : ""),
    "aria-pressed": allOn ? "true" : "false",
    text: "Alle Wände"
  });
  al.addEventListener("click", function () {
    r.walls.forEach(function (w) {
      w.on = true;
    });
    m2Save(ctx);
    m2Draw(ctx);
    m2Calc(ctx);
  });
  chips.appendChild(al);
  card.appendChild(chips);
  const aw = el("button", { type: "button", "class": "addw", text: "+ weitere Wand (z. B. Nische)" });
  aw.addEventListener("click", function () {
    r.walls.push(m2MkWall());
    ctx.ed[i + "-" + (r.walls.length - 1)] = true;
    m2Save(ctx);
    m2Draw(ctx);
    m2Calc(ctx);
  });
  card.appendChild(aw);
  const any = r.walls.some(function (w) {
    return w.on !== false;
  });
  card.appendChild(el("div", { "class": "fl", text: any ? "Masse und Abzüge pro Wand" : "Keine Wand gewählt" }));
}

/* Decke mitrechnen und Flächen des Zimmers */
function m2ZimmerDecke(ctx, r, i, R, card) {
  const cb = el("input", { type: "checkbox", id: "m2d" + i });
  cb.checked = !!r.deck;
  R.dk = el("span", {});
  cb.addEventListener("change", function () {
    r.deck = cb.checked;
    m2Save(ctx);
    m2Calc(ctx);
  });
  const lab = el("label", { "for": "m2d" + i, "class": "chk" }, [cb, R.dk]);
  card.appendChild(lab);

  const a = m2Cell("Wandfläche"),
    b2 = m2Cell("Abzüge", "m"),
    c2 = m2Cell("Netto Wand");
  R.a = a.v;
  R.b = b2.v;
  R.c = c2.v;
  card.appendChild(el("div", { "class": "res" }, [a.box, b2.box, c2.box]));
}

/* Eine Wand: Masse und Abzüge */
function m2Wand(ctx, r, i, R, card, w, j) {
  if (w.on === false) return;
  const key = i + "-" + j,
    W = {},
    box = el("div", { "class": "wb" });
  W.ar = el("span", { "class": "wa" });
  W.tag = el("span", { "class": "tg" });
  const left = el("button", { type: "button", "class": "wl", "aria-label": "Wand " + (j + 1) + " Masse ändern" }, [
    el("b", { text: "Wand " + (j + 1) }),
    W.ar,
    W.tag
  ]);
  function stp(k, nm) {
    const n = (w.o || []).filter(function (x) {
      return x.k === k;
    }).length;
    const mi = el("button", { type: "button", "class": "btn pl", text: "−", "aria-label": nm + " weniger" }),
      pl = el("button", { type: "button", "class": "btn pl", text: "+", "aria-label": nm + " mehr" });
    mi.addEventListener("click", function () {
      const o2 = w.o || [];
      for (let q = o2.length - 1; q >= 0; q--)
        if (o2[q].k === k) {
          o2.splice(q, 1);
          break;
        }
      m2Save(ctx);
      m2Draw(ctx);
      m2Calc(ctx);
    });
    pl.addEventListener("click", function () {
      const d = k === "t" ? ctx.S.tuer : ctx.S.fenster,
        x = { k: k, b: d.b, h: d.h, lt: "" };
      if (m2OBig(ctx, x)) {
        if (!(m2Pn(ctx.S.lt) > 0)) ctx.S.lt = "0,20";
        x.lt = ctx.S.lt;
      }
      (w.o = w.o || []).push(x);
      m2Save(ctx);
      m2Draw(ctx);
      m2Calc(ctx);
    });
    return el("div", { "class": "stp" }, [el("span", { text: nm }), mi, el("b", { text: String(n) }), pl]);
  }
  const row = el("div", { "class": "wr" }, [
    left,
    el("div", { "class": "sts" }, [stp("f", "Fenster"), stp("t", "Türen")])
  ]);
  const ol = el("div", { "class": "ol" }),
    grp = {};
  (w.o || []).forEach(function (x) {
    const g = x.k + "|" + x.b + "|" + x.h + "|" + x.lt;
    (grp[g] = grp[g] || { x: x, n: 0 }).n++;
  });
  Object.keys(grp).forEach(function (g) {
    const x = grp[g].x,
      n = grp[g].n,
      a = m2OA(x),
      big = m2OBig(ctx, x);
    ol.appendChild(
      el("div", {
        style: "font-size:.85rem;margin:3px 0",
        text:
          n +
          " × " +
          (x.k === "t" ? "Tür " : "Fenster ") +
          m2F2(m2Pn(x.b)) +
          " × " +
          m2F2(m2Pn(x.h)) +
          " m = " +
          m2F2(a * n) +
          " m² · " +
          (big ? "abgezogen, Leibung +" + m2F2(m2OLb(ctx, x) * n) + " m²" : "übermessen")
      })
    );
  });
  const ep = el("div", { "class": "ep" });
  ep.hidden = !ctx.ed[key];
  W.il = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", "aria-label": "Wandlänge" });
  W.il.value = w.l || "";
  W.ih = el("input", { type: "text", inputmode: "decimal", autocomplete: "off", "aria-label": "Wandhöhe" });
  W.ih.value = w.h || "";
  W.il.addEventListener("input", function () {
    w.l = W.il.value;
    m2Save(ctx);
    m2Calc(ctx);
  });
  W.ih.addEventListener("input", function () {
    w.h = W.ih.value;
    m2Save(ctx);
    m2Calc(ctx);
  });
  const rs = el("button", { type: "button", "class": "btn rs", text: "Automatisch aus Zimmermassen" });
  rs.addEventListener("click", function () {
    w.l = "";
    w.h = "";
    m2Save(ctx);
    m2Draw(ctx);
    m2Calc(ctx);
  });
  const er = el("div", { "class": "er" }, [
    el("label", { text: "Wandlänge (m)" }),
    el("label", { text: "Wandhöhe (m)" }),
    W.il,
    W.ih,
    rs
  ]);
  if (j >= 4) {
    const dw = el("button", { type: "button", "class": "btn", text: "Wand entfernen" });
    dw.addEventListener("click", function () {
      r.walls.splice(j, 1);
      ctx.ed = {};
      m2Save(ctx);
      m2Draw(ctx);
      m2Calc(ctx);
    });
    er.appendChild(dw);
  }
  ep.appendChild(er);
  left.addEventListener("click", function () {
    ctx.ed[key] = !ctx.ed[key];
    ep.hidden = !ctx.ed[key];
    if (!ep.hidden) W.il.focus();
  });
  box.appendChild(row);
  if ((w.o || []).length) box.appendChild(ol);
  box.appendChild(ep);
  card.appendChild(box);
  R.w[j] = W;
}

function m2Cell(l, c) {
  const v = el("b", { "class": c || "" });
  return { box: el("div", {}, [el("small", { text: l }), v]), v: v };
}

/* Knopf «+ Zimmer hinzufügen» */
function m2ZimmerNeu(ctx) {
  const ar = el("button", { type: "button", "class": "add", text: "+ Zimmer hinzufügen" });
  ar.addEventListener("click", function () {
    ctx.S.rooms.push(m2MkRoom(ctx.S.rooms.length + 1, ctx.S.hoehe || "2,50"));
    m2Save(ctx);
    m2Draw(ctx);
    m2Calc(ctx);
  });
  ctx.wrap.appendChild(ar);
}

/* Gesamtaufmass mit Farbmenge */
function m2Gesamt(ctx) {
  const tot = el("div", { "class": "tot" }, [el("h3", { text: "Gesamtaufmass" })]);
  ctx.S.rooms.forEach(function (r, i) {
    const n = el("span", {}),
      v = el("span", {});
    ctx.refs.tn.push(n);
    ctx.refs.tv.push(v);
    tot.appendChild(el("div", { "class": "tl" }, [n, v]));
  });

  ctx.refs.gW = m2Big(tot, "Wandfläche netto (gesamt)", "tv");
  ctx.refs.gD = m2Big(tot, "Deckenfläche (gesamt)", "tv");
  ctx.refs.gT = m2Big(tot, "Gesamtfläche", "tg2");
  ctx.refs.fW = m2Big(tot, "Farbe Wände ca. (inkl. 10 % Reserve)", "tv");
  ctx.refs.fD = m2Big(tot, "Farbe Decke ca. (inkl. 10 % Reserve)", "tv");
  ctx.refs.fT = m2Big(tot, "Farbe total ca.", "tg2");
  ctx.wrap.appendChild(tot);
}

/* Fotos zum Ausmass */
function m2Fotos(ctx) {
  if (!ctx.S.fid) {
    ctx.S.fid = fotoRid();
    m2Save(ctx);
  }
  const fcM = fotoGet("ausmass", ctx.S.fid);
  ctx.wrap.appendChild(fcM.node);
  fcM.load();
}

/* Knöpfe PDF, Speichern, Neu */
function m2Aktionen(ctx) {
  const pdfB = el("button", { type: "button", "class": "btn primary", text: "PDF erstellen (A4)" }),
    saveB = el("button", { type: "button", "class": "btn", text: "Speichern" }),
    newB = el("button", { type: "button", "class": "btn", text: "Neues Ausmass" });
  pdfB.addEventListener("click", async function () {
    let doc = null;
    try {
      doc = m2BuildM2Pdf(ctx);
    } catch (e) {
      logFehler("11_dateien_speicher pdfB click", e);
    }
    if (!doc) {
      toast("Das PDF konnte nicht erstellt werden.");
      return;
    }
    let fw = "";
    try {
      const fa = await fotoGet("ausmass", ctx.S.fid).all();
      fw = fotoHinweis(fa);
      fotoPdf(doc, fa, "Ausmass " + (ctx.S.titel || ""));
    } catch (e) {
      logFehler("Ausmass: Fotos ins PDF", e);
      fw = "Die Fotos konnten nicht ins PDF übernommen werden.";
    }
    if (fw) toast(fw);
    await sharePdf(
      doc,
      "Ausmass_" + ((ctx.S.titel || "").replace(/[^\w\-äöüÄÖÜ]+/g, "_").slice(0, 30) || key(new Date())) + ".pdf",
      "Ausmass"
    );
  });
  saveB.addEventListener("click", function () {
    if (isDemo()) {
      toast(DEMO_MSG);
      return;
    }
    const l = m2ListGet(ctx),
      t = (ctx.S.titel || "").trim() || "Ausmass " + dmy(new Date()),
      ex = l.filter(function (x) {
        return x.t === t;
      })[0];
    const rec = { t: t, d: new Date().toISOString(), data: JSON.parse(JSON.stringify(ctx.S)) };
    if (ex) l[l.indexOf(ex)] = rec;
    else l.unshift(rec);
    lsSet(ctx.LK, JSON.stringify(l.slice(0, 50)));
    m2DrawSaved(ctx);
    m2Remote("ausmass_save", { p_titel: t, p_data: rec.data }).then(function (m) {
      toast(m === "" ? "Gespeichert: " + t + " (auf allen Geräten)" : "Gespeichert: " + t + " (nur auf diesem Gerät)");
    });
  });
  newB.addEventListener("click", function () {
    if (
      !confirm(
        "Neues, leeres Ausmass beginnen? Das aktuelle bleibt nur erhalten, wenn du es vorher gespeichert " +
          "hast (sonst werden auch die Fotos gelöscht)."
      )
    )
      return;
    const am0 = ctx.S.fid;
    ctx.S = {
      rooms: [m2MkRoom(1, ctx.S.hoehe || "2,50")],
      tuer: ctx.S.tuer,
      fenster: ctx.S.fenster,
      hoehe: ctx.S.hoehe,
      titel: ""
    };
    ctx.ed = {};
    m2Save(ctx);
    if (
      am0 &&
      !m2ListGet(ctx).some(function (y) {
        return y.data && y.data.fid === am0;
      })
    )
      fotoPurge("ausmass", am0);
    m2Draw(ctx);
    m2Calc(ctx);
    window.scrollTo(0, 0);
    ctx.sheet.scrollTop = 0;
  });
  ctx.wrap.appendChild(el("div", { "class": "actions" }, [pdfB, saveB, newB]));
}

function m2UgSel(ctx, key, label) {
  const sl = el("select", {
    "aria-label": label,
    style: "width:100%;height:46px;border-radius:14px;padding:0 14px;font-size:1rem"
  });
  FV_UG.forEach(function (u, i) {
    sl.appendChild(el("option", { value: String(i), text: u[0] }));
  });
  sl.value = String(ctx.S[key] || 0);
  sl.addEventListener("change", function () {
    ctx.S[key] = +sl.value;
    m2Save(ctx);
    m2Calc(ctx);
  });
  return el("div", {}, [el("div", { "class": "fl", text: label }), sl]);
}

function m2Big(tot, label, cls) {
  const v = el("div", { "class": cls });
  tot.appendChild(el("div", { "class": "tk", text: label }));
  tot.appendChild(v);
  return v;
}

async function m2Remote(fn, args) {
  try {
    const r = await sb.rpc(fn, args);
    return r.error ? String(r.error.message || "Fehler") : "";
  } catch (e) {
    return String((e && e.message) || e);
  }
}

async function m2Pull(ctx) {
  try {
    const r = await sb.rpc("ausmass_list");
    if (r.error || !Array.isArray(r.data)) return;
    const rem = r.data,
      have = {};
    rem.forEach(function (x) {
      have[x.titel] = 1;
    });
    const MIG = "wr2:m2mig";
    if (!lsGet(MIG)) {
      const loc = m2ListGet(ctx);
      for (let i = 0; i < loc.length; i++) {
        if (!have[loc[i].t]) {
          const m = await m2Remote("ausmass_save", { p_titel: loc[i].t, p_data: loc[i].data });
          if (m === "") {
            rem.push({ titel: loc[i].t, data: loc[i].data, updated: loc[i].d });
            have[loc[i].t] = 1;
          }
        }
      }
      lsSet(MIG, "1");
    }
    lsSet(
      ctx.LK,
      JSON.stringify(
        rem
          .map(function (x) {
            return { t: x.titel, d: x.updated, data: x.data };
          })
          .slice(0, 200)
      )
    );
    if (ctx.saved && ctx.saved.isConnected) m2DrawSaved(ctx);
  } catch (e) {
    logFehler("11_dateien_speicher pull", e);
  }
}

function m2ListGet(ctx) {
  try {
    const a = JSON.parse(lsGet(ctx.LK) || "[]");
    return Array.isArray(a) ? a : [];
  } catch (e) {
    return [];
  }
}

function m2DrawSaved(ctx) {
  ctx.saved.textContent = "";
  const l = m2ListGet(ctx);
  if (!l.length) return;
  ctx.saved.appendChild(el("div", { "class": "lbl", text: "Gespeicherte Ausmasse" }));
  const ls = el("div", { "class": "slist", role: "list" });
  l.forEach(function (x, i) {
    const d = el("button", { type: "button", "class": "btn", text: "Löschen" });
    d.style.cssText = "min-height:0;height:2.2em";
    const tx = el("span", { text: x.t + " · " + dmy(new Date(x.d)) });
    tx.style.cssText = "flex:1;min-width:0;overflow-wrap:anywhere";
    const row = el("div", { "class": "srow tap", role: "listitem" }, [tx, d]);
    rowTap(row, function () {
      ctx.S = m2Norm(JSON.parse(JSON.stringify(x.data)));
      ctx.ed = {};
      m2Save(ctx);
      m2Draw(ctx);
      m2Calc(ctx);
      window.scrollTo(0, 0);
      ctx.sheet.scrollTop = 0;
    });
    d.addEventListener("click", function (e) {
      e.stopPropagation();
      if (!confirm("«" + x.t + "» löschen?")) return;
      const fid = x.data && x.data.fid,
        q = m2ListGet(ctx);
      q.splice(i, 1);
      lsSet(ctx.LK, JSON.stringify(q));
      m2DrawSaved(ctx);
      m2Remote("ausmass_delete", { p_titel: x.t });
      if (fid) {
        fotoPurge("ausmass", fid);
        if (ctx.S.fid === fid) {
          ctx.S.fid = fotoRid();
          m2Save(ctx);
          m2Draw(ctx);
          m2Calc(ctx);
        }
      }
    });
    ls.appendChild(row);
  });
  ctx.saved.appendChild(ls);
}

function m2BuildM2Pdf(ctx) {
  const pos = {};
  const J = window.jspdf && window.jspdf.jsPDF;
  if (!J) return null;
  pos.doc = new J({ orientation: "portrait", unit: "mm", format: "a4" });
  let mb = memberGet();
  pos.y = 16;
  let X = 15,
    R = 195;

  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(16);
  m2PdfText(pos, "Ausmass", X, pos.y);
  pos.doc.setFontSize(9);
  pos.doc.setFont("helvetica", "normal");
  m2PdfText(pos, ((mb && mb.firma) || "") + "   " + dmy(new Date()), R, pos.y, { align: "right" });
  pos.y += 7;
  pos.doc.setFontSize(11);
  pos.doc.setFont("helvetica", "bold");
  m2PdfText(pos, ctx.S.titel || "", X, pos.y);
  pos.y += 3;
  pos.doc.setLineWidth(0.4);
  pos.doc.line(X, pos.y, R, pos.y);
  pos.y += 6;
  pos.gD = 0;
  pos.gW = 0;
  ctx.S.rooms.forEach(function (r) {
    return m2PdfZimmer(ctx, pos, X, R, r);
  });
  m2PdfPlatz(pos, 22);
  pos.doc.setLineWidth(0.5);
  pos.doc.line(X, pos.y, R, pos.y);
  pos.y += 6;
  pos.doc.setFontSize(10);
  m2PdfText(pos, "Alle Decken", X, pos.y);
  m2PdfText(pos, m2F2(pos.gD) + " m²", R, pos.y, { align: "right" });
  pos.y += 5.5;
  m2PdfText(pos, "Alle Wände (nach Abzug)", X, pos.y);
  m2PdfText(pos, m2F2(pos.gW) + " m²", R, pos.y, { align: "right" });
  pos.y += 7;
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(12);
  m2PdfText(pos, "Gesamt", X, pos.y);
  m2PdfText(pos, m2F2(pos.gD + pos.gW) + " m²", R, pos.y, { align: "right" });
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(8);
  m2PdfText(
    pos,
    "Abzug Tür " +
      m2F2(m2Pn(ctx.S.tuer.b)) +
      " × " +
      m2F2(m2Pn(ctx.S.tuer.h)) +
      " m, Fenster " +
      m2F2(m2Pn(ctx.S.fenster.b)) +
      " × " +
      m2F2(m2Pn(ctx.S.fenster.h)) +
      " m" +
      (m2UeG(ctx) > 0
        ? ". Öffnungen unter " +
          m2F2(m2UeG(ctx)) +
          " m² werden nicht abgezogen (übermessen). Ab " +
          m2F2(m2UeG(ctx)) +
          " m²: Abzug, Leibung wird addiert."
        : ""),
    X,
    290
  );
  return pos.doc;
}

/* Ein Zimmer im Ausmass-PDF */
function m2PdfZimmer(ctx, pos, X, R, r) {
  const t = m2Rc(ctx, r);
  m2PdfPlatz(pos, 30);
  pos.doc.setFont("helvetica", "bold");
  pos.doc.setFontSize(11);
  m2PdfText(pos, r.n || "Zimmer", X, pos.y);
  pos.doc.setFont("helvetica", "normal");
  pos.doc.setFontSize(8.5);
  m2PdfText(pos, "Höhe " + m2F2(m2Pn(r.h)) + " m", R, pos.y, { align: "right" });
  pos.y += 6;
  pos.doc.setFontSize(9.5);
  if (r.deck) {
    m2PdfText(pos, "Decke  " + m2F2(m2Pn(r.dl)) + " × " + m2F2(m2Pn(r.db)), X + 3, pos.y);
    m2PdfText(pos, m2F2(t.dk) + " m²", R, pos.y, { align: "right" });
    pos.y += 5.5;
  }
  r.walls.forEach(function (w, j) {
    const c = m2Wc(ctx, r, j);
    if (!c.on) return;
    m2PdfPlatz(pos, 12);
    m2PdfText(pos, "Wand " + (j + 1) + "  " + m2F2(c.l) + " × " + m2F2(c.h), X + 3, pos.y);
    m2PdfText(pos, m2F2(c.m2) + " m²", R, pos.y, { align: "right" });
    pos.y += 5;
    if ((w.o || []).length) {
      pos.doc.setFontSize(8.5);
      w.o.forEach(function (x) {
        m2PdfPlatz(pos, 10);
        const a = m2OA(x);
        if (m2OBig(ctx, x)) {
          m2PdfText(
            pos,
            (x.k === "t" ? "Tür " : "Fenster ") +
              m2F2(m2Pn(x.b)) +
              " × " +
              m2F2(m2Pn(x.h)) +
              " = " +
              m2F2(a) +
              " m²  →  Abzug −" +
              m2F2(a) +
              " m²" +
              (m2Pn(x.lt) > 0 ? ", Leibung " + m2F2(m2Pn(x.lt)) + " m tief +" + m2F2(m2OLb(ctx, x)) + " m²" : ""),
            X + 8,
            pos.y
          );
        } else {
          m2PdfText(
            pos,
            (x.k === "t" ? "Tür " : "Fenster ") +
              m2F2(m2Pn(x.b)) +
              " × " +
              m2F2(m2Pn(x.h)) +
              " = " +
              m2F2(a) +
              " m²  →  übermessen",
            X + 8,
            pos.y
          );
        }
        pos.y += 4.5;
      });
      if (c.ab || c.lb) {
        m2PdfText(pos, "Netto Wand " + m2F2(c.net) + " m²", X + 8, pos.y);
        pos.y += 4.5;
      }
      pos.doc.setFontSize(9.5);
      pos.y += 0.5;
    }
  });
  m2PdfPlatz(pos, 14);
  pos.doc.setLineWidth(0.2);
  pos.doc.line(X, pos.y - 1.5, R, pos.y - 1.5);
  pos.y += 2;
  m2PdfText(
    pos,
    (r.deck ? "Decke " + m2F2(t.dk) + " m²  ·  " : "") + "Wände nach Abzug " + m2F2(t.wn) + " m²",
    X + 3,
    pos.y
  );
  pos.doc.setFont("helvetica", "bold");
  m2PdfText(pos, (r.n || "Zimmer") + ": " + m2F2(t.tot) + " m²", R, pos.y, { align: "right" });
  pos.doc.setFont("helvetica", "normal");
  pos.y += 9;
  pos.gD += t.dk;
  pos.gW += t.wn;
}

function m2PdfPlatz(pos, h) {
  if (pos.y + h > 282) {
    pos.doc.addPage();
    pos.y = 16;
  }
}

function m2PdfText(pos, t, x, yy, o) {
  pos.doc.text(String(t), x, yy, o);
}
