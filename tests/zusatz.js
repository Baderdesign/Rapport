/* Wochenrapport: Zusatztests aus der Prüfung vom 19.12.2026, laufen mit run.js zusammen.
 * Anmelden und Registrieren, Station, Jahreswechsel mit KW 53, Rechenregeln gegen unabhängige Referenzen
 * (referenz.json), Abnahme-PDF mit dem echten jsPDF, Excel mit der echten JSZip, Handy-Grösse 390 px. */
"use strict";
const { pruefe, warte } = require("./helfer");
const REF = require("./referenz.json");

/* ---------- Anmelden, Registrieren, temporärer Zugang (abgemeldete Supabase-Attrappe) ---------- */
const AUTH_ATTRAPPE = `(function () {
  var calls = [], L = [];
  window.__auth = calls;
  function ja(v) { return Promise.resolve(v); }
  var sb = {
    auth: {
      getSession: function () { return ja({ data: { session: null } }); },
      getUser: function () { return ja({ data: { user: null } }); },
      onAuthStateChange: function (cb) {
        L.push(cb);
        return { data: { subscription: { unsubscribe: function () {} } } };
      },
      signInWithPassword: function (a) {
        calls.push(["signIn", a.email, a.password]);
        if (a.password === "falsch123") return ja({ data: null, error: { message: "Invalid login credentials" } });
        var u = { id: "00000000-0000-0000-0000-0000000000a1", email: a.email, user_metadata: {} };
        setTimeout(function () { L.forEach(function (cb) { cb("SIGNED_IN", { user: u }); }); }, 10);
        return ja({ data: { session: { user: u }, user: u }, error: null });
      },
      signUp: function (a) {
        calls.push(["signUp", a.email, JSON.stringify(a.options && a.options.data)]);
        return ja({ data: { session: null, user: { id: "u2" } }, error: null });
      },
      signOut: function () { calls.push(["signOut"]); return ja({ error: null }); },
      updateUser: function () { calls.push(["updateUser"]); return ja({ data: {}, error: null }); }
    },
    rpc: function (n, a) {
      calls.push(["rpc", n, JSON.stringify(a)]);
      var v = n === "firma_frei" ? true : n === "code_gueltig" ? !!a && a.p_code === "ABC-123" : n === "temp_login"
        ? [{ o_ok: a.p_pin === "1234", o_msg: "Code oder PIN stimmt nicht.", o_email: "t1@temp.invalid",
          o_pw: "zufall-xyz" }] : n === "my_member" ? [] : null;
      return ja({ data: v, error: null });
    },
    from: function () {
      var c = {};
      ["select", "order", "eq", "upsert", "in", "gte", "lte"].forEach(function (k) {
        c[k] = function () { return c; };
      });
      c.then = function (res) { res({ data: [], error: null }); };
      return c;
    },
    storage: { from: function () { return {
      upload: function () { return ja({ data: {}, error: null }); },
      download: function () { return ja({ data: null, error: null }); },
      remove: function () { return ja({ error: null }); }
    }; } }
  };
  window.supabase = { createClient: function () { return sb; } };
})();`;

async function anmeldeSeite(s) {
  const r = await s.seite({ supabaseQuelle: AUTH_ATTRAPPE, zeit: "2026-12-16T10:00:00+01:00" });
  const p = r.page;
  await warte(p, 2500);
  if (!(await p.isVisible("#email"))) {
    await p.click("#acctBtn");
    await warte(p, 400);
  }
  return p;
}
const meldung = (p) => p.evaluate(() => document.getElementById("authMsg").textContent.trim());
const authAufrufe = (p) => p.evaluate(() => window.__auth.map((c) => c.join(" ")));

async function testAnmelden(s) {
  const p = await anmeldeSeite(s);
  pruefe(await p.isVisible("#email"), "Anmeldefenster nicht sichtbar");
  await p.fill("#email", "test@beispiel.ch");
  await p.fill("#pw", "abc");
  await p.click("#doLogin");
  await warte(p, 500);
  pruefe(/mindestens 6 Zeichen/.test(await meldung(p)), "Zu kurzes Passwort: " + (await meldung(p)));
  await p.fill("#pw", "falsch123");
  await p.click("#doLogin");
  await warte(p, 800);
  pruefe((await meldung(p)) === "E-Mail oder Passwort stimmt nicht.", "Falsches Passwort: " + (await meldung(p)));
  await p.fill("#pw", "richtig123");
  await p.click("#doLogin");
  await warte(p, 1500);
  const c = await authAufrufe(p);
  pruefe(c.includes("signIn test@beispiel.ch richtig123"), "Anmelden: " + c.join(" | "));
  pruefe(!(await p.isVisible("#email")), "Anmeldefenster nach dem Anmelden noch offen");
}

