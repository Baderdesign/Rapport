/* Wochenrapport: Browser-Tests der wichtigsten Abläufe.
 * Start im Projektordner:  npm install  →  npx playwright install chromium  →  npm test
 * Jeder Test öffnet die App in einem frischen Browser mit Attrappen (siehe helfer.js). */
"use strict";
/* global isOwner, expLoad */ /* App-Namen, die in page.evaluate im Browser verwendet werden */
const { chromium } = require("playwright");
const { startServer, neueSeite, pruefe, warte } = require("./helfer");

const PORT = 8765;

/* Antworten für Rapport senden / Rapport-Eingang (als Skript-Text, weil Funktionen dabei sind) */
function rpcSenden(fall) {
  const rolle = fall === "buero" ? "admin" : "mitarbeiter";
  const belege =
    fall === "ohneSql"
      ? "{ error: { message: 'Could not find the function public.rapport_belege_liste in the schema cache' } }"
      : fall === "buero"
        ? "[{ id: 11, path2: 'P/hans_b.pdf' }]"
        : "{ error: { message: 'Keine Berechtigung' } }";
  return `window.__rpc = {
    abo_status: null, my_member: [{ firma: "f1", rolle: "${rolle}" }], firma_wochen: [], members_list: [], konten_list: [], st_cfg_get: 60,
    rapport_senden: 42, rapport_beleg_setzen: null,
    speicher_pfad: function () { return "f1/u/" + Math.random().toString(36).slice(2) + ".pdf"; },
    rapport_belege_liste: ${belege},
    rapport_eingang_liste: [
      { id: 11, user_id: "u", email: "hans@x.ch", name: "Hans Muster", week: "2026-12-07", version: 1, std: "40.00", gesendet: "2026-12-08T10:00:00Z", status: "gesendet", hinweis: null, path: "P/hans.pdf", versionen: 1 },
      { id: 12, user_id: "v", email: "luca@x.ch", name: "Luca Meier", week: "2026-12-07", version: 1, std: "38.00", gesendet: "2026-12-08T10:00:00Z", status: "gesendet", hinweis: null, path: "P/luca.pdf", versionen: 1 }],
    st_admin_tage: [], st_admin_korr: []
  };`;
}

async function rapportSenden(page, mitBelegen) {
  await page.evaluate((mit) => {
    window.spBelegeDoc = mit
      ? function () {
          return new window.jspdf.jsPDF();
        }
      : function () {
          return null;
        };
    window.spReady = function () {
      return true;
    };
    window.spBelegePdf = function () {
      window.__kombiniert = true;
    };
    window.weekWarnings = function () {
      return [];
    };
    const b = document.getElementById("pdfOffice");
    b.hidden = false;
    b.disabled = false;
  }, mitBelegen);
  await page.click("#pdfOffice");
  await warte(page, 2500);
  return page.evaluate(() => ({
    calls: window.__calls.map((c) => c[0]).filter((n) => /upload|rapport_(senden|beleg_setzen)/.test(n)),
    kombiniert: !!window.__kombiniert,
    status: document.getElementById("status").textContent
  }));
}

