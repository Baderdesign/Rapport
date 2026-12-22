"use strict";
/* Wochenrapport / Bader Design: Teil 20_tagessoll (Ladereihenfolge siehe index.html: direkt nach 10_stunden.js,
   weil 13_regie_sicherung.js beim Laden schon die Statuszeile und den Wochenrapport zeichnet) */

/* Tagessoll der Firma (bei 100 % Pensum, Montag bis Freitag). Admin und Büro legen es im Fenster «Feiertage» fest,
 * gültig ab dem 1. eines Monats, frühestens ab dem laufenden Monat: Vergangene Monate ändern sich nie.
 * Gespeichert in der Cloud (SQL «14_Firma_SQL_1_Tagessoll_Region»), auf dem Gerät als wr2:fts.
 * Ohne Firma oder ohne Eintrag gilt TAGSOLL (8.00 Std.) aus 10_stunden.js.
 * Anschluss: sollDay, feierDay, openFeiertage (10), pullSites (02). */

var TS_ROH = null,
  TS_LISTE = []; /* [{ab: "JJJJ-MM-TT", min}], nach Datum sortiert */

function tsListe() {
  const roh = firmaKt() ? lsGet("wr2:fts") : null;
  if (roh === TS_ROH) return TS_LISTE;
  TS_ROH = roh;
  TS_LISTE = [];
  try {
    const l = JSON.parse(roh || "[]");
    if (Array.isArray(l))
      TS_LISTE = l
        .filter(function (r) {
          return r && typeof r.ab === "string" && r.min >= 60 && r.min <= 720;
        })
        .sort(function (a, b) {
          return a.ab < b.ab ? -1 : a.ab > b.ab ? 1 : 0;
        });
  } catch (e) {
    logFehler("20_tagessoll tsListe", e);
  }
  return TS_LISTE;
}
/* Tagessoll in Minuten an einem Datum (100 %) */
function tagSollAm(dt) {
  const l = tsListe(),
    k = dt.getFullYear() + "-" + pad(dt.getMonth() + 1) + "-" + pad(dt.getDate());
  let v = TAGSOLL;
  for (let i = 0; i < l.length && l[i].ab <= k; i++) v = l[i].min;
  return v;
}
async function tsPull() {
  try {
    const q = await sb.rpc("firma_tagessoll_liste");
    if (!q.error && Array.isArray(q.data)) {
      lsSet(
        "wr2:fts",
        JSON.stringify(
          q.data.map(function (r) {
            return { ab: String(r.ab).slice(0, 10), min: r.minuten };
          })
        )
      );
    } else if (q.error && !rpcFehlt(q.error)) logFehler("20_tagessoll tsPull", q.error);
  } catch (e) {
    logFehler("20_tagessoll tsPull", e);
  }
}
/* «8.30» → 510, «8.3» wie 8.30; leer → null; ungültig → NaN */
function tsLesen(s) {
  const t = String(s || "")
    .trim()
    .replace(",", ".");
  if (!t) return null;
  const m = /^(\d{1,2})(?:\.(\d{1,2}))?$/.exec(t);
  if (!m) return NaN;
  const mi = m[2] ? (m[2].length === 1 ? +m[2] * 10 : +m[2]) : 0;
  if (mi > 59) return NaN;
  const v = +m[1] * 60 + mi;
  return v >= 60 && v <= 720 ? v : NaN;
}
function tsMonate() {
  const out = [],
    h = new Date();
  for (let i = 0; i <= 24; i++) {
    const d = new Date(h.getFullYear(), h.getMonth() + i, 1);
    out.push([d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-01", MNAME[d.getMonth()] + " " + d.getFullYear()]);
  }
  return out;
}
function tsDatum(ab) {
  const p = ab.split("-");
  return p[2] + "." + p[1] + "." + p[0];
}
/* Hinweis auf künftige Änderungen */
function tsGeplant() {
  const h = new Date(),
    k = h.getFullYear() + "-" + pad(h.getMonth() + 1) + "-" + pad(h.getDate());
  return tsListe()
    .filter(function (r) {
      return r.ab > k;
    })
    .map(function (r) {
      return "ab " + tsDatum(r.ab) + ": " + hm(r.min) + " Std.";
    })
    .join(" · ");
}
async function tsSpeichern(ab, v, info, y) {
  try {
    const r = await sb.rpc("firma_tagessoll_set", { p_ab: ab, p_min: v });
    if (r.error) {
      info.textContent = rpcFehlt(r.error)
        ? "In Supabase fehlt noch das SQL «14 Tagessoll und Region». Das Tagessoll bleibt 8.00 Std."
        : sharedMsg(r.error);
      return;
    }
    await tsPull();
    openFeiertage(y);
  } catch (e) {
    logFehler("20_tagessoll tsSpeichern", e);
    info.textContent = "Speichern hat nicht geklappt. Bitte später nochmals versuchen.";
  }
}
/* Feld im Fenster «Feiertage» */
function tsFeld(y) {
  const jetzt = tagSollAm(new Date()),
    plan = tsGeplant(),
    box = el("div", { "class": "tsfeld" });
  box.appendChild(
    el("p", {
      text:
        "Tagessoll bei 100 %: " +
        hm(jetzt) +
        " Std. pro Arbeitstag (Montag bis Freitag)." +
        (plan ? " Geplant: " + plan : "")
    })
  );
  if (!firmaKt() || !isStaff()) return box;
  const inp = el("input", {
      type: "text",
      inputmode: "decimal",
      "aria-label": "Neues Tagessoll in Std.Min",
      placeholder: hm(jetzt)
    }),
    sel = el("select", { "aria-label": "Gilt ab" }),
    btn = el("button", { type: "button", "class": "btn", text: "Speichern" }),
    info = el("small", {
      text:
        "Gilt ab dem 1. des gewählten Monats für alle in der Firma. Feld leer lassen und speichern löscht " +
        "den Eintrag dieses Monats."
    });
  tsMonate().forEach(function (m) {
    sel.appendChild(el("option", { value: m[0], text: "gilt ab " + m[1] }));
  });
  btn.addEventListener("click", function () {
    const v = tsLesen(inp.value);
    if (v !== v) {
      inp.setAttribute("aria-invalid", "true");
      info.textContent = "Bitte Std.Min zwischen 1.00 und 12.00 eingeben, z. B. 8.30.";
      return;
    }
    inp.removeAttribute("aria-invalid");
    btn.disabled = true;
    tsSpeichern(sel.value, v, info, y).finally(function () {
      btn.disabled = false;
    });
  });
  box.appendChild(el("div", { "class": "tsrow" }, [inp, sel, btn]));
  box.appendChild(info);
  return box;
}
