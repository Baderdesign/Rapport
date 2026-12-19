# Tests Wochenrapport

Diese Tests öffnen die App in einem echten Browser (Chromium) und spielen die wichtigsten Abläufe durch.
Supabase, jsPDF und das Internet werden durch Attrappen ersetzt (`helfer.js`). Es braucht kein Konto,
keine Datenbank und kein Netz.

## Ausführen (im Projektordner, Node.js 18 oder neuer)

```
npm install
npx playwright install chromium
npm test              # nur die Browser-Tests
npm run check         # Formatierung + ESLint + Tests
```

Einzelne Tests: `TEST_FILTER=Feiertag npm test` (Teil des Namens).

## Was geprüft wird

| Test | Ablauf |
|---|---|
| Rapport senden (3 Fälle) | Wochenrapport und Spesenbelege als zwei PDFs; ohne Zusatz-SQL alles in einem PDF; ohne Belegfotos nur ein PDF |
| Rapport-Eingang | Knopf «Spesenbelege ansehen» und Ordner «Spesenbelege» im ZIP |
| Zeiterfassung | Stempelzeit erscheint im Wochenrapport mit «In den Tag übernehmen» |
| Badge-Link | gestempelte Tage gesperrt, Zukunft ohne Feld, Tag ohne Stempel selbst eintragen |
| Farbverbrauch-Rechner | Spritzen: 600 m², 2 Anstriche, 95 g/m², 10 % Reserve = 125,4 kg |
| Kalkulatoren | Seiten laden aus `kalk_*.html`; fehlt eine Datei, erscheint eine Meldung |
| Feiertag | am Vortag erscheint der Hinweis mit Feiertagsbild |
| Betreiber | die Rolle kommt aus der Datenbank (`ist_betreiber`) |
| Jahresabschluss (2 Fälle) | Archiv mit Spesenbelegen und Abschluss; fehlende Stundenkonten blockieren den Abschluss |
| Abschluss starten | nichts wird gelöscht; gewählte Nachfrist und laufende Baustellen gehen an die Datenbank |
| Nachfrist | Hinweis für alle; Admin ändert Nachfrist und laufende Baustellen; Abschliessen nicht sichtbar |
| Nach der Nachfrist | Erinnerung zum Fertigstellen nur für den Admin |
| Laufende Baustelle | Übertrag im Abschluss, in der Auswertung, im Baustellenrapport und bei Soll/Ist |

## Grenzen

- Die Datenbank-Funktionen (SQL) werden hier nicht geprüft, nur die App.
- Die PDFs werden nicht inhaltlich geprüft (jsPDF ist eine Attrappe), nur ob und welche PDFs entstehen.
- `station.html` und `stempel.html` werden nur auf fehlerfreies Laden geprüft.
- Neue Tests: in `run.js` einen Eintrag in `TESTS` ergänzen.