async function testRegistrieren(s) {
  let p = await anmeldeSeite(s);
  await p.click("#doSignup");
  await warte(p, 400);
  await p.click("#regNeu");
  await p.fill("#regFeld", "Neue Malerei AG");
  await p.selectOption("#regKt", "AG");
  await p.fill("#email", "chef@neue-malerei.ch");
  await p.fill("#pw", "geheim123");
  await p.click("#doSignup");
  await warte(p, 600);
  pruefe(/Häkchen/.test(await meldung(p)), "Ohne Häkchen: " + (await meldung(p)));
  await p.check("#regOk");
  await p.click("#doSignup");
  await warte(p, 1200);
  let c = await authAufrufe(p);
  pruefe(
    c.some((x) => /rpc firma_frei .*Neue Malerei AG/.test(x)) &&
      c.includes('signUp chef@neue-malerei.ch {"neue_firma":"Neue Malerei AG","kanton":"AG"}'),
    "Neue Firma: " + c.join(" | ")
  );
  pruefe(/bestätige die E-Mail/.test(await meldung(p)), "Hinweis E-Mail: " + (await meldung(p)));
  /* mit Firmen-Code: «abc 123» wird zu ABC-123 */
  p = await anmeldeSeite(s);
  await p.click("#doSignup");
  await warte(p, 400);
  await p.click("#regCode");
  await p.fill("#regFeld", "abc 123");
  await p.check("#regOk");
  await p.fill("#email", "maler@x.ch");
  await p.fill("#pw", "geheim123");
  await p.click("#doSignup");
  await warte(p, 1200);
  c = await authAufrufe(p);
  pruefe(
    c.some((x) => /code_gueltig .*ABC-123/.test(x)) && c.includes('signUp maler@x.ch {"beitritt_code":"ABC-123"}'),
    "Firmen-Code: " + c.join(" | ")
  );
  await p.fill("#regFeld", "XYZ999");
  await p.click("#doSignup");
  await warte(p, 900);
  pruefe(/Firmen-Code stimmt nicht/.test(await meldung(p)), "Falscher Code: " + (await meldung(p)));
}

async function testTempZugang(s) {
  const p = await anmeldeSeite(s);
  await p.click("#tempToggle");
  await warte(p, 300);
  await p.fill("#tCode", "4821");
  await p.fill("#tPin", "9999");
  await p.click("#tGo");
  await warte(p, 900);
  pruefe(/Code oder PIN stimmt nicht/.test(await meldung(p)), "Falsche PIN: " + (await meldung(p)));
  await p.fill("#tPin", "1234");
  await p.click("#tGo");
  await warte(p, 1500);
  const c = await authAufrufe(p);
  pruefe(
    c.some((x) => /rpc temp_login/.test(x)) && c.includes("signIn t1@temp.invalid zufall-xyz"),
    "Richtige PIN: " + c.join(" | ")
  );
}

/* ---------- Station (Badge-Terminal): Chip von Hand, Ein/Pause/Feierabend, unbekannt, gesperrt, offline ---------- */
const STATION_ATTRAPPE = `(function () {
  var calls = [];
  window.__calls2 = calls;
  window.__offline = false;
  var u = { id: "00000000-0000-0000-0000-0000000000s1", email: "station@x.ch" };
  function ja(v) { return Promise.resolve(v); }
  var sb = {
    auth: {
      getSession: function () { return ja({ data: { session: { user: u } } }); },
      getUser: function () { return ja({ data: { user: u } }); },
      onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () {} } } }; },
      signOut: function () { return ja({ error: null }); },
      signInWithPassword: function () { return ja({ data: { session: { user: u } }, error: null }); }
    },
    rpc: function (n, a) {
      calls.push([n, a]);
      if (window.__offline) return ja({ data: null, error: { message: "Failed to fetch" } });
      if (n === "st_station_sync") return ja({ data: { chips: [{ uid: "04a1b2c3", name: "Hans Muster" },
        { uid: "04b0b0b0", name: "Gesperrt Test", gesperrt: true }, { uid: "04c0c0c0", name: "Luca Meier" }],
        tage: [], sites: [{ nr: "26-045", name: "Lupfig" }, { nr: "26-051", name: "Leuthard Neubau" }], pause: 30 },
        error: null });
      if (n === "st_station_handykey") return ja({ data: "0123456789abcdef0123456789abcdef", error: null });
      if (n === "st_scan") return ja({ data: { status: "ok" }, error: null });
      if (n === "st_station_link") return ja({ data: { ok: true }, error: null });
      return ja({ data: null, error: null });
    }
  };
  window.supabase = { createClient: function () { return sb; } };
})();`;

