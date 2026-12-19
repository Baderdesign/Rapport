/* Wochenrapport: Browser-Tests der wichtigsten Abläufe.
 * Start im Projektordner:  npm install  →  npx playwright install chromium  →  npm test
 * Jeder Test öffnet die App in einem frischen Browser mit Attrappen (siehe helfer.js). */
"use strict";
/* global isOwner, expLoad, PDFJS_URL, PDFJS_WORKER */ /* App-Namen, die in page.evaluate im Browser verwendet werden */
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
        await expLoad("lib/jszip-3.10.1/jszip.min.js", () => window.JSZip);
        await expLoad(PDFJS_URL, () => window.pdfjsLib);
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER;
        const d = new window.jspdf.jsPDF();
        d.text("Test", 10, 10);
        const pdf = await window.pdfjsLib.getDocument({ data: d.output("arraybuffer"), isEvalSupported: false })
          .promise;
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
  for (const [name, fn] of TESTS.filter(([n]) => !filter || n.includes(filter))) {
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
