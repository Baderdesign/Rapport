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
| Kanton pro Firma | Kanton aus der Datenbank (`firma_kanton`); nur der Admin ändert ihn; ohne SQL gilt die Wahl auf dem Gerät |
| Farbprodukte wählen | Produkt füllt Ergiebigkeit und Gebinde, Ergebnis 26,7 Liter; eigene Werte kommen zurück; Textsuche im Merkblatt |
| Farbprodukt anlegen | Admin wählt `merkblatt_test.pdf`, das echte pdf.js liest die Werte, Upload und Speichern mit allen Feldern |
| Laufende Baustelle | Übertrag im Abschluss, in der Auswertung, im Baustellenrapport und bei Soll/Ist |
| Seiten laden | Station, Stempeln und Kalkulatoren laden ohne JavaScript-Fehler |
| Bibliotheken | Bibliotheken und Schriften kommen aus dem eigenen Projekt; das echte jsPDF erzeugt ein PDF, pdf.js liest es |

## Vergleichstest (bei Umbauten)

Prüft, dass sich nach einem Umbau kein Fenster anders verhält als vorher. `vergleich_aufnahme.js` öffnet jedes
Fenster mit festen Testdaten in vier Rollen (Admin, Mitarbeiter, Temporär, Badge-Link), bedient jedes Element
(Knöpfe, Links, Eingabefelder, Auswahllisten, Datei-Auswahl) einzeln und der Reihe nach und zeichnet auf:
sichtbarer Inhalt, Datenbank-Aufrufe, PDF-Befehle, ZIP-Inhalte, Downloads, Meldungen und Seitenfehler.

```
node tests/vergleich_aufnahme.js <Ordner der alten Version> vorher.jsonl
node tests/vergleich_aufnahme.js . nachher.jsonl
node tests/vergleich.js vorher.jsonl nachher.jsonl
```

- Dauer: rund 10 Minuten pro Aufnahme. Nur einzelne Fenster: dritter Parameter, z. B. `openRegie`;
  nur einzelne Rollen: `ROLLEN=admin,badge`.
- Ergebnis «GLEICH» heisst: gleich wie vorher, nicht «richtig». Fehler, die schon vorher da waren,
  bleiben unbemerkt.
- Die Aufnahme führt rund zwei Drittel des Codes aus; was nur mit echten Daten oder Netz erreichbar ist,
  wird nicht berührt.
- Unter hoher Last kann ein Schritt mit langsamer Bildverarbeitung (z. B. QR-Code speichern) einen Schritt
  später erscheinen. Dann dieses Fenster allein wiederholen (dritter Parameter).

## Grenzen

- Die Datenbank-Funktionen (SQL) werden hier nicht geprüft, nur die App.
- Die PDFs werden nicht inhaltlich geprüft (jsPDF ist eine Attrappe), nur ob und welche PDFs entstehen.
- `station.html` und `stempel.html` werden nur auf fehlerfreies Laden geprüft.
- Neue Tests: in `run.js` einen Eintrag in `TESTS` ergänzen.