async function testStation(s) {
  const { page: p } = await s.seite({
    supabaseQuelle: STATION_ATTRAPPE,
    zeit: "2026-12-16T07:05:00+01:00",
    pfad: "station.html"
  });
  p.on("dialog", (d) => d.accept().catch(() => {}));
  await warte(p, 4000);
  const scans = () =>
    p.evaluate(() => window.__calls2.filter((c) => c[0] === "st_scan").map((c) => c[1].p_aktion + "@" + c[1].p_nr));
  const sicht = (id) =>
    p.evaluate((i) => {
      const e = document.getElementById(i);
      return !!e && !e.hidden;
    }, id);
  const knopf = async (t) => {
    await p.locator("button:visible", { hasText: t }).first().click({ timeout: 3000 });
    await warte(p, 600);
  };
  const chip = async (uid) => {
    await p.evaluate((u) => window.__st.onChip(u), uid);
    await warte(p, 600);
  };
  pruefe(await sicht("vScan"), "Scan-Ansicht fehlt nach dem Start");
  await p.click("#siteBtn");
  await warte(p, 500);
  await p.locator("#siteList .item", { hasText: "Lupfig" }).first().click({ timeout: 3000 });
  await warte(p, 500);
  pruefe((await p.textContent("#siteBtn")).includes("Lupfig"), "Baustelle: " + (await p.textContent("#siteBtn")));
  await chip("04A1B2C3");
  pruefe(await p.evaluate(() => document.body.innerText.includes("Hans Muster")), "Chip nicht erkannt");
  await knopf("Einstempeln");
  await warte(p, 800);
  pruefe((await scans()).includes("ein@26-045"), "Einstempeln: " + (await scans()).join(","));
  for (const [t, a] of [
    ["Pause beginnen", "pause_von"],
    ["Pause beenden", "pause_bis"]
  ]) {
    await knopf("Fertig").catch(() => {}); /* Rückmeldung schliessen, falls noch offen */
    await knopf("OK").catch(() => {});
    await chip("04A1B2C3");
    await knopf(t);
    await warte(p, 800);
    pruefe(
      (await scans()).some((x) => x.startsWith(a)),
      t + ": " + (await scans()).join(",")
    );
  }
  await chip("04A1B2C3");
  await knopf("Feierabend");
  const ja = await p.evaluate(() =>
    [...document.querySelectorAll("button")]
      .filter((b) => b.offsetParent)
      .map((b) => b.textContent.trim())
      .find((t) => /^(Ja|Feierabend|Ausstempeln|Bestätigen)/.test(t))
  );
  if (ja) await knopf(ja);
  await warte(p, 800);
  pruefe(
    (await scans()).some((x) => x.startsWith("aus")),
    "Feierabend: " + (await scans()).join(",")
  );
  await chip("04ZZZZ99");
  pruefe(await sicht("vNew"), "Unbekannter Chip: Zuordnen fehlt");
  await p.click("#newCancel");
  await warte(p, 400);
  await chip("04B0B0B0");
  pruefe(await p.evaluate(() => document.body.innerText.includes("Chip gesperrt")), "Gesperrter Chip nicht gemeldet");
  await knopf("OK").catch(() => {});
  /* ohne Netz: der Stempel wartet und geht danach raus */
  await p.evaluate(() => {
    window.__offline = true;
  });
  await chip("04c0c0c0");
  await knopf("Einstempeln");
  await warte(p, 800);
  const q1 = await p.evaluate(() => window.__st.state().queue.length);
  await p.evaluate(() => {
    window.__offline = false;
    window.dispatchEvent(new Event("online"));
  });
  await warte(p, 2000);
  const q2 = await p.evaluate(() => window.__st.state().queue.length);
  pruefe(q1 === 1 && q2 === 0, "Ohne Netz: Warteschlange " + q1 + " → " + q2);
}

