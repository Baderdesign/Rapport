/* Wochenrapport: Browser-Tests der wichtigsten Abläufe.
 * Start im Ordner tests:  npm install  →  npx playwright install chromium  →  npm test
 * Jeder Test öffnet die App in einem frischen Browser mit Attrappen (siehe helfer.js). */
"use strict";
const { chromium } = require("playwright");
const { startServer, neueSeite, pruefe, warte } = require("./helfer");

const PORT = 8765;

/* Antworten für Rapport senden / Rapport-Eingang (als Skript-Text, weil Funktionen dabei sind) */
function rpcSenden(fall) {
  const rolle = fall === "buero" ? "admin" : "mitarbeiter";
  const belege = fall === "ohneSql"
    ? "{ error: { message: 'Could not find the function public.rapport_belege_liste in the schema cache' } }"
    : (fall === "buero" ? "[{ id: 11, path2: 'P/hans_b.pdf' }]" : "{ error: { message: 'Keine Berechtigung' } }");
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
    window.spBelegeDoc = mit ? function () { return new window.jspdf.jsPDF(); } : function () { return null; };
    window.spReady = function () { return true; };
    window.spBelegePdf = function () { window.__kombiniert = true; };
    window.weekWarnings = function () { return []; };
    const b = document.getElementById("pdfOffice"); b.hidden = false; b.disabled = false;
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
  ["Rapport senden: Wochenrapport und Spesenbelege als zwei PDFs", async (s) => {
    const { page } = await s.seite({ rpcText: rpcSenden("mitarbeiter"), zeit: "2026-12-09T10:00:00+01:00" });
    const r = await rapportSenden(page, true);
    pruefe(JSON.stringify(r.calls) === JSON.stringify(["upload", "upload", "rapport_senden", "rapport_beleg_setzen"]), "Aufrufe: " + r.calls);
    pruefe(!r.kombiniert, "Belege dürfen nicht im Wochenrapport-PDF sein");
    pruefe(/Spesenbelege ans Büro gesendet/.test(r.status), "Meldung: " + r.status);
  }],
  ["Rapport senden ohne Zusatz-SQL: alles in einem PDF wie früher", async (s) => {
    const { page } = await s.seite({ rpcText: rpcSenden("ohneSql"), zeit: "2026-12-09T10:00:00+01:00" });
    const r = await rapportSenden(page, true);
    pruefe(JSON.stringify(r.calls) === JSON.stringify(["upload", "rapport_senden"]), "Aufrufe: " + r.calls);
    pruefe(r.kombiniert, "Belege müssen im Wochenrapport-PDF sein");
  }],
  ["Rapport senden ohne Belegfotos: nur ein PDF", async (s) => {
    const { page } = await s.seite({ rpcText: rpcSenden("mitarbeiter"), zeit: "2026-12-09T10:00:00+01:00" });
    const r = await rapportSenden(page, false);
    pruefe(JSON.stringify(r.calls) === JSON.stringify(["upload", "rapport_senden"]), "Aufrufe: " + r.calls);
  }],
  ["Rapport-Eingang: Knopf Spesenbelege und Ordner im ZIP", async (s) => {
    const { page } = await s.seite({ rpcText: rpcSenden("buero"), zeit: "2026-12-09T10:00:00+01:00" });
    await warte(page, 2000); /* Anmeldung und Rolle laden */
    await page.evaluate(() => window.openEingang());
    await warte(page, 1500);
    const knoepfe = await page.evaluate(() => [...document.querySelectorAll("#eingang button")].map((x) => x.textContent));
    pruefe(knoepfe.includes("Spesenbelege ansehen (PDF)"), "Knopf fehlt: " + knoepfe);
    await page.evaluate(() => [...document.querySelectorAll("#eingang button")].find((x) => /ZIP herunterladen/.test(x.textContent)).click());
    await warte(page, 3000);
    const zip = await page.evaluate(() => window.__zf.map((x) => x[0]));
    pruefe(zip.some((n) => /^Spesenbelege\/Spesenbelege_2026-KW50_Hans_Muster/.test(n)), "Spesenbelege fehlen im ZIP: " + zip);
  }],
  ["Zeiterfassung: Stempelzeit erscheint im Wochenrapport", async (s) => {
    const { page } = await s.seite({
      zeit: "2026-12-09T07:40:00+01:00",
      rpc: { abo_status: null, my_member: [{ firma: "Theo Fischer", rolle: "admin" }], firma_wochen: [], members_list: [], konten_list: [],
        st_mein_woche: [{ tag: "2026-12-09", nr: "26257", obj: "Lupfig Altbau", ein: "2026-12-09T05:19:51+00:00", pausen: [], aus: null, pause_man: null, pause_def: 60, segs: null }] }
    });
    await warte(page, 4000);
    const box = await page.evaluate(() => [...document.querySelectorAll(".stbox")].map((e) => e.innerText).join(" "));
    pruefe(/In den Tag übernehmen/.test(box) && /Lupfig Altbau/.test(box), "Box fehlt: " + box);
  }],
  ["Badge-Link: Tag ohne Stempel selbst eintragen", async (s) => {
    const { page } = await s.seite({
      zeit: "2026-12-16T18:00:00+01:00", pfad: "index.html#w=0123456789abcdef0123456789abcdef",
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
    const call = await page.evaluate(() => window.__calls.filter((c) => c[0] === "st_selbst_setzen").map((c) => c[1])[0]);
    pruefe(call && call.p_tag === "2026-12-15" && call.p_nr === "300" && call.p_pause === 30, "Aufruf: " + JSON.stringify(call));
  }],
  ["Farbverbrauch-Rechner: Spritzen 600 m², 2 Anstriche, 95 g", async (s) => {
    const { page } = await s.seite({ zeit: "2026-12-09T10:00:00+01:00", rpc: { my_member: [{ firma: "f1", rolle: "admin" }] } });
    await warte(page, 1500);
    await page.evaluate(() => window.openFV());
    await page.fill('#fv input[aria-label="Fläche in m²"]', "600");
    await page.evaluate(() => [...document.querySelectorAll("#fv .chip")].find((b) => b.textContent === "Spritzen").click());
    await warte(page, 200);
    const t = await page.$eval("#fv", (e) => e.innerText);
    pruefe(/125[.,]4 kg/.test(t), "Ergebnis fehlt: " + t.slice(0, 300));
  }],
  ["Kalkulatoren: Seiten laden aus eigenen Dateien, Fehler wird gemeldet", async (s) => {
    const { page } = await s.seite({ rpc: { my_member: [{ firma: "f1", rolle: "admin" }] } });
    await warte(page, 1500);
    for (const [f, titel] of [["openKK", "Maler-Kalkulator"], ["openNC", "Novacolor Kalkulator"], ["openNF", "Naturofloor Kalkulator"]]) {
      await page.evaluate((f) => window[f](), f);
      await warte(page, 1200);
      const t = await page.evaluate(() => { const fr = document.querySelector("#kk iframe"); return fr && fr.contentDocument && fr.contentDocument.title; });
      pruefe(t === titel, f + ": Titel " + t);
      await page.evaluate(() => window.closeKK());
    }
    await page.route("**/kalk_maler.html", (r) => r.fulfill({ status: 404, body: "" }));
    await page.evaluate(() => { KALK_CACHE = {}; window.openKK(); });
    await warte(page, 1200);
    const txt = await page.evaluate(() => document.body.innerText);
    pruefe(/Kalkulator konnte nicht geladen werden/.test(txt), "Keine Meldung bei fehlender Datei");
  }],
  ["Jahresabschluss: Archiv mit Spesenbelegen, danach abschliessen", async (s) => {
    const { page } = await s.seite(jaOpt(false));
    const r = await jahresabschluss(page);
    pruefe(r.zip.some((n) => /_Spesenbelege\.pdf$/.test(n)), "Spesenbelege fehlen im Archiv: " + r.zip);
    pruefe(r.abschluss.includes("jahresabschluss") && r.abschluss.includes("eingang_abschluss"), "Abschluss lief nicht: " + r.abschluss);
  }],
  ["Jahresabschluss: fehlende Stundenkonten blockieren das Abschliessen", async (s) => {
    const { page } = await s.seite(jaOpt(true));
    const r = await jahresabschluss(page);
    pruefe(r.abschluss.length === 0, "Abschluss darf nicht laufen: " + r.abschluss);
    pruefe(/Archiv ist unvollständig/.test(r.status) && /Stundenkonten/.test(r.status), "Meldung: " + r.status);
  }]
];

function jaOpt(kontenFehler) {
  return {
    zeit: "2026-12-21T10:00:00", local: { "wr2:name": "David Bader" },
    rpc: {
      abo_status: null, my_member: [{ firma: "f1", rolle: "admin" }], firma_wochen: [],
      members_list: [{ email: "hans@x.ch", rolle: "mitarbeiter", name: "Hans" }],
      konten_list: kontenFehler ? { error: { message: "Netzwerkfehler" } } : [], konten_set: null,
      eingang_alt: [
        { id: 11, email: "hans@x.ch", name: "Hans Muster", week: "2026-12-07", version: 1, status: "gesendet", path: "P/hans.pdf", gesendet: "2026-12-08T10:00:00Z" },
        { id: 12, email: "luca@x.ch", name: "Luca Meier", week: "2026-12-07", version: 2, status: "ersetzt", path: "P/luca.pdf", gesendet: "2026-12-08T10:00:00Z" }],
      eingang_abschluss: ["P/hans.pdf", "P/luca.pdf", "P/hans_b.pdf"], rapport_belege_alt: [{ id: 11, path2: "P/hans_b.pdf" }],
      jahresabschluss: { wochen: 0 }, st_admin_chips: [], st_admin_tage: [], st_admin_korr: []
    }
  };
}

async function jahresabschluss(page) {
  await warte(page, 1500);
  await page.evaluate(() => window.openAbschluss());
  await warte(page, 500);
  await page.evaluate(() => [...document.querySelectorAll("#abschl button")].find((b) => /1\. Archiv/.test(b.textContent)).click());
  await warte(page, 4000);
  const zip = await page.evaluate(() => window.__zf.map((x) => x[0]));
  await page.evaluate(() => {
    const i = [...document.querySelectorAll("#abschl input")].find((x) => x.type === "text");
    i.value = "ABSCHLIESSEN"; i.dispatchEvent(new Event("input", { bubbles: true }));
    const b = [...document.querySelectorAll("#abschl button")].find((x) => /abschliessen/i.test(x.textContent) && !/Archiv/.test(x.textContent));
    b.disabled = false; b.click();
  });
  await warte(page, 2500);
  return page.evaluate((zip) => ({
    zip,
    abschluss: window.__calls.map((c) => c[0]).filter((n) => n === "jahresabschluss" || n === "eingang_abschluss"),
    status: [...document.querySelectorAll("#abschl .status")].map((e) => e.textContent).join(" ")
  }), zip);
}

(async () => {
  const srv = await startServer(PORT);
  const browser = await chromium.launch();
  let ok = 0, nok = 0;
  for (const [name, fn] of TESTS) {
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
      ok++; console.log("✓ " + name);
    } catch (e) {
      nok++; console.log("✗ " + name + "\n    " + e.message);
    } finally {
      for (const r of offen) await r.ctx.close();
    }
  }
  await browser.close(); srv.close();
  console.log("\n" + ok + " bestanden, " + nok + " fehlgeschlagen");
  process.exit(nok ? 1 : 0);
})();
