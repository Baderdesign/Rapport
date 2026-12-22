# Wochenrapport (Bader Design)

Web-App (PWA) für Malerbetriebe: Wochenrapporte, Zeiterfassung mit Badge, Regie- und Baustellenrapporte,
Abnahmen, Offerten/Rechnungen, Kalkulatoren, Spesen und Jahresabschluss. Läuft im Browser und als
installierte App, auch ohne Netz (Service Worker). Daten in Supabase (PostgreSQL), mehrere Firmen getrennt.

## Aufbau

- **Kein Build-Schritt.** Klassische Skripte, die `index.html` der Reihe nach lädt (`01_…` bis `23_…`).
  Alle Funktionen liegen im gemeinsamen globalen Bereich; die Reihenfolge der Dateien ist wichtig.
- **Fenster:** jedes Fenster ist eine Funktion `openX()` mit benannten Teilfunktionen und einem Objekt `ctx`
  für den gemeinsamen Zustand; keine Funktion ist länger als 150 Zeilen (siehe `ARCHITEKTUR.md`).
- **Hosting:** GitHub Pages (statische Dateien). **Backend:** Supabase (Auth, PostgreSQL mit RLS,
  privater Storage-Bucket `firmendateien`). Die Rechteprüfung passiert in der Datenbank
  (Funktionen mit `SECURITY DEFINER`, Firma über `my_member()`), nicht in der App.
- **Bibliotheken** (lokal in `lib/`, im Service Worker zwischengespeichert): supabase-js, jsPDF, JSZip, pdf.js.

| Datei | Inhalt (wichtigste Einstiege) |
|---|---|
| `index.html` | Hauptseite, lädt die Teile 01–17 |
| `01_grundlagen.js` | Grundfunktionen, Tages-Typen, Gerätespeicher (`lsGet`, `lsSet`, `lsJson`, `lsDel`), `logFehler`, `rpcFehlt` |
| `02_baustellen_konto.js` | Anmeldung, Konto, Baustellen laden (`pullSites`), Abo-Status |
| `03_darstellung_pdf.js` | Wochenrapport-Ansicht, Wochenrapport-PDF (`buildPdf`), Badge-Link mit Selbst-Eintrag |
| `04_rapport_eingang.js` | Rapport-Eingang Büro (`openEingang`), Versand ans Büro, Export Buchhaltung |
| `05_verwaltung.js` | Mitarbeiter (`openMembers`), Temporäre (`openTemp`), Baustellen (`openSites`) |
| `06_zeiterfassung_offerte.js` | Zeiterfassung Büro (`openStempel`), Offerten (`openOfferte`) |
| `07_export_kunden.js` | Auswertung/Export (`openBilanz`), Kunden (`openKunden`), Wochenstatus (`openWstat`) |
| `08_rapporte_regie.js` | Baustellenrapport (`openRapport`), Regie-/Abnahme-PDFs, Mängel, Farben |
| `09_speicher_menue.js` | Regie (`openRegie`), Abnahme (`openAbnahme`), Speicher (`openSpeicher`) |
| `10_stunden.js` | Stundenübersicht/Lohn (`openGleit`), Pensum, Feiertage, Jahresabschluss (`openAbschluss`), Datenschutz |
| `11_dateien_speicher.js` | Dateien, Fotos, Offline-Warteschlange, Spesen, Farbverbrauch-Rechner (`openFV`), Ausmass |
| `12_kalkulatoren.js` | Kalkulatoren (`openKK`, `openNC`, `openNF` laden `kalk_*.html`), Abos, Betreiber-Zugriffe |
| `13_regie_sicherung.js` | Menü (`openMenu`), Monats-/Jahresübersicht, Betreiber-Rolle (`isOwner`, `betreiberLaden`) |
| `14_start.js` | App-Start, Service-Worker-Registrierung, Startbild |
| `15_uebertrag.js` | Laufende Baustellen: Übertrag der Stunden ins neue Jahr (Jahresabschluss, Auswertung, Rapport, Soll/Ist) |
| `16_abschluss_frist.js` | Jahresabschluss in zwei Schritten: Start mit Nachfrist, Hinweis für alle, Fertigstellen danach |
| `17_farbprodukte.js` | Eigene Farbprodukte der Firma im Farbverbrauch-Rechner (`fpRechner`), Verwaltung mit Merkblatt-PDF (`openFarbprodukte`) |
| `18_feiertag_knopf.js` | Knopf «Feiertag» im Wochenrapport an gesetzlichen Feiertagen (Montag bis Freitag) |
| `19_feiertage_ch.js` | Feiertage aller 26 Kantone mit Regionen (SECO-Liste), Wahl der Region im Fenster «Feiertage» |
| `20_tagessoll.js` | Tagessoll der Firma, von Admin und Büro festgelegt, gültig ab einem Monat |
| `21_statuszeile.js` | Statuszeile unter dem Kopf in zwei Zeilen (Firma und Rolle, Hinweis) |
| `22_kalk_gemeinsam.js` | Setzt `kalk_farbe.css` und `kalk_farbe.js` beim Öffnen in die Rechner-Seite ein (auch ohne Netz) |
| `23_pdfjs.js` | Lädt pdf.js 6 (Modul) und öffnet PDFs: Offerte einfügen (Seiten als Bild), Merkblatt lesen (Farbprodukte) |
| `station.html` | Badge-Station (Stempeln mit Chip, auch offline) |
| `stempel.html` | Stempeln per Handy |
| `kalk_*.html` | Kalkulator-Seiten, laufen im iframe, Kommunikation per `postMessage` |
| `kalk_farbe.css`, `kalk_farbe.js` | Gemeinsames Aussehen und Programm der Rechner Novacolor und Naturofloor |
| `sw.js` | Service Worker: Offline-Cache. `CACHE` bei jeder Änderung erhöhen. |
| `tests/` | Browser-Tests (Playwright), siehe `tests/README.md` |
| `lib/` | Fremdbibliotheken und Schriften, lokal ausgeliefert (keine fremden Server), siehe `LIZENZEN-DRITTE.md` |