/* ---------- Jahreswechsel mit KW 53 (28.12.2026–3.1.2027) ---------- */
const eintrag = (o) =>
  Object.assign(
    { nr: "", obj: "", obj2: "", von: "", bis: "", von2: "", bis2: "", von3: "", bis3: "" },
    { pause: "", hin: "", zur: "", abs: "", nacht: "" },
    o
  );
const woche = (days) => JSON.stringify({ days, sp: {}, sig: null, name: "Hans Muster", sent: "" });
const KW53 = {
  "wr2:name": "Hans Muster",
  "wr2:w:2026-12-21": woche({ d0: [eintrag({ nr: "26-045", obj: "Lupfig", von: "7.00", bis: "16.00", pause: "60" })] }),
  "wr2:w:2026-12-28": woche({
    d2: [eintrag({ nr: "26-045", obj: "Lupfig", von: "7.00", bis: "16.30", pause: "60" })],
    d5: [eintrag({ nr: "26-045", obj: "Lupfig", von: "8.00", bis: "12.00" })]
  })
};
const mitarbeiterRpc = { my_member: [{ firma: "f1", rolle: "mitarbeiter" }] };

async function testKw53(s) {
  const seite = async (zeit, ms) => {
    const { page } = await s.seite({ rpc: mitarbeiterRpc, zeit, local: KW53, zeitzone: "Europe/Zurich" });
    await warte(page, ms || 3000);
    return page;
  };
  let p = await seite("2026-12-30T10:00:00+01:00");
  const a = await p.evaluate(() => {
    const sel = document.querySelector("select");
    const j26 = window.jahrCalc(2026),
      j27 = window.jahrCalc(2027);
    const g = (jc, m, d) => (jc.D[m] && jc.D[m][d] ? window.hm(jc.D[m][d].net || 0) : "–");
    return {
      woche: sel ? sel.options[sel.selectedIndex].text : "",
      d3012: g(j26, 11, 30),
      d0201in26: g(j26, 0, 2),
      d0201in27: g(j27, 0, 2)
    };
  });
  pruefe(/^KW 53 · 28\.12\.–01\.01\.2027/.test(a.woche), "Woche: " + a.woche);
  pruefe(a.d3012 === "8.30" && a.d0201in26 === "–" && a.d0201in27 === "4.00", "Jahreskonto: " + JSON.stringify(a));
  for (const [zeit, kw] of [
    ["2026-12-29T07:30:00+01:00", "KW 52"],
    ["2027-01-05T07:30:00+01:00", "KW 53"]
  ]) {
    p = await seite(zeit);
    const t = await p.evaluate(() => [...document.querySelectorAll(".sheet p")].map((x) => x.innerText).join(" "));
    pruefe(t.includes("(" + kw + ")"), "Dienstag-Erinnerung " + zeit.slice(0, 10) + ": " + t);
  }
  p = await seite("2026-12-31T09:00:00+01:00", 6000);
  const h = await p.evaluate(() => (document.querySelector("#feierhin p") || {}).innerText || "");
  pruefe(/01\.01\.2027: Neujahr/.test(h), "Hinweis am 31.12.: " + h);
}

