# Architektur und nächste Schritte

## Heutiger Stand (v373, Dezember 2026)

- 23 klassische Skripte (`01_…` bis `23_…`), von `index.html` in fester Reihenfolge geladen.
  `19_feiertage_ch.js`, `20_tagessoll.js` und `21_statuszeile.js` kommen direkt nach `10_stunden.js`, weil
  `13_regie_sicherung.js` beim Laden schon die Statuszeile und den Wochenrapport zeichnet; `15_…` bis `18_…`,
  `22_…` und `23_…` kommen vor `14_start.js`. Die Skripte teilen sich einen globalen Bereich: Funktionen und
  oberste Variablen einer Datei sind in allen anderen sichtbar. 930 Funktionen liegen so auf oberster Ebene
  (insgesamt 2559 Funktionen, 28 694 Zeilen in den Teilen 01–23).
- Keine Funktion ist länger als 150 Zeilen, keine Zeile länger als 120 Zeichen.
- Zustand der App liegt in globalen Variablen (z. B. `state`, `user`, `sb`).
- Seiten mit eigenem Skript: `station.html`, `stempel.html`, `kalk_*.html` (iframe, `postMessage`).
  Novacolor und Naturofloor teilen Aussehen und Programm (`kalk_farbe.css`, `kalk_farbe.js`); in der Seite steht
  nur noch, was je Rechner anders ist (`KF`: Name, Speicher-Schlüssel, Produkte, Positionen). Die App setzt die
  beiden Dateien beim Öffnen in die Seite ein (`22_kalk_gemeinsam.js`), damit der Rechner auch ohne Netz läuft.
- Rechte werden ausschliesslich in der Datenbank geprüft (RLS, `SECURITY DEFINER`-Funktionen, `my_member()`).
  Die App blendet nur Menüs ein oder aus.

## Aufbau eines Fensters

Jedes Fenster ist eine Funktion `openX()`. Was die Teile des Fensters gemeinsam brauchen (Elemente, Listen,
Zustand des offenen Fensters), liegt in einem Objekt `ctx`, das `openX()` anlegt und an seine Teilfunktionen
weitergibt. Die Teilfunktionen stehen direkt nach `openX()` in derselben Datei und beginnen mit dem Kürzel
des Fensters:

```js
function openM2() {            // Ausmass
  const ctx = {};
  ctx.S = …;                   // Daten des Ausmasses
  ctx.wrap = el("div", {});
  …
  m2Draw(ctx);
}
function m2Draw(ctx) {
  m2Titel(ctx);
  m2Abzuege(ctx);
  m2Farbe(ctx);
  ctx.S.rooms.forEach(function (r, i) {
    return m2Zimmer(ctx, r, i);
  });
  …
}
```

- Formulare innerhalb eines Fensters (z. B. `regieEdit`, `abnahmeEdit`, `stempelDrawEdit`) führen ihre Felder
  zusätzlich in einem Objekt `form`.
- PDF-Funktionen führen das Dokument, die laufende Position und gemeinsame Masse in einem Objekt `pos`
  (z. B. `pos.doc`, `pos.y`).
- Wenige weitere Objekte nach demselben Muster: `pad` (Unterschrift), `fc` (Fotos), `acc` (Summen in
  `rpBuild`), `jc` (Jahresrechnung), `zz` (Jahresarchiv), `ks` (Kalkulator senden), `fm` (Aufgabe bearbeiten),
  `selb` (Selbst-Stempeln).
- Klick- und Eingabe-Abläufe mit mehr als ein paar Zeilen sind eigene, benannte Funktionen
  (z. B. `regieEditSpeichern(ctx, form)`, `abschlussArchiv(ctx, b1)`); jede trägt oben einen kurzen Kommentar.
- Gerätespeicher nur über `lsGet`, `lsSet`, `lsJson` und `lsDel`; Bedienhilfen über `zeigen` (in den
  sichtbaren Bereich holen) und `urlFrei` (Vorschau-Adresse freigeben), alle in `01_grundlagen.js`.
