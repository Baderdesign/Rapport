# Tests Wochenrapport

Diese Tests öffnen die App in einem echten Browser (Chromium) und spielen die wichtigsten Abläufe durch.
Supabase, jsPDF und das Internet werden durch Attrappen ersetzt (`helfer.js`). Es braucht kein Konto,
keine Datenbank und kein Netz.

## Ausführen (Computer mit Node.js 18 oder neuer)

```
cd tests
npm install
npx playwright install chromium
npm test
```

Ergebnis: pro Test eine Zeile mit ✓ oder ✗, am Ende die Summe. Bei einem Fehler endet der Lauf mit Code 1.

## Was geprüft wird

| Test | Ablauf |
|---|---|
| Rapport senden (3 Fälle) | Wochenrapport und Spesenbelege als zwei PDFs; ohne Zusatz-SQL alles in einem PDF; ohne Belegfotos nur ein PDF |
| Rapport-Eingang | Knopf «Spesenbelege ansehen» und Ordner «Spesenbelege» im ZIP |
| Zeiterfassung | Stempelzeit erscheint im Wochenrapport mit «In den Tag übernehmen» |
| Badge-Link | gestempelte Tage gesperrt, Zukunft ohne Feld, Tag ohne Stempel selbst eintragen |
| Farbverbrauch-Rechner | Spritzen: 600 m², 2 Anstriche, 95 g/m², 10 % Reserve = 125,4 kg |
| Kalkulatoren | Seiten laden aus `kalk_*.html`; fehlt eine Datei, erscheint eine Meldung |
| Jahresabschluss (2 Fälle) | Archiv mit Spesenbelegen und Abschluss; fehlende Stundenkonten blockieren den Abschluss |

## Grenzen

- Die Datenbank-Funktionen (SQL) werden hier nicht geprüft, nur die App. Die SQL-Dateien wurden
  separat gegen eine lokale PostgreSQL-Datenbank getestet.
- Die PDFs selbst werden nicht inhaltlich geprüft (jsPDF ist eine Attrappe), nur ob und welche PDFs entstehen.
- Neue Tests: in `run.js` einen Eintrag in `TESTS` ergänzen.