/* ---------- Rechenregeln gegen unabhängige Referenzen (referenz.json) ---------- */
async function testRechenregeln(s) {
  const { page } = await s.seite({ zeit: "2026-12-16T10:00:00+01:00", zeitzone: "Europe/Zurich" });
  await warte(page, 2000);
  const r = await page.evaluate((REF) => {
    const W = window,
      out = {};
    /* Kalenderwochen 2000–2040: Jahr und Woche aus dem Montag der KW 1 */
    const start = {};
    Object.keys(REF.kw1).forEach((y) => {
      const p = REF.kw1[y].split("-");
      start[y] = new Date(+p[0], +p[1] - 1, +p[2]);
    });
    out.kw = [];
    for (let d = new Date(2000, 0, 1); d.getFullYear() <= 2040; d = W.addDays(d, 1)) {
      let y = d.getFullYear() + 1;
      while (d < start[y]) y--;
      const w = Math.floor(Math.round((d - start[y]) / 864e5) / 7) + 1,
        o = W.isoWeek(d);
      if (o.y !== y || o.w !== w) out.kw.push(W.key(d) + ": " + o.y + "/" + o.w + " statt " + y + "/" + w);
    }
    /* Ostersonntag 1900–2100 */
    out.ostern = [];
    REF.ostern
      .join(" ")
      .split(" ")
      .forEach((mt, i) => {
        const y = 1900 + i,
          e = W.easterSunday(y),
          a = W.pad(e.getMonth() + 1) + W.pad(e.getDate());
        if (a !== mt) out.ostern.push(y + ": " + a + " statt " + mt);
      });
    /* Montag, Schlüssel und Tage addieren 2025–2030, mit Sommer- und Winterzeit */
    out.tage = [];
    for (let d = new Date(2025, 0, 1); d < new Date(2031, 0, 1); d = W.addDays(d, 1)) {
      const m = W.mondayOf(d);
      if (m.getDay() !== 1 || W.key(W.fromKey(W.key(d))) !== W.key(d) || (d - m) / 864e5 > 6.99 || d < m)
        out.tage.push(W.key(d));
    }
    /* Std.Min anzeigen und wieder einlesen, −100 bis +100 Std. */
    out.stdmin = [];
    for (let v = -6000; v <= 6000; v++) {
      if (W.pmin(W.hmS(v)) !== v) out.stdmin.push("hmS " + v);
      if (v >= 0 && W.pmin(W.hm(v)) !== v) out.stdmin.push("hm " + v);
    }
    /* Zeiten eintippen */
    // prettier-ignore
    const faelle = [["7.30", 450], ["7:30", 450], ["730", 450], ["7", 420], ["07.05", 425], ["0.00", 0],
      ["23.59", 1439], ["24.00", null], ["7.60", null], ["7,30", 450], ["7.5", null], ["", null], ["abc", null],
      [" 8.15 ", 495]];
    out.tmin = faelle.filter((f) => W.tmin(f[0]) !== f[1]).map((f) => f[0] + " → " + W.tmin(f[0]));
    /* Feiertage 2027 aller Kantone und Regionen (ohne Firma: Kanton und Region pro Gerät) */
    out.feier = [];
    Object.keys(REF.feiertage2027).forEach((k) => {
      const [kt, rg] = k.split("|");
      localStorage.setItem("wr2:rg", rg || "");
      const a = W.feierList(2027, kt).map((f) => f[0] + f[2]),
        b = REF.feiertage2027[k];
      if (JSON.stringify(a) !== JSON.stringify(b)) out.feier.push(k + ": " + a + " statt " + b);
    });
    localStorage.setItem("wr2:rg", "");
    /* Soll ZH bei 100 %: 2026 = 2032.00, 2027 = 2048.00 Std. */
    localStorage.setItem("wr2:kt", "ZH");
    out.soll = [2026, 2027].map((y) => {
      let m = 0;
      for (let d = new Date(y, 0, 1); d.getFullYear() === y; d = W.addDays(d, 1))
        m += W.sollDay(d, 100) - W.feierDay(d, 100);
      return W.hm(m);
    });
    return out;
  }, REF);
  pruefe(!r.kw.length, "Kalenderwochen: " + r.kw.slice(0, 3).join(", "));
  pruefe(!r.ostern.length, "Ostern: " + r.ostern.slice(0, 3).join(", "));
  pruefe(!r.tage.length, "Montag/Schlüssel: " + r.tage.slice(0, 3).join(", "));
  pruefe(!r.stdmin.length, "Std.Min: " + r.stdmin.length + " falsch, z. B. " + r.stdmin.slice(0, 3).join(", "));
  pruefe(!r.tmin.length, "Zeiteingabe: " + r.tmin.join(", "));
  pruefe(!r.feier.length, "Feiertage 2027: " + r.feier.slice(0, 3).join(" | "));
  pruefe(r.soll.join() === "2032.00,2048.00", "Soll ZH 2026/2027: " + r.soll.join(" / "));
}