- Neue Teile gleich aufbauen. Keine Funktion über 150 Zeilen.

Der Umbau auf diese Form (Dezember 2026) hat kein Verhalten geändert: Er wurde mit einem Werkzeug auf dem
Syntaxbaum gemacht, das jede Variable an dieselbe Stelle bindet wie vorher, und danach mit dem Vergleichstest
(unten) und allen Browser-Tests geprüft.

## Vergleichstest

`tests/vergleich_aufnahme.js` öffnet jedes Fenster mit festen Testdaten in vier Rollen (Admin, Mitarbeiter,
Temporär, Badge-Link), bedient jedes Element und zeichnet auf, was sichtbar ist und welche Datenbank-Aufrufe,
PDF-Befehle, Downloads und Meldungen entstehen. `tests/vergleich.js` vergleicht zwei Aufnahmen.
Ablauf und Grenzen: siehe `tests/README.md`.

## Bekannte Schwächen

1. **Globaler Bereich:** Abhängigkeiten zwischen den Dateien sind nicht sichtbar; Namenskollisionen möglich.
   ESLint (`no-undef`) und die eindeutigen Kürzel der Teilfunktionen verringern das Risiko.
2. **Grosse Dateien:** `08`, `10`, `11` haben je über 3500 Zeilen und mehrere Themen.
3. **Testabdeckung:** 37 Browser-Tests decken die wichtigsten Abläufe ab (26 in `tests/run.js`, 11 in
   `tests/zusatz.js`: Anmelden, Station, Jahreswechsel, Rechenregeln, Abnahme-PDF, Excel, Handy-Grösse,
   Hell/Dunkel in den Rechnern, Kontrast).
   Regie und Offerte haben noch keinen eigenen Ablauf-Test. Der Vergleichstest führt rund zwei Drittel des
   Codes aus, prüft aber nur «gleich wie vorher», nicht «richtig».
4. **Verschachtelung:** 26 Funktionen haben eine Komplexität über 20 (am höchsten 46: `abZipBaustellen`
   im Jahresarchiv und `oqSync` in der Offline-Warteschlange).
5. **Seiten-Skripte** (`station.html`, `stempel.html`, `kalk_maler.html`): noch `var`, nicht in ESLint.
   `kalk_farbe.js` (Novacolor und Naturofloor) ist in ESLint, hat aber noch 37 Zeilen über 120 Zeichen
   (lange HTML-Vorlagen) und 2 Funktionen über 150 Zeilen. Doppelter Code in den Rechner-Skripten: 36 Zeilen (jscpd, ab 50 Bausteinen),
   vor dem Zusammenlegen im Dezember 2026 waren es 1 459.

## Empfohlener Weg zu Modulen (schrittweise, nicht in einem Zug)

1. **Tests ausbauen:** pro Bereich mindestens ein Ablauf-Test (noch offen: Regie, Offerte).
2. **Abhängigkeiten sichtbar machen:** pro Datei aufschreiben, welche globalen Namen sie bereitstellt und nutzt
   (die ESLint-Konfiguration sammelt die bereitgestellten bereits automatisch).
3. **Grosse Dateien nach Thema trennen** (z. B. `11_dateien_speicher.js` in Dateien, Fotos, Warteschlange,
   Spesen, Rechner, Ausmass). Weil jedes Fenster jetzt aus `openX()` und seinen Teilfunktionen besteht, lässt
   sich ein Fenster als Ganzes in eine eigene Datei verschieben. Jeweils mit Vergleichstest vorher und nachher.
4. **Ein Bereich nach dem anderen** in ein ES-Modul überführen (`<script type="module">`), beginnend mit
   Teilen ohne Abhängigkeiten (z. B. `qr.js`, Rechner, Feiertage). Was andere Teile noch brauchen,
   vorerst über `window.…` bereitstellen und später ersetzen.
5. Erst am Schluss einen Build-Schritt (z. B. esbuild) einführen, falls nötig. Heute ist keiner nötig.

Jeder Schritt einzeln ausliefern und mit `npm run check` prüfen.