Die Dateinamen beschreiben den ursprünglichen Schwerpunkt; einige Dateien enthalten inzwischen mehr (siehe Tabelle).

## Datenbank

Die SQL-Dateien liegen nicht in diesem Repository. Welche installiert sind, steht in der Tabelle
`public.sql_versionen` (jede SQL-Datei trägt sich beim Ausführen ein). Der Betreiber der App
(firmenübergreifender Zugriff) steht an einer Stelle: Tabelle `public.betreiber`, gelesen über `betreiber_email()`.

Zugriff nur über Funktionen (`SECURITY DEFINER`, fester `search_path`); direkte Tabellenrechte haben angemeldete
Nutzer nur auf `sites` (lesen, eigene Firma) und `weeks` (eigene Wochen). Alle Tabellen haben RLS eingeschaltet.

## Entwicklung

```
npm install                    # Werkzeuge (nur für Entwickler, die App braucht keinen Build)
npx playwright install chromium
npm run check                  # Formatierung (Prettier) + ESLint + Browser-Tests
npm run format                 # Formatierung anwenden
```

- **Formatierung:** Prettier (`.prettierrc.json`, max. 120 Zeichen; lange Texte werden mit `+` geteilt).
- **Statische Prüfung:** ESLint (`eslint.config.js`). Namen, die über mehrere Teile geteilt werden,
  sammelt die Konfiguration automatisch, damit `no-undef` echte Tippfehler findet.
- **Fehlerbehandlung:** Abgefangene Fehler werden nicht verschluckt: `logFehler(ort, fehler)` schreibt in die
  Konsole; wo ein Ergebnis unvollständig wäre, sieht der Nutzer eine Meldung.
- **Gerätespeicher:** nur über `lsGet`, `lsSet`, `lsJson` und `lsDel` (01_grundlagen.js). Sie fangen gesperrten
  Speicher (privater Modus) ab; der Badge-Link schreibt nichts auf das Gerät.
- **Variablen:** innerhalb von Funktionen `const`/`let`. Oberste Deklarationen bleiben bewusst `var`,
  weil die Teile als klassische Skripte einen gemeinsamen globalen Bereich teilen (siehe `ARCHITEKTUR.md`).
- **Tests:** `tests/` (Playwright mit Attrappen für Supabase und jsPDF), siehe `tests/README.md`.
- **Vergleichstest bei Umbauten:** `tests/vergleich_aufnahme.js` und `tests/vergleich.js` prüfen, dass sich
  nach einem Umbau kein Fenster anders verhält als vorher (siehe `tests/README.md`).
- **Service Worker:** Bei jeder Änderung `CACHE` in `sw.js` erhöhen; neue Dateien in `MUST` eintragen.