/* ---------- Abnahme-PDF mit dem echten jsPDF ---------- */
async function testAbnahmePdf(s) {
  const { page } = await s.seite({
    zeit: "2026-12-16T10:00:00+01:00",
    echteBibliotheken: true,
    rpc: { my_member: [{ firma: "f1", rolle: "admin" }] }
  });
  await warte(page, 2500);
  const r = await page.evaluate(() => {
    const texte = [],
      Alt = window.jspdf.jsPDF;
    window.jspdf.jsPDF = function () {
      const d = new Alt(...arguments),
        t = d.text;
      d.text = function (x) {
        texte.push(Array.isArray(x) ? x.join(" ") : String(x));
        return t.apply(this, arguments);
      };
      return d;
    };
    const d = window.abBlank();
    Object.assign(d, {
      auftraggeber: "Familie Müller & Söhne",
      objekt: "EFH «Sonnenhalde», Lupfig",
      art: "Abnahme",
      arbeiten: "Innenanstrich",
      ausgef: "Wände und Decken 2× gestrichen, NCS S 0502-Y",
      anwesend: "Hr. Müller, H. Muster",
      erg: "mit",
      maengel: [
        { t: "Fleck im Treppenhaus (2. OG)", frist: "2027-01-15" },
        { t: "Kante Fenster Küche nachstreichen", frist: "" }
      ]
    });
    const doc = window.buildAbnahmePdf(3, "26-045", "Lupfig", d);
    window.jspdf.jsPDF = Alt;
    const b = new Uint8Array(doc.output("arraybuffer"));
    return { text: texte.join(" | "), kopf: String.fromCharCode(...b.slice(0, 5)), groesse: b.length };
  });
  pruefe(r.kopf === "%PDF-" && r.groesse > 3000, "Kein gültiges PDF: " + r.kopf + " " + r.groesse);
  for (const t of ["Familie Müller & Söhne", "EFH «Sonnenhalde», Lupfig", "Fleck im Treppenhaus (2. OG)", "15.01.2027"])
    pruefe(r.text.includes(t), "Fehlt im PDF: " + t + " | " + r.text.slice(0, 300));
}

/* ---------- Excel mit der echten JSZip: Datei lesbar, Zahlen als Zahlen, Sonderzeichen ---------- */
async function testExcel(s) {
  const { page } = await s.seite({
    zeit: "2026-12-16T10:00:00+01:00",
    echteBibliotheken: true,
    rpc: { my_member: [{ firma: "f1", rolle: "admin" }] }
  });
  await warte(page, 2500);
  const r = await page.evaluate(async () => {
    await window.expLoad("lib/jszip-3.10.2/jszip.min.js", () => window.JSZip);
    const bs = 'Lupfig & Söhne <AG> "Altbau"';
    const D = {
      stunden: [
        { d: "2026-12-07", nr: "26-045", bs, ma: "Hans Müller", h: 8.5 },
        { d: "2026-12-08", nr: "26-045", bs, ma: "Hans Müller", h: 7.75 }
      ],
      total: 16.25,
      summen: [{ nr: "26-045", bs, ma: "Hans Müller", h: 16.25 }],
      spesen: [{ d: "2026-12-07", ma: "Hans Müller", art: "Parkplatz", n: "Zone <B> & Co", b: 12.4, pm: false }],
      spTotal: 12.4,
      regie: [{ nr: "26-045", rnr: 3, datum: "08.12.2026", ag: "Frau Ägerter", arbeiten: "Fenster", total: "450.00" }]
    };
    const L = {
      y: 2026,
      mo: 11,
      tmps: [{ has: true, name: "Ivan (Temporär)", work: 450 }],
      res: [
        {
          has: true,
          name: "Hans Müller & Co <Test>",
          em: "h@x.ch",
          work: 1005,
          abs: 0,
          zus: 0,
          fth: 0,
          ist: 1005,
          soll: 960,
          saldo: 45,
          kum: -330,
          D: { "2026-12-07": { net: 510, reise: 30, tara: 0 }, "2026-12-08": { net: 495, reise: 0, tara: 15 } }
        }
      ]
    };
    const lesen = async (blob) => {
      const z = await window.JSZip.loadAsync(blob),
        blaetter = Object.keys(z.files).filter((n) => /^xl\/worksheets\/.*\.xml$/.test(n)),
        p = new DOMParser();
      let text = "",
        zahlen = [],
        kaputt = 0;
      for (const n of blaetter.concat(Object.keys(z.files).filter((x) => /sharedStrings\.xml$/.test(x)))) {
        const x = p.parseFromString(await z.file(n).async("string"), "application/xml");
        if (x.getElementsByTagName("parsererror").length) kaputt++;
        text += " " + x.documentElement.textContent;
        [...x.getElementsByTagName("c")].forEach((c) => {
          if (!c.getAttribute("t") && c.getElementsByTagName("v").length)
            zahlen.push(+c.getElementsByTagName("v")[0].textContent);
        });
      }
      return { blaetter: blaetter.length, text, zahlen, kaputt };
    };
    return { exp: await lesen(await window.expXlsx(D)), lohn: await lesen(await window.buildLohnXlsx(L)) };
  });
  pruefe(!r.exp.kaputt && !r.lohn.kaputt, "XML nicht lesbar: " + r.exp.kaputt + " / " + r.lohn.kaputt);
  pruefe(r.exp.blaetter === 4, "Export: 4 Blätter erwartet, " + r.exp.blaetter);
  pruefe(r.exp.text.includes('Lupfig & Söhne <AG> "Altbau"'), "Sonderzeichen im Export falsch");
  pruefe(r.exp.zahlen.includes(8.5) && r.exp.zahlen.includes(12.4), "Zahlen nicht als Zahlen: " + r.exp.zahlen);
  pruefe(r.lohn.text.includes("Hans Müller & Co <Test>"), "Sonderzeichen im Lohn-Export falsch");
}

