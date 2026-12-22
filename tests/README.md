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
| Feiertag-Knopf | nur am Feiertag (Montag bis Freitag), markiert den Tag ohne Stunden, Jahreskonto unverändert |
| Feiertage aller Kantone | Näfelser Fahrt, Genfer Bettag, Bettagsmontag, Neuenburg nur Montag, Stephanstag Appenzell, Solothurn 1. Mai halb, Aargau mit Bezirk |
| Region und Tagessoll | Region und Tagessoll aus der Datenbank; Region nur Admin, Tagessoll Admin und Büro; Kantonswechsel löscht die Region |
| Statuszeile | Firma «Theo Fischer Malergeschäft GmbH» ohne Baustellen: zwei Zeilen, nichts läuft bei 390 px über den Rand |
| Jahres-PDF | negative Ferienwerte mit Minus (früher z. B. «-3.0-15» statt «-2.15») |

Zusatztests in `zusatz.js` (aus der Prüfung vom 19.12.2026):

| Test | Ablauf |
|---|---|
| Anmelden, Registrieren, temporärer Zugang | zu kurzes und falsches Passwort; neue Firma mit Kanton; Firmen-Code «abc 123» wird ABC-123; falsche und richtige PIN |
| Station | Baustelle wählen, Chip, Einstempeln, Pause, Feierabend, unbekannter und gesperrter Chip, ohne Netz in der Warteschlange |
| Jahreswechsel KW 53 | Woche 28.12.2026–01.01.2027, Jahreskonto über den Jahreswechsel, Dienstag-Erinnerung KW 52/53, Hinweis Neujahr |
| Rechenregeln | gegen `referenz.json`: Kalenderwochen 2000–2040, Ostern 1900–2100, Std.Min, Zeiteingabe, Feiertage 2027 aller Kantone und Regionen, Soll Zürich |
| Abnahme-PDF | mit dem echten jsPDF: gültiges PDF mit Mängeln, Frist und Sonderzeichen |
| Excel | mit der echten JSZip: Datei lesbar, 4 Blätter, Zahlen als Zahlen, Sonderzeichen |
| Handy 390 px | jedes Fenster (Admin, Mitarbeiter) und 5 Seiten: nichts breiter als der Bildschirm |
| Hell/Dunkel in den Rechnern | App auf «Dunkel» bzw. «Hell»: Maler, Novacolor und Naturofloor übernehmen die Einstellung |
| Kontrast | Hinweis auf der Anmeldung, «Stand» in Rechtliches, «Einstellungen und Test» auf der Station: mindestens 4,5 |

`referenz.json` stammt nicht aus der App: Kalenderwochen und Ostern aus Python (`datetime`, `dateutil`), Feiertage
für ZH, ZG und OW aus der Python-Bibliothek `holidays`, für die übrigen Kantone aus der SECO-Liste (Stand 12.12.2024).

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
- Die meisten PDFs werden nicht inhaltlich geprüft (jsPDF ist eine Attrappe), nur ob und welche PDFs entstehen.
  Ausnahmen: Abnahme-PDF (echtes jsPDF) und die Minuswerte im Jahres-PDF.
- `stempel.html` wird nur auf fehlerfreies Laden geprüft; der NFC-Leser der Station nicht (Chip von Hand).
- Neue Tests: in `run.js` einen Eintrag in `TESTS` ergänzen oder in `zusatz.js` in die Liste am Schluss.
