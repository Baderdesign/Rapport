# Architektur und nächste Schritte

## Heutiger Stand (v371, Dezember 2026)

- 17 klassische Skripte (`01_…` bis `17_…`), von `index.html` in fester Reihenfolge geladen
  (`15_…`, `16_…` und `17_…` vor `14_start.js`). Sie teilen sich einen globalen Bereich: Funktionen und oberste
  Variablen einer Datei sind in allen anderen sichtbar. 897 Funktionen liegen so auf oberster Ebene
  (insgesamt 2506 Funktionen, 27 690 Zeilen in den Teilen 01–17).
- Keine Funktion ist länger als 150 Zeilen, keine Zeile länger als 120 Zeichen.
- Zustand der App liegt in globalen Variablen (z. B. `state`, `user`, `sb`).
- Seiten mit eigenem Skript: `station.html`, `stempel.html`, `kalk_*.html` (iframe, `postMessage`).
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
3. **Testabdeckung:** 21 Browser-Tests decken die wichtigsten Abläufe ab. Regie, Abnahme, Login und Station
   haben keinen eigenen Ablauf-Test. Der Vergleichstest führt rund zwei Drittel des Codes aus, prüft aber nur
   «gleich wie vorher», nicht «richtig».
4. **Verschachtelung:** 26 Funktionen haben eine Komplexität über 20 (am höchsten 46: `abZipBaustellen`
   im Jahresarchiv und `oqSync` in der Offline-Warteschlange).
5. **Seiten-Skripte** (`station.html`, `stempel.html`, `kalk_*.html`): noch `var`, nicht in ESLint;
   Novacolor- und Naturofloor-Rechner teilen rund 2100 gleiche Zeilen.

## Empfohlener Weg zu Modulen (schrittweise, nicht in einem Zug)

1. **Tests ausbauen:** pro Bereich mindestens ein Ablauf-Test (Regie, Abnahme, Offerte, Export, Station).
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