/* ---------- Handy-Grösse 390 px: kein Fenster breiter als der Bildschirm ---------- */
function ueberlauf() {
  const W = window.innerWidth,
    out = [];
  const scrollt = (el) => {
    for (let p = el.parentElement; p; p = p.parentElement) {
      const st = getComputedStyle(p);
      if (/(auto|scroll|hidden)/.test(st.overflowX) && p.scrollWidth > p.clientWidth + 1) return true;
    }
    return false;
  };
  for (const el of document.querySelectorAll("body *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
    if (r.right > W + 2 && !scrollt(el)) out.push(el.tagName + "." + el.className + " bis " + Math.round(r.right));
  }
  if (document.documentElement.scrollWidth > W + 1) out.unshift("Seite " + document.documentElement.scrollWidth);
  return out.slice(0, 3);
}
function rolleRpc(rolle) {
  return `window.__rpc = new Proxy({ my_member: [{ firma: "Theo Fischer Malergeschäft GmbH", rolle: "${rolle}" }],
    ist_betreiber: false, abo_status: null, st_cfg_get: 60, betreiber_email: "b@x.ch", firma_code: "ABC123",
    speicher_info: null },
    { get: function (t, k) { return k in t ? t[k] : []; }, has: function () { return true; } });`;
}
async function testHandy(s) {
  const prob = [];
  for (const rolle of ["admin", "mitarbeiter"]) {
    const { page } = await s.seite({ rpcText: rolleRpc(rolle), zeit: "2026-12-16T10:00:00+01:00" });
    await page.setViewportSize({ width: 390, height: 844 });
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    page.on("popup", (p) => p.close().catch(() => {}));
    await warte(page, 2500);
    const namen = await page.evaluate(() =>
      Object.keys(window).filter((k) => /^open[A-Z0-9]/.test(k) && typeof window[k] === "function" && !window[k].length)
    );
    pruefe(namen.length >= 25, rolle + ": nur " + namen.length + " Fenster gefunden");
    for (const n of [null, ...namen]) {
      if (n) {
        const ok = await page.evaluate((f) => Promise.resolve(window[f]()).then(() => true), n).catch(() => false);
        if (!ok) continue; /* Fenster braucht Angaben, die hier fehlen: nicht messbar */
        await warte(page, 600);
      }
      const m = await page.evaluate(ueberlauf);
      if (m.length) prob.push(rolle + " " + (n || "Hauptseite") + ": " + m.join("; "));
      await page.evaluate(() => document.querySelectorAll(".overlay,[role=dialog]").forEach((e) => e.remove()));
    }
  }
  for (const u of ["station.html", "stempel.html", "kalk_maler.html", "kalk_novacolor.html", "kalk_naturofloor.html"]) {
    const { page } = await s.seite({ pfad: u });
    await page.setViewportSize({ width: 390, height: 844 });
    await warte(page, 1500);
    const m = await page.evaluate(ueberlauf);
    if (m.length) prob.push(u + ": " + m.join("; "));
  }
  pruefe(!prob.length, "Breiter als der Bildschirm: " + prob.slice(0, 4).join(" | "));
}

/* ---------- Hell/Dunkel der App geht an alle drei Rechner ---------- */
async function testRechnerTheme(s) {
  for (const t of ["dark", "light"]) {
    const { page } = await s.seite({
      rpc: { my_member: [{ firma: "f1", rolle: "admin" }] },
      zeit: "2026-12-16T10:00:00+01:00",
      local: { wr_theme: t }
    });
    await warte(page, 2500);
    for (const fn of ["openKK", "openNC", "openNF"]) {
      await page.evaluate((f) => window[f](), fn);
      await warte(page, 2000);
      const fr = page.frames().find((f) => f !== page.mainFrame());
      const th = fr ? await fr.evaluate(() => document.documentElement.getAttribute("data-theme")) : "kein Rechner";
      pruefe(th === t, fn + " mit App auf «" + t + "»: data-theme = " + th);
      await page.evaluate(() => window.closeKK());
      await warte(page, 400);
    }
  }
}

/* ---------- Kontrast mindestens 4,5 (WCAG AA) an den 3 Stellen aus der Prüfung vom 19.12.2026 ---------- */
function kontrast([sel, text]) {
  const el = text
    ? [...document.querySelectorAll(sel)].find((e) => e.textContent.includes(text))
    : document.querySelector(sel);
  if (!el) return 0;
  const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
  const lum = (c) =>
    c
      .slice(0, 3)
      .map((v) => v / 255)
      .map((v) => (v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)))
      .reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  let fg = rgb(getComputedStyle(el).color),
    a = fg[3] === undefined ? 1 : fg[3],
    bg = null;
  for (let p = el; p; p = p.parentElement) {
    a *= +getComputedStyle(p).opacity;
    const b = rgb(getComputedStyle(p).backgroundColor);
    if (!bg && b.length && (b[3] === undefined || b[3] > 0)) bg = b;
  }
  bg = bg || [255, 255, 255];
  fg = fg.slice(0, 3).map((v, i) => v * a + bg[i] * (1 - a));
  const l1 = lum(fg),
    l2 = lum(bg);
  return Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100;
}
async function testKontrast(s) {
  let r = await s.seite({ supabaseQuelle: AUTH_ATTRAPPE, zeit: "2026-12-16T10:00:00+01:00" });
  await warte(r.page, 2500);
  const k1 = await r.page.evaluate(kontrast, ["#legalNote"]);
  r = await s.seite({ rpc: { my_member: [{ firma: "f1", rolle: "admin" }] }, zeit: "2026-12-16T10:00:00+01:00" });
  await warte(r.page, 2500);
  await r.page.evaluate(() => window.openLegal());
  await warte(r.page, 600);
  const k2 = await r.page.evaluate(kontrast, ["p", "Stand: "]);
  r = await s.seite({ pfad: "station.html" });
  await warte(r.page, 2500);
  const k3 = await r.page.evaluate(kontrast, ["summary"]);
  pruefe(
    k1 >= 4.5 && k2 >= 4.5 && k3 >= 4.5,
    "Kontrast Anmeldung / Rechtliches / Station: " + [k1, k2, k3].join(" / ")
  );
}