const TESTS = [
  [
    "Rapport senden: Wochenrapport und Spesenbelege als zwei PDFs",
    async (s) => {
      const { page } = await s.seite({ rpcText: rpcSenden("mitarbeiter"), zeit: "2026-12-09T10:00:00+01:00" });
      const r = await rapportSenden(page, true);
      pruefe(
        JSON.stringify(r.calls) === JSON.stringify(["upload", "upload", "rapport_senden", "rapport_beleg_setzen"]),
        "Aufrufe: " + r.calls
      );
      pruefe(!r.kombiniert, "Belege dürfen nicht im Wochenrapport-PDF sein");
      pruefe(/Spesenbelege ans Büro gesendet/.test(r.status), "Meldung: " + r.status);
    }
  ],
  [
    "Rapport senden ohne Zusatz-SQL: alles in einem PDF wie früher",
    async (s) => {
      const { page } = await s.seite({ rpcText: rpcSenden("ohneSql"), zeit: "2026-12-09T10:00:00+01:00" });
      const r = await rapportSenden(page, true);
      pruefe(JSON.stringify(r.calls) === JSON.stringify(["upload", "rapport_senden"]), "Aufrufe: " + r.calls);
      pruefe(r.kombiniert, "Belege müssen im Wochenrapport-PDF sein");
    }
  ],
  [
    "Rapport senden ohne Belegfotos: nur ein PDF",
    async (s) => {
      const { page } = await s.seite({ rpcText: rpcSenden("mitarbeiter"), zeit: "2026-12-09T10:00:00+01:00" });
      const r = await rapportSenden(page, false);
      pruefe(JSON.stringify(r.calls) === JSON.stringify(["upload", "rapport_senden"]), "Aufrufe: " + r.calls);
    }
  ],
  [
    "Rapport-Eingang: Knopf Spesenbelege und Ordner im ZIP",
    async (s) => {
      const { page } = await s.seite({ rpcText: rpcSenden("buero"), zeit: "2026-12-09T10:00:00+01:00" });
      await warte(page, 2000); /* Anmeldung und Rolle laden */
      await page.evaluate(() => window.openEingang());
      await warte(page, 1500);
      const knoepfe = await page.evaluate(() =>
        [...document.querySelectorAll("#eingang button")].map((x) => x.textContent)
      );
      pruefe(knoepfe.includes("Spesenbelege ansehen (PDF)"), "Knopf fehlt: " + knoepfe);
      await page.evaluate(() =>
        [...document.querySelectorAll("#eingang button")].find((x) => /ZIP herunterladen/.test(x.textContent)).click()
      );
      await warte(page, 3000);
      const zip = await page.evaluate(() => window.__zf.map((x) => x[0]));
      pruefe(
        zip.some((n) => /^Spesenbelege\/Spesenbelege_2026-KW50_Hans_Muster/.test(n)),
        "Spesenbelege fehlen im ZIP: " + zip
      );
    }
  ],
  [
    "Zeiterfassung: Stempelzeit erscheint im Wochenrapport",
    async (s) => {
      const { page } = await s.seite({
        zeit: "2026-12-09T07:40:00+01:00",
        rpc: {
          abo_status: null,
          my_member: [{ firma: "Theo Fischer", rolle: "admin" }],
          firma_wochen: [],
          members_list: [],
          konten_list: [],
          st_mein_woche: [
            {
              tag: "2026-12-09",
              nr: "26257",
              obj: "Lupfig Altbau",
              ein: "2026-12-09T05:19:51+00:00",
              pausen: [],
              aus: null,
              pause_man: null,
              pause_def: 60,
              segs: null
            }
          ]
        }
      });
      await warte(page, 4000);
      const box = await page.evaluate(() => [...document.querySelectorAll(".stbox")].map((e) => e.innerText).join(" "));
      pruefe(/In den Tag übernehmen/.test(box) && /Lupfig Altbau/.test(box), "Box fehlt: " + box);
    }
  ],
  [
    "Badge-Link: Tag ohne Stempel selbst eintragen",
    async (s) => {
      const { page } = await s.seite({
        zeit: "2026-12-16T18:00:00+01:00",
        pfad: "index.html#w=0123456789abcdef0123456789abcdef",
        rpcText: `window.__rpc = { st_selbst_sites: [{ nr: "26257", name: "Lupfig Altbau" }, { nr: "300", name: "Brugg Neubau" }], st_selbst_setzen: "ok",
        st_woche_pub: function (a) { var r = { name: "Marco", pause_def: 60, selbst_ab: "2026-12-07", heute: "2026-12-16", rows: [] };
          if (a.p_d1 === "2026-12-14") r.rows = [
            { tag: "2026-12-14", nr: "26257", obj: "Lupfig Altbau", ein: "2026-12-14T05:58:00Z", aus: "2026-12-14T15:32:00Z", pausen: [], pause_man: null, nacht: false, segs: [], selbst: false },
            { tag: "2026-12-16", nr: "26257", obj: "Lupfig Altbau", ein: "2026-12-16T06:00:00Z", aus: "2026-12-16T15:30:00Z", pausen: [], pause_man: 45, nacht: false, segs: [], selbst: true, von: "7.00", bis: "16.30" }];
          return r; } };`
      });
      await warte(page, 2500);
      const mo = await page.$eval('.day[data-day="0"] .selbbox', (e) => e.innerText);
      pruefe(/gestempelt · gesperrt/.test(mo), "Montag: " + mo);
      pruefe(!(await page.$('.day[data-day="3"] .selbbox')), "Donnerstag (Zukunft) darf kein Feld haben");
      await page.evaluate(() => document.querySelector('.day[data-day="1"] .dsum').click());
      await page.selectOption('.day[data-day="1"] .selbbox select', "300");
      await page.fill('.day[data-day="1"] .selbbox input[aria-label="von"]', "6.45");
      await page.fill('.day[data-day="1"] .selbbox input[aria-label="bis"]', "16.15");
      await page.fill('.day[data-day="1"] .selbbox input[aria-label="Pause in Minuten"]', "30");
      await page.click('.day[data-day="1"] .selbbox button.selbbtn');
      await warte(page, 800);
      const call = await page.evaluate(
        () => window.__calls.filter((c) => c[0] === "st_selbst_setzen").map((c) => c[1])[0]
      );
      pruefe(
        call && call.p_tag === "2026-12-15" && call.p_nr === "300" && call.p_pause === 30,
        "Aufruf: " + JSON.stringify(call)
      );
    }
  ],
  [
    "Farbverbrauch-Rechner: Spritzen 600 m², 2 Anstriche, 95 g",
    async (s) => {
      const { page } = await s.seite({
        zeit: "2026-12-09T10:00:00+01:00",
        rpc: { my_member: [{ firma: "f1", rolle: "admin" }] }
      });
      await warte(page, 1500);
      await page.evaluate(() => window.openFV());
      await page.fill('#fv input[aria-label="Fläche in m²"]', "600");
      await page.evaluate(() =>
        [...document.querySelectorAll("#fv .chip")].find((b) => b.textContent === "Spritzen").click()
      );
      await warte(page, 200);
      const t = await page.$eval("#fv", (e) => e.innerText);
      pruefe(/125[.,]4 kg/.test(t), "Ergebnis fehlt: " + t.slice(0, 300));
    }
  ],
  [
    "Kalkulatoren: Seiten laden aus eigenen Dateien, Fehler wird gemeldet",
    async (s) => {
      const { page } = await s.seite({ rpc: { my_member: [{ firma: "f1", rolle: "admin" }] } });
      await warte(page, 1500);
      for (const [f, titel] of [
        ["openKK", "Maler-Kalkulator"],
        ["openNC", "Novacolor Kalkulator"],
        ["openNF", "Naturofloor Kalkulator"]
      ]) {
        await page.evaluate((f) => window[f](), f);
        await warte(page, 1200);
        const t = await page.evaluate(() => {
          const fr = document.querySelector("#kk iframe");
          return fr && fr.contentDocument && fr.contentDocument.title;
        });
        pruefe(t === titel, f + ": Titel " + t);
        await page.evaluate(() => window.closeKK());
      }
      await page.route("**/kalk_maler.html", (r) => r.fulfill({ status: 404, body: "" }));
      await page.evaluate(() => {
        window.KALK_CACHE = {};
        window.openKK();
      });
      await warte(page, 1200);
      const txt = await page.evaluate(() => document.body.innerText);
      pruefe(/Kalkulator konnte nicht geladen werden/.test(txt), "Keine Meldung bei fehlender Datei");
    }
  ],
  [
    "Seiten laden ohne JavaScript-Fehler (Station, Stempeln, Kalkulatoren)",
    async (s) => {
      for (const pfad of [
        "station.html",
        "stempel.html",
        "kalk_maler.html",
        "kalk_novacolor.html",
        "kalk_naturofloor.html"
      ]) {
        const { page } = await s.seite({ pfad, rpc: {} });
        await warte(page, 1200);
        const text = await page.evaluate(() => document.body.innerText.trim().length);
        pruefe(text > 20, pfad + ": Seite ist leer");
      }
    }
  ],
  [
    "Bibliotheken und Schriften kommen aus dem eigenen Projekt (keine fremden Server)",
    async (s) => {
      const { page } = await s.seite({ echteBibliotheken: true });
      const fremd = [];
      page.on("request", (q) => {
        const u = q.url();
        if (!u.startsWith("http://localhost") && !/supabase\.co/.test(u)) fremd.push(u);
      });
      await page.reload();
      await warte(page, 2500);
      const r = await page.evaluate(async () => {
        await expLoad("lib/jszip-3.10.2/jszip.min.js", () => window.JSZip);
        const d = new window.jspdf.jsPDF();
        d.text("Test", 10, 10);
        const pdf = await window.pdfOeffnen(d.output("blob")); /* pdf.js 6 (23_pdfjs.js) */
        const seiten = pdf.numPages;
        const fonts = [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
        return {
          seiten,
          supa: !!(window.supabase && window.supabase.createClient),
          pdf: !!(window.jspdf && window.jspdf.jsPDF),
          zip: !!window.JSZip,
          fonts
        };
      });
      pruefe(r.supa && r.pdf && r.zip && r.seiten === 1, "Bibliotheken: " + JSON.stringify(r));
      pruefe(
        r.fonts.some((f) => /Barlow/.test(f)),
        "Schriften nicht geladen: " + r.fonts
      );
      pruefe(fremd.length === 0, "Fremde Server: " + fremd.join(", "));
    }
  ],
  [
    "Feiertag: Hinweis am Vortag mit Feiertagsbild (24.12. → Weihnachten)",
    async (s) => {
      const { page } = await s.seite({
        zeit: "2026-12-24T09:00:00+01:00",
        rpc: { my_member: [{ firma: "f1", rolle: "mitarbeiter" }] }
      });
      await warte(page, 4000);
      const r = await page.evaluate(() => {
        const t = document.body.innerText;
        const img = document.querySelector("#feierhin image, .lg image");
        return { hinweis: /Morgen ist Feiertag/.test(t), bild: img ? img.getAttribute("href") : null };
      });
      pruefe(r.hinweis, "Hinweis «Morgen ist Feiertag» fehlt");
      pruefe(r.bild === "startbild_feiertag.jpg", "Feiertagsbild: " + r.bild);
    }
  ],
  [
    "Betreiber: Rolle kommt aus der Datenbank (ist_betreiber), nicht aus dem Code",
    async (s) => {
      for (const [antwort, erwartet] of [
        [true, true],
        [false, false]
      ]) {
        const { page } = await s.seite({
          email: "davidbader@gmx.ch",
          rpc: { my_member: [{ firma: "f1", rolle: "admin" }], ist_betreiber: antwort }
        });
        await warte(page, 2000);
        const ist = await page.evaluate(() => isOwner());
        pruefe(ist === erwartet, "ist_betreiber=" + antwort + " ergibt isOwner()=" + ist);
      }
    }
  ],
  [
    "Jahresabschluss: Archiv mit Spesenbelegen, danach abschliessen",
    async (s) => {
      const { page } = await s.seite(jaOpt(false));
      const r = await jahresabschluss(page);
      pruefe(
        r.zip.some((n) => /_Spesenbelege\.pdf$/.test(n)),
        "Spesenbelege fehlen im Archiv: " + r.zip
      );
      pruefe(
        r.abschluss.includes("jahresabschluss2") && r.abschluss.includes("eingang_abschluss"),
        "Abschluss lief nicht: " + r.abschluss
      );
    }
  ],
  [
    "Jahresabschluss: fehlende Stundenkonten blockieren das Abschliessen",
    async (s) => {
      const { page } = await s.seite(jaOpt(true));
      const r = await jahresabschluss(page);
      pruefe(r.abschluss.length === 0, "Abschluss darf nicht laufen: " + r.abschluss);
      pruefe(/Archiv ist unvollständig/.test(r.status) && /Stundenkonten/.test(r.status), "Meldung: " + r.status);
    }
  ],
  ["Jahresabschluss starten: nichts wird gelöscht, Nachfrist und Baustellen gewählt", testAbschlussStart],
  ["Nachfrist: Hinweis für alle, Admin ändert Nachfrist und laufende Baustellen", testNachfrist],
  ["Nach der Nachfrist: Erinnerung zum Fertigstellen nur für den Admin", testNachFristEnde],
  ["Kanton pro Firma: Admin wählt, alle rechnen mit dem Kanton der Firma (SQL 11)", testKanton],
  ["Farbprodukte: Produkt wählen füllt Ergiebigkeit und Gebinde, eigene Werte kommen zurück (SQL 13)", testFarbWahl],
  ["Farbprodukte: Admin legt Produkt mit Merkblatt an, Werte aus dem PDF", testFarbNeu],
  ["Feiertag-Knopf: nur am Feiertag, zeigt 8.00 Std., speichert keine Stunden, zählt nicht doppelt", testFeiertagKnopf],
  ["Feiertage aller Kantone: Sonderregeln, Regionen, halbe Tage, Registrierung", testFeiertageCH],
  ["Region und Tagessoll der Firma: Admin und Büro, gilt ab Monat, Kantonswechsel (SQL 14)", testFirmaTagessoll],
  ["Statuszeile: zwei Zeilen, nichts läuft am Handy über den Rand", testStatuszeile],
  ["Jahres-PDF: negative Ferienwerte mit Minus", testJahrPdfMinus],
  [
    "Laufende Baustelle: Übertrag im Abschluss, in der Auswertung, im Rapport und bei Soll/Ist",
    async (s) => {
      /* 1. Abschluss 2026: Lupfig anhaken, Übertrag geht mit den Minuten der Auswertung an die Datenbank */
      const o = jaOpt(false);
      o.rpc.firma_wochen = WOCHE_2026;
      o.rpc.st_admin_tage = [
        {
          id: "t1",
          chip_id: "c1",
          name: "Ivan (Temporär)",
          tag: "2026-12-08",
          nr: "26-045",
          obj: "Lupfig",
          ein: "2026-12-08T07:00:00+01:00",
          pausen: [],
          aus: "2026-12-08T12:00:00+01:00",
          pause_man: 0,
          korr: "",
          segs: []
        }
      ];
      o.rpc.st_cfg_get = 0;
      const { page } = await s.seite(o);
      await warte(page, 1500);
      await page.evaluate(() => window.openAbschluss());
      await warte(page, 1200);
      await page.evaluate(() =>
        [...document.querySelectorAll("#abschl button")].find((b) => /1\. Archiv/.test(b.textContent)).click()
      );
      await warte(page, 4000);
      const zeilen = await page.evaluate(() =>
        [...document.querySelectorAll("#abschl input[type=checkbox]")].map((c) => c.getAttribute("aria-label"))
      );
      pruefe(
        zeilen.length === 2 && zeilen.includes("Baustelle 26-045 läuft weiter"),
        "Beide Baustellen zum Anhaken erwartet: " + zeilen
      );
      await page.evaluate(() => {
        const c = document.querySelector('#abschl input[aria-label="Baustelle 26-045 läuft weiter"]');
        c.checked = true;
        c.dispatchEvent(new Event("change"));
        const i = [...document.querySelectorAll("#abschl input")].find((x) => x.type === "text");
        i.value = "ABSCHLIESSEN";
        i.dispatchEvent(new Event("input", { bubbles: true }));
        const b = [...document.querySelectorAll("#abschl button")].find(
          (x) => /abschliessen/i.test(x.textContent) && !/Archiv/.test(x.textContent)
        );
        b.disabled = false;
        b.click();
      });
      await warte(page, 2500);
      const w = await page.evaluate(() => {
        const c = window.__calls.find((x) => x[0] === "jahresabschluss2");
        return c ? c[1].p_weiter : null;
      });
      const st0 = await page.evaluate(() =>
        [...document.querySelectorAll("#abschl .status")].map((e) => e.textContent).join(" | ")
      );
      pruefe(Array.isArray(w) && w.length === 1 && w[0].nr === "26-045", "p_weiter: " + JSON.stringify(w) + " " + st0);
      pruefe(w[0].min === 16 * 60, "Minuten Lupfig (2 Tage à 8 Std.): " + w[0].min);
      pruefe(w[0].who["hans@x.ch"].m === 16 * 60, "Minuten Hans: " + JSON.stringify(w[0].who));
      pruefe(
        w[0].who["stempel:c1"] && w[0].who["stempel:c1"].m === 300,
        "Temporär 5 Std.: " + JSON.stringify(w[0].who)
      );

      /* 2. Im neuen Jahr: Auswertung, Rapport und Soll/Ist zeigen den Übertrag unter der neuen Nummer */
      const u = {
        site_nr: "27-003",
        name: "Lupfig",
        von_jahr: 2026,
        bis_jahr: 2026,
        alt_nr: "26-045",
        min: 960,
        who: { "hans@x.ch": { n: "Hans Muster", m: 960 }, "stempel:c1": { n: "Ivan (Temporär)", m: 300 } }
      };
      const s2 = await s.seite({
        zeit: "2027-01-20T10:00:00",
        local: { "wr2:name": "David Bader" },
        rpc: {
          abo_status: null,
          my_member: [{ firma: "f1", rolle: "admin" }],
          uebertrag_liste: [u],
          firma_wochen: WOCHE_2027,
          firma_reports: [],
          st_admin_tage: [],
          st_admin_chips: [],
          st_cfg_get: 0,
          regie_list: [],
          foto_list_site: [],
          soll_get: [{ o_summe: null, o_anteil: null, o_satz: null, o_std: 40 }],
          offerte_get2: [],
          offerte_get: []
        }
      });
      const p2 = s2.page;
      await warte(p2, 1500);
      await p2.evaluate(() => window.openBilanz());
      await warte(p2, 1500);
      const aus = await p2.evaluate(() => document.querySelector("#bilanz").innerText);
      pruefe(/Übertrag 2026 \(Nr\. 26-045\)\s*16\.00/.test(aus), "Auswertung ohne Übertrag: " + aus);
      pruefe(/Total seit Beginn\s*24\.00/.test(aus), "Total seit Beginn falsch: " + aus);
      await p2.evaluate((w) => window.openRapport("27-003", "2027-01-01", "2027-01-31", w), WOCHE_2027);
      await warte(p2, 1500);
      const rap = await p2.evaluate(() => document.querySelector("#rapport").innerText);
      pruefe(/Übertrag 2026 \(Nr\. 26-045\): 21\.00 Std\.Min/.test(rap), "Rapport-Übertrag (inkl. Temporär): " + rap);
      pruefe(/Total seit Beginn: 29\.00/.test(rap), "Rapport Total seit Beginn: " + rap);
      const pdf = await p2.evaluate((w) => {
        const r = window.rpBuild("27-003", "2027-01-01", "2027-01-31", w, [], null);
        r.ueb = { label: "Übertrag 2026", min: 1260, wer: [{ n: "Hans", m: 960 }], seit: 1740 };
        return window.buildRapportPdf("27-003", "2027-01-01", "2027-01-31", r) ? "ok" : "";
      }, WOCHE_2027);
      pruefe(pdf === "ok", "PDF ohne Übertrag nicht gebaut");
      await p2.evaluate(() => window.openOfferte("27-003", "Lupfig"));
      await warte(p2, 1200);
      await p2.evaluate(() =>
        [...document.querySelectorAll("button")]
          .find((b) => /Bisher gearbeitet|Ist laden|gearbeitet/i.test(b.textContent))
          .click()
      );
      await warte(p2, 1200);
      const ist = await p2.evaluate(() => document.body.innerText);
      pruefe(/Bisher gearbeitet: 24/.test(ist) && /inkl\. Übertrag 2026/.test(ist), "Soll/Ist: " + ist.slice(-600));
    }
  ]
];

/* Jahresabschluss mit Nachfrist (16_abschluss_frist.js) */
const SITES_TEST = [
  { nr: "26-045", name: "Lupfig" },
  { nr: "26-051", name: "Leuthard Neubau" }
];
function LAUF(weiter) {
  const s = { jahr: 2026, frist: "2027-01-15", fertig_ab: "2027-01-16", start: "2027-01-01", gestartet: "2026-12-21" };
  if (weiter) Object.assign(s, { weiter: weiter, von: "davidbader@gmx.ch", baustellen: 2 });
  return s;
}
const sichtbar = (page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#abschl button")].filter((b) => b.offsetParent).map((b) => b.textContent)
  );
const klick = (page, text) =>
  page.evaluate((t) => [...document.querySelectorAll("#abschl button")].find((b) => b.textContent === t).click(), text);
const aufrufe = (page, name) => page.evaluate((n) => window.__calls.filter((c) => c[0] === n).map((c) => c[1]), name);
const hinweis = (page) => page.evaluate(() => (document.getElementById("jafHinweis") || {}).textContent || "");

/* Kanton pro Firma (SQL 11): firma_kanton liefert den Kanton, nur der Admin ändert ihn */
function rpcKanton(rolle, kt) {
  return `window.__rpc = new Proxy({ my_member: [{ firma: "f1", rolle: "${rolle}" }], ist_betreiber: false,
    abo_status: null, st_cfg_get: 60, firma_kanton: ${kt},
    firma_kanton_set: function (a) { return a.p_kanton; } },
    { get: function (t, k) { return k in t ? t[k] : []; }, has: function () { return true; } });`;
}
const feiertagKanton = (page) =>
  page.evaluate(() => {
    const vorher = window.kanton();
    window.openFeiertage(2026);
    const sel = document.querySelector('select[aria-label="Kanton"]');
    return { vorher, wert: sel.value, gesperrt: sel.disabled };
  });

async function testKanton(s) {
  for (const rolle of ["admin", "mitarbeiter"]) {
    const { page } = await s.seite({ rpcText: rpcKanton(rolle, '"AG"'), zeit: "2026-12-09T10:00:00+01:00" });
    await warte(page, 2500);
    const r = await feiertagKanton(page);
    pruefe(r.vorher === "AG" && r.wert === "AG", rolle + ": Kanton der Firma: " + JSON.stringify(r));
    pruefe(r.gesperrt === (rolle !== "admin"), rolle + ": Auswahl gesperrt = " + r.gesperrt);
    if (rolle !== "admin") continue;
    const r2 = await page.evaluate(async () => {
      const sel = document.querySelector('select[aria-label="Kanton"]');
      sel.value = "ZG";
      sel.dispatchEvent(new Event("change"));
      await new Promise((ok) => setTimeout(ok, 400));
      return { kt: window.kanton(), set: window.__calls.filter((c) => c[0] === "firma_kanton_set").map((c) => c[1]) };
    });
    pruefe(r2.kt === "ZG" && r2.set.length === 1 && r2.set[0].p_kanton === "ZG", "Admin ändert: " + JSON.stringify(r2));
  }
  const ohne = "{ error: { message: 'Could not find the function public.firma_kanton in the schema cache' } }";
  const { page } = await s.seite({
    rpcText: rpcKanton("admin", ohne),
    zeit: "2026-12-09T10:00:00+01:00",
    local: { "wr2:kt": "OW" }
  });
  await warte(page, 2500);
  const r3 = await feiertagKanton(page);
  pruefe(r3.vorher === "OW" && !r3.gesperrt, "Ohne SQL gilt die Wahl auf dem Gerät: " + JSON.stringify(r3));
}

/* Eigene Farbprodukte im Farbverbrauch-Rechner (17_farbprodukte.js, SQL 13) */
const PRODUKT = {
  id: "p1",
  hersteller: "Kabe",
  produkt: "Meta Eco Color",
  ergiebigkeit: 7,
  verbrauch_g: null,
  gebinde_l: [2.5, 12.5],
  gebinde_kg: [],
  bemerkung: "Saugenden Untergrund grundieren",
  pdf_pfad: "abc/u/m.pdf",
  pdf_name: "Meta_Eco_Color.pdf"
};
function rpcFarbe(rolle, liste) {
  return `window.__rpc = new Proxy({ my_member: [{ firma: "f1", rolle: "${rolle}" }], ist_betreiber: false,
    abo_status: null, st_cfg_get: 60, farbprodukt_liste: ${JSON.stringify(liste)},
    speicher_pfad: "abc/u/merkblatt.pdf", farbprodukt_speichern: function () { return "neu"; } },
    { get: function (t, k) { return k in t ? t[k] : []; }, has: function () { return true; } });`;
}
const fvStand = (page) =>
  page.evaluate(() => {
    const fv = document.getElementById("fv");
    const er = fv.querySelector('input[aria-label="Ergiebigkeit in m² pro Liter"]');
    const chips = [...fv.querySelectorAll(".chip")].map((b) => b.textContent).filter((t) => / l$/.test(t));
    const knoepfe = [...fv.querySelectorAll("button")].map((b) => b.textContent);
    return { er: er && er.value, chips, knoepfe, text: fv.querySelector(".res").innerText };
  });
const fvWahl = (page, id) =>
  page.evaluate((v) => {
    const sel = document.querySelector('#fv select[aria-label="Produkt"]');
    sel.value = v;
    sel.dispatchEvent(new Event("change"));
  }, id);

async function testFarbWahl(s) {
  const eigen = { fl: "85", er: "9", an: 2, rs: "10", ug: 0, vf: 0, gb: [5, 10, 15] };
  const { page } = await s.seite({
    rpcText: rpcFarbe("mitarbeiter", [PRODUKT]),
    zeit: "2026-12-09T10:00:00+01:00",
    local: { "wr2:fv": JSON.stringify(eigen) }
  });
  await warte(page, 2500);
  await page.evaluate(() => window.openFV());
  await warte(page, 800);
  await fvWahl(page, "p1");
  await warte(page, 200);
  const a = await fvStand(page);
  pruefe(a.er === "7" && a.chips.join() === "2,5 l,12,5 l", "Produkt gewählt: " + JSON.stringify(a));
  pruefe(/26,7 Liter/.test(a.text) && /2 × 12,5 l/.test(a.text) && /1 × 2,5 l/.test(a.text), "Ergebnis: " + a.text);
  pruefe(a.knoepfe.includes("Merkblatt (PDF) ansehen"), "Knopf Merkblatt fehlt: " + a.knoepfe);
  pruefe(!a.knoepfe.includes("Produkte verwalten"), "Mitarbeiter darf Produkte nicht verwalten");
  await fvWahl(page, "");
  await warte(page, 200);
  const b = await fvStand(page);
  pruefe(b.er === "9" && b.chips.length === 7, "Eigene Werte zurück: " + JSON.stringify(b));
  const w = await page.evaluate(() => [
    window.fpPdfWerte("Ergiebigkeit: ca. 7–8 m2/l pro Anstrich. Gebinde: 2,5 l / 12,5 l"),
    window.fpPdfWerte("Verbrauch 120 - 150 ml/m² je Anstrich"),
    window.fpPdfWerte("Airless ca. 150–180 g/m²"),
    window.fpPdfWerte("Keine Angaben zum Verbrauch")
  ]);
  pruefe(
    JSON.stringify(w) ===
      JSON.stringify([
        { erg: [7, 8], gm: null, gebinde: [2.5, 12.5] },
        { erg: [6.67, 8.33], gm: null, gebinde: [] },
        { erg: null, gm: [150, 180], gebinde: [] },
        { erg: null, gm: null, gebinde: [] }
      ]),
    "Werte aus dem Text: " + JSON.stringify(w)
  );
}

async function testFarbNeu(s) {
  const { page } = await s.seite({ rpcText: rpcFarbe("admin", []), zeit: "2026-12-09T10:00:00+01:00" });
  await warte(page, 2500);
  await page.evaluate(() => window.openFV());
  await warte(page, 800);
  const knopf = (t) =>
    page.evaluate((x) => [...document.querySelectorAll("button")].find((b) => b.textContent === x).click(), t);
  await knopf("Produkte verwalten");
  await warte(page, 500);
  await knopf("+ Neues Produkt");
  await page.fill('#fprod input[aria-label="Hersteller"]', "Kabe");
  await page.fill('#fprod input[aria-label="Produkt"]', "Testfarbe");
  await page.setInputFiles(
    '#fprod input[aria-label="Merkblatt"]',
    require("path").join(__dirname, "merkblatt_test.pdf")
  );
  await page.waitForFunction(() => /Im PDF gefunden/.test(document.getElementById("fprod").innerText), null, {
    timeout: 15000
  });
  await knopf("Übernehmen");
  const felder = await page.evaluate(() =>
    ["Ergiebigkeit pro Anstrich (m²/l)", "Spritzen: Verbrauch (g/m², freiwillig)", "Gebinde (l)"].map(
      (l) => document.querySelector('#fprod input[aria-label="' + l + '"]').value
    )
  );
  pruefe(felder.join("|") === "7|180|2,5; 12,5", "Übernommen: " + felder.join("|"));
  await knopf("Speichern");
  await warte(page, 800);
  const calls = await page.evaluate(() => window.__calls.filter((c) => /upload|farbprodukt_speichern/.test(c[0])));
  const p = (calls.find((c) => c[0] === "farbprodukt_speichern") || [0, {}])[1].p || {};
  pruefe(
    calls[0] && calls[0][0] === "upload" && calls[0][1] === "abc/u/merkblatt.pdf",
    "Upload: " + JSON.stringify(calls)
  );
  pruefe(
    p.hersteller === "Kabe" &&
      p.produkt === "Testfarbe" &&
      p.ergiebigkeit === 7 &&
      p.verbrauch_g === 180 &&
      JSON.stringify(p.gebinde_l) === "[2.5,12.5]" &&
      p.pdf_pfad === "abc/u/merkblatt.pdf" &&
      p.pdf_name === "merkblatt_test.pdf",
    "Gespeichert: " + JSON.stringify(p)
  );
}

async function testAbschlussStart(s) {
  const o = jaOpt(false);
  o.zeit = "2026-12-21T10:00:00";
  o.rpc.abschluss_status = null;
  o.rpc.abschluss_start = Object.assign(LAUF(["26-045"]), { frist: "2027-01-20", fertig_ab: "2027-01-21" });
  const { page } = await s.seite(o);
  await warte(page, 1500);
  await page.evaluate(() => window.openAbschluss());
  await warte(page, 1500);
  const st = await page.evaluate(() => ({
    h2: document.querySelector("#abschl h2").textContent,
    frist: document.querySelector("#abschl input[type=date]").value,
    boxen: [...document.querySelectorAll("#abschl input[type=checkbox]")].map((c) => c.getAttribute("aria-label"))
  }));
  const kn = await sichtbar(page);
  pruefe(st.h2 === "Jahresabschluss 2026" && st.frist === "2027-01-15", "Start: " + JSON.stringify(st));
  pruefe(
    kn.includes("Abschluss starten") && !kn.some((t) => /Archiv|abschliessen/.test(t)),
    "Beim Start nur «Abschluss starten»: " + kn
  );
  pruefe(st.boxen.length === 2 && st.boxen.includes("Baustelle 26-045 läuft weiter"), "Baustellen: " + st.boxen);
  await page.evaluate(() => {
    document.querySelector("#abschl input[type=date]").value = "2027-01-20";
    const c = document.querySelector('#abschl input[aria-label="Baustelle 26-045 läuft weiter"]');
    c.checked = true;
    c.dispatchEvent(new Event("change"));
  });
  await klick(page, "Abschluss starten");
  await warte(page, 800);
  const a = await aufrufe(page, "abschluss_start");
  pruefe(
    a.length === 1 && a[0].p_jahr === 2026 && a[0].p_frist === "2027-01-20" && a[0].p_weiter.join() === "26-045",
    "abschluss_start: " + JSON.stringify(a)
  );
  const geloescht = await page.evaluate(() =>
    window.__calls.some((c) => /^jahresabschluss|^eingang_abschluss|^konten_set/.test(c[0]))
  );
  pruefe(!geloescht, "Beim Start darf nichts abgeschlossen oder gelöscht werden");
  const msg = await page.evaluate(() => document.querySelector("#abschl").innerText);
  pruefe(/Abschluss gestartet\. Es wurde nichts gelöscht/.test(msg), "Meldung: " + msg.slice(-300));
  pruefe((await sichtbar(page)).includes("Nachfrist ändern"), "Nach dem Start: Nachfrist-Ansicht fehlt");
  pruefe(/bis Mi 20\.01\.2027/.test(await hinweis(page)), "Hinweis nach dem Start: " + (await hinweis(page)));
}

async function testNachfrist(s) {
  const m = await s.seite({
    zeit: "2027-01-10T10:00:00",
    rpc: { abo_status: null, my_member: [{ firma: "f1", rolle: "mitarbeiter" }], abschluss_status: LAUF() }
  });
  await warte(m.page, 2500);
  const hm = await hinweis(m.page);
  pruefe(
    /Jahresabschluss 2026.*Rapporte 2026 bis Fr 15\.01\.2027 fertig schreiben und senden/.test(hm),
    "Hinweis: " + hm
  );
  const o = jaOpt(false);
  o.zeit = "2027-01-10T10:00:00";
  o.rpc.abschluss_aendern = LAUF(["26-045"]);
  const { page } = await s.seite(o);
  await warte(page, 1500);
  await page.evaluate(() => window.openAbschluss());
  await warte(page, 1200);
  const p = await page.evaluate(() => document.querySelector("#abschl p").textContent);
  pruefe(/Nachträge bis 15\.01\.2027/.test(p) && /fertigstellen ab 16\.01\.2027/.test(p), "Stand: " + p);
  const kn = await sichtbar(page);
  pruefe(
    ["Archiv herunterladen", "Nachfrist ändern", "Laufende Baustellen ändern"].every((t) => kn.includes(t)) &&
      !kn.some((t) => /abschliessen/i.test(t)),
    "Knöpfe in der Nachfrist: " + kn
  );
  await klick(page, "Nachfrist ändern");
  await page.evaluate(() => (document.querySelector("#abschl input[type=date]").value = "2027-01-22"));
  await klick(page, "Speichern");
  await warte(page, 600);
  await klick(page, "Laufende Baustellen ändern");
  await warte(page, 300);
  await page.evaluate(() => {
    const c = document.querySelector('#abschl input[aria-label="Baustelle 26-045 läuft weiter"]');
    c.checked = true;
    c.dispatchEvent(new Event("change"));
  });
  await klick(page, "Speichern");
  await warte(page, 600);
  const a = await aufrufe(page, "abschluss_aendern");
  pruefe(
    a.length === 2 &&
      a[0].p_frist === "2027-01-22" &&
      a[0].p_weiter === null &&
      a[1].p_frist === null &&
      a[1].p_weiter.join() === "26-045",
    "abschluss_aendern: " + JSON.stringify(a)
  );
}

async function testNachFristEnde(s) {
  const a = await s.seite({
    zeit: "2027-01-18T10:00:00",
    rpc: { abo_status: null, my_member: [{ firma: "f1", rolle: "admin" }], abschluss_status: LAUF([]) }
  });
  await warte(a.page, 2500);
  const ha = await hinweis(a.page);
  pruefe(/Nachfrist ist vorbei: jetzt fertigstellen/.test(ha) && /Öffnen/.test(ha), "Hinweis Admin: " + ha);
  const m = await s.seite({
    zeit: "2027-01-18T10:00:00",
    rpc: { abo_status: null, my_member: [{ firma: "f1", rolle: "mitarbeiter" }], abschluss_status: LAUF() }
  });
  await warte(m.page, 2500);
  pruefe((await hinweis(m.page)) === "", "Mitarbeiter sieht nach der Nachfrist keinen Hinweis");
}

/* Wochen mit Stunden: Hans arbeitet auf Lupfig (2026: Nr. 26-045, 2027: Nr. 27-003) */
const tag8 = (nr) => [{ nr: nr, obj: "Lupfig", von: "07:00", bis: "12:00", von2: "13:00", bis2: "16:00", pause: "" }];
const WOCHE_2026 = [
  {
    email: "hans@x.ch",
    week: "2026-12-07",
    data: {
      name: "Hans Muster",
      days: {
        d0: tag8("26-045"),
        d1: tag8("26-045"),
        d2: [{ nr: "26-012", obj: "Fassade", von: "07:00", bis: "11:00" }]
      }
    }
  }
];
const WOCHE_2027 = [
  { email: "hans@x.ch", week: "2027-01-04", data: { name: "Hans Muster", days: { d0: tag8("27-003") } } }
];

function jaOpt(kontenFehler) {
  return {
    zeit: "2027-01-18T10:00:00",
    local: { "wr2:name": "David Bader" },
    from: { sites: SITES_TEST },
    rpc: {
      abo_status: null,
      my_member: [{ firma: "f1", rolle: "admin" }],
      abschluss_status: LAUF([]),
      firma_wochen: [],
      members_list: [{ email: "hans@x.ch", rolle: "mitarbeiter", name: "Hans" }],
      konten_list: kontenFehler ? { error: { message: "Netzwerkfehler" } } : [],
      konten_set: null,
      eingang_alt: [
        {
          id: 11,
          email: "hans@x.ch",
          name: "Hans Muster",
          week: "2026-12-07",
          version: 1,
          status: "gesendet",
          path: "P/hans.pdf",
          gesendet: "2026-12-08T10:00:00Z"
        },
        {
          id: 12,
          email: "luca@x.ch",
          name: "Luca Meier",
          week: "2026-12-07",
          version: 2,
          status: "ersetzt",
          path: "P/luca.pdf",
          gesendet: "2026-12-08T10:00:00Z"
        }
      ],
      eingang_abschluss: ["P/hans.pdf", "P/luca.pdf", "P/hans_b.pdf"],
      rapport_belege_alt: [{ id: 11, path2: "P/hans_b.pdf" }],
      jahresabschluss2: { wochen: 0, weiter: 0 },
      uebertrag_liste: [],
      st_admin_chips: [],
      st_admin_tage: [],
      st_admin_korr: []
    }
  };
}

async function jahresabschluss(page) {
  await warte(page, 1500);
  await page.evaluate(() => window.openAbschluss());
  await warte(page, 1200);
  await page.evaluate(() =>
    [...document.querySelectorAll("#abschl button")].find((b) => /1\. Archiv/.test(b.textContent)).click()
  );
  await warte(page, 4000);
  const zip = await page.evaluate(() => window.__zf.map((x) => x[0]));
  await page.evaluate(() => {
    const i = [...document.querySelectorAll("#abschl input")].find((x) => x.type === "text");
    i.value = "ABSCHLIESSEN";
    i.dispatchEvent(new Event("input", { bubbles: true }));
    const b = [...document.querySelectorAll("#abschl button")].find(
      (x) => /abschliessen/i.test(x.textContent) && !/Archiv/.test(x.textContent)
    );
    b.disabled = false;
    b.click();
  });
  await warte(page, 2500);
  return page.evaluate(
    (zip) => ({
      zip,
      abschluss: window.__calls.map((c) => c[0]).filter((n) => /^jahresabschluss|^eingang_abschluss/.test(n)),
      status: [...document.querySelectorAll("#abschl .status")].map((e) => e.textContent).join(" ")
    }),
    zip
  );
}

(async () => {
  const srv = await startServer(PORT);
  const browser = await chromium.launch();
  let ok = 0,
    nok = 0;
  const filter = process.env.TEST_FILTER; /* nur Tests, deren Name diesen Text enthält */
  const ALLE = TESTS.concat(require("./zusatz")); /* Zusatztests aus der Prüfung vom 19.12.2026 */
  for (const [name, fn] of ALLE.filter(([n]) => !filter || n.includes(filter))) {
    const offen = [];
    const s = {
      seite: async (opt) => {
        const r = await neueSeite(browser, Object.assign({ url: srv.url }, opt));
        offen.push(r);
        await r.page.goto(srv.url + (opt.pfad || "index.html"));
        return r;
      }
    };
    try {
      await fn(s);
      const fehler = offen.flatMap((r) => r.fehler);
      if (fehler.length) throw new Error("JavaScript-Fehler: " + fehler.join(" | "));
      ok++;
      console.log("✓ " + name);
    } catch (e) {
      nok++;
      console.log("✗ " + name + "\n    " + e.message);
    } finally {
      for (const r of offen) await r.ctx.close();
    }
  }
  await browser.close();
  srv.close();
  console.log("\n" + ok + " bestanden, " + nok + " fehlgeschlagen");
  process.exit(nok ? 1 : 0);
})();

/* Feiertag-Knopf (18_feiertag_knopf.js): KW 52/2026, Freitag 25.12. Weihnachten (Kanton ZH) */
async function testFeiertagKnopf(s) {
  const e = {
    nr: "26-045",
    obj: "Lupfig",
    obj2: "",
    von: "7.00",
    bis: "16.00",
    von2: "",
    bis2: "",
    von3: "",
    bis3: ""
  };
  const wk = { days: { d0: [Object.assign({}, e, { pause: "60", hin: "", zur: "", abs: "" })] }, sp: {}, sig: null };
  const { page, fehler } = await s.seite({
    zeit: "2026-12-23T09:00:00+01:00",
    local: {
      "wr2:name": "Hans Muster",
      "wr2:w:2026-12-14": JSON.stringify(Object.assign({ name: "Hans Muster" }, wk))
    },
    rpc: { my_member: [{ firma: "f1", rolle: "mitarbeiter" }] }
  });
  await warte(page, 2500);
  const knoepfe = await page.evaluate(() =>
    [...document.querySelectorAll('[data-t="feiertag"]')].map((b) => b.dataset.typ)
  );
  pruefe(JSON.stringify(knoepfe) === '["4"]', "Knopf nur am Freitag: " + JSON.stringify(knoepfe));
  const jahrVorher = await page.evaluate(() => JSON.stringify(window.jahrCalc(2026).yr));
  await page.click('[data-ds="4"]'); /* Freitag aufklappen */
  await warte(page, 500);
  await page.click('[data-t="feiertag"]');
  await warte(page, 500);
  const r = await page.evaluate(() => ({
    typ: window.state.days[4][0].typ,
    obj: window.state.days[4][0].obj,
    net: window.dayStats(window.state.days[4], "2026-12-25").tot,
    box: (document.querySelectorAll(".day")[4].querySelector(".absbox b") || {}).firstChild.textContent || "",
    total: document.querySelectorAll(".day")[4].querySelector("[data-dt]").textContent,
    woche: document.getElementById("summary").textContent,
    info: document.querySelector(".ftinfo").hidden,
    an: document.querySelector('[data-t="feiertag"]').getAttribute("aria-pressed"),
    jahr: JSON.stringify(window.jahrCalc(2026).yr)
  }));
  pruefe(r.typ === "feiertag" && r.obj === "Weihnachten (Feiertag)", "Markierung: " + JSON.stringify(r));
  pruefe(r.net === 0, "Tag trägt keine Stunden: " + r.net);
  pruefe(r.box === "Weihnachten (Feiertag)" && r.an === "true", "Anzeige: " + r.box + " / " + r.an);
  pruefe(
    r.total === "Feiertag 8.00 Std." && /Feiertag\s*8\.00/.test(r.woche),
    "8.00 Std.: " + r.total + " / " + r.woche
  );
  const luecke = await page.evaluate(() => {
    const su = document.getElementById("summary");
    return su.clientWidth - su.querySelector(".ftw").offsetWidth;
  });
  pruefe(luecke === 0, "Feiertag über die ganze Breite, kein leeres Feld: " + luecke);
  pruefe(r.info === true, "Erklärung zuerst versteckt");
  await page.click("[data-fti]");
  const info2 = await page.evaluate(() =>
    [
      document.querySelector(".ftinfo").hidden,
      document.querySelector("[data-fti]").getAttribute("aria-expanded")
    ].join()
  );
  pruefe(info2 === "false,true", "«i» zeigt die Erklärung: " + info2);
  pruefe(r.jahr === jahrVorher, "Jahreskonto unverändert: " + jahrVorher + " → " + r.jahr);
  const p2 = await page.evaluate(() => {
    const texte = [],
      alt = window.jspdf.jsPDF;
    window.jspdf.jsPDF = function () {
      const d = alt.apply(this, arguments);
      return new Proxy(d, {
        get: (t, k) =>
          k === "text"
            ? function (x) {
                texte.push(String(x));
                return t.text.apply(t, arguments);
              }
            : t[k]
      });
    };
    window.buildPdf();
    window.jspdf.jsPDF = alt;
    window.state.days[4][0].obj = "Weihnachten (Feiertag, bezahlt)"; /* gespeicherter Text von vor v379 */
    window.renderAll();
    localStorage.setItem("wr2:jahr:2026", JSON.stringify({ pct: "50" }));
    return {
      name: texte.includes("Weihnachten (Feiertag)"),
      acht: texte.filter((x) => x === "8").length,
      alt: document.querySelectorAll(".day")[4].querySelector(".absbox b").firstChild.textContent,
      teilzeit: window.ftMin(new Date(2026, 11, 25))
    };
  });
  pruefe(p2.name && p2.acht >= 2, "PDF: Name und 8 Std. (Tag und Total): " + JSON.stringify(p2));
  pruefe(p2.alt === "Weihnachten (Feiertag)", "Alter Text ohne «bezahlt»: " + p2.alt);
  pruefe(p2.teilzeit === 240, "50 %: 4.00 Std.: " + p2.teilzeit);
  await page.click('[data-t="feiertag"]');
  await warte(page, 500);
  const zur = await page.evaluate(() => window.state.days[4][0].typ || "");
  pruefe(zur === "", "Nochmals tippen setzt zurück: " + zur);
  pruefe(fehler.length === 0, "Programmfehler: " + fehler.join(" | "));
}

/* Feiertage aller Kantone (19_feiertage_ch.js): Sonderregeln, Regionen, halbe Tage, Liste bei der Registrierung */
async function testFeiertageCH(s) {
  const { page, fehler } = await s.seite({ zeit: "2026-12-23T09:00:00+01:00", local: { "wr2:name": "Hans Muster" } });
  await warte(page, 2000);
  const r = await page.evaluate(() => {
    const L = (y, kt) => window.feierList(y, kt).map((f) => f[0] + (f[2] ? "h" : ""));
    const hat = (y, kt, md) => L(y, kt).includes(md);
    const anz = {};
    Object.keys(window.KANTONE).forEach((k) => (anz[k] = L(2027, k).length));
    localStorage.setItem("wr2:kt", "SO");
    const so = {
      feier: window.feierDay(new Date(2026, 4, 1), 100),
      knopf: window.ftName(new Date(2026, 4, 1)),
      std: window.fchStd(new Date(2026, 4, 1), ["05-01", "Tag der Arbeit", "h"])
    };
    localStorage.setItem("wr2:kt", "AG");
    const agOhne = L(2027, "AG").length;
    localStorage.setItem("wr2:rg", "baden");
    const agBaden = { fronl: window.feiertag(new Date(2027, 4, 27)), n: L(2027, "AG").length };
    localStorage.setItem("wr2:rg", "gibtsnicht");
    const agFalsch = L(2027, "AG").length;
    const reg = document.getElementById("regKt");
    return {
      anz,
      zahl: Object.keys(window.KANTONE).length,
      fahrt26: hat(2026, "GL", "04-09"),
      fahrt27: hat(2027, "GL", "04-01"),
      jeune: hat(2026, "GE", "09-10"),
      bettmo: hat(2026, "VD", "09-21"),
      ne23: hat(2023, "NE", "01-02"),
      ne27: hat(2027, "NE", "01-02"),
      ai26: hat(2026, "AI", "12-26") /* Samstag: nicht drei Ruhetage */,
      ai29: hat(2029, "AI", "12-26") /* Mittwoch */,
      ar29: hat(2029, "AR", "12-26"),
      ar34: hat(2034, "AR", "12-26") /* Weihnachten Montag */,
      zh: JSON.stringify(L(2027, "ZH")),
      so,
      agOhne,
      agBaden,
      agFalsch,
      reg: { n: reg.options.length, wert: reg.value }
    };
  });
  pruefe(r.zahl === 26, "26 Kantone: " + r.zahl);
  const fehlt = Object.keys(r.anz).filter((k) => r.anz[k] < 5 || r.anz[k] > 10);
  pruefe(!fehlt.length, "Anzahl Feiertage 2027 pro Kanton unplausibel: " + JSON.stringify(r.anz));
  pruefe(r.fahrt26 && r.fahrt27, "Näfelser Fahrt 9.4.2026 / 1.4.2027: " + r.fahrt26 + " / " + r.fahrt27);
  pruefe(r.jeune && r.bettmo, "Genfer Bettag 10.9.2026, Bettagsmontag 21.9.2026: " + r.jeune + " / " + r.bettmo);
  pruefe(r.ne23 && !r.ne27, "Neuenburg 2.1. nur am Montag: " + r.ne23 + " / " + r.ne27);
  pruefe(!r.ai26 && r.ai29 && r.ar29 && !r.ar34, "Stephanstag Appenzell: " + JSON.stringify(r));
  const zh = '["01-01","03-26","03-29","05-01","05-06","05-17","08-01","12-25","12-26"]';
  pruefe(r.zh === zh, "Zürich 2027 unverändert: " + r.zh);
  pruefe(
    r.so.feier === 240 && r.so.knopf === "" && r.so.std === "4.00",
    "Solothurn 1. Mai halb: " + JSON.stringify(r.so)
  );
  pruefe(r.agOhne === 5 && r.agBaden.n === 9 && r.agBaden.fronl === "Fronleichnam", "Aargau: " + JSON.stringify(r));
  pruefe(r.agFalsch === 5, "Unbekannte Region: nur die überall gültigen Tage: " + r.agFalsch);
  pruefe(r.reg.n === 26 && r.reg.wert === "ZH", "Registrierung: " + JSON.stringify(r.reg));
  pruefe(fehler.length === 0, "Programmfehler: " + fehler.join(" | "));
}

/* Region und Tagessoll der Firma (19, 20, SQL 14) */
function rpcFirma(rolle, firma) {
  return `window.__rpc = new Proxy({ my_member: [{ firma: "${firma || "f1"}", rolle: "${rolle}" }],
    ist_betreiber: false, abo_status: null, st_cfg_get: 60, firma_kanton: "AG", firma_region: "baden",
    firma_tagessoll_liste: [{ ab: "2027-01-01", minuten: 510 }],
    firma_kanton_set: function (a) { return a.p_kanton; },
    firma_region_set: function (a) { return a.p_region || null; },
    firma_tagessoll_set: function () { return null; } },
    { get: function (t, k) { return k in t ? t[k] : []; }, has: function () { return true; } });`;
}
async function testFirmaTagessoll(s) {
  for (const rolle of ["admin", "buero", "mitarbeiter"]) {
    const { page } = await s.seite({ rpcText: rpcFirma(rolle), zeit: "2026-12-23T09:00:00+01:00" });
    await warte(page, 2500);
    const r = await page.evaluate(() => {
      window.openFeiertage(2027);
      const rs = document.querySelector('select[aria-label="Region"]');
      const zeile = [...document.querySelectorAll("#feier .srow")][0];
      return {
        fronl: window.feiertag(new Date(2027, 4, 27)),
        alt: window.tagSollAm(new Date(2026, 11, 28)),
        neu: window.sollDay(new Date(2027, 0, 4), 100),
        halb: window.feierDay(new Date(2027, 0, 1), 50),
        region: rs ? rs.value + (rs.disabled ? " gesperrt" : "") : "",
        feld: !!document.querySelector('#feier input[aria-label="Neues Tagessoll in Std.Min"]'),
        std: zeile ? zeile.querySelector(".h").textContent : "",
        text: document.querySelector("#feier .tsfeld p").textContent,
        lesen: ["8.30", "8,30", "8.3", "13", "8.75", "", "0.30"].map((t) => String(window.tsLesen(t)))
      };
    });
    pruefe(r.fronl === "Fronleichnam" && r.region.startsWith("baden"), rolle + ": Region Baden: " + JSON.stringify(r));
    pruefe(r.region.endsWith("gesperrt") === (rolle !== "admin"), rolle + ": Region nur Admin: " + r.region);
    pruefe(r.alt === 480 && r.neu === 510 && r.halb === 255, rolle + ": Tagessoll ab 1.1.2027: " + JSON.stringify(r));
    pruefe(r.std === "8.30" && /8\.00 Std/.test(r.text), rolle + ": Anzeige: " + r.std + " / " + r.text);
    pruefe(/Geplant: ab 01\.01\.2027: 8\.30/.test(r.text), rolle + ": geplante Änderung: " + r.text);
    pruefe(r.feld === (rolle !== "mitarbeiter"), rolle + ": Eingabe nur Admin und Büro: " + r.feld);
    pruefe(r.lesen.join() === "510,510,510,NaN,NaN,null,NaN", "Std.Min lesen: " + r.lesen.join());
    if (rolle === "mitarbeiter") continue;
    const r2 = await page.evaluate(async () => {
      document.querySelector('#feier input[aria-label="Neues Tagessoll in Std.Min"]').value = "8.15";
      document.querySelector('#feier select[aria-label="Gilt ab"]').value = "2027-02-01";
      [...document.querySelectorAll("#feier .tsrow button")][0].click();
      await new Promise((ok) => setTimeout(ok, 400));
      const set = window.__calls.filter((c) => c[0] === "firma_tagessoll_set").map((c) => c[1]);
      const ohne = window.__calls.filter((c) => c[0] === "firma_region_set").length;
      let kt = null;
      if (window.isAdmin()) {
        const sel = document.querySelector('select[aria-label="Kanton"]');
        sel.value = "ZH";
        sel.dispatchEvent(new Event("change"));
        await new Promise((ok) => setTimeout(ok, 400));
        kt = window.__calls.filter((c) => c[0] === "firma_region_set").map((c) => c[1]);
      }
      return { set, ohne, kt, monate: document.querySelector('#feier select[aria-label="Gilt ab"]').options.length };
    });
    pruefe(
      r2.set.length === 1 && r2.set[0].p_ab === "2027-02-01" && r2.set[0].p_min === 495,
      "Speichern: " + JSON.stringify(r2)
    );
    pruefe(r2.ohne === 0, "Region nicht ungefragt geändert: " + r2.ohne);
    if (rolle === "admin")
      pruefe(JSON.stringify(r2.kt) === '[{"p_region":""}]', "Kantonswechsel löscht Region: " + JSON.stringify(r2.kt));
  }
}

/* Statuszeile (21_statuszeile.js): Admin ohne Baustellen, 390 px breit, nichts läuft über den Rand */
async function testStatuszeile(s) {
  const rpcText = rpcFirma("admin", "Theo Fischer Malergeschäft GmbH");
  const { page } = await s.seite({ rpcText, zeit: "2026-12-23T09:00:00+01:00" });
  await page.setViewportSize({ width: 390, height: 900 });
  await warte(page, 2500);
  const r = await page.evaluate(() => {
    const b = document.getElementById("sitesInfo"),
      t = document.createRange();
    t.selectNodeContents(b);
    return {
      z1: (b.querySelector(".sz1") || {}).textContent || "",
      z2: (b.querySelector(".sz2") || {}).textContent || "",
      ueber: Math.round(t.getBoundingClientRect().right - b.getBoundingClientRect().right),
      seite: document.documentElement.scrollWidth - document.documentElement.clientWidth
    };
  });
  pruefe(
    r.z1 === "Firma Theo Fischer Malergeschäft GmbH · Administrator" && /Noch keine Baustellen/.test(r.z2),
    "Zeilen: " + JSON.stringify(r)
  );
  pruefe(r.ueber <= 0 && r.seite <= 0, "Läuft über den Rand: " + JSON.stringify(r));
}

/* Jahres-PDF: negative Werte mit Minus (Ferien Vorjahr, Ferien-Korrektur) */
async function testJahrPdfMinus(s) {
  const e = { nr: "26-001", obj: "Test", obj2: "", von: "7.00", bis: "16.00", pause: "60" };
  const { page } = await s.seite({
    zeit: "2026-12-16T10:00:00+01:00",
    local: {
      "wr2:name": "Hans Muster",
      "wr2:w:2026-03-02": JSON.stringify({ days: { d0: [e] }, sp: {}, sig: null, name: "Hans Muster" }),
      "wr2:mon:2026-03": JSON.stringify({ k3: "-5.30" }),
      "wr2:jahr:2026": JSON.stringify({ fv: "-2.15" })
    },
    rpc: { my_member: [{ firma: "f1", rolle: "mitarbeiter" }] }
  });
  await warte(page, 2500);
  const r = await page.evaluate(() => {
    const texte = [];
    const alt = window.jspdf.jsPDF;
    window.jspdf.jsPDF = function () {
      const d = alt.apply(this, arguments);
      return new Proxy(d, {
        get: (t, k) =>
          k === "text"
            ? function (s) {
                texte.push(String(s));
                return t.text.apply(t, arguments);
              }
            : t[k]
      });
    };
    const R = window.jahrCalc(2026);
    window.buildJahrPdf(R, "Hans Muster", "Bader");
    return { texte, fv: R.fv, k3: R.yr.k3, total: window.hmS(R.fv + R.fg) };
  });
  pruefe(r.k3 === -330 && r.fv === -135, "Werte: " + JSON.stringify({ k3: r.k3, fv: r.fv }));
  pruefe(
    r.texte.includes("-5.30") && r.texte.includes("-2.15"),
    "Minus im PDF: " + r.texte.filter((t) => /^-/.test(t))
  );
  pruefe(r.texte.includes(r.total), "Ferienguthaben total " + r.total + " im PDF");
  const kaputt = r.texte.filter((t) => /\d-\d/.test(t)); /* früher z. B. «-3.0-15» statt «-2.15» */
  pruefe(!kaputt.length, "Falsch geschriebene Minuswerte im PDF: " + kaputt.join(", "));
}