module.exports = [
  ["Anmelden: zu kurzes und falsches Passwort, richtiges Passwort", testAnmelden],
  ["Registrieren: neue Firma mit Kanton, mit Firmen-Code, falscher Code", testRegistrieren],
  ["Temporärer Zugang: falsche und richtige PIN", testTempZugang],
  ["Station: Baustelle, Ein/Pause/Feierabend, unbekannter und gesperrter Chip, ohne Netz", testStation],
  ["Jahreswechsel KW 53: Woche, Jahreskonto, Dienstag-Erinnerung, Hinweis Neujahr", testKw53],
  ["Rechenregeln: Kalenderwochen, Ostern, Std.Min, Zeiteingabe, Feiertage 2027, Soll", testRechenregeln],
  ["Abnahme-PDF mit dem echten jsPDF: Mängel, Frist, Sonderzeichen", testAbnahmePdf],
  ["Excel mit der echten JSZip: lesbar, Zahlen als Zahlen, Sonderzeichen", testExcel],
  ["Handy 390 px: kein Fenster breiter als der Bildschirm (Admin, Mitarbeiter, 5 Seiten)", testHandy],
  ["Hell/Dunkel der App geht an die Rechner Maler, Novacolor, Naturofloor", testRechnerTheme],
  ["Kontrast mindestens 4,5: Hinweis Anmeldung, «Stand» in Rechtliches, Station", testKontrast]
];
